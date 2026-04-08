// src/scheduler/task.ts
import cron from 'node-cron';
import { loadAppConfig } from '../types/config';
import { runCrawl, CrawlResult } from '../crawler';
import { logger } from '../utils/logger';

let scheduledTask: cron.ScheduledTask | null = null;
let isRunning = false;

/**
 * Start the scheduled crawl task
 * @returns true if scheduler started successfully
 */
export function startScheduler(): boolean {
  const config = loadAppConfig();
  const schedule = config.cronSchedule;

  // Validate cron expression
  if (!cron.validate(schedule)) {
    logger.error('Invalid cron schedule', { schedule });
    throw new Error(`Invalid cron schedule: ${schedule}`);
  }

  // Don't start if already running
  if (scheduledTask) {
    logger.warn('Scheduler is already running');
    return false;
  }

  logger.info('Starting scheduler', { schedule });

  scheduledTask = cron.schedule(schedule, async () => {
    // Skip if previous run is still in progress
    if (isRunning) {
      logger.warn('Previous crawl still running, skipping this execution');
      return;
    }

    isRunning = true;
    try {
      logger.info('Starting scheduled crawl');
      const result: CrawlResult = await runCrawl(config);
      logger.info('Scheduled crawl completed', {
        total: result.totalFound,
        success: result.successCount,
        failed: result.failedCount,
        duration: `${(result.duration / 1000).toFixed(1)}s`
      });
    } catch (error) {
      logger.error('Scheduled crawl failed', { error: (error as Error).message });
    } finally {
      isRunning = false;
    }
  }, {
    scheduled: true,
    timezone: 'Europe/Madrid' // Use appropriate timezone for idealista
  });

  logger.info('Scheduler started successfully', { schedule });
  return true;
}

/**
 * Stop the scheduled task
 */
export function stopScheduler(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    logger.info('Scheduler stopped');
  } else {
    logger.warn('No scheduler running to stop');
  }
}

/**
 * Run the crawl once immediately
 * @returns The crawl result
 */
export async function runOnce(): Promise<CrawlResult> {
  if (isRunning) {
    logger.warn('Crawl already in progress');
    throw new Error('Crawl already in progress');
  }

  isRunning = true;
  const config = loadAppConfig();

  try {
    logger.info('Running single crawl');
    const result = await runCrawl(config);
    logger.info('Single crawl completed', {
      total: result.totalFound,
      success: result.successCount,
      failed: result.failedCount,
      duration: `${(result.duration / 1000).toFixed(1)}s`
    });
    return result;
  } catch (error) {
    logger.error('Single crawl failed', { error: (error as Error).message });
    throw error;
  } finally {
    isRunning = false;
  }
}

/**
 * Check if a crawl is currently running
 */
export function isCrawlRunning(): boolean {
  return isRunning;
}

/**
 * Check if the scheduler is active
 */
export function isSchedulerActive(): boolean {
  return scheduledTask !== null;
}