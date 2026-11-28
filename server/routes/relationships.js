
const express = require('express');
const mongoose = require('mongoose');

const GameSave = require('../models/GameSave');
const NPC = require('../models/NPC');

const {
  getOrCreateRelationship
} = require('../services/relationships');

const router = express.Router();

// GET all NPC relationships for one adventure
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
