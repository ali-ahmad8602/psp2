const reconciliationAgent = require('../agents/reconciliation.agent');
const mockOrderBook = require('../mock/orderBook');
const logger = require('../utils/logger');

const dashboardController = {
  /**
   * Get platform overview
   * GET /api/dashboard/overview
   */
  async getOverview(req, res, next) {
    try {
      const overview = await reconciliationAgent.getDashboardOverview();

      res.json({
        success: true,
        data: overview
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get pool dashboard
   * GET /api/dashboard/pool/:id
   */
  async getPoolDashboard(req, res, next) {
    try {
      const report = await reconciliationAgent.generatePoolReport(req.params.id);

      res.json({
        success: true,
        data: report
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Sync all pools
   * POST /api/dashboard/sync
   */
  async syncPools(req, res, next) {
    try {
      const results = await reconciliationAgent.syncAllPools();

      res.json({
        success: true,
        data: results
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get grace period alerts
   * GET /api/dashboard/alerts
   */
  async getAlerts(req, res, next) {
    try {
      const alerts = await reconciliationAgent.checkGracePeriods();

      res.json({
        success: true,
        data: alerts
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Reconcile pool ledger
   * POST /api/dashboard/reconcile/:poolId
   */
  async reconcileLedger(req, res, next) {
    try {
      const result = await reconciliationAgent.reconcileLedger(req.params.poolId);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  // Mock Order Book endpoints (for development)

  /**
   * Get mock orders
   * GET /api/mock/orders
   */
  async getMockOrders(req, res, next) {
    try {
      const { status } = req.query;
      let orders;

      if (status === 'pending') {
        orders = mockOrderBook.getPendingOrders();
      } else {
        orders = mockOrderBook.getAllOrders();
      }

      res.json({
        success: true,
        data: orders
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get mock order by ID
   * GET /api/mock/orders/:id
   */
  async getMockOrder(req, res, next) {
    try {
      const order = mockOrderBook.getOrder(req.params.id);

      if (!order) {
        return res.status(404).json({
          success: false,
          error: 'Order not found'
        });
      }

      res.json({
        success: true,
        data: order
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Create mock order
   * POST /api/mock/orders
   */
  async createMockOrder(req, res, next) {
    try {
      const { amount, merchant, currency } = req.body;

      const order = mockOrderBook.createOrder(
        amount,
        merchant || 'Test Merchant',
        currency || 'USD'
      );

      res.status(201).json({
        success: true,
        data: order
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Reset mock order book
   * POST /api/mock/orders/reset
   */
  async resetMockOrders(req, res, next) {
    try {
      mockOrderBook.reset();

      res.json({
        success: true,
        message: 'Order book reset successfully'
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = dashboardController;
