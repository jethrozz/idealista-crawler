// src/index.ts
import dotenv from 'dotenv';
import { startScheduler, stopScheduler, runOnce, isSchedulerActive, isCrawlRunning } from './scheduler/task';
import { loadAppConfig } from './types/config';
import { logger } from './utils/logger';

// Load environment variables first
dotenv.config();

/**
 * Parse command line arguments
 */
function parseArgs(): { once: boolean; help: boolean } {
  const args = process.argv.slice(2);
  return {
    once: args.includes('--once') || args.includes('-o'),
    help: args.includes('--help') || args.includes('-h')
  };
}

/**
 * Print usage information
 */
function printUsage(): void {
  console.log(`
idealista-crawler - AI-powered crawler for idealista property data

Usage:
  npm start              Start the scheduler (runs according to CRON_SCHEDULE)
  npm run crawl          Run a single crawl immediately
  node dist/index.js     Start the scheduler
  node dist/index.js --once   Run a single crawl

Options:
  --once, -o    Run a single crawl and exit
  --help, -h    Show this help message

Environment Variables:
  CRON_SCHEDULE   Cron schedule for automated crawls (default: "0 8 * * *" - daily at 8am)
  DEVICE_TYPE     Either "emulator" or "device" (default: "emulator")
  DEVICE_ID       Android device ID (default: "" - uses first available)
  ADB_PATH        Path to adb executable (default: "/usr/local/bin/adb")
  APPIUM_URL      Appium server URL (default: "http://localhost:4723")
  LOG_LEVEL       Logging level: debug, info, warn, error (default: "info")

Configuration:
  config/search.config.json - Search parameters (city, filters, maxResults)

Output:
  output/<timestamp>/          - Crawled data for each session
    properties.csv            - Property data in CSV format
    screenshots/              - Property screenshots (watermarks removed)
  output/logs/                - Application logs
`);
}

/**
 * Handle graceful shutdown
 */
function setupShutdownHandlers(): void {
  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down...`);

    // Stop scheduler if running
    if (isSchedulerActive()) {
      stopScheduler();
    }

    // Wait for any in-progress crawl to complete (with timeout)
    const maxWait = 30000; // 30 seconds
    const startTime = Date.now();

    while (isCrawlRunning() && Date.now() - startTime < maxWait) {
      logger.info('Waiting for crawl to complete...');
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    if (isCrawlRunning()) {
      logger.warn('Crawl did not complete in time, forcing exit');
    }

    logger.info('Shutdown complete');
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));

  // Handle uncaught errors
  process.on('uncaughtException', (error) => {
    logger.error('Uncaught exception', { error: error.message, stack: error.stack });
    process.exit(1);
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled rejection', { reason: String(reason) });
    process.exit(1);
  });
}

/**
 * Main entry point
 */
async function main(): Promise<void> {
  const args = parseArgs();

  // Show help and exit
  if (args.help) {
    printUsage();
    process.exit(0);
  }

  // Setup shutdown handlers
  setupShutdownHandlers();

  // Load and validate config
  let config;
  try {
    config = loadAppConfig();
  } catch (error) {
    logger.error('Failed to load configuration', { error: (error as Error).message });
    process.exit(1);
  }

  logger.info('Starting idealista-crawler', {
    mode: args.once ? 'once' : 'scheduled',
    schedule: config.cronSchedule,
    deviceType: config.deviceType,
    logLevel: config.logLevel
  });

  try {
    if (args.once) {
      // Run single crawl
      logger.info('Running single crawl mode');
      const result = await runOnce();

      logger.info('Crawl finished', {
        total: result.totalFound,
        success: result.successCount,
        failed: result.failedCount,
        errors: result.errors.length,
        duration: `${(result.duration / 1000).toFixed(1)}s`,
        output: result.outputDir
      });

      process.exit(result.errors.length > 0 ? 1 : 0);
    } else {
      // Start scheduler
      logger.info('Starting scheduler mode');
      startScheduler();

      logger.info('Scheduler started, waiting for next scheduled run');
      logger.info('Press Ctrl+C to stop');

      // Keep the process alive
      // The scheduler will run according to the cron schedule
    }
  } catch (error) {
    logger.error('Application error', { error: (error as Error).message });
    process.exit(1);
  }
}

// Run main
main().catch((error) => {
  logger.error('Fatal error', { error: error.message });
  process.exit(1);
});