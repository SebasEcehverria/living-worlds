
const mongoose = require('mongoose');

const worldFactSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true
    },

    category: {
      type: String,
      enum: [
        'location',
        'character',
        'history',
        'event',
        'lore'
      ],
      required: true
    },

    title: {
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
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('WorldFact', worldFactSchema);
