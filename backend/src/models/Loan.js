const mongoose = require('mongoose');
const { LOAN_STATUS } = require('../config/constants');

const loanSchema = new mongoose.Schema({
  loanId: {
    type: Number,
    required: true,
    unique: true
  },
  poolId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pool',
    required: true
  },
  pspId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PSP',
    required: true
  },
  poolAddress: {
    type: String,
    required: true,
    lowercase: true
  },
  // Order book reference
  orderReference: {
    type: String,
    required: true
  },
  // Loan details
  amount: {
    type: Number,
    required: true
  },
  yieldBps: {
    type: Number,
    required: true
  },
  // Status tracking
  status: {
    type: String,
    enum: Object.values(LOAN_STATUS),
    default: LOAN_STATUS.PENDING_VALIDATION
  },
  // Timestamps
  requestedAt: {
    type: Date,
    default: Date.now
  },
  validatedAt: {
    type: Date,
    default: null
  },
  disbursedAt: {
    type: Date,
    default: null
  },
  repaidAt: {
    type: Date,
    default: null
  },
  // Repayment details
  principalRepaid: {
    type: Number,
    default: 0
  },
  yieldPaid: {
    type: Number,
    default: 0
  },
  daysOutstanding: {
    type: Number,
    default: 0
  },
  // Transaction hashes
  disbursementTxHash: {
    type: String,
    default: null
  },
  repaymentTxHash: {
    type: String,
    default: null
  },
  // Validation details
  validationDetails: {
    orderBookMatch: {
      type: Boolean,
      default: false
    },
    orderDetails: {
      type: mongoose.Schema.Types.Mixed,
      default: null
    },
    validatorNotes: {
      type: String,
      default: null
    },
    rejectionReason: {
      type: String,
      default: null
    }
  }
}, {
  timestamps: true
});

// Indexes
loanSchema.index({ loanId: 1 });
loanSchema.index({ poolId: 1 });
loanSchema.index({ pspId: 1 });
loanSchema.index({ status: 1 });
loanSchema.index({ orderReference: 1 });
loanSchema.index({ disbursedAt: -1 });

// Virtual for calculating current yield due
loanSchema.virtual('currentYieldDue').get(function() {
  if (this.status !== LOAN_STATUS.DISBURSED || !this.disbursedAt) return 0;
  const days = Math.max(1, Math.ceil((Date.now() - this.disbursedAt.getTime()) / (1000 * 60 * 60 * 24)));
  return (this.amount * this.yieldBps * days) / 10000;
});

// Virtual for total amount due
loanSchema.virtual('totalDue').get(function() {
  if (this.status !== LOAN_STATUS.DISBURSED) return 0;
  return this.amount + this.currentYieldDue;
});

module.exports = mongoose.model('Loan', loanSchema);
