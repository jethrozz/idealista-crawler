import { AndroidAgent } from '@midscene/android';
import { SearchConfig } from '../types/config';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';
import { bool } from 'sharp';

/**
 * Navigate to search and input city
 */
export async function navigateToSearch(
  agent: AndroidAgent,
  config: SearchConfig
): Promise<void> {
  logger.info('进入房源搜索页面', { city: config.city });
  const isSelected = await agent.aiBoolean('是否已经选择了城市 "${config.city}"？返回 true 或 false');
  if (!isSelected) {
    logger.info('开始选择城市', { city: config.city });
    await agent.aiTap(`地址输入框`);
    await sleep(500);
    await agent.aiTap(`城市输入框`);
    await sleep(500);
    await agent.aiInput('输入框', { value: config.city });
    await sleep(500);
    await agent.aiTap(`第一个搜索结果`);
    await sleep(500);
    await agent.aiTap(`黄色按钮 带有"广告"字样`);
    await sleep(1000);
  }else {
    logger.info('点击查找按钮');
    await agent.aiTap(`查找按钮`);
    await sleep(1000);
  }
  // Wait for results
  await sleep(20*1000);

  logger.info('房源列表搜索完成');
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
  logger.info('进入房源详情页', { title });
  await agent.aiTap(`"${title}"`);
  await sleep(1000);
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
  logger.debug('进入房源图片画廊');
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