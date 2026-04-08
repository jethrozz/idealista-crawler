import cron from 'node-cron';
import { loadAppConfig } from '../types/config';
import { runCrawl } from '../crawler';
import { logger } from '../utils/logger';

let scheduledTask: cron.ScheduledTask | null = null;

/**
 * Start scheduled crawl task
 */
export function startScheduler(): void {
  const config = loadAppConfig();

  logger.info('Starting scheduler', { schedule: config.cronSchedule });

  // Validate cron expression
  if (!cron.validate(config.cronSchedule)) {
    throw new Error(`Invalid cron schedule: ${config.cronSchedule}`);
  }

  scheduledTask = cron.schedule(config.cronSchedule, async () => {
    logger.info('Scheduled crawl triggered');

    try {
      await runCrawl(config);
    } catch (error) {
      logger.error('Scheduled crawl failed', { error: String(error) });
    }
  });

  logger.info('Scheduler started successfully');
}

/**
 * Stop scheduled task
 */
export function stopScheduler(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    logger.info('Scheduler stopped');
  }
}

/**
 * Run crawl once immediately
 */
export async function runOnce(): Promise<void> {
  const config = loadAppConfig();
  logger.info('Running crawl once');
  await runCrawl(config);
}