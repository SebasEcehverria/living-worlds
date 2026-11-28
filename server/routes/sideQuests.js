
const express = require('express');
const mongoose = require('mongoose');

const SideQuest = require('../models/SideQuest');
const GameSave = require('../models/GameSave');
const Conversation = require('../models/Conversation');

const router = express.Router();

const {
    awardTrustForEvent
  } = require('../services/relationships');

// GET all side quests for an adventure
router.get('/:saveId', async (req, res) => {
  try {
    const { saveId } = req.params;

    if (!mongoose.isValidObjectId(saveId)) {
      return res.status(400).json({
        error: 'Invalid save ID.'
      });
    }

    const save = await GameSave.findById(saveId);

    if (!save) {
      return res.status(404).json({
        error: 'Adventure not found.'
      });
    }

    const quests = await SideQuest.find({
      gameSaveId: saveId
    }).sort({ discoveredAt: -1 });

    res.json(quests);
  } catch (error) {
    console.error('Side quest retrieval error:', error);

    res.status(500).json({
      error: 'Failed to load side quests.'
    });
  }
});

// POST - Investigate the forest road
router.post('/:saveId/missing_shipment/investigate',
  async (req, res) => {
    try {
      const { saveId } = req.params;

      if (!mongoose.isValidObjectId(saveId)) {
        return res.status(400).json({
          error: 'Invalid save ID.'
        });
      }

      // Only an accepted quest can be investigated
      const quest = await SideQuest.findOne({
        gameSaveId: saveId,
        questKey: 'missing_shipment',
        status: 'active'
      });

      if (!quest) {
        return res.status(404).json({
          error: 'No active Missing Shipment quest found.'
        });
      }

      if (quest.objectives[1]?.completed) {
        return res.status(409).json({
          error: 'You already investigated the forest road.'
        });
      }

      // Server-controlled discovery
      const evidence =
        'Near the old mill, you discover broken wagon tracks, ' +
        'a torn merchant banner, and signs that someone dragged ' +
        'supplies toward the creek. There are no signs of blood.';

      quest.evidence = evidence;
      quest.investigatedAt = new Date();

      if (quest.objectives[1]) {
        quest.objectives[1].completed = true;
      }

      await quest.save();

      res.json({
        message: 'You discovered evidence at the forest road!',
        evidence,
        quest
      });
    } catch (error) {
      console.error('Investigation error:', error);

      res.status(500).json({
        error: 'Failed to investigate the forest road.'
      });
    }
  }
);

// POST - Report findings to Garrick
router.post('/:saveId/missing_shipment/report',
  async (req, res) => {
    try {
      const { saveId } = req.params;

      if (!mongoose.isValidObjectId(saveId)) {
        return res.status(400).json({
          error: 'Invalid save ID.'
        });
      }

      const quest = await SideQuest.findOne({
        gameSaveId: saveId,
        questKey: 'missing_shipment',
        status: 'active'
      });

      if (!quest) {
        return res.status(404).json({
          error: 'No active Missing Shipment quest found.'
        });
      }

      if (
        !quest.objectives[1]?.completed ||
        !quest.investigatedAt
      ) {
        return res.status(409).json({
          error: 'You must investigate the forest road first.'
        });
      }

      // Verify the player discussed their findings with Garrick
      const conversation = await Conversation.findOne({
        gameSaveId: saveId,
        npcId: quest.npcId
      });

      const reported = conversation?.messages.some(message => {
        if (message.role !== 'user') return false;

        const sentAt = new Date(message.timestamp);
        if (sentAt < quest.investigatedAt) return false;

        const content = message.content.toLowerCase();

        const mentionsEvidence =
          /\b(wagon|tracks|banner|creek|mill|supplies|evidence)\b/
            .test(content);

        const mentionsReporting =
          /\b(found|discovered|investigated|saw|report|clue)\b/
            .test(content);

        return mentionsEvidence && mentionsReporting;
      });

      if (!reported) {
        return res.status(409).json({
          error:
            'Tell Garrick what you discovered before completing the quest.'
        });
      }

      if (quest.objectives[2]) {
        quest.objectives[2].completed = true;
      }

      quest.status = 'completed';
      quest.completedAt = new Date();

      await quest.save();

      await awardTrustForEvent({
        gameSaveId: quest.gameSaveId,
        npcId: quest.npcId,
        eventKey: 'missing_shipment_completed',
        memory:
          'The player investigated your missing merchant shipment, ' +
          'discovered evidence near the old mill, and returned ' +
          'to report their findings. You are grateful for their help.',
        trustChange: 15,
        importance: 9
      });

      res.json({
        message: 'The Missing Shipment quest is complete!',
        quest
      });
    } catch (error) {
      console.error('Quest completion error:', error);

      res.status(500).json({
        error: 'Failed to complete side quest.'
      });
    }
  }
);

module.exports = router;
