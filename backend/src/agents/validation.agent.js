const { Pool, Loan, PSP } = require('../models');
const mockOrderBook = require('../mock/orderBook');
const { blockchainConfig } = require('../config/blockchain');
const { LOAN_STATUS, PSP_STATUS } = require('../config/constants');
const logger = require('../utils/logger');

/**
 * Validation Agent
 * Responsible for validating loan requests against the PSP's order book
 * and checking credit availability
 */
class ValidationAgent {
  /**
   * Validate a loan request
   * @param {Object} request - Loan request details
   * @param {string} request.poolAddress - Address of the pool
   * @param {string} request.pspWallet - PSP wallet address
   * @param {string} request.orderReference - Order ID from PSP's order book
   * @param {number} request.amount - Requested loan amount
   * @returns {Object} Validation result
   */
  async validateLoanRequest(request) {
    const { poolAddress, pspWallet, orderReference, amount } = request;
    logger.info(`Validation Agent: Processing loan request for order ${orderReference}`);

    try {
      // Step 1: Verify PSP exists and is active
      const psp = await PSP.findOne({ walletAddress: pspWallet.toLowerCase() });
      if (!psp) {
        return this._reject('PSP not registered');
      }
      if (psp.status !== PSP_STATUS.ACTIVE) {
        return this._reject('PSP is suspended');
      }

      // Step 2: Verify pool exists and is active
      const pool = await Pool.findOne({ contractAddress: poolAddress.toLowerCase() });
      if (!pool) {
        return this._reject('Pool not found');
      }
      if (pool.status !== 'active') {
        return this._reject('Pool is not active');
      }

      // Step 3: Verify PSP is assigned to this pool
      if (pool.pspWallet.toLowerCase() !== pspWallet.toLowerCase()) {
        return this._reject('PSP not assigned to this pool');
      }

      // Step 4: Check for duplicate loan request
      const existingLoan = await Loan.findOne({
        orderReference,
        status: { $nin: [LOAN_STATUS.REJECTED, LOAN_STATUS.REPAID] }
      });
      if (existingLoan) {
        return this._reject('Loan request already exists for this order');
      }

      // Step 5: Validate against order book
      const orderValidation = await this._validateOrderBook(orderReference, amount);
      if (!orderValidation.valid) {
        return this._reject(orderValidation.reason, orderValidation.order);
      }

      // Step 6: Check pool has sufficient credit available
      const availableCredit = pool.creditLimit - pool.totalLoaned;
      if (amount > availableCredit) {
        return this._reject(`Insufficient credit. Available: ${availableCredit}, Requested: ${amount}`);
      }

      // Step 7: Check pool has sufficient liquidity
      const poolContract = blockchainConfig.getPoolContract(poolAddress);
      let onChainLiquidity;
      try {
        onChainLiquidity = await poolContract.getAvailableLiquidity();
      } catch (error) {
        logger.warn(`Could not fetch on-chain liquidity: ${error.message}`);
        onChainLiquidity = BigInt(pool.availableLiquidity);
      }

      if (BigInt(amount) > onChainLiquidity) {
        return this._reject(`Insufficient liquidity. Available: ${onChainLiquidity.toString()}, Requested: ${amount}`);
      }

      // All validations passed
      logger.info(`Validation Agent: Loan request approved for order ${orderReference}`);
      return {
        valid: true,
        reason: null,
        orderDetails: orderValidation.order,
        pool: {
          id: pool._id,
          contractAddress: pool.contractAddress,
          yieldBps: pool.yieldBps
        },
        psp: {
          id: psp._id,
          name: psp.name
        }
      };

    } catch (error) {
      logger.error(`Validation Agent error: ${error.message}`);
      return this._reject(`Validation error: ${error.message}`);
    }
  }

  /**
   * Validate order against order book (mock or real)
   */
  async _validateOrderBook(orderReference, amount) {
    // Use mock order book for now
    // In production, this would call the PSP's API
    if (process.env.MOCK_ORDER_BOOK_ENABLED === 'true') {
      return mockOrderBook.validateOrder(orderReference, amount);
    }

    // Future: Call real PSP order book API
    // const response = await axios.get(`${psp.orderBookApiUrl}/orders/${orderReference}`, {
    //   headers: { 'Authorization': `Bearer ${psp.apiKey}` }
    // });
    // return this._validateRealOrder(response.data, amount);

    return mockOrderBook.validateOrder(orderReference, amount);
  }

  /**
   * Create rejection result
   */
  _reject(reason, orderDetails = null) {
    logger.warn(`Validation Agent: Rejected - ${reason}`);
    return {
      valid: false,
      reason,
      orderDetails
    };
  }

  /**
   * Pre-check if a loan request would likely be valid
   * (lighter weight check for UI feedback)
   */
  async preCheck(poolAddress, amount) {
    try {
      const pool = await Pool.findOne({ contractAddress: poolAddress.toLowerCase() });
      if (!pool || pool.status !== 'active') {
        return { eligible: false, reason: 'Pool not available' };
      }

      const availableCredit = pool.creditLimit - pool.totalLoaned;
      if (amount > availableCredit) {
        return { eligible: false, reason: 'Exceeds available credit', availableCredit };
      }

      if (amount > pool.availableLiquidity) {
        return { eligible: false, reason: 'Insufficient liquidity', availableLiquidity: pool.availableLiquidity };
      }

      return {
        eligible: true,
        availableCredit,
        availableLiquidity: pool.availableLiquidity
      };
    } catch (error) {
      return { eligible: false, reason: error.message };
    }
  }
}

module.exports = new ValidationAgent();
