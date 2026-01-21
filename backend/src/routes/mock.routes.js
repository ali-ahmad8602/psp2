const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboard.controller');

// Mock order book routes
router.get('/orders', dashboardController.getMockOrders);
router.get('/orders/:id', dashboardController.getMockOrder);
router.post('/orders', dashboardController.createMockOrder);
router.post('/orders/reset', dashboardController.resetMockOrders);

module.exports = router;
