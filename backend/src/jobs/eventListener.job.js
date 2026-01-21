const { Pool } = require('../models');
const { blockchainConfig, POOL_ABI } = require('../config/blockchain');
const paymentAgent = require('../agents/payment.agent');
const reconciliationAgent = require('../agents/reconciliation.agent');
const { POOL_STATUS } = require('../config/constants');
const logger = require('../utils/logger');

/**
 * Event Listener Job
 * Listens to smart contract events and processes them
 */
class EventListenerJob {
  constructor() {
    this.listeners = new Map();
    this.isRunning = false;
  }

  /**
   * Start listening to events for all active pools
   */
  async start() {
    if (this.isRunning) {
      logger.warn('Event listener already running');
      return;
    }

    this.isRunning = true;
    logger.info('Starting event listener job');

    try {
      // Get all active pools
      const pools = await Pool.find({ status: { $ne: POOL_STATUS.FINALIZED } });

      for (const pool of pools) {
        await this.subscribeToPool(pool.contractAddress);
      }

      logger.info(`Event listener started for ${pools.length} pools`);
    } catch (error) {
      logger.error(`Event listener start failed: ${error.message}`);
      this.isRunning = false;
    }
  }

  /**
   * Subscribe to events for a specific pool
   */
  async subscribeToPool(poolAddress) {
    if (this.listeners.has(poolAddress)) {
      return; // Already listening
    }

    try {
      const provider = blockchainConfig.getProvider();
      const poolContract = blockchainConfig.getPoolContract(poolAddress);

      // LoanDisbursed event
      poolContract.on('LoanDisbursed', async (loanId, amount, pspWallet, timestamp, event) => {
        logger.info(`Event: LoanDisbursed - Loan ${loanId} for ${amount} to ${pspWallet}`);
        // Note: Our backend already handles this during disbursement
        // This is a fallback for any external disbursements
      });

      // LoanRepaid event
      poolContract.on('LoanRepaid', async (loanId, principal, yieldAmount, timestamp, event) => {
        logger.info(`Event: LoanRepaid - Loan ${loanId}, Principal: ${principal}, Yield: ${yieldAmount}`);
        try {
          await paymentAgent.processRepaymentEvent(
            Number(loanId),
            event.log.transactionHash,
            event.log.blockNumber
          );
        } catch (error) {
          logger.error(`Failed to process repayment event: ${error.message}`);
        }
      });

      // LiquidityDeposited event
      poolContract.on('LiquidityDeposited', async (depositor, amount, newTotal, event) => {
        logger.info(`Event: LiquidityDeposited - ${amount} by ${depositor}, Total: ${newTotal}`);
        await reconciliationAgent.syncPoolState(poolAddress);
      });

      // LiquidityWithdrawn event
      poolContract.on('LiquidityWithdrawn', async (depositor, amount, remaining, event) => {
        logger.info(`Event: LiquidityWithdrawn - ${amount} by ${depositor}, Remaining: ${remaining}`);
        await reconciliationAgent.syncPoolState(poolAddress);
      });

      // ShutdownInitiated event
      poolContract.on('ShutdownInitiated', async (timestamp, gracePeriodEnd, event) => {
        logger.info(`Event: ShutdownInitiated - Grace period ends: ${new Date(Number(gracePeriodEnd) * 1000)}`);
        await reconciliationAgent.syncPoolState(poolAddress);
      });

      // PoolFinalized event
      poolContract.on('PoolFinalized', async (totalYieldEarned, timestamp, event) => {
        logger.info(`Event: PoolFinalized - Total yield earned: ${totalYieldEarned}`);
        await reconciliationAgent.syncPoolState(poolAddress);
      });

      this.listeners.set(poolAddress, poolContract);
      logger.info(`Subscribed to events for pool ${poolAddress}`);

    } catch (error) {
      logger.error(`Failed to subscribe to pool ${poolAddress}: ${error.message}`);
    }
  }

  /**
   * Unsubscribe from a pool's events
   */
  async unsubscribeFromPool(poolAddress) {
    const contract = this.listeners.get(poolAddress);
    if (contract) {
      contract.removeAllListeners();
      this.listeners.delete(poolAddress);
      logger.info(`Unsubscribed from pool ${poolAddress}`);
    }
  }

  /**
   * Stop all event listeners
   */
  async stop() {
    logger.info('Stopping event listener job');

    for (const [address, contract] of this.listeners) {
      contract.removeAllListeners();
    }

    this.listeners.clear();
    this.isRunning = false;
    logger.info('Event listener stopped');
  }

  /**
   * Get listener status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      activeListeners: this.listeners.size,
      pools: Array.from(this.listeners.keys())
    };
  }
}

module.exports = new EventListenerJob();
