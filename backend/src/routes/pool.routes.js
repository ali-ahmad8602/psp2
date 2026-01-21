const express = require('express');
const router = express.Router();
const poolController = require('../controllers/pool.controller');
const loanController = require('../controllers/loan.controller');

// Pool CRUD
router.post('/', poolController.deployPool);
router.get('/', poolController.getPools);
router.get('/:id', poolController.getPool);
router.get('/:id/stats', poolController.getPoolStats);

// Liquidity management
router.post('/:id/deposit', poolController.depositLiquidity);
router.post('/:id/withdraw', poolController.withdrawLiquidity);

// Shutdown management
router.post('/:id/shutdown', poolController.initiateShutdown);
router.post('/:id/finalize', poolController.finalizeShutdown);

// Pool ledger
router.get('/:id/ledger', poolController.getLedger);

// Pool loans
router.get('/:poolId/loans', loanController.getLoansByPool);

module.exports = router;
