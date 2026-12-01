const mongoose = require('mongoose');

const objectiveSchema = new mongoose.Schema(
  {
    description: {
      type: String,
      required: true,
      maxlength: 240
    },

    completed: {
      type: Boolean,
      default: false
    },

    action: {
      type: String,
      enum: ['talk', 'investigate', 'report', null],
      default: null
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
      required: true,
      maxlength: 100
    },

    description: {
      type: String,
      required: true,
      maxlength: 900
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
    },

    // Existing quests default to scripted.
    // AI-generated quests use "generated".
    origin: {
      type: String,
      enum: ['scripted', 'generated'],
      default: 'scripted'
    },

    investigationLocation: {
      type: String,
      default: ''
    },

    clue: {
      type: String,
      default: ''
    },

    rewardTrust: {
      type: Number,
      min: 0,
      max: 10,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

sideQuestSchema.index(
  {
    gameSaveId: 1,
    questKey: 1
  },
  {
    unique: true
  }
);

module.exports = mongoose.model(
  'SideQuest',
  sideQuestSchema
);