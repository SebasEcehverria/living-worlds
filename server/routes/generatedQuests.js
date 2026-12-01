const express = require('express');
const mongoose = require('mongoose');

const GameSave = require('../models/GameSave');
const NPC = require('../models/NPC');
const SideQuest = require('../models/SideQuest');
const Conversation = require('../models/Conversation');

const {
  discoverGeneratedQuest
} = require('../services/generatedQuests');

const {
  awardTrustForEvent
} = require('../services/relationships');

const router = express.Router();

// Validate and retrieve an existing save.
async function loadSave(saveId) {
  if (!mongoose.isValidObjectId(saveId)) {
    return null;
  }

  return GameSave.findById(saveId);
}

// =======================================
// GENERATE A NEW QUEST
// =======================================

router.post(
  '/:saveId/:npcId/propose',
  async (req, res) => {
    try {
      const { saveId, npcId } = req.params;

      const topic = req.body?.topic;

      if (
        !mongoose.isValidObjectId(npcId) ||
        !await loadSave(saveId)
      ) {
        return res.status(404).json({
          error: 'Save or NPC not found.'
        });
      }

      if (
        typeof topic !== 'string' ||
        topic.trim().length < 10 ||
        topic.length > 350
      ) {
        return res.status(400).json({
          error:
            'Describe your interest in 10-350 characters.'
        });
      }

      const [gameSave, npc] = await Promise.all([
        loadSave(saveId),
        NPC.findById(npcId)
      ]);

      if (!npc) {
        return res.status(404).json({
          error: 'NPC not found.'
        });
      }

      const result = await discoverGeneratedQuest({
        gameSave,
        npc,
        topic: topic.trim()
      });

      return res
        .status(result.reused ? 200 : 201)
        .json(result);

    } catch (error) {
      console.error(
        'Generated quest proposal failed:',
        error
      );

      res.status(503).json({
        error:
          'Quest generation unavailable. Please try again.'
      });
    }
  }
);

// =======================================
// ACCEPT GENERATED QUEST
// =======================================

router.post(
  '/:saveId/:questKey/accept',
  async (req, res) => {
    try {
      const quest = await SideQuest.findOneAndUpdate(
        {
          gameSaveId: req.params.saveId,

          questKey: req.params.questKey,

          origin: 'generated',

          status: 'discovered'
        },

        {
          $set: {
            status: 'active',

            'objectives.0.completed': true
          }
        },

        {
          new: true,
          runValidators: true
        }
      );

      if (!quest) {
        return res.status(409).json({
          error:
            'Generated quest is unavailable.'
        });
      }

      res.json({
        message: `Quest accepted: ${quest.title}`,
        quest
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: 'Could not accept quest.'
      });
    }
  }
);

// =======================================
// INVESTIGATE QUEST LOCATION
// =======================================

router.post(
  '/:saveId/:questKey/investigate',
  async (req, res) => {
    try {
      const quest = await SideQuest.findOne({
        gameSaveId: req.params.saveId,

        questKey: req.params.questKey,

        origin: 'generated',

        status: 'active'
      });

      if (!quest) {
        return res.status(404).json({
          error:
            'Active generated quest not found.'
        });
      }

      if (quest.objectives[1]?.completed) {
        return res.status(409).json({
          error:
            'Already investigated this location.'
        });
      }

      // The server provides the clue.
      // The client cannot invent evidence.
      quest.evidence = quest.clue;

      quest.investigatedAt = new Date();

      quest.objectives[1].completed = true;

      await quest.save();

      res.json({
        message:
          `You investigated ${quest.investigationLocation}.`,

        evidence: quest.evidence,

        quest
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: 'Investigation failed.'
      });
    }
  }
);

// =======================================
// REPORT FINDINGS AND COMPLETE QUEST
// =======================================

router.post(
  '/:saveId/:questKey/report',
  async (req, res) => {
    try {
      const quest = await SideQuest.findOne({
        gameSaveId: req.params.saveId,

        questKey: req.params.questKey,

        origin: 'generated',

        status: 'active'
      });

      if (!quest) {
        return res.status(404).json({
          error:
            'Active generated quest not found.'
        });
      }

      if (
        !quest.investigatedAt ||
        !quest.objectives[1]?.completed
      ) {
        return res.status(409).json({
          error:
            'Investigate the location first.'
        });
      }

      const conversation =
        await Conversation.findOne({
          gameSaveId: quest.gameSaveId,
          npcId: quest.npcId
        });

      // Identify meaningful words in the clue.
      const clueTerms = [
        ...new Set(
          quest.clue.toLowerCase()
            .match(/[a-z]{5,}/g) || []
        )
      ].filter(word => ![
        'there',
        'their',
        'where',
        'about',
        'which',
        'would',
        'could',
        'through',
        'someone',
        'something',
        'along',
        'behind',
        'nearby'
      ].includes(word));

      // The player must discuss actual evidence
      // with the quest giver after investigating.
      const recentReport =
        conversation?.messages.some(entry => {
          if (
            entry.role !== 'user' ||
            !entry.timestamp ||
            new Date(entry.timestamp) <=
              quest.investigatedAt
          ) {
            return false;
          }

          if (
            !/\b(found|discovered|investigated|saw|noticed|learned|report|clue|evidence)\b/i
              .test(entry.content)
          ) {
            return false;
          }

          const message =
            entry.content.toLowerCase();

          const matchingTerms =
            clueTerms.filter(word =>
              message.includes(word)
            );

          return matchingTerms.length >= 2;
        });

      if (!recentReport) {
        return res.status(409).json({
          error:
            'Tell the quest giver what you discovered first.'
        });
      }

      // Atomic update prevents duplicate completion.
      const updated =
        await SideQuest.findOneAndUpdate(
          {
            _id: quest._id,
            status: 'active'
          },

          {
            $set: {
              status: 'completed',

              completedAt: new Date(),

              'objectives.2.completed': true
            }
          },

          {
            new: true,
            runValidators: true
          }
        );

      if (!updated) {
        return res.status(409).json({
          error: 'Quest already completed.'
        });
      }

      // Award relationship trust and memory.
      await awardTrustForEvent({
        gameSaveId: updated.gameSaveId,

        npcId: updated.npcId,

        eventKey:
          `${updated.questKey}_completed`,

        memory:
          `The player completed ${updated.title} ` +
          `and brought back the discovery: ${updated.clue}`,

        trustChange: updated.rewardTrust,

        importance: 7
      });

      res.json({
        message:
          `Quest complete: ${updated.title}`,

        quest: updated
      });

    } catch (error) {
      console.error(error);

      res.status(500).json({
        error: 'Could not complete quest.'
      });
    }
  }
);

module.exports = router;