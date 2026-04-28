import { AndroidAgent } from '@midscene/android';
import { SearchConfig } from '../types/config';
import { navigateToSearch, scrollForMoreResults } from './navigation';
import { logger } from '../utils/logger';
import { sleep } from './agent-wrapper';
import { normalizeTitle } from '../utils/title-normalizer';

export interface PropertyListItem {
  previewTitle: string;
}

/**
 * Get property items from current list view
 */
export async function getPropertyListItems(
  agent: AndroidAgent
): Promise<PropertyListItem[]> {
  logger.info('获取房源列表项');
  let isLoaded = await agent.aiBoolean('当前界面是否是租房房源列表是否加载完成？返回 true 或 false');
  while (!isLoaded) {
    await sleep(5*1000);
    isLoaded = await agent.aiBoolean('当前界面是否是租房房源列表是否加载完成？返回 true 或 false');
  }
  logger.info('房源列表加载完成');
  try {
    // Use aiQuery with simple return type - explicitly mention idealista rentals
    const result = await agent.aiQuery<{ title: string }[]>(
      '在当前界面找到所有可见租房房源卡片，租房的房源标题会带有(公寓、顶层公寓、复式公寓、单人公寓、阁楼字样)，返回每个房源的标题'
    );
    console.log("获取房源列表结果:", result);
    const items = result.map((item) => ({
      previewTitle: typeof item === 'string' ? item : (item.title || `房源`),
    }));

    logger.info('找到房源', { count: items.length, titles: items.map(i => i.previewTitle) });
    return items;
  } catch (error) {
    logger.warn('获取房源列表失败', { error: String(error) });
    // Return placeholder items if query fails
    return [{ previewTitle: '第一个房源' }];
  }
}

/**
 * Crawl property list with pagination
 */
export async function crawlList(
  agent: AndroidAgent,
  config: SearchConfig,
  existingTitles?: Set<string>
): Promise<PropertyListItem[]> {
  logger.info('开始爬取租房房源列表', { maxResults: config.maxResults });

  // Navigate to search results
  await navigateToSearch(agent, config);

  const allItems: PropertyListItem[] = [];
  const seenTitles = new Set<string>();
  let scrollAttempts = 0;
  const maxScrollAttempts = 10;

  // Merge existing crawled titles with seen titles
  if (existingTitles) {
    for (const title of existingTitles) {
      seenTitles.add(title);
    }
    logger.info('已加载已爬取房源', { count: existingTitles.size });
  }

  while (allItems.length < config.maxResults && scrollAttempts < maxScrollAttempts) {
    // Get current visible items
    const currentItems = await getPropertyListItems(agent);

    // Add new items (avoid duplicates by title, skip already crawled)
    let skippedCount = 0;
    for (const item of currentItems) {
      const titleKey = normalizeTitle(item.previewTitle);
      if (!seenTitles.has(titleKey)) {
        seenTitles.add(titleKey);
        allItems.push({
          previewTitle: item.previewTitle,
        });

        if (allItems.length >= config.maxResults) {
          break;
        }
      } else {
        skippedCount++;
        logger.debug('跳过重复房源标题', {
          originalTitle: item.previewTitle,
          normalizedTitle: titleKey,
        });
      }
    }

    logger.info('列表爬取进度', { count: allItems.length, target: config.maxResults, skipped: skippedCount });

    // Check if we need to scroll more
    if (allItems.length < config.maxResults) {
      const hasMore = await scrollForMoreResults(agent);

      if (!hasMore) {
        logger.info('没有更多房源');
        break;
      }

      scrollAttempts++;
    }
  }

  logger.info('列表爬取完成', { total: allItems.length, type: '租房' });

  return allItems;
}