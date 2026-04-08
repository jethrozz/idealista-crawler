import { AndroidAgent } from '@midscene/android';
import { SearchConfig } from '../types/config';
import { navigateToSearch, scrollForMoreResults } from './navigation';
import { logger } from '../utils/logger';

export interface PropertyListItem {
  index: number;
  previewTitle: string;
}

/**
 * Get property items from current list view
 */
export async function getPropertyListItems(
  agent: AndroidAgent
): Promise<PropertyListItem[]> {
  logger.debug('Getting property list items');

  const items = await agent.aiQuery<PropertyListItem[]>(
    '列出当前屏幕上可见的所有房源卡片，返回一个数组，每个元素包含 index（从0开始的索引）和 previewTitle（房源标题预览）'
  );

  logger.info('Found properties in list', { count: items.length });

  return items;
}

/**
 * Crawl property list with pagination
 */
export async function crawlList(
  agent: AndroidAgent,
  config: SearchConfig
): Promise<PropertyListItem[]> {
  logger.info('Starting list crawl', { maxResults: config.maxResults });

  // Navigate to search results
  await navigateToSearch(agent, config);

  const allItems: PropertyListItem[] = [];
  const seenTitles = new Set<string>();
  let scrollAttempts = 0;
  const maxScrollAttempts = 10;

  while (allItems.length < config.maxResults && scrollAttempts < maxScrollAttempts) {
    // Get current visible items
    const currentItems = await getPropertyListItems(agent);

    // Add new items (avoid duplicates by title)
    for (const item of currentItems) {
      const titleKey = item.previewTitle.toLowerCase().trim();
      if (!seenTitles.has(titleKey)) {
        seenTitles.add(titleKey);
        allItems.push({
          index: allItems.length, // Re-index
          previewTitle: item.previewTitle,
        });

        if (allItems.length >= config.maxResults) {
          break;
        }
      }
    }

    logger.info('List crawl progress', { count: allItems.length, target: config.maxResults });

    // Check if we need to scroll more
    if (allItems.length < config.maxResults) {
      const hasMore = await scrollForMoreResults(agent);

      if (!hasMore) {
        logger.info('No more results to load');
        break;
      }

      scrollAttempts++;
    }
  }

  logger.info('List crawl completed', { total: allItems.length });

  return allItems;
}