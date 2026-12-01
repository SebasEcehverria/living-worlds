const express = require('express');
const mongoose = require('mongoose');

const GameSave = require('../models/GameSave');
const NPC = require('../models/NPC');

const {
  awardTrustForEvent
} = require('../services/relationships');

const router = express.Router();

const LOCATIONS = [
  'Village Square',
  'Trading Post',
  'Ancient Library',
  'Forest Gate',
  'Forest Road',
  'Abandoned Shrine'
];

// These are server-defined interactions.
// AI dialogue can discuss them, but cannot invent rewards.
const EVENTS = {
  VillageSquare: [
    {
      key: 'square_listen',
      location: 'Village Square',
      title: 'Listen to the Villagers',
      description:
        'A group of travelers exchanges stories near the fountain.',
      result:
        'You overhear villagers discussing unusual lights near the Whispering Forest. The rumors seem to be spreading.',
      symbol: '👂'
    },
    {
      key: 'square_observe',
      location: 'Village Square',
      title: 'Examine the Village Fountain',
      description:
        'Ancient stonework surrounds the central fountain.',
      result:
        'Beneath the worn stone, you notice a spiral motif similar to the markings found on older structures around Eldermere.',
      symbol: '🔍'
    }
  ],

  TradingPost: [
    {
      key: 'trading_records',
      location: 'Trading Post',
      title: 'Examine the Trading Records',
      description:
        'A stack of merchant ledgers rests on the counter.',
      result:
        'Several older delivery routes have been crossed out. Garrick mentions that travel near the forest has become increasingly dangerous.',
      symbol: '📒',
      trustNPC: 'Garrick'
    },
    {
      key: 'trading_supplies',
      location: 'Trading Post',
      title: 'Inspect the Supplies',
      description:
        'Crates of lantern oil and provisions line the shelves.',
      result:
        'You notice that Garrick has been preparing extra lanterns and emergency supplies for travelers.',
      symbol: '🧰'
    }
  ],

  AncientLibrary: [
    {
      key: 'library_manuscripts',
      location: 'Ancient Library',
      title: 'Study the Ancient Manuscripts',
      description:
        'A collection of fragile manuscripts sits on a reading table.',
      result:
        'One manuscript describes protective wards once maintained throughout the region. Several passages mention the Heart of the World.',
      symbol: '📜',
      trustNPC: 'Elden'
    },
    {
      key: 'library_symbols',
      location: 'Ancient Library',
      title: 'Compare Ancient Symbols',
      description:
        'A collection of illustrated inscriptions lies open.',
      result:
        'You discover that spiral symbols frequently appear in records describing ancient magical protections.',
      symbol: '🔮'
    }
  ],

  ForestGate: [
    {
      key: 'gate_pillar',
      location: 'Forest Gate',
      title: 'Examine the Eastern Pillar',
      description:
        'The eastern pillar is covered in moss and lichen.',
      result:
        'You find weathered carvings beneath the moss. A spiral pattern resembles the protective symbols described in Elden’s manuscripts.',
      symbol: '🪨'
    },
    {
      key: 'gate_tracks',
      location: 'Forest Gate',
      title: 'Study the Forest Tracks',
      description:
        'Fresh marks disturb the soil beyond the gate.',
      result:
        'You identify several overlapping tracks. Some belong to travelers, while others appear to lead away from the established forest paths.',
      symbol: '👣',
      trustNPC: 'Lyra'
    }
  ],

  ForestRoad: [
    {
      key: 'road_mill',
      location: 'Forest Road',
      title: 'Examine the Old Mill',
      description:
        'The old mill stands beside the abandoned trade route.',
      result:
        'Broken wagon tracks and scattered debris suggest that something disturbed travelers passing near the mill.',
      symbol: '🏚️'
    },
    {
      key: 'road_creek',
      location: 'Forest Road',
      title: 'Search the Creek',
      description:
        'A narrow creek winds between moss-covered stones.',
      result:
        'You notice disturbed mud near the creek bed. The marks suggest that heavy objects may have been dragged toward the water.',
      symbol: '💧'
    }
  ],

  AbandonedShrine: [
    {
      key: 'shrine_altar',
      location: 'Abandoned Shrine',
      title: 'Examine the Ancient Altar',
      description:
        'An enormous stone altar stands beneath the ruined ceiling.',
      result:
        'The altar bears the same spiral motif found elsewhere in Eldermere. Its surface feels unusually warm.',
      symbol: '🔮'
    },
    {
      key: 'shrine_walls',
      location: 'Abandoned Shrine',
      title: 'Read the Shrine Inscriptions',
      description:
        'Faded inscriptions cover the sanctuary walls.',
      result:
        'The inscriptions describe guardians who once maintained magical protections throughout the surrounding lands.',
      symbol: '📖'
    }
  ]
};

const ALL_EVENTS = Object.values(EVENTS).flat();

