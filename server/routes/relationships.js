
const express = require('express');
const mongoose = require('mongoose');

const GameSave = require('../models/GameSave');
const NPC = require('../models/NPC');

const {
  getOrCreateRelationship
} = require('../services/relationships');

const router = express.Router();

// GET Garrick's private merchant rumor
router.get('/:saveId/garrick/rumor', async (req, res) => {
  try {
    const { saveId } = req.params;

    if (!mongoose.isValidObjectId(saveId)) {
      return res.status(400).json({
        error: 'Invalid game save ID.'
      });
    }

    const gameSave = await GameSave.findById(saveId);

    if (!gameSave) {
      return res.status(404).json({
        error: 'Adventure not found.'
      });
    }

    const garrick = await NPC.findOne({
      name: 'Garrick'
    });

    if (!garrick) {
      return res.status(404).json({
        error: 'Garrick was not found.'
      });
    }

    const relationship = await getOrCreateRelationship(
      gameSave._id,
      garrick._id
    );

    if (relationship.trust < 60) {
      return res.status(403).json({
        error: 'Garrick does not trust you enough yet.',
        requiredTrust: 60
      });
    }

    res.json({
      title: 'A Merchant’s Secret',
      message:
        'Garrick quietly reveals that an old supply cache ' +
        'may exist somewhere near the creek beyond the mill. ' +
        'He has never confirmed its exact location, but ' +
        'a former merchant once marked it in a private ledger.',
      requiredTrust: 60
    });
  } catch (error) {
    console.error('Private rumor error:', error);

    res.status(500).json({
      error: 'Failed to retrieve merchant rumor.'
    });
  }
});

// GET all relationships for an adventure
router.get('/:saveId', async (req, res) => {
  try {
    const { saveId } = req.params;

    if (!mongoose.isValidObjectId(saveId)) {
      return res.status(400).json({
        error: 'Invalid game save ID.'
      });
    }

    const gameSave = await GameSave.findById(saveId);

    if (!gameSave) {
      return res.status(404).json({
        error: 'Adventure not found.'
      });
    }

    const npcs = await NPC.find();

    const relationships = await Promise.all(
      npcs.map(async npc => {
        const relationship = await getOrCreateRelationship(
          gameSave._id,
          npc._id
        );

        return {
          npcId: npc._id,
          name: npc.name,
          title: npc.title,
          symbol: npc.symbol,
          trust: relationship.trust,
          memories: relationship.memories,
          lastInteraction: relationship.lastInteraction
        };
      })
    );

    res.json(relationships);
  } catch (error) {
    console.error('Relationship retrieval error:', error);

    res.status(500).json({
      error: 'Failed to retrieve relationships.'
    });
  }
});

module.exports = router;
