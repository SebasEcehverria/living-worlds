
const mongoose = require('mongoose');

const objectiveSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: true
    },

    completed: {
      type: Boolean,
      default: false
    }
  },
  { _id: false }
);

const sideQuestSchema = new mongoose.Schema(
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

    questKey: {
      type: String,
      required: true
    },

    title: {
      type: String,
      required: true
    },

    description: {
      type: String,
      required: true
    },

    status: {
      type: String,
      enum: ['discovered', 'active', 'completed'],
      default: 'discovered'
    },

    objectives: {
      type: [objectiveSchema],
      default: []
    },

    // Evidence discovered while investigating
    evidence: {
      type: String,
      default: ''
    },

    investigatedAt: {
      type: Date,
      default: null
    },

    completedAt: {
      type: Date,
      default: null
    },

    discoveredAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

sideQuestSchema.index(
  { gameSaveId: 1, questKey: 1 },
  { unique: true }
);

module.exports = mongoose.model('SideQuest', sideQuestSchema);
