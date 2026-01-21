const { Pool, Loan, LedgerEntry } = require('../models');
const { blockchainConfig } = require('../config/blockchain');
const { LOAN_STATUS, POOL_STATUS, LEDGER_TYPE } = require('../config/constants');
const { fromUSDCUnits } = require('../utils/helpers');
const logger = require('../utils/logger');

/**
 * Reconciliation Agent
 * Responsible for syncing blockchain state with database,
 * calculating yields, and generating reports
 */
class ReconciliationAgent {
  /**
   * Sync a pool's state from blockchain to database
   * @param {string} poolAddress - Pool contract address
   */
  async syncPoolState(poolAddress) {
    logger.info(`Reconciliation Agent: Syncing pool ${poolAddress}`);

    try {
      const pool = await Pool.findOne({ contractAddress: poolAddress.toLowerCase() });
      if (!pool) {
        logger.warn(`Pool ${poolAddress} not found in database`);
        return null;
      }

      const poolContract = blockchainConfig.getPoolContract(poolAddress);

      // Fetch on-chain stats
      const stats = await poolContract.getPoolStats();
      const config = await poolContract.getPoolConfig();

      // Update pool record
      pool.totalDeposited = Number(stats.totalDeposited);
      pool.totalLoaned = Number(stats.totalLoaned);
      pool.availableLiquidity = Number(stats.availableLiquidity);
      pool.totalYieldEarned = Number(stats.totalYieldEarned);
      pool.activeLoansCount = Number(stats.activeLoansCount);

      // Update shutdown status
      if (stats.isShutdownInitiated && pool.status === POOL_STATUS.ACTIVE) {
        pool.status = POOL_STATUS.SHUTDOWN_PENDING;
        pool.shutdownInitiatedAt = new Date(Number(stats.shutdownTimestamp) * 1000);
      }

      // Get current block for sync tracking
      const currentBlock = await blockchainConfig.getProvider().getBlockNumber();
      pool.lastSyncedBlock = currentBlock;
      pool.lastSyncedAt = new Date();

      await pool.save();

      logger.info(`Reconciliation Agent: Pool ${poolAddress} synced successfully`);

      return {
        poolId: pool._id,
        totalDeposited: fromUSDCUnits(pool.totalDeposited),
        totalLoaned: fromUSDCUnits(pool.totalLoaned),
        availableLiquidity: fromUSDCUnits(pool.availableLiquidity),
        totalYieldEarned: fromUSDCUnits(pool.totalYieldEarned),
        activeLoansCount: pool.activeLoansCount
      };

    } catch (error) {
      logger.error(`Reconciliation Agent: Sync failed for ${poolAddress} - ${error.message}`);
      throw error;
    }
  }

  /**
   * Sync all active pools
   */
  async syncAllPools() {
    logger.info('Reconciliation Agent: Starting full pool sync');

    const pools = await Pool.find({ status: { $ne: POOL_STATUS.FINALIZED } });
    const results = [];

    for (const pool of pools) {
      try {
        const result = await this.syncPoolState(pool.contractAddress);
        results.push({ pool: pool.contractAddress, success: true, result });
      } catch (error) {
        results.push({ pool: pool.contractAddress, success: false, error: error.message });
      }
    }

    logger.info(`Reconciliation Agent: Synced ${results.filter(r => r.success).length}/${pools.length} pools`);
    return results;
  }

  /**
   * Calculate and update accrued yield for active loans
   */
  async calculateDailyYield() {
    logger.info('Reconciliation Agent: Calculating daily yield for active loans');

    const activeLoans = await Loan.find({ status: LOAN_STATUS.DISBURSED });
    const updates = [];

    for (const loan of activeLoans) {
      const days = Math.max(1, Math.ceil(
        (Date.now() - loan.disbursedAt.getTime()) / (1000 * 60 * 60 * 24)
      ));
      const accruedYield = (loan.amount * loan.yieldBps * days) / 10000;

      loan.daysOutstanding = days;
      await loan.save();

      updates.push({
        loanId: loan.loanId,
        daysOutstanding: days,
        accruedYield: fromUSDCUnits(accruedYield),
        totalDue: fromUSDCUnits(loan.amount + accruedYield)
      });
    }

    logger.info(`Reconciliation Agent: Updated yield for ${updates.length} loans`);
    return updates;
  }

