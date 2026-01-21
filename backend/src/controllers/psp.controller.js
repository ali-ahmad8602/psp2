const { PSP } = require('../models');
const { PSP_STATUS } = require('../config/constants');
const { isValidAddress } = require('../utils/helpers');
const logger = require('../utils/logger');

const pspController = {
  /**
   * Register a new PSP
   * POST /api/psps
   */
  async createPSP(req, res, next) {
    try {
      const { name, walletAddress, orderBookApiUrl, apiKey } = req.body;

      if (!isValidAddress(walletAddress)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid wallet address'
        });
      }

      // Check if PSP already exists
      const existing = await PSP.findOne({ walletAddress: walletAddress.toLowerCase() });
      if (existing) {
        return res.status(400).json({
          success: false,
          error: 'PSP with this wallet address already exists'
        });
      }

      const psp = await PSP.create({
        name,
        walletAddress: walletAddress.toLowerCase(),
        orderBookApiUrl,
        apiKey
      });

      logger.info(`PSP registered: ${name} (${walletAddress})`);

      res.status(201).json({
        success: true,
        data: {
          id: psp._id,
          name: psp.name,
          walletAddress: psp.walletAddress,
          status: psp.status,
          createdAt: psp.createdAt
        }
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get all PSPs
   * GET /api/psps
   */
  async getPSPs(req, res, next) {
    try {
      const { status } = req.query;
      const query = status ? { status } : {};

      const psps = await PSP.find(query).sort({ createdAt: -1 });

      res.json({
        success: true,
        data: psps.map(psp => ({
          id: psp._id,
          name: psp.name,
          walletAddress: psp.walletAddress,
          status: psp.status,
          creditScore: psp.creditScore,
          createdAt: psp.createdAt
        }))
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Get PSP by ID or wallet address
   * GET /api/psps/:id
   */
  async getPSP(req, res, next) {
    try {
      const { id } = req.params;
      let psp;

      if (id.startsWith('0x')) {
        psp = await PSP.findOne({ walletAddress: id.toLowerCase() });
      } else {
        psp = await PSP.findById(id);
      }

      if (!psp) {
        return res.status(404).json({
          success: false,
          error: 'PSP not found'
        });
      }

      res.json({
        success: true,
        data: {
          id: psp._id,
          name: psp.name,
          walletAddress: psp.walletAddress,
          status: psp.status,
          creditScore: psp.creditScore,
          hasOrderBookApi: !!psp.orderBookApiUrl,
          createdAt: psp.createdAt,
          updatedAt: psp.updatedAt
        }
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Update PSP
   * PUT /api/psps/:id
   */
  async updatePSP(req, res, next) {
    try {
      const { name, orderBookApiUrl, apiKey, creditScore } = req.body;

      const psp = await PSP.findById(req.params.id);
      if (!psp) {
        return res.status(404).json({
          success: false,
          error: 'PSP not found'
        });
      }

      if (name) psp.name = name;
      if (orderBookApiUrl !== undefined) psp.orderBookApiUrl = orderBookApiUrl;
      if (apiKey !== undefined) psp.apiKey = apiKey;
      if (creditScore !== undefined) psp.creditScore = creditScore;

      await psp.save();

      res.json({
        success: true,
        data: {
          id: psp._id,
          name: psp.name,
          walletAddress: psp.walletAddress,
          status: psp.status,
          creditScore: psp.creditScore,
          updatedAt: psp.updatedAt
        }
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Suspend PSP
   * POST /api/psps/:id/suspend
   */
  async suspendPSP(req, res, next) {
    try {
      const psp = await PSP.findById(req.params.id);
      if (!psp) {
        return res.status(404).json({
          success: false,
          error: 'PSP not found'
        });
      }

      psp.status = PSP_STATUS.SUSPENDED;
      await psp.save();

      logger.info(`PSP suspended: ${psp.name}`);

      res.json({
        success: true,
        data: {
          id: psp._id,
          name: psp.name,
          status: psp.status
        }
      });
    } catch (error) {
      next(error);
    }
  },

  /**
   * Activate PSP
   * POST /api/psps/:id/activate
   */
  async activatePSP(req, res, next) {
    try {
      const psp = await PSP.findById(req.params.id);
      if (!psp) {
        return res.status(404).json({
          success: false,
          error: 'PSP not found'
        });
      }

      psp.status = PSP_STATUS.ACTIVE;
      await psp.save();

      logger.info(`PSP activated: ${psp.name}`);

      res.json({
        success: true,
        data: {
          id: psp._id,
          name: psp.name,
          status: psp.status
        }
      });
    } catch (error) {
      next(error);
    }
  }
};

module.exports = pspController;
