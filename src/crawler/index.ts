import { AppConfig, loadSearchConfig } from '../types/config';
import { Property } from '../types/property';
import { initAppSession, cleanupAppSession, AppSession } from './app';
import { crawlList, PropertyListItem } from './list';
import { extractPropertyData } from './detail';
import { processFolderWithConfig } from '../processor/watermark-unified';
import { getWatermarkConfig } from '../processor/watermark-config';
import { exportToCsv, readCrawledTitles } from '../exporter/csv';
import { uploadFolder, saveProperties } from '../storage';
import { isQiniuEnabled } from '../types/storage';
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

  logger.info('开始爬取租房房源', {
    city: searchConfig.city,
    maxResults: searchConfig.maxResults,
    deviceType: appConfig.deviceType,
  });

  // Read today's CSV to get already crawled titles
  const timestamp = new Date().toISOString().split('T')[0];
  const csvPath = path.join('./output/csv', `properties-${timestamp}.csv`);
  const crawledTitles = readCrawledTitles(csvPath);

  const properties: Property[] = [];
  const mysqlProperties: Property[] = [];
  const failures: string[] = [];

  let session: AppSession | null = null;

  try {
    // Initialize app session
    session = await initAppSession(appConfig);

    // Crawl list with existing titles filter
    const listItems = await crawlList(session.agent, searchConfig, crawledTitles);

    // Process each property
    for (const item of listItems) {
      try {
        const property = await extractPropertyData(session.agent, item.previewTitle);

        // Process screenshots (remove watermark)
        if (property.screenshots.length > 0) {
          const folder = path.dirname(property.screenshots[0]);
          const watermarkConfig = getWatermarkConfig();
          await processFolderWithConfig(folder, watermarkConfig);

          // Keep local screenshot paths for CSV by default.
          let mysqlScreenshots: string[] = [];

          // Upload to Qiniu cloud storage (only if enabled)
          if (isQiniuEnabled()) {
            const uploadedUrls = await uploadFolder(folder);
            const cloudUrls = uploadedUrls.filter(url => url.startsWith('http'));

            if (cloudUrls.length > 0) {
              mysqlScreenshots = cloudUrls;
            } else {
              logger.warn('图片上传失败，MySQL截图字段将为空（仅保存七牛云地址）', { folder });
            }
          } else {
            mysqlScreenshots = [...property.screenshots];
          }

          mysqlProperties.push({
            ...property,
            screenshots: mysqlScreenshots,
          });
        } else {
          mysqlProperties.push(property);
        }

        properties.push(property);
        logger.info('房源处理完成', {
          id: property.id,
          title: property.title,
          progress: `${properties.length}/${listItems.length}`,
        });
      } catch (error) {
        logger.error('房源处理失败', {
          title: item.previewTitle,
          error: String(error),
        });
        failures.push(item.previewTitle);
      }
    }

    // Export to CSV (append to existing file if it exists)
    await exportToCsv(properties, csvPath);

    // Save to MySQL when Qiniu is enabled
    if (isQiniuEnabled()) {
      try {
        await saveProperties(mysqlProperties);
      } catch (error) {
        // MySQL failure doesn't affect CSV export
        logger.error('MySQL保存失败，CSV已保存', { error: String(error) });
      }
    }

  } catch (error) {
    logger.error('爬取失败', { error: String(error) });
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

  logger.info('爬取任务完成', {
    success: result.successCount,
    failures: result.failureCount,
    duration: `${Math.round(duration / 1000)}秒`,
  });

  return result;
}