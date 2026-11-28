
const mongoose = require('mongoose');

const memorySchema = new mongoose.Schema(
  {
    eventKey: {
      type: String,
      required: true
    },

    content: {
      type: String,
      required: true
    },

    importance: {
      type: Number,
      default: 1,
      min: 1,
      max: 10
    },

    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const npcRelationshipSchema = new mongoose.Schema(
  {
    gameSaveId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GameSave',
      required: true
    },

    npcId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'NPC',
      required: true
    },

    trust: {
      type: Number,
      default: 50,
      min: 0,
      max: 100
    },

    memories: {
      type: [memorySchema],
      default: []
    },

    lastInteraction: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

npcRelationshipSchema.index(
  { gameSaveId: 1, npcId: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  'NPCRelationship',
  npcRelationshipSchema
);