function normalizeLocation(location) {
  if (location === 'village') {
    return 'Village Square';
  }

  return location;
}

function shrineUnlocked(save) {
  return (
    save.questStep === 'explore_shrine' ||
    save.questStep === 'return_to_elden' ||
    save.questStep === 'completed' ||
    save.questStatus === 'completed'
  );
}

function availableLocations(save) {
  return LOCATIONS.map(name => ({
    name,
    unlocked:
      name !== 'Abandoned Shrine' ||
      shrineUnlocked(save)
  }));
}

// =======================================
// GET WORLD STATE
// =======================================

router.get('/:saveId', async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.saveId)) {
      return res.status(400).json({
        error: 'Invalid save ID.'
      });
    }

    const save = await GameSave.findById(
      req.params.saveId
    );

    if (!save) {
      return res.status(404).json({
        error: 'Adventure not found.'
      });
    }

    const location = normalizeLocation(
      save.location
    );

    const events = ALL_EVENTS
      .filter(event => event.location === location)
      .map(event => ({
        key: event.key,
        title: event.title,
        description: event.description,
        symbol: event.symbol,
        completed:
          save.discoveries.includes(event.key)
      }));

    res.json({
      location,
      locations: availableLocations(save),
      discoveries: save.discoveries,
      events
    });
  } catch (error) {
    console.error('World retrieval error:', error);

    res.status(500).json({
      error: 'Failed to load world.'
    });
  }
});

// =======================================
// TRAVEL TO LOCATION
// =======================================

router.post('/:saveId/travel', async (req, res) => {
  try {
    const { saveId } = req.params;
    const { location } = req.body || {};

    if (!mongoose.isValidObjectId(saveId)) {
      return res.status(400).json({
        error: 'Invalid save ID.'
      });
    }

    if (!LOCATIONS.includes(location)) {
      return res.status(400).json({
        error: 'Unknown location.'
      });
    }

    const save = await GameSave.findById(saveId);

    if (!save) {
      return res.status(404).json({
        error: 'Adventure not found.'
      });
    }

    if (
      location === 'Abandoned Shrine' &&
      !shrineUnlocked(save)
    ) {
      return res.status(409).json({
        error:
          'The abandoned shrine is not accessible yet.'
      });
    }

    save.location = location;

    await save.save();

    res.json({
      message: `You arrive at ${location}.`,
      location,
      gameSave: save
    });
  } catch (error) {
    console.error('Travel error:', error);

    res.status(500).json({
      error: 'Could not travel.'
    });
  }
});

// =======================================
// EXPLORE AND DISCOVER
// =======================================

router.post('/:saveId/discover', async (req, res) => {
  try {
    const { saveId } = req.params;
    const { eventKey } = req.body || {};

    if (!mongoose.isValidObjectId(saveId)) {
      return res.status(400).json({
        error: 'Invalid save ID.'
      });
    }

    const event = ALL_EVENTS.find(
      item => item.key === eventKey
    );

    if (!event) {
      return res.status(400).json({
        error: 'Unknown exploration action.'
      });
    }

    const save = await GameSave.findById(saveId);

    if (!save) {
      return res.status(404).json({
        error: 'Adventure not found.'
      });
    }

    if (
      normalizeLocation(save.location) !== event.location
    ) {
      return res.status(409).json({
        error:
          'You must visit the correct location first.'
      });
    }

    if (
      event.location === 'Abandoned Shrine' &&
      !shrineUnlocked(save)
    ) {
      return res.status(409).json({
        error: 'The shrine is locked.'
      });
    }

    // Atomic update ensures this discovery is recorded
    // only once per save.
    const updated = await GameSave.findOneAndUpdate(
      {
        _id: saveId,
        location: save.location,
        discoveries: { $ne: event.key }
      },
      {
        $addToSet: {
          discoveries: event.key
        }
      },
      {
        returnDocument: 'after',
        runValidators: true
      }
    );

    if (!updated) {
      return res.status(409).json({
        error:
          'You have already completed this investigation.'
      });
    }

    let trustAwarded = false;

    // Certain discoveries impress an NPC.
    if (event.trustNPC) {
      const npc = await NPC.findOne({
        name: event.trustNPC
      });

      if (npc) {
        const result = await awardTrustForEvent({
          gameSaveId: saveId,
          npcId: npc._id,
          eventKey: `exploration_${event.key}`,
          memory:
            `The player explored ${event.location} ` +
            `and discovered: ${event.result}`,
          trustChange: 2,
          importance: 5
        });

        trustAwarded = result.changed;
      }
    }

    res.json({
      message: 'Discovery recorded!',
      title: event.title,
      discovery: event.result,
      trustAwarded,
      gameSave: updated
    });
  } catch (error) {
    console.error('Exploration error:', error);

    res.status(500).json({
      error: 'Exploration failed.'
    });
  }
});

module.exports = router;