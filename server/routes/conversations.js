const express = require('express');
const mongoose = require('mongoose');

const Conversation = require('../models/Conversation');
const GameSave = require('../models/GameSave');
const NPC = require('../models/NPC');
const SideQuest = require('../models/SideQuest');

const {
  generateNPCResponse,
  getAIStatus
} = require('../services/qwen');

const {
  generateFallbackDialogue
} = require('../services/fallbackDialogue');

const {
  discoverQuest
} = require('../services/questDiscovery');

const router = express.Router();

// =====================================
// LOAD SAVE AND NPC
// =====================================

async function getGameAndNPC(saveId, npcId) {
  if (
    !mongoose.isValidObjectId(saveId) ||
    !mongoose.isValidObjectId(npcId)
  ) {
    return {
      error: 'Invalid game save or NPC ID.',
      status: 400
    };
  }

  const [gameSave, npc] = await Promise.all([
    GameSave.findById(saveId),
    NPC.findById(npcId)
  ]);

  if (!gameSave) {
    return {
      error: 'Game save not found.',
      status: 404
    };
  }

  if (!npc) {
    return {
      error: 'NPC not found.',
      status: 404
    };
  }

  return { gameSave, npc };
}

// =====================================
// GET CONVERSATION
// =====================================

router.get('/:saveId/:npcId', async (req, res) => {
  try {
    const { saveId, npcId } = req.params;

    const result = await getGameAndNPC(
      saveId,
      npcId
    );

    if (result.error) {
      return res.status(result.status).json({
        error: result.error
      });
    }

    const [conversation, quests] =
      await Promise.all([
        Conversation.findOne({
          gameSaveId: saveId,
          npcId
        }),

        SideQuest.find({
          gameSaveId: saveId,
          npcId
        })
      ]);

    res.json({
      gameSaveId: saveId,
      npcId,
      messages: conversation?.messages || [],
      quests,
      aiStatus: getAIStatus()
    });
  } catch (error) {
    console.error(
      'Conversation retrieval error:',
      error
    );

    res.status(500).json({
      error: 'Failed to retrieve conversation.'
    });
  }
});

// =====================================
// SEND MESSAGE
// =====================================

router.post(
  '/:saveId/:npcId/messages',
  async (req, res) => {
    try {
      const { saveId, npcId } = req.params;
      const { message } = req.body || {};

      if (
        typeof message !== 'string' ||
        !message.trim() ||
        message.trim().length > 1000
      ) {
        return res.status(400).json({
          error:
            'Message must contain 1-1000 characters.'
        });
      }

      const result = await getGameAndNPC(
        saveId,
        npcId
      );

      if (result.error) {
        return res.status(result.status).json({
          error: result.error
        });
      }

      const { gameSave, npc } = result;

      const playerMessage = message.trim();

      let conversation = await Conversation.findOne({
        gameSaveId: saveId,
        npcId
      });

      if (!conversation) {
        conversation = new Conversation({
          gameSaveId: saveId,
          npcId,
          messages: []
        });
      }

      const history = conversation.messages.map(
        entry => ({
          role: entry.role,
          content: entry.content
        })
      );

      let reply = '';
      let source = 'fallback';
      let aiUnavailable = false;

      const npcContext = npc.toObject();

      // Preserve established Garrick context.
      if (npc.name === 'Garrick') {
        npcContext.systemPrompt += `

ADDITIONAL WORLD INFORMATION:

You lost a merchant shipment on the forest road.

It contained ordinary supplies including lantern
oil and provisions.

You are concerned about the missing driver.

You may discuss this problem if the player asks
about rumors, trade, trouble, or helping villagers.

Official quest changes are controlled by the server.
`;
      }

      // =====================================
      // TRY AI GENERATION
      // =====================================

      if (process.env.QWEN_ENABLED === 'true') {
        try {
          reply = await generateNPCResponse(
            npcContext,
            gameSave.playerName,
            history,
            playerMessage,
            gameSave._id
          );

          source = 'qwen';
        } catch (error) {
          console.error(
            'Qwen generation failed:',
            error.message
          );

          aiUnavailable = true;
        }
      } else {
        aiUnavailable = true;
      }

      // =====================================
      // CONTEXTUAL FALLBACK
      // =====================================

      if (!reply) {
        reply = await generateFallbackDialogue({
          npc,
          gameSaveId: gameSave._id,
          playerMessage
        });

        source = 'fallback';
      }

      // =====================================
      // SAVE CONVERSATION
      // =====================================

      conversation.messages.push(
        {
          role: 'user',
          content: playerMessage
        },
        {
          role: 'assistant',
          content: reply
        }
      );

      await conversation.save();

      // =====================================
      // QUEST DISCOVERY
      // =====================================

      const discoveredQuest = await discoverQuest(
        gameSave._id,
        npc,
        playerMessage,
        history
      );

      const quests = await SideQuest.find({
        gameSaveId: saveId,
        npcId
      });

      res.status(201).json({
        npc: npc.name,
        reply,
        source,
        aiUnavailable,
        aiStatus: getAIStatus(),
        messages: conversation.messages,
        discoveredQuest,
        quests
      });
    } catch (error) {
      console.error(
        'NPC message error:',
        error
      );

      res.status(500).json({
        error: 'Failed to send message.'
      });
    }
  }
);

// =====================================
// ACCEPT SCRIPTED OR GENERATED QUEST
// =====================================

router.post(
  '/:saveId/:npcId/quests/:questKey/accept',
  async (req, res) => {
    try {
      const {
        saveId,
        npcId,
        questKey
      } = req.params;

      const result = await getGameAndNPC(
        saveId,
        npcId
      );

      if (result.error) {
        return res.status(result.status).json({
          error: result.error
        });
      }

      const quest = await SideQuest.findOneAndUpdate(
        {
          gameSaveId: saveId,
          npcId,
          questKey,
          status: 'discovered'
        },
        {
          $set: {
            status: 'active'
          }
        },
        {
          returnDocument: 'after',
          runValidators: true
        }
      );

      if (!quest) {
        return res.status(409).json({
          error:
            'Quest is unavailable or already accepted.'
        });
      }

      res.json({
        message: `Quest accepted: ${quest.title}`,
        quest
      });
    } catch (error) {
      console.error(
        'Quest acceptance error:',
        error
      );

      res.status(500).json({
        error: 'Failed to accept quest.'
      });
    }
  }
);

module.exports = router;