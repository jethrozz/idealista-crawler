import dotenv from 'dotenv';
import { startScheduler, runOnce } from './scheduler/task';
import { logger } from './utils/logger';

// Load environment variables
dotenv.config();

const args = process.argv.slice(2);
const runOnceMode = args.includes('--once');

async function main(): Promise<void> {
  logger.info('Idealista crawler starting');
  logger.info('');
  logger.info('=== 使用说明 ===');
  logger.info('运行爬虫前，请确保:');
  logger.info('1. Android 设备已连接（模拟器或真机）');
  logger.info('2. idealista App 已安装在设备上');
  logger.info('3. 已配置 MIDSCENE_MODEL_* 环境变量');
  logger.info('');

  if (runOnceMode) {
    // Run crawl once and exit
    await runOnce();
    logger.info('Crawl completed, exiting');
  } else {
    // Start scheduler
    startScheduler();

    // Keep process alive
    logger.info('Scheduler running, press Ctrl+C to stop');
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down');
  process.exit(0);
});

main().catch((error) => {
  logger.error('Application error', { error: String(error) });
  process.exit(1);
});