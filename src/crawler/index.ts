import { AppConfig, loadSearchConfig } from '../types/config';
import { Property } from '../types/property';
import { initAppSession, cleanupAppSession, AppSession } from './app';
import { crawlList, PropertyListItem } from './list';
import { extractPropertyData } from './detail';
import { processScreenshotsInFolder } from '../processor/watermark';
import { exportToCsv } from '../exporter/csv';
import { logger } from '../utils/logger';
import path from 'path';

export interface CrawlResult {
  properties: Property[];
  successCount: number;
  failureCount: number;
  duration: number;
}

/**
 * Run full crawl process
 */
export async function runCrawl(appConfig: AppConfig): Promise<CrawlResult> {
  const startTime = Date.now();
  const searchConfig = loadSearchConfig();

  logger.info('Starting crawl', {
    city: searchConfig.city,
    maxResults: searchConfig.maxResults,
    deviceType: appConfig.deviceType,
  });

  const properties: Property[] = [];
  const failures: string[] = [];

  let session: AppSession | null = null;

  try {
    // Initialize app session
    session = await initAppSession(appConfig);

    // Crawl list
    const listItems = await crawlList(session.agent, searchConfig);

    // Process each property
    for (const item of listItems) {
      try {
        const property = await extractPropertyData(session.agent, item.index);

        // Process screenshots (remove watermark)
        if (property.screenshots.length > 0) {
          const folder = path.dirname(property.screenshots[0]);
          await processScreenshotsInFolder(folder);
        }

        properties.push(property);
        logger.info('Property processed', {
          id: property.id,
          title: property.title,
          progress: `${properties.length}/${listItems.length}`,
        });
      } catch (error) {
        logger.error('Failed to process property', {
          index: item.index,
          title: item.previewTitle,
          error: String(error),
        });
        failures.push(item.previewTitle);
      }
    }

    // Export to CSV
    const timestamp = new Date().toISOString().split('T')[0];
    const csvPath = path.join('./output/csv', `properties-${timestamp}.csv`);
    await exportToCsv(properties, csvPath);

  } catch (error) {
    logger.error('Crawl failed', { error: String(error) });
    throw error;
  } finally {
    if (session) {
      await cleanupAppSession(session);
    }
  }

  const duration = Date.now() - startTime;

  const result: CrawlResult = {
    properties,
    successCount: properties.length,
    failureCount: failures.length,
    duration,
  };

  logger.info('Crawl completed', {
    success: result.successCount,
    failures: result.failureCount,
    duration: `${Math.round(duration / 1000)}s`,
  });

  return result;
}