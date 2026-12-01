const mongoose = require('mongoose');

const gameSaveSchema = new mongoose.Schema(
  {
    playerName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 30
    },

    // Current world location.
    // Older saves may still contain "village".
    location: {
      type: String,
      required: true,
      default: 'Village Square'
    },

    // One-time discoveries earned through exploration.
    discoveries: {
      type: [String],
      default: []
    },

    inventory: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Item'
      }
    ],

    questStatus: {
      type: String,
      enum: ['not_started', 'active', 'completed'],
      default: 'not_started'
    },

    questStep: {
      type: String,
      enum: [
        'meet_elden',
        'visit_garrick',
        'visit_lyra',
        'explore_shrine',
        'return_to_elden',
        'completed'
      ]
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model(
  'GameSave',
  gameSaveSchema
);