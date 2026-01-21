const mongoose = require('mongoose');
const { LEDGER_TYPE } = require('../config/constants');

const ledgerEntrySchema = new mongoose.Schema({
  poolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pool',
    required: true
  },
  loanId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Loan',
    default: null
  },
  type: {
    type: String,
    enum: Object.values(LEDGER_TYPE),
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  // Running balance after this entry
  poolBalance: {
    type: Number,
    required: true
  },
  // Transaction details
  txHash: {
    type: String,
    default: null
  },
  blockNumber: {
    type: Number,
    default: null
  },
  // Additional metadata
  description: {
    type: String,
    default: null
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  // Who initiated this entry
  initiatedBy: {
    type: String, // wallet address
    default: null
  }
}, {
  timestamps: true
});

// Indexes
ledgerEntrySchema.index({ poolId: 1, createdAt: -1 });
ledgerEntrySchema.index({ loanId: 1 });
ledgerEntrySchema.index({ type: 1 });
ledgerEntrySchema.index({ txHash: 1 });

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
