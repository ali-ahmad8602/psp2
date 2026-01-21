const mongoose = require('mongoose');
const { PSP_STATUS } = require('../config/constants');

const pspSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  walletAddress: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  orderBookApiUrl: {
    type: String,
    default: null // Will use mock if null
  },
  apiKey: {
    type: String,
    default: null
  },
  status: {
    type: String,
    enum: Object.values(PSP_STATUS),
    default: PSP_STATUS.ACTIVE
  },
  creditScore: {
    type: Number,
    default: 100, // 0-100 scale
    min: 0,
    max: 100
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Indexes
pspSchema.index({ walletAddress: 1 });
pspSchema.index({ status: 1 });

module.exports = mongoose.model('PSP', pspSchema);
