const { ethers } = require('ethers');
const { Pool, Loan, LedgerEntry } = require('../models');
const { blockchainConfig } = require('../config/blockchain');
const { LOAN_STATUS, LEDGER_TYPE } = require('../config/constants');
const { generateLoanId, retryWithBackoff } = require('../utils/helpers');
const mockOrderBook = require('../mock/orderBook');
const logger = require('../utils/logger');

/**
 * Payment Agent
 * Responsible for executing blockchain transactions for loan disbursements
 * and handling repayments
 */
class PaymentAgent {
  /**
   * Disburse a loan to the PSP
   * @param {Object} loan - Loan document from database
   * @returns {Object} Transaction result
   */
  async disburseLoan(loan) {
    logger.info(`Payment Agent: Disbursing loan ${loan.loanId} for ${loan.amount}`);

    try {
      const pool = await Pool.findById(loan.poolId);
      if (!pool) {
        throw new Error('Pool not found');
      }

      const poolContract = blockchainConfig.getPoolContract(pool.contractAddress);

      // Execute disbursement transaction
      const tx = await retryWithBackoff(async () => {
        return await poolContract.disburseLoan(loan.loanId, loan.amount);
      }, 3, 2000);

      logger.info(`Payment Agent: Transaction sent - ${tx.hash}`);

      // Wait for confirmation
      const receipt = await tx.wait();
      logger.info(`Payment Agent: Transaction confirmed in block ${receipt.blockNumber}`);

      // Update loan status
      loan.status = LOAN_STATUS.DISBURSED;
      loan.disbursedAt = new Date();
      loan.disbursementTxHash = tx.hash;
      await loan.save();

      // Mark order as funded in order book
      mockOrderBook.markAsFunded(loan.orderReference, loan.loanId);

      // Create ledger entry (reconciliation will handle detailed update)
      await LedgerEntry.create({
        poolId: pool._id,
        loanId: loan._id,
        type: LEDGER_TYPE.DISBURSEMENT,
        amount: -loan.amount, // Negative because it's outflow
        poolBalance: pool.availableLiquidity - loan.amount,
        txHash: tx.hash,
        blockNumber: receipt.blockNumber,
        description: `Loan ${loan.loanId} disbursed to PSP`,
        initiatedBy: blockchainConfig.getSigner().address
      });

      // Update pool stats
      pool.totalLoaned += loan.amount;
      pool.availableLiquidity -= loan.amount;
      pool.activeLoansCount += 1;
      await pool.save();

      logger.info(`Payment Agent: Loan ${loan.loanId} disbursed successfully`);

      return {
        success: true,
        txHash: tx.hash,
        blockNumber: receipt.blockNumber,
        loan
      };

    } catch (error) {
      logger.error(`Payment Agent: Disbursement failed - ${error.message}`);

      // Update loan status to reflect failure (keep as approved for retry)
      loan.validationDetails.validatorNotes = `Disbursement failed: ${error.message}`;
      await loan.save();

      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Process a repayment from PSP
   * Note: The PSP calls the smart contract directly. This method is called
   * after we detect the repayment event to update our records.
   * @param {number} loanId - The loan ID
   * @param {string} txHash - Transaction hash of the repayment
   */
  async processRepaymentEvent(loanId, txHash, blockNumber) {
    logger.info(`Payment Agent: Processing repayment event for loan ${loanId}`);

    try {
      const loan = await Loan.findOne({ loanId });
      if (!loan) {
        logger.warn(`Payment Agent: Loan ${loanId} not found for repayment`);
        return { success: false, error: 'Loan not found' };
      }

      const pool = await Pool.findById(loan.poolId);
      if (!pool) {
        throw new Error('Pool not found');
      }

      // Get repayment details from blockchain
      const poolContract = blockchainConfig.getPoolContract(pool.contractAddress);
      const loanDetails = await poolContract.getLoan(loanId);

      // Update loan record
      loan.status = LOAN_STATUS.REPAID;
      loan.repaidAt = new Date(Number(loanDetails.repaidAt) * 1000);
      loan.principalRepaid = Number(loanDetails.principalRepaid);
      loan.yieldPaid = Number(loanDetails.yieldPaid);
      loan.repaymentTxHash = txHash;
      loan.daysOutstanding = Math.ceil(
        (loan.repaidAt - loan.disbursedAt) / (1000 * 60 * 60 * 24)
      );
      await loan.save();

      // Mark order as completed
      mockOrderBook.markAsCompleted(loan.orderReference);

      // Create ledger entries for principal and yield
      const currentBalance = pool.availableLiquidity + loan.principalRepaid + loan.yieldPaid;

      await LedgerEntry.create({
        poolId: pool._id,
        loanId: loan._id,
        type: LEDGER_TYPE.REPAYMENT_PRINCIPAL,
        amount: loan.principalRepaid,
        poolBalance: pool.availableLiquidity + loan.principalRepaid,
        txHash,
        blockNumber,
        description: `Loan ${loan.loanId} principal repaid`
      });

      await LedgerEntry.create({
        poolId: pool._id,
        loanId: loan._id,
        type: LEDGER_TYPE.REPAYMENT_YIELD,
        amount: loan.yieldPaid,
        poolBalance: currentBalance,
        txHash,
        blockNumber,
        description: `Loan ${loan.loanId} yield payment`
      });

      // Update pool stats
      pool.totalLoaned -= loan.amount;
      pool.availableLiquidity += loan.principalRepaid + loan.yieldPaid;
      pool.totalYieldEarned += loan.yieldPaid;
      pool.activeLoansCount -= 1;
      await pool.save();

      logger.info(`Payment Agent: Repayment processed for loan ${loan.loanId}`);

      return {
        success: true,
        loan,
        principalRepaid: loan.principalRepaid,
        yieldPaid: loan.yieldPaid
      };

    } catch (error) {
      logger.error(`Payment Agent: Repayment processing failed - ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Execute a manual repayment (for testing/admin purposes)
   * In production, PSP would call the contract directly
   */
  async executeRepayment(loanId, payerAddress) {
    logger.info(`Payment Agent: Executing manual repayment for loan ${loanId}`);

    try {
      const loan = await Loan.findOne({ loanId });
      if (!loan) {
        throw new Error('Loan not found');
      }

      if (loan.status !== LOAN_STATUS.DISBURSED) {
        throw new Error('Loan is not in disbursed status');
      }

      const pool = await Pool.findById(loan.poolId);
      const poolContract = blockchainConfig.getPoolContract(pool.contractAddress);
      const stablecoin = blockchainConfig.getTokenContract(pool.stablecoin);

      // Get total due
      const totalDue = await poolContract.getTotalDue(loanId);
      logger.info(`Payment Agent: Total due for loan ${loanId}: ${totalDue.toString()}`);

      // Check allowance and approve if needed
      const signer = blockchainConfig.getSigner();
      const allowance = await stablecoin.allowance(signer.address, pool.contractAddress);

      if (allowance < totalDue) {
        logger.info('Payment Agent: Approving token transfer');
        const approveTx = await stablecoin.approve(pool.contractAddress, totalDue);
        await approveTx.wait();
      }

      // Execute repayment
      const tx = await poolContract.repayLoan(loanId);
      const receipt = await tx.wait();

      logger.info(`Payment Agent: Repayment transaction confirmed - ${tx.hash}`);

      // Process the repayment event (update our records)
      return await this.processRepaymentEvent(loanId, tx.hash, receipt.blockNumber);

    } catch (error) {
      logger.error(`Payment Agent: Manual repayment failed - ${error.message}`);
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get current yield due for a loan
   */
  async getYieldDue(loanId) {
    const loan = await Loan.findOne({ loanId });
    if (!loan) {
      throw new Error('Loan not found');
    }

    const pool = await Pool.findById(loan.poolId);
    const poolContract = blockchainConfig.getPoolContract(pool.contractAddress);

    const yieldDue = await poolContract.calculateYieldDue(loanId);
    const totalDue = await poolContract.getTotalDue(loanId);

    return {
      principal: loan.amount,
      yieldDue: Number(yieldDue),
      totalDue: Number(totalDue),
      daysOutstanding: Math.ceil(
        (Date.now() - loan.disbursedAt.getTime()) / (1000 * 60 * 60 * 24)
      )
    };
  }
}

module.exports = new PaymentAgent();
