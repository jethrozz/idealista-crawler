import { AndroidAgent } from '@midscene/android';
import { SearchConfig } from '../types/config';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';

/**
 * Navigate to search and input city
 */
export async function navigateToSearch(
  agent: AndroidAgent,
  config: SearchConfig
): Promise<void> {
  logger.info('Navigating to search', { city: config.city });

  // Use aiAct to perform search navigation
  await agent.aiAct(`点击搜索图标或搜索按钮，然后在搜索框中输入城市名称 "${config.city}"，选择搜索结果中的 ${config.city} 选项`);

  // Apply filters if specified
  if (config.filters.priceMin || config.filters.priceMax) {
    const filterActions: string[] = [];

    if (config.filters.priceMin) {
      filterActions.push(`设置最低价格为 ${config.filters.priceMin}`);
    }
    if (config.filters.priceMax) {
      filterActions.push(`设置最高价格为 ${config.filters.priceMax}`);
    }
    if (config.filters.areaMin) {
      filterActions.push(`设置最小面积为 ${config.filters.areaMin}`);
    }
    if (config.filters.roomsMin) {
      filterActions.push(`设置最少房间数为 ${config.filters.roomsMin}`);
    }

    await agent.aiAct(`点击筛选按钮打开筛选面板，${filterActions.join('，')}，然后点击应用筛选按钮`);
  }

  // Wait for results
  await agent.aiWaitFor('房源列表已经加载并显示在屏幕上');

  logger.info('Search navigation completed');
}

/**
 * Scroll down to load more results
 */
export async function scrollForMoreResults(agent: AndroidAgent): Promise<boolean> {
  logger.debug('Scrolling for more results');

  await agent.aiAct('向下滚动查看更多房源列表');

  // Wait a moment for content to load
  await sleep(1500);

  // Check if there are new items
  const hasMore = await agent.aiQuery<boolean>('是否还有新的房源列表项加载出来？返回 true 或 false');

  return hasMore;
}

/**
 * Enter property detail page by title
 */
export async function enterPropertyDetail(
  agent: AndroidAgent,
  title: string
): Promise<void> {
  logger.info('Entering property detail', { title });

  await agent.aiAct(`点击房源标题为 "${title}" 的房源卡片进入详情页`);
  await agent.aiWaitFor('房源详情页已经完全加载');
}

/**
 * Go back from detail page to list
 */
export async function goBackToList(agent: AndroidAgent): Promise<void> {
  logger.debug('Going back to list');
  await agent.back();
  await sleep(1000);
}

/**
 * Enter image gallery from detail page
 */
export async function enterImageGallery(agent: AndroidAgent): Promise<void> {
  logger.debug('Entering image gallery');
  await agent.aiTap('房源的主图片');
  await sleep(1000);
}

/**
 * Navigate to next image in gallery
 */
export async function nextImage(agent: AndroidAgent): Promise<boolean> {
  logger.debug('Navigating to next image');

  // Swipe left to see next image
  await agent.aiAct('向左滑动查看下一张图片');
  await sleep(500);

  // Check if there's another image
  const hasNext = await agent.aiQuery<boolean>('是否还有下一张图片可以查看？返回 true 或 false');

  return hasNext;
}

/**
 * Exit image gallery
 */
export async function exitGallery(agent: AndroidAgent): Promise<void> {
  logger.debug('Exiting image gallery');
  await agent.back();
  await sleep(500);
}

/**
 * Show landlord phone number
 */
export async function showPhone(agent: AndroidAgent): Promise<string> {
  logger.debug('Showing phone number');

  // Click the yellow "致电" button to enter dial interface
  await agent.aiTap('黄色按钮，带有"致电"字样');
  await sleep(1000);

  // Extract phone number from dial interface (only digits)
  const phone = await agent.aiQuery<string>('提取拨号界面上的电话号码，只返回纯数字');

  // Go back 3 times to return to detail page
  await agent.back();
  await sleep(500);
  await agent.back();
  await sleep(500);
  await agent.back();
  await sleep(500);

  return phone;
}