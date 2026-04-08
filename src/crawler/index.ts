// src/crawler/index.ts
import { Browser } from 'webdriverio';
import { AppiumAgent } from '@midscene/web';
import path from 'path';
import fs from 'fs';
import { AppConfig, SearchConfig, loadSearchConfig } from '../types/config';
import { Property } from '../types/property';
import { logger } from '../utils/logger';
import { initAppSession, cleanupAppSession, AppSession } from './app';
import { navigateToSearch, enterPropertyDetail, goBackToList } from './navigation';
import { crawlList, PropertyListItem } from './list';
import { extractPropertyData, captureScreenshot } from './detail';
import { exportToCsv } from '../exporter/csv';
import { processScreenshotsInFolder } from '../processor/watermark';

/**
 * Result of a crawl operation
 */
export interface CrawlResult {
  /** Total properties found */
  totalFound: number;
  /** Successfully processed properties */
  successCount: number;
  /** Failed property extractions */
  failedCount: number;
  /** Path to exported CSV */
  csvPath: string | null;
  /** Output directory */
  outputDir: string;
  /** Duration in milliseconds */
  duration: number;
  /** Any errors encountered */
  errors: string[];
}

/**
 * Create output directory for this crawl session
 */
function createOutputDir(): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputDir = path.join('./output', timestamp);

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Create subdirectories
  fs.mkdirSync(path.join(outputDir, 'screenshots'), { recursive: true });

  logger.info('Created output directory', { path: outputDir });

  return outputDir;
}

/**
 * Process a single property: extract data, capture screenshots, remove watermarks
 */
async function processProperty(
  agent: AppiumAgent,
  browser: Browser,
  item: PropertyListItem,
  index: number,
  outputDir: string
): Promise<Property | null> {
  logger.info('Processing property', { index, title: item.previewTitle.substring(0, 30) });

  const screenshotsDir = path.join(outputDir, 'screenshots', `property_${index}`);
  fs.mkdirSync(screenshotsDir, { recursive: true });

  try {
    // Enter property detail
    await enterPropertyDetail(agent, index);

    // Extract data and capture screenshots
    const property = await extractPropertyData(agent, browser, index, screenshotsDir);

    // Go back to list
    await goBackToList(agent);

    return property;
  } catch (error) {
    logger.error('Error processing property', {
      index,
      error: (error as Error).message
    });

    // Try to recover by going back to list
    try {
      await goBackToList(agent);
    } catch {
      // Ignore recovery errors
    }

    return null;
  }
}

/**
 * Run the full crawl process
 */
export async function runCrawl(appConfig: AppConfig): Promise<CrawlResult> {
  const startTime = Date.now();
  const errors: string[] = [];
  const properties: Property[] = [];
  let session: AppSession | null = null;

  logger.info('Starting crawl', { config: appConfig });

  // Create output directory
  const outputDir = createOutputDir();

  try {
    // Load search config
    let searchConfig: SearchConfig;
    try {
      searchConfig = loadSearchConfig();
    } catch (error) {
      throw new Error(`Failed to load search config: ${(error as Error).message}`);
    }

    // Initialize app session
    logger.info('Initializing app session');
    session = await initAppSession(appConfig);
    const { browser, agent } = session;

    // Navigate to search with configured filters
    await navigateToSearch(agent, searchConfig);

    // Crawl the list to get all property items
    logger.info('Crawling property list');
    const listItems = await crawlList(agent, searchConfig);

    logger.info('List crawl completed', { count: listItems.length });

    // Process each property
    for (let i = 0; i < listItems.length; i++) {
      const item = listItems[i];

      try {
        const property = await processProperty(
          agent,
          browser,
          item,
          i,
          path.join(outputDir, 'screenshots')
        );

        if (property) {
          properties.push(property);
        }
      } catch (error) {
        const errorMsg = `Failed to process property ${i}: ${(error as Error).message}`;
        logger.error(errorMsg);
        errors.push(errorMsg);
      }
    }

    // Process watermarks on all screenshots
    logger.info('Processing watermarks on screenshots');
    try {
      const screenshotsDir = path.join(outputDir, 'screenshots');
      if (fs.existsSync(screenshotsDir)) {
        await processScreenshotsInFolder(screenshotsDir);
      }
    } catch (error) {
      const errorMsg = `Watermark processing failed: ${(error as Error).message}`;
      logger.error(errorMsg);
      errors.push(errorMsg);
    }

    // Export to CSV
    let csvPath: string | null = null;
    if (properties.length > 0) {
      csvPath = path.join(outputDir, 'properties.csv');
      await exportToCsv(properties, csvPath);
      logger.info('CSV export completed', { path: csvPath });
    } else {
      logger.warn('No properties to export');
    }

    const duration = Date.now() - startTime;

    const result: CrawlResult = {
      totalFound: listItems.length,
      successCount: properties.length,
      failedCount: listItems.length - properties.length,
      csvPath,
      outputDir,
      duration,
      errors,
    };

    logger.info('Crawl completed', {
      total: result.totalFound,
      success: result.successCount,
      failed: result.failedCount,
      duration: `${(duration / 1000).toFixed(1)}s`
    });

    return result;

  } catch (error) {
    const errorMsg = `Crawl failed: ${(error as Error).message}`;
    logger.error(errorMsg);
    errors.push(errorMsg);

    return {
      totalFound: 0,
      successCount: 0,
      failedCount: 0,
      csvPath: null,
      outputDir,
      duration: Date.now() - startTime,
      errors,
    };

  } finally {
    // Cleanup session
    if (session) {
      logger.info('Cleaning up app session');
      await cleanupAppSession(session);
    }
  }
}

// Re-export modules
export { AppSession, initAppSession, cleanupAppSession } from './app';
export { navigateToSearch, scrollForMoreResults, enterPropertyDetail, goBackToList, enterImageGallery, nextImage, exitGallery, showPhone } from './navigation';
export { getPropertyListItems, crawlList, PropertyListItem } from './list';
export { captureScreenshot, captureGalleryImages, extractPropertyData } from './detail';