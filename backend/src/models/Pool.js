const mongoose = require('mongoose');
const { POOL_STATUS } = require('../config/constants');

const poolSchema = new mongoose.Schema({
  contractAddress: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  pspId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PSP',
    required: true
  },
  owner: {
    type: String,
    required: true,
    lowercase: true
  },
  // Configuration (mirrors on-chain)
  creditLimit: {
    type: Number,
    required: true
  },
  yieldBps: {
    type: Number,
    required: true
  },
  gracePeriodDays: {
    type: Number,
    required: true
  },
  pspWallet: {
    type: String,
    required: true,
    lowercase: true
  },
  stablecoin: {
    type: String,
    required: true,
    lowercase: true
  },
  // Status
  status: {
    type: String,
    enum: Object.values(POOL_STATUS),
    default: POOL_STATUS.ACTIVE
  },
  // Cached stats from blockchain
  totalDeposited: {
    type: Number,
    default: 0
  },
  totalLoaned: {
    type: Number,
    default: 0
  },
  availableLiquidity: {
    type: Number,
    default: 0
  },
  totalYieldEarned: {
    type: Number,
    default: 0
  },
  activeLoansCount: {
    type: Number,
    default: 0
  },
  // Shutdown tracking
  shutdownInitiatedAt: {
    type: Date,
    default: null
  },
  shutdownFinalizedAt: {
    type: Date,
    default: null
  },
  // Sync tracking
  lastSyncedBlock: {
    type: Number,
    default: 0
  },
  lastSyncedAt: {
    type: Date,
    default: null
  },
  // Deployment info
  deployedAt: {
    type: Date,
    default: Date.now
  },
  deployTxHash: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
poolSchema.index({ contractAddress: 1 });
poolSchema.index({ pspId: 1 });
poolSchema.index({ owner: 1 });
poolSchema.index({ status: 1 });

// Virtual for available credit
poolSchema.virtual('availableCredit').get(function() {
  return Math.max(0, this.creditLimit - this.totalLoaned);
});

module.exports = mongoose.model('Pool', poolSchema);