  /**
   * Generate pool report
   * @param {ObjectId} poolId - Pool database ID
   */
  async generatePoolReport(poolId) {
    const pool = await Pool.findById(poolId).populate('pspId');
    if (!pool) {
      throw new Error('Pool not found');
    }

    // Get all loans for this pool
    const loans = await Loan.find({ poolId });
    const activeLoans = loans.filter(l => l.status === LOAN_STATUS.DISBURSED);
    const repaidLoans = loans.filter(l => l.status === LOAN_STATUS.REPAID);

    // Get ledger entries
    const ledgerEntries = await LedgerEntry.find({ poolId })
      .sort({ createdAt: -1 })
      .limit(100);

    // Calculate metrics
    const totalDisbursed = loans.reduce((sum, l) =>
      [LOAN_STATUS.DISBURSED, LOAN_STATUS.REPAID].includes(l.status)
        ? sum + l.amount : sum, 0);

    const totalYieldCollected = repaidLoans.reduce((sum, l) => sum + l.yieldPaid, 0);

    const avgLoanDuration = repaidLoans.length > 0
      ? repaidLoans.reduce((sum, l) => sum + l.daysOutstanding, 0) / repaidLoans.length
      : 0;

    // Calculate current outstanding yield
    let currentOutstandingYield = 0;
    for (const loan of activeLoans) {
      const days = Math.max(1, Math.ceil(
        (Date.now() - loan.disbursedAt.getTime()) / (1000 * 60 * 60 * 24)
      ));
      currentOutstandingYield += (loan.amount * loan.yieldBps * days) / 10000;
    }

    return {
      pool: {
        id: pool._id,
        contractAddress: pool.contractAddress,
        name: pool.name,
        psp: pool.pspId?.name || 'Unknown',
        status: pool.status,
        createdAt: pool.createdAt
      },
      configuration: {
        creditLimit: fromUSDCUnits(pool.creditLimit),
        yieldBps: pool.yieldBps,
        yieldAnnualized: (pool.yieldBps * 365 / 100).toFixed(2) + '%',
        gracePeriodDays: pool.gracePeriodDays
      },
      balances: {
        totalDeposited: fromUSDCUnits(pool.totalDeposited),
        totalLoaned: fromUSDCUnits(pool.totalLoaned),
        availableLiquidity: fromUSDCUnits(pool.availableLiquidity),
        availableCredit: fromUSDCUnits(pool.creditLimit - pool.totalLoaned),
        utilizationRate: pool.creditLimit > 0
          ? ((pool.totalLoaned / pool.creditLimit) * 100).toFixed(2) + '%'
          : '0%'
      },
      loanMetrics: {
        totalLoans: loans.length,
        activeLoans: activeLoans.length,
        repaidLoans: repaidLoans.length,
        totalDisbursed: fromUSDCUnits(totalDisbursed),
        totalYieldCollected: fromUSDCUnits(totalYieldCollected),
        outstandingPrincipal: fromUSDCUnits(pool.totalLoaned),
        outstandingYield: fromUSDCUnits(currentOutstandingYield),
        avgLoanDuration: avgLoanDuration.toFixed(1) + ' days'
      },
      recentActivity: ledgerEntries.slice(0, 10).map(entry => ({
        type: entry.type,
        amount: fromUSDCUnits(Math.abs(entry.amount)),
        date: entry.createdAt,
        txHash: entry.txHash
      })),
      lastSynced: pool.lastSyncedAt
    };
  }

