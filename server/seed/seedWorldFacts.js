
require('dotenv').config();

const mongoose = require('mongoose');
const WorldFact = require('../models/WorldFact');

const worldFacts = [
  {
    key: 'village_eldenmere',
    category: 'location',
    title: 'Village of Eldermere',
    content:
      'Eldermere is a small medieval fantasy village ' +
      'surrounded by the ancient Whispering Forest. ' +
      'Its important locations include the Trading Post, ' +
      'Forest Gate, Ancient Library, and village square.',
    importance: 10
  },

  {
    key: 'garrick_merchant',
    category: 'character',
    title: 'Garrick the Merchant',
    content:
      'Garrick owns the Trading Post in Eldermere. ' +
      'He has lived in the village for twenty years. ' +
      'He is friendly, talkative, and concerned about ' +
      'the disappearance of his merchant shipment.',
    importance: 9
  },

  {
    key: 'lyra_ranger',
    category: 'character',
    title: 'Lyra the Ranger',
    content:
      'Lyra protects Eldermere and patrols the surrounding ' +
      'forest. She knows the forest trails, the old mill, ' +
      'and the abandoned shrine. She is cautious with strangers.',
    importance: 9
  },

  {
    key: 'elden_scholar',
    category: 'character',
    title: 'Elden the Scholar',
    content:
      'Elden maintains the Ancient Library. He studies ' +
      'forgotten history and magical artifacts. ' +
      'He believes an ancient relic is connected to ' +
      'strange activity in the Whispering Forest.',
    importance: 9
  },

  {
    key: 'maren_driver',
    category: 'character',
    title: 'Maren the Merchant Driver',
    content:
      'Maren is the missing merchant driver who has ' +
      'worked for Garrick for fifteen years. ' +
      'Maren disappeared while transporting supplies ' +
      'through the forest road. Maren is the canonical ' +
      'name of the missing driver, not Brennan.',
    importance: 10
  },

  {
    key: 'missing_shipment',
    category: 'event',
    title: 'The Missing Shipment',
    content:
      'Three nights before the player learns of the ' +
      'disappearance, Garrick lost a shipment containing ' +
      'lantern oil and provisions. Maren was driving the ' +
      'wagon along the forest road. The wagon disappeared ' +
      'near the old mill.',
    importance: 10
  },

  {
    key: 'forest_road',
    category: 'location',
    title: 'The Forest Road',
    content:
      'The Forest Road connects Eldermere to the outer ' +
      'settlements. It passes an old mill and a creek ' +
      'before entering the Whispering Forest. ' +
      'The road has become dangerous and unusually quiet.',
    importance: 8
  },

  {
    key: 'shipment_evidence',
    category: 'event',
    title: 'Evidence Near the Old Mill',
    content:
      'Near the old mill are broken wagon tracks, a torn ' +
      'merchant banner, and signs that supplies were ' +
      'dragged toward the creek. There is no visible blood. ' +
      'This evidence does not establish what happened ' +
      'to Maren or who took the supplies.',
    importance: 10
  },

  {
    key: 'ancient_relic',
    category: 'lore',
    title: 'The Ancient Relic',
    content:
      'A mysterious magical relic is hidden in an ' +
      'abandoned shrine deep within the Whispering Forest. ' +
      'Elden believes the relic is connected to unusual ' +
      'magical activity around Eldermere.',
    importance: 9
  },

  {
    key: 'heart_of_world',
    category: 'lore',
    title: 'The Heart of the World',
    content:
      'Ancient legends describe a magical force called ' +
      'the Heart of the World that once protected Eldermere. ' +
      'Its true nature and current condition remain ' +
      'unknown to most villagers.',
    importance: 7
  }
];

async function seedWorldFacts() {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log('Connected to MongoDB.');

    for (const fact of worldFacts) {
      await WorldFact.updateOne(
        { key: fact.key },
        { $set: fact },
        {
          upsert: true,
          runValidators: true
        }
      );

      console.log(`Seeded world fact: ${fact.title}`);
    }

    console.log('All world facts seeded successfully!');
  } catch (error) {
    console.error('World fact seeding failed:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedWorldFacts();
