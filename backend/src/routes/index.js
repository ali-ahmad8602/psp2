const express = require('express');
const router = express.Router();

const poolRoutes = require('./pool.routes');
const loanRoutes = require('./loan.routes');
const pspRoutes = require('./psp.routes');
const dashboardRoutes = require('./dashboard.routes');
const mockRoutes = require('./mock.routes');

// API routes
router.use('/pools', poolRoutes);
router.use('/loans', loanRoutes);
router.use('/psps', pspRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/mock', mockRoutes);

// Health check
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'PSP Prefunding API is running',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