  /**
   * Check pools approaching grace period end
   */
  async checkGracePeriods() {
    logger.info('Reconciliation Agent: Checking grace periods');

    const shutdownPools = await Pool.find({ status: POOL_STATUS.SHUTDOWN_PENDING });
    const alerts = [];

    for (const pool of shutdownPools) {
      if (!pool.shutdownInitiatedAt) continue;

      const gracePeriodEnd = new Date(
        pool.shutdownInitiatedAt.getTime() + (pool.gracePeriodDays * 24 * 60 * 60 * 1000)
      );
      const daysRemaining = Math.ceil((gracePeriodEnd - Date.now()) / (1000 * 60 * 60 * 24));

      if (daysRemaining <= 0 && pool.activeLoansCount === 0) {
        alerts.push({
          poolId: pool._id,
          poolAddress: pool.contractAddress,
          type: 'READY_TO_FINALIZE',
          message: 'Pool is ready for finalization'
        });
      } else if (daysRemaining <= 7) {
        alerts.push({
          poolId: pool._id,
          poolAddress: pool.contractAddress,
          type: 'GRACE_PERIOD_ENDING',
          daysRemaining,
          activeLoans: pool.activeLoansCount,
          message: `Grace period ends in ${daysRemaining} days with ${pool.activeLoansCount} active loans`
        });
      }
    }

    if (alerts.length > 0) {
      logger.warn(`Reconciliation Agent: ${alerts.length} pool alerts generated`);
    }

    return alerts;
  }

  /**
   * Reconcile ledger for a pool (verify consistency)
   */
  async reconcileLedger(poolId) {
    const pool = await Pool.findById(poolId);
    if (!pool) {
      throw new Error('Pool not found');
    }

    const entries = await LedgerEntry.find({ poolId }).sort({ createdAt: 1 });

    let calculatedBalance = 0;
    const discrepancies = [];

    for (const entry of entries) {
      calculatedBalance += entry.amount;

      // Check if recorded balance matches calculated
      if (Math.abs(calculatedBalance - entry.poolBalance) > 1) { // Allow 1 unit tolerance
        discrepancies.push({
          entryId: entry._id,
          date: entry.createdAt,
          type: entry.type,
          expected: calculatedBalance,
          recorded: entry.poolBalance,
          difference: calculatedBalance - entry.poolBalance
        });
      }
    }

    // Compare final balance with pool's recorded liquidity
    const liquidityMatch = Math.abs(calculatedBalance - pool.availableLiquidity) <= 1;

    return {
      poolId,
      entriesChecked: entries.length,
      calculatedBalance: fromUSDCUnits(calculatedBalance),
      recordedLiquidity: fromUSDCUnits(pool.availableLiquidity),
      isConsistent: discrepancies.length === 0 && liquidityMatch,
      discrepancies
    };
  }

  /**
   * Get dashboard overview statistics
   */
  async getDashboardOverview() {
    const pools = await Pool.find();
    const loans = await Loan.find();

    const activePools = pools.filter(p => p.status === POOL_STATUS.ACTIVE);
    const activeLoans = loans.filter(l => l.status === LOAN_STATUS.DISBURSED);

    const totalDeposited = pools.reduce((sum, p) => sum + p.totalDeposited, 0);
    const totalLoaned = pools.reduce((sum, p) => sum + p.totalLoaned, 0);
    const totalYield = pools.reduce((sum, p) => sum + p.totalYieldEarned, 0);

    return {
      pools: {
        total: pools.length,
        active: activePools.length,
        shutdownPending: pools.filter(p => p.status === POOL_STATUS.SHUTDOWN_PENDING).length,
        finalized: pools.filter(p => p.status === POOL_STATUS.FINALIZED).length
      },
      loans: {
        total: loans.length,
        active: activeLoans.length,
        repaid: loans.filter(l => l.status === LOAN_STATUS.REPAID).length,
        rejected: loans.filter(l => l.status === LOAN_STATUS.REJECTED).length
      },
      financials: {
        totalDeposited: fromUSDCUnits(totalDeposited),
        totalLoaned: fromUSDCUnits(totalLoaned),
        totalAvailable: fromUSDCUnits(totalDeposited - totalLoaned),
        totalYieldEarned: fromUSDCUnits(totalYield),
        utilizationRate: totalDeposited > 0
          ? ((totalLoaned / totalDeposited) * 100).toFixed(2) + '%'
          : '0%'
      }
    };
  }
}

module.exports = new ReconciliationAgent();
