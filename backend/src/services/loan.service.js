const { Loan, Pool, PSP } = require('../models');
const { LOAN_STATUS } = require('../config/constants');
const { generateLoanId, fromUSDCUnits, toUSDCUnits } = require('../utils/helpers');
const validationAgent = require('../agents/validation.agent');
const paymentAgent = require('../agents/payment.agent');
const logger = require('../utils/logger');

class LoanService {
  /**
   * Request a new loan
   */
  async requestLoan(data) {
    const { poolAddress, pspWallet, orderReference, amount } = data;

    logger.info(`Loan request received: ${amount} USDC for order ${orderReference}`);

    // Convert amount to USDC units if needed
    const amountUnits = typeof amount === 'number' && amount < 1e6
      ? toUSDCUnits(amount)
      : BigInt(amount);

    // Step 1: Validate the request
    const validation = await validationAgent.validateLoanRequest({
      poolAddress,
      pspWallet,
      orderReference,
      amount: Number(amountUnits)
    });

    if (!validation.valid) {
      // Create rejected loan record
      const rejectedLoan = await Loan.create({
        loanId: generateLoanId(),
        poolId: validation.pool?.id || null,
        pspId: validation.psp?.id || null,
        poolAddress: poolAddress.toLowerCase(),
        orderReference,
        amount: Number(amountUnits),
        yieldBps: validation.pool?.yieldBps || 0,
        status: LOAN_STATUS.REJECTED,
        validationDetails: {
          orderBookMatch: false,
          orderDetails: validation.orderDetails,
          rejectionReason: validation.reason
        }
      });

      return {
        success: false,
        reason: validation.reason,
        loan: rejectedLoan
      };
    }

    // Step 2: Create approved loan record
    const loan = await Loan.create({
      loanId: generateLoanId(),
      poolId: validation.pool.id,
      pspId: validation.psp.id,
      poolAddress: poolAddress.toLowerCase(),
      orderReference,
      amount: Number(amountUnits),
      yieldBps: validation.pool.yieldBps,
      status: LOAN_STATUS.APPROVED,
      validatedAt: new Date(),
      validationDetails: {
        orderBookMatch: true,
        orderDetails: validation.orderDetails,
        validatorNotes: 'Validation passed'
      }
    });

    logger.info(`Loan ${loan.loanId} approved, proceeding to disbursement`);

    // Step 3: Disburse the loan automatically
    const disbursement = await paymentAgent.disburseLoan(loan);

    if (!disbursement.success) {
      loan.status = LOAN_STATUS.APPROVED; // Keep as approved for retry
      loan.validationDetails.validatorNotes = `Disbursement failed: ${disbursement.error}`;
      await loan.save();

      return {
        success: false,
        reason: `Disbursement failed: ${disbursement.error}`,
        loan
      };
    }

    return {
      success: true,
      loan: disbursement.loan,
      txHash: disbursement.txHash
    };
  }

  /**
   * Get all loans (optionally filtered)
   */
  async getLoans(filters = {}) {
    const query = {};

    if (filters.poolId) {
      query.poolId = filters.poolId;
    }
    if (filters.pspId) {
      query.pspId = filters.pspId;
    }
    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.poolAddress) {
      query.poolAddress = filters.poolAddress.toLowerCase();
    }

    const loans = await Loan.find(query)
      .populate('poolId', 'name contractAddress')
      .populate('pspId', 'name')
      .sort({ createdAt: -1 });

    return loans.map(loan => this._formatLoan(loan));
  }

  /**
   * Get loan by ID
   */
  async getLoan(identifier) {
    let loan;

    if (typeof identifier === 'number' || !isNaN(Number(identifier))) {
      loan = await Loan.findOne({ loanId: Number(identifier) })
        .populate('poolId')
        .populate('pspId');
    } else {
      loan = await Loan.findById(identifier)
        .populate('poolId')
        .populate('pspId');
    }

    if (!loan) {
      throw new Error('Loan not found');
    }

    return this._formatLoan(loan, true);
  }

  /**
   * Repay a loan
   */
  async repayLoan(loanId) {
    const loan = await Loan.findOne({ loanId: Number(loanId) });

    if (!loan) {
      throw new Error('Loan not found');
    }

    if (loan.status !== LOAN_STATUS.DISBURSED) {
      throw new Error(`Cannot repay loan in status: ${loan.status}`);
    }

    // Get yield due info first
    const yieldInfo = await paymentAgent.getYieldDue(loanId);

    // Execute repayment
    const result = await paymentAgent.executeRepayment(loanId);

    if (!result.success) {
      throw new Error(result.error);
    }

    return {
      success: true,
      loan: this._formatLoan(result.loan),
      principalRepaid: fromUSDCUnits(result.principalRepaid),
      yieldPaid: fromUSDCUnits(result.yieldPaid)
    };
  }

  /**
   * Get yield due for a loan
   */
  async getYieldDue(loanId) {
    return paymentAgent.getYieldDue(loanId);
  }

  /**
   * Pre-check loan eligibility
   */
  async preCheck(poolAddress, amount) {
    const amountUnits = typeof amount === 'number' && amount < 1e6
      ? Number(toUSDCUnits(amount))
      : Number(amount);

    return validationAgent.preCheck(poolAddress, amountUnits);
  }

  /**
   * Get loans by pool
   */
  async getLoansByPool(poolId) {
    return this.getLoans({ poolId });
  }

  /**
   * Get active loans
   */
  async getActiveLoans() {
    return this.getLoans({ status: LOAN_STATUS.DISBURSED });
  }

  /**
   * Format loan for API response
   */
  _formatLoan(loan, detailed = false) {
    const formatted = {
      id: loan._id,
      loanId: loan.loanId,
      pool: loan.poolId ? {
        id: loan.poolId._id,
        name: loan.poolId.name,
        contractAddress: loan.poolId.contractAddress
      } : null,
      psp: loan.pspId ? {
        id: loan.pspId._id,
        name: loan.pspId.name
      } : null,
      orderReference: loan.orderReference,
      amount: fromUSDCUnits(loan.amount),
      yieldBps: loan.yieldBps,
      status: loan.status,
      requestedAt: loan.requestedAt,
      disbursedAt: loan.disbursedAt,
      repaidAt: loan.repaidAt
    };

    if (loan.status === LOAN_STATUS.DISBURSED) {
      const days = Math.max(1, Math.ceil(
        (Date.now() - loan.disbursedAt.getTime()) / (1000 * 60 * 60 * 24)
      ));
      const accruedYield = (loan.amount * loan.yieldBps * days) / 10000;

      formatted.daysOutstanding = days;
      formatted.accruedYield = fromUSDCUnits(accruedYield);
      formatted.totalDue = fromUSDCUnits(loan.amount + accruedYield);
    }

    if (loan.status === LOAN_STATUS.REPAID) {
      formatted.principalRepaid = fromUSDCUnits(loan.principalRepaid);
      formatted.yieldPaid = fromUSDCUnits(loan.yieldPaid);
      formatted.daysOutstanding = loan.daysOutstanding;
    }

    if (detailed) {
      formatted.disbursementTxHash = loan.disbursementTxHash;
      formatted.repaymentTxHash = loan.repaymentTxHash;
      formatted.validationDetails = loan.validationDetails;
    }

    return formatted;
  }
}

module.exports = new LoanService();
