const poolService = require('../services/pool.service');
const logger = require('../utils/logger');

const poolController = {
  /**
   * Deploy a new pool
   * POST /api/pools
   */
  async deployPool(req, res, next) {
    try {
      const { name, pspId, creditLimit, yieldBps, gracePeriodDays } = req.body;

      const result = await poolService.deployPool({
        name,
        pspId,
        creditLimit,
        yieldBps: yieldBps || 5, // Default 5 bps
        gracePeriodDays: gracePeriodDays || 30
      });

      res.status(201).json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get all pools
   * GET /api/pools
   */
  async getPools(req, res, next) {
    try {
      const { status, pspId, owner } = req.query;
      const pools = await poolService.getPools({ status, pspId, owner });

      res.json({
        success: true,
        data: pools
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get pool by ID or address
   * GET /api/pools/:id
   */
  async getPool(req, res, next) {
    try {
      const pool = await poolService.getPool(req.params.id);

      res.json({
        success: true,
        data: pool
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get pool statistics
   * GET /api/pools/:id/stats
   */
  async getPoolStats(req, res, next) {
    try {
      const stats = await poolService.getPoolStats(req.params.id);

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Deposit liquidity
   * POST /api/pools/:id/deposit
   */
  async depositLiquidity(req, res, next) {
    try {
      const { amount } = req.body;
      const result = await poolService.depositLiquidity(req.params.id, amount);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Withdraw liquidity
   * POST /api/pools/:id/withdraw
   */
  async withdrawLiquidity(req, res, next) {
    try {
      const { amount } = req.body;
      const result = await poolService.withdrawLiquidity(req.params.id, amount);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Initiate shutdown
   * POST /api/pools/:id/shutdown
   */
  async initiateShutdown(req, res, next) {
    try {
      const result = await poolService.initiateShutdown(req.params.id);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Finalize shutdown
   * POST /api/pools/:id/finalize
   */
  async finalizeShutdown(req, res, next) {
    try {
      const result = await poolService.finalizeShutdown(req.params.id);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get pool ledger
   * GET /api/pools/:id/ledger
   */
  async getLedger(req, res, next) {
    try {
      const { limit, offset, type } = req.query;
      const ledger = await poolService.getLedger(req.params.id, {
        limit: parseInt(limit) || 50,
        offset: parseInt(offset) || 0,
        type
      });

      res.json({
        success: true,
        data: ledger
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = poolController;
