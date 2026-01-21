const cron = require('node-cron');
const reconciliationAgent = require('../agents/reconciliation.agent');
const logger = require('../utils/logger');

/**
 * Scheduled Jobs
 */
class Scheduler {
  constructor() {
    this.jobs = [];
  }

  start() {
    logger.info('Starting scheduled jobs');

    // Sync all pools every 5 minutes
    this.jobs.push(
      cron.schedule('*/5 * * * *', async () => {
        logger.info('Running scheduled pool sync');
        try {
          await reconciliationAgent.syncAllPools();
        } catch (error) {
          logger.error(`Scheduled pool sync failed: ${error.message}`);
        }
      })
    );

    // Calculate daily yield at midnight
    this.jobs.push(
      cron.schedule('0 0 * * *', async () => {
        logger.info('Running daily yield calculation');
        try {
          await reconciliationAgent.calculateDailyYield();
        } catch (error) {
          logger.error(`Daily yield calculation failed: ${error.message}`);
        }
      })
    );

    // Check grace periods daily at 9 AM
    this.jobs.push(
      cron.schedule('0 9 * * *', async () => {
        logger.info('Checking pool grace periods');
        try {
          const alerts = await reconciliationAgent.checkGracePeriods();
          if (alerts.length > 0) {
            logger.warn(`Grace period alerts: ${JSON.stringify(alerts)}`);
            // TODO: Send notifications
          }
        } catch (error) {
          logger.error(`Grace period check failed: ${error.message}`);
        }
      })
    );

    logger.info(`Started ${this.jobs.length} scheduled jobs`);
  }

  stop() {
    logger.info('Stopping scheduled jobs');
    this.jobs.forEach(job => job.stop());
    this.jobs = [];
  }
}

module.exports = new Scheduler();
