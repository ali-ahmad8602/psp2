module.exports = {
  // Loan statuses
  LOAN_STATUS: {
    PENDING_VALIDATION: 'pending_validation',
    APPROVED: 'approved',
    DISBURSED: 'disbursed',
    REPAID: 'repaid',
    REJECTED: 'rejected',
    DEFAULTED: 'defaulted'
  },

  // Pool statuses
  POOL_STATUS: {
    ACTIVE: 'active',
    SHUTDOWN_PENDING: 'shutdown_pending',
    FINALIZED: 'finalized'
  },

  // PSP statuses
  PSP_STATUS: {
    ACTIVE: 'active',
    SUSPENDED: 'suspended'
  },

  // Ledger entry types
  LEDGER_TYPE: {
    DEPOSIT: 'deposit',
    WITHDRAWAL: 'withdrawal',
    DISBURSEMENT: 'disbursement',
    REPAYMENT_PRINCIPAL: 'repayment_principal',
    REPAYMENT_YIELD: 'repayment_yield'
  },

  // Order statuses (for mock order book)
  ORDER_STATUS: {
    PENDING: 'pending',
    FUNDED: 'funded',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled'
  },

  // Blockchain constants
  USDC_DECIMALS: 6,
  BPS_DENOMINATOR: 10000,
  SECONDS_PER_DAY: 86400,

  // Validation constants
  MAX_LOAN_AMOUNT: 1000000 * 1e6, // 1 million USDC in smallest units
  MIN_LOAN_AMOUNT: 100 * 1e6, // 100 USDC in smallest units
};
