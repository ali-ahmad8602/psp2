const { Pool, PSP, LedgerEntry } = require('../models');
const { blockchainConfig } = require('../config/blockchain');
const { POOL_STATUS, LEDGER_TYPE } = require('../config/constants');
const { toUSDCUnits, fromUSDCUnits } = require('../utils/helpers');
const reconciliationAgent = require('../agents/reconciliation.agent');
const logger = require('../utils/logger');

class PoolService {
  /**
   * Deploy a new prefunding pool
   */
  async deployPool(data) {
    const { name, pspId, creditLimit, yieldBps, gracePeriodDays } = data;

    // Get PSP
    const psp = await PSP.findById(pspId);
    if (!psp) {
      throw new Error('PSP not found');
    }

    const factory = blockchainConfig.getFactory();
    if (!factory) {
      throw new Error('Factory contract not configured');
    }

    const creditLimitUnits = toUSDCUnits(creditLimit);

    logger.info(`Deploying pool for PSP ${psp.name} with credit limit ${creditLimit}`);

    // Deploy pool via factory
    const tx = await factory.deployPool(
      creditLimitUnits,
      yieldBps,
      gracePeriodDays,
      psp.walletAddress,
      process.env.MOCK_USDC_ADDRESS
    );

    const receipt = await tx.wait();

    // Parse the PoolDeployed event
    const event = receipt.logs.find(log => {
      try {
        const parsed = factory.interface.parseLog(log);
        return parsed?.name === 'PoolDeployed';
      } catch {
        return false;
      }
    });

    if (!event) {
      throw new Error('Pool deployment event not found');
    }

    const parsed = factory.interface.parseLog(event);
    const poolAddress = parsed.args.poolAddress;

    // Create pool record in database
    const pool = await Pool.create({
      contractAddress: poolAddress.toLowerCase(),
      name,
      pspId: psp._id,
      owner: blockchainConfig.getSigner().address.toLowerCase(),
      creditLimit: Number(creditLimitUnits),
      yieldBps,
      gracePeriodDays,
      pspWallet: psp.walletAddress.toLowerCase(),
      stablecoin: process.env.MOCK_USDC_ADDRESS.toLowerCase(),
      deployTxHash: tx.hash
    });

    logger.info(`Pool deployed at ${poolAddress}`);

    return {
      pool,
      txHash: tx.hash,
      contractAddress: poolAddress
    };
  }

  /**
   * Get all pools (optionally filtered)
   */
  async getPools(filters = {}) {
    const query = {};

    if (filters.status) {
      query.status = filters.status;
    }
    if (filters.pspId) {
      query.pspId = filters.pspId;
    }
    if (filters.owner) {
      query.owner = filters.owner.toLowerCase();
    }

    const pools = await Pool.find(query)
      .populate('pspId', 'name walletAddress')
      .sort({ createdAt: -1 });

    return pools.map(pool => ({
      id: pool._id,
      contractAddress: pool.contractAddress,
      name: pool.name,
      psp: pool.pspId,
      status: pool.status,
      creditLimit: fromUSDCUnits(pool.creditLimit),
      availableCredit: fromUSDCUnits(pool.creditLimit - pool.totalLoaned),
      totalDeposited: fromUSDCUnits(pool.totalDeposited),
      totalLoaned: fromUSDCUnits(pool.totalLoaned),
      availableLiquidity: fromUSDCUnits(pool.availableLiquidity),
      totalYieldEarned: fromUSDCUnits(pool.totalYieldEarned),
      activeLoansCount: pool.activeLoansCount,
      yieldBps: pool.yieldBps,
      gracePeriodDays: pool.gracePeriodDays,
      createdAt: pool.createdAt
    }));
  }

  /**
   * Get pool by ID or address
   */
  async getPool(identifier) {
    let pool;

    if (identifier.startsWith('0x')) {
      pool = await Pool.findOne({ contractAddress: identifier.toLowerCase() })
        .populate('pspId');
    } else {
      pool = await Pool.findById(identifier).populate('pspId');
    }

    if (!pool) {
      throw new Error('Pool not found');
    }

    return pool;
  }

  /**
   * Get pool statistics and report
   */
  async getPoolStats(poolId) {
    return reconciliationAgent.generatePoolReport(poolId);
  }

