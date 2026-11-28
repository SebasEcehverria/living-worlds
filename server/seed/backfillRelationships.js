
require('dotenv').config();

const mongoose = require('mongoose');

const SideQuest = require('../models/SideQuest');
const {
  awardTrustForEvent
} = require('../services/relationships');

async function backfillRelationships() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log('Connected to MongoDB.');

    const completedQuests = await SideQuest.find({
      questKey: 'missing_shipment',
      status: 'completed'
    });

    for (const quest of completedQuests) {
      const result = await awardTrustForEvent({
        gameSaveId: quest.gameSaveId,
        npcId: quest.npcId,
        eventKey: 'missing_shipment_completed',
        memory:
          'The player helped investigate your missing shipment ' +
          'and reported evidence discovered near the old mill. ' +
          'You are grateful for their assistance.',
        trustChange: 15,
        importance: 9
      });

      console.log(
        `${quest.gameSaveId}: ${
          result.changed ? 'Memory added' : 'Already recorded'
        }`
      );
    }

    console.log('Relationship backfill complete!');
  } catch (error) {
    console.error('Backfill failed:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

backfillRelationships();
