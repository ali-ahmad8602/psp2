require('dotenv').config();

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const connectDB = require('./config/database');
const { blockchainConfig } = require('./config/blockchain');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const eventListener = require('./jobs/eventListener.job');
const scheduler = require('./jobs/scheduler');
const logger = require('./utils/logger');

const app = express();

// Middleware - Allow all origins in development
app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
app.use(express.json());
app.use(morgan('dev'));

// Routes
app.use('/api', routes);

// Error handler
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    // Connect to MongoDB
    await connectDB();

    // Initialize blockchain connection
    await blockchainConfig.initialize();

    // Start the server
    app.listen(PORT, () => {
      logger.info(`Server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });

    // Start event listener (after server is up)
    if (process.env.FACTORY_ADDRESS) {
      await eventListener.start();
    } else {
      logger.warn('FACTORY_ADDRESS not set, event listener not started');
    }

    // Start scheduled jobs
    scheduler.start();

  } catch (error) {
    logger.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Shutting down gracefully...');
  await eventListener.stop();
  scheduler.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Shutting down gracefully...');
  await eventListener.stop();
  scheduler.stop();
  process.exit(0);
});

startServer();

module.exports = app;