  /**
   * Deposit liquidity into pool
   */
  async depositLiquidity(poolId, amount) {
    const pool = await Pool.findById(poolId);
    if (!pool) {
      throw new Error('Pool not found');
    }

    const poolContract = blockchainConfig.getPoolContract(pool.contractAddress);
    const stablecoin = blockchainConfig.getTokenContract(pool.stablecoin);
    const amountUnits = toUSDCUnits(amount);

    // Approve token transfer
    const approveTx = await stablecoin.approve(pool.contractAddress, amountUnits);
    await approveTx.wait();

    // Deposit
    const tx = await poolContract.depositLiquidity(amountUnits);
    const receipt = await tx.wait();

    // Create ledger entry
    await LedgerEntry.create({
      poolId: pool._id,
      type: LEDGER_TYPE.DEPOSIT,
      amount: Number(amountUnits),
      poolBalance: pool.availableLiquidity + Number(amountUnits),
      txHash: tx.hash,
      blockNumber: receipt.blockNumber,
      description: `Deposited ${amount} USDC`,
      initiatedBy: blockchainConfig.getSigner().address
    });

    // Update pool
    pool.totalDeposited += Number(amountUnits);
    pool.availableLiquidity += Number(amountUnits);
    await pool.save();

    logger.info(`Deposited ${amount} USDC to pool ${pool.contractAddress}`);

    return {
      txHash: tx.hash,
      amount,
      newBalance: fromUSDCUnits(pool.availableLiquidity)
    };
  }

  /**
   * Withdraw liquidity from pool
   */
  async withdrawLiquidity(poolId, amount) {
    const pool = await Pool.findById(poolId);
    if (!pool) {
      throw new Error('Pool not found');
    }

    const amountUnits = toUSDCUnits(amount);

    if (Number(amountUnits) > pool.availableLiquidity) {
      throw new Error('Insufficient available liquidity');
    }

    const poolContract = blockchainConfig.getPoolContract(pool.contractAddress);

    const tx = await poolContract.withdrawLiquidity(amountUnits);
    const receipt = await tx.wait();

    // Create ledger entry
    await LedgerEntry.create({
      poolId: pool._id,
      type: LEDGER_TYPE.WITHDRAWAL,
      amount: -Number(amountUnits),
      poolBalance: pool.availableLiquidity - Number(amountUnits),
      txHash: tx.hash,
      blockNumber: receipt.blockNumber,
      description: `Withdrew ${amount} USDC`,
      initiatedBy: blockchainConfig.getSigner().address
    });

    // Update pool
    pool.totalDeposited -= Number(amountUnits);
    pool.availableLiquidity -= Number(amountUnits);
    await pool.save();

    logger.info(`Withdrew ${amount} USDC from pool ${pool.contractAddress}`);

    return {
      txHash: tx.hash,
      amount,
      remainingBalance: fromUSDCUnits(pool.availableLiquidity)
    };
  }

  /**
   * Initiate pool shutdown
   */
  async initiateShutdown(poolId) {
    const pool = await Pool.findById(poolId);
    if (!pool) {
      throw new Error('Pool not found');
    }

    if (pool.status !== POOL_STATUS.ACTIVE) {
      throw new Error('Pool is not active');
    }

    const poolContract = blockchainConfig.getPoolContract(pool.contractAddress);

    const tx = await poolContract.initiateShutdown();
    await tx.wait();

    pool.status = POOL_STATUS.SHUTDOWN_PENDING;
    pool.shutdownInitiatedAt = new Date();
    await pool.save();

    logger.info(`Shutdown initiated for pool ${pool.contractAddress}`);

    return {
      txHash: tx.hash,
      gracePeriodEnds: new Date(Date.now() + pool.gracePeriodDays * 24 * 60 * 60 * 1000)
    };
  }

  /**
   * Finalize pool shutdown
   */
  async finalizeShutdown(poolId) {
    const pool = await Pool.findById(poolId);
    if (!pool) {
      throw new Error('Pool not found');
    }

    if (pool.status !== POOL_STATUS.SHUTDOWN_PENDING) {
      throw new Error('Pool shutdown not initiated');
    }

    if (pool.activeLoansCount > 0) {
      throw new Error('Pool has active loans');
    }

    const poolContract = blockchainConfig.getPoolContract(pool.contractAddress);

    const tx = await poolContract.finalizeShutdown();
    await tx.wait();

    pool.status = POOL_STATUS.FINALIZED;
    pool.shutdownFinalizedAt = new Date();
    await pool.save();

    logger.info(`Pool ${pool.contractAddress} finalized`);

    return {
      txHash: tx.hash,
      totalYieldEarned: fromUSDCUnits(pool.totalYieldEarned)
    };
  }

  /**
   * Get pool ledger entries
   */
  async getLedger(poolId, options = {}) {
    const { limit = 50, offset = 0, type } = options;

    const query = { poolId };
    if (type) {
      query.type = type;
    }

    const entries = await LedgerEntry.find(query)
      .sort({ createdAt: -1 })
      .skip(offset)
      .limit(limit)
      .populate('loanId', 'loanId amount');

    const total = await LedgerEntry.countDocuments(query);

    return {
      entries: entries.map(e => ({
        id: e._id,
        type: e.type,
        amount: fromUSDCUnits(Math.abs(e.amount)),
        isInflow: e.amount > 0,
        poolBalance: fromUSDCUnits(e.poolBalance),
        txHash: e.txHash,
        loanId: e.loanId?.loanId,
        description: e.description,
        createdAt: e.createdAt
      })),
      total,
      hasMore: offset + entries.length < total
    };
  }
}

module.exports = new PoolService();
