const loanService = require('../services/loan.service');
const logger = require('../utils/logger');

const loanController = {
  /**
   * Request a new loan
   * POST /api/loans/request
   */
  async requestLoan(req, res, next) {
    try {
      const { poolAddress, pspWallet, orderReference, amount } = req.body;

      const result = await loanService.requestLoan({
        poolAddress,
        pspWallet,
        orderReference,
        amount
      });

      if (result.success) {
        res.status(201).json({
          success: true,
          data: {
            loan: result.loan,
            txHash: result.txHash
          }
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.reason,
          data: { loan: result.loan }
        });
      }
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get all loans
   * GET /api/loans
   */
  async getLoans(req, res, next) {
    try {
      const { poolId, pspId, status, poolAddress } = req.query;
      const loans = await loanService.getLoans({ poolId, pspId, status, poolAddress });

      res.json({
        success: true,
        data: loans
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get loan by ID
   * GET /api/loans/:id
   */
  async getLoan(req, res, next) {
    try {
      const loan = await loanService.getLoan(req.params.id);

      res.json({
        success: true,
        data: loan
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Repay a loan
   * POST /api/loans/:id/repay
   */
  async repayLoan(req, res, next) {
    try {
      const result = await loanService.repayLoan(req.params.id);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get yield due for a loan
   * GET /api/loans/:id/yield
   */
  async getYieldDue(req, res, next) {
    try {
      const yieldInfo = await loanService.getYieldDue(req.params.id);

      res.json({
        success: true,
        data: yieldInfo
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Pre-check loan eligibility
   * POST /api/loans/precheck
   */
  async preCheck(req, res, next) {
    try {
      const { poolAddress, amount } = req.body;
      const result = await loanService.preCheck(poolAddress, amount);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get loans by pool
   * GET /api/pools/:poolId/loans
   */
  async getLoansByPool(req, res, next) {
    try {
      const loans = await loanService.getLoansByPool(req.params.poolId);

      res.json({
        success: true,
        data: loans
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = loanController;
