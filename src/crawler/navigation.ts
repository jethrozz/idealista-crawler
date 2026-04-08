// src/crawler/navigation.ts
import { AppiumAgent } from '@midscene/web';
import { SearchConfig } from '../types/config';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';

/**
 * Navigate to search page with city and filters applied
 */
export async function navigateToSearch(
  agent: AppiumAgent,
  config: SearchConfig
): Promise<void> {
  logger.info('Navigating to search', { city: config.city, type: config.propertyType });

  // Open search by tapping search bar or search icon
  await agent.aiAction('点击搜索栏或搜索图标打开搜索页面');

  // Wait for search page to load
  await sleep(1000);

  // Enter city name in search field
  await agent.aiAction(`在搜索框中输入城市名称: ${config.city}`);

  // Wait for search suggestions
  await sleep(500);

  // Select the city from suggestions
  await agent.aiAction(`从搜索建议中选择 ${config.city}`);

  // Wait for results to load
  await sleep(1000);

  // Select property type (rent or sale)
  const typeText = config.propertyType === 'rent' ? '租房' : '买房';
  await agent.aiAction(`选择房产类型: ${typeText}`);

  // Wait for filter update
  await sleep(500);

  // Apply filters if specified
  if (config.filters.priceMin !== undefined || config.filters.priceMax !== undefined) {
    await agent.aiAction('打开价格筛选器');
    await sleep(300);

    if (config.filters.priceMin !== undefined) {
      await agent.aiAction(`设置最低价格为 ${config.filters.priceMin}`);
    }
    if (config.filters.priceMax !== undefined) {
      await agent.aiAction(`设置最高价格为 ${config.filters.priceMax}`);
    }
    await agent.aiAction('确认价格筛选');
    await sleep(500);
  }

  if (config.filters.areaMin !== undefined) {
    await agent.aiAction('打开面积筛选器');
    await sleep(300);
    await agent.aiAction(`设置最小面积为 ${config.filters.areaMin} 平方米`);
    await agent.aiAction('确认面积筛选');
    await sleep(500);
  }

  if (config.filters.roomsMin !== undefined) {
    await agent.aiAction('打开房间数筛选器');
    await sleep(300);
    await agent.aiAction(`设置最少房间数为 ${config.filters.roomsMin}`);
    await agent.aiAction('确认房间数筛选');
    await sleep(500);
  }

  // Apply/confirm filters
  await agent.aiAction('确认并应用所有筛选条件');

  // Wait for filtered results
  await sleep(1500);

  logger.info('Search navigation completed');
}

/**
 * Scroll down to load more property results
 */
export async function scrollForMoreResults(agent: AppiumAgent): Promise<boolean> {
  logger.debug('Scrolling for more results');

  // Scroll down on the list
  await agent.aiAction('在房产列表上向下滑动加载更多结果');

  // Wait for loading
  await sleep(2000);

  // Check if there are more results (no "end of results" indicator)
  const hasMore = (await agent.aiQuery('检查是否还有更多房产结果，如果没有"已显示全部结果"或类似的结束提示则返回true')) as boolean;

  logger.debug('Scroll result', { hasMore });

  return hasMore;
}

/**
 * Enter property detail page by tapping on list item
 */
export async function enterPropertyDetail(agent: AppiumAgent, index: number): Promise<void> {
  logger.info('Entering property detail', { index });

  // Tap on the property item at the given index
  await agent.aiAction(`点击列表中第 ${index + 1} 个房产条目进入详情页`);

  // Wait for detail page to load
  await sleep(1500);

  logger.info('Property detail page loaded');
}

/**
 * Go back to the property list from detail page
 */
export async function goBackToList(agent: AppiumAgent): Promise<void> {
  logger.debug('Going back to list');

  // Tap back button
  await agent.aiAction('点击返回按钮返回房产列表');

  // Wait for list to load
  await sleep(1000);

  logger.debug('Returned to list');
}

/**
 * Enter image gallery view
 */
export async function enterImageGallery(agent: AppiumAgent): Promise<void> {
  logger.debug('Entering image gallery');

  // Tap on the main image to open gallery
  await agent.aiAction('点击房产主图片进入图片画廊');

  // Wait for gallery to open
  await sleep(500);

  logger.debug('Image gallery opened');
}

/**
 * Navigate to next image in gallery
 */
export async function nextImage(agent: AppiumAgent): Promise<boolean> {
  logger.debug('Navigating to next image');

  // Swipe left to next image
  await agent.aiAction('在图片上向左滑动查看下一张图片');

  // Wait for animation
  await sleep(300);

  // Check if there are more images
  const hasMore = (await agent.aiQuery('检查是否还有下一张图片可以查看，如果有下一张图片可滑动则返回true')) as boolean;

  logger.debug('Next image result', { hasMore });

  return hasMore;
}

/**
 * Exit image gallery view
 */
export async function exitGallery(agent: AppiumAgent): Promise<void> {
  logger.debug('Exiting image gallery');

  // Tap close button or swipe down to close
  await agent.aiAction('点击关闭按钮或向下滑动关闭图片画廊');

  // Wait for gallery to close
  await sleep(500);

  logger.debug('Image gallery closed');
}

/**
 * Show landlord phone number
 */
export async function showPhone(agent: AppiumAgent): Promise<string | null> {
  logger.debug('Showing phone number');

  // Tap on show phone button
  await agent.aiAction('点击显示电话号码按钮');

  // Wait for phone to appear
  await sleep(500);

  // Extract phone number
  const phone = (await agent.aiQuery('提取显示的电话号码，如果没有则返回null')) as string | null;

  if (phone) {
    logger.info('Phone number extracted', { phone });
  } else {
    logger.warn('No phone number found');
  }

  return phone;
}