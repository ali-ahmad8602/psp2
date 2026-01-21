const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');

// Dashboard overview
router.get('/overview', dashboardController.getOverview);
router.get('/pool/:id', dashboardController.getPoolDashboard);

// Sync and reconciliation
router.post('/sync', dashboardController.syncPools);
router.post('/reconcile/:poolId', dashboardController.reconcileLedger);

// Alerts
router.get('/alerts', dashboardController.getAlerts);

module.exports = router;
