// src/crawler/list.ts
import { AppiumAgent } from '@midscene/web';
import { SearchConfig } from '../types/config';
import { scrollForMoreResults } from './navigation';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';

/**
 * Property list item preview
 */
export interface PropertyListItem {
  /** Index in the current list view (0-based) */
  index: number;
  /** Preview title extracted from list item */
  previewTitle: string;
}

/**
 * Get property list items from current list view
 */
export async function getPropertyListItems(agent: AppiumAgent): Promise<PropertyListItem[]> {
  logger.debug('Getting property list items');

  // Use AI to extract all visible property items
  const items = (await agent.aiQuery(
    '提取当前列表中所有可见的房产条目，返回每个条目的索引(index，从0开始)和标题(previewTitle)'
  )) as PropertyListItem[];

  logger.debug('Found property items', { count: items.length });

  return items;
}

/**
 * Count total visible property items in list
 */
export async function getPropertyCount(agent: AppiumAgent): Promise<number> {
  const items = await getPropertyListItems(agent);
  return items.length;
}

/**
 * Crawl the property list with pagination
 * Returns all property items found up to maxResults
 */
export async function crawlList(
  agent: AppiumAgent,
  config: SearchConfig
): Promise<PropertyListItem[]> {
  logger.info('Starting list crawl', { maxResults: config.maxResults });

  const allItems: PropertyListItem[] = [];
  const seenTitles = new Set<string>();

  let scrollAttempts = 0;
  const maxScrollAttempts = 50; // Safety limit
  let hasMore = true;

  while (allItems.length < config.maxResults && hasMore && scrollAttempts < maxScrollAttempts) {
    // Get current visible items
    const currentItems = await getPropertyListItems(agent);

    // Add new items (dedup by title)
    for (const item of currentItems) {
      if (!seenTitles.has(item.previewTitle)) {
        seenTitles.add(item.previewTitle);
        allItems.push(item);

        logger.debug('Added property item', {
          index: allItems.length,
          title: item.previewTitle.substring(0, 50)
        });

        // Stop if we've reached max results
        if (allItems.length >= config.maxResults) {
          break;
        }
      }
    }

    // Check if we need to scroll for more
    if (allItems.length < config.maxResults) {
      const beforeScroll = await getPropertyCount(agent);
      hasMore = await scrollForMoreResults(agent);
      await sleep(1000);
      const afterScroll = await getPropertyCount(agent);

      // If no new items loaded, we've reached the end
      if (afterScroll <= beforeScroll) {
        hasMore = false;
      }

      scrollAttempts++;
      logger.debug('Scroll attempt completed', {
        attempt: scrollAttempts,
        totalItems: allItems.length,
        hasMore
      });
    }
  }

  // Slice to maxResults if we got more
  const result = allItems.slice(0, config.maxResults);

  logger.info('List crawl completed', {
    totalFound: allItems.length,
    returned: result.length,
    scrollAttempts
  });

  return result;
}