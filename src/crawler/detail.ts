import { AndroidAgent } from '@midscene/android';
import { Property, createProperty } from '../types/property';
import {
  enterPropertyDetail,
  goBackToList,
  showPhone,
} from './navigation';
import { takeScreenshot } from './app';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = './output/screenshots';
const MAX_IMAGES = 5;

/**
 * Safely parse number from AI query result
 * Handles cases where result might be null, undefined, number, or object
 */
function safeParseNumber(value: unknown): number {
  if (value === null || value === undefined) {
    return 0;
  }

  // Convert to string if it's a number
  const strValue = typeof value === 'number' ? String(value) : String(value);

  // Extract digits and parse
  const digits = strValue.replace(/[^\d]/g, '');
  return parseInt(digits, 10) || 0;
}

/**
 * Capture images from gallery (max 5 images)
 */
export async function captureGalleryImages(
  agent: AndroidAgent,
  propertyId: string
): Promise<string[]> {
  logger.info('抓取房源图片', { propertyId });

  const folder = path.join(SCREENSHOT_DIR, propertyId);
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
  }

  const screenshots: string[] = [];

  // Scroll up from "查看完整描述" button to top
  await agent.aiScroll('查看完整描述', {
    scrollType: 'scrollToTop'
  });
  await sleep(500);

  // Click on the main image to enter vertical list
  await agent.aiTap('房源的主图片');
  await sleep(5000);

  // Check if images loaded, wait another 5 seconds if not
  const imagesLoaded = await agent.aiQuery<boolean>('图片列表是否已经加载出来？返回 true 或 false');
  if (!imagesLoaded) {
    logger.info('图片未加载，等待5秒');
    await sleep(5000);
  }

  // Click first image to enter display page
  await agent.aiTap('第一张图片');
  await sleep(1000);

  // Click image again to enter fullscreen
  await agent.aiTap('当前显示的图片');
  await sleep(500);

  // Capture first image
  const firstPath = path.join(folder, '01.png');
  await takeScreenshot(agent, firstPath);
  screenshots.push(firstPath);
  logger.debug('截图完成', { index: 1, path: firstPath });

  // Navigate through images (max 5)
  let imageIndex = 1;
  while (imageIndex < MAX_IMAGES) {
    // Swipe left to see next image
    try {
      await agent.aiAct('向左滑动查看下一张图片');
      await sleep(1000); // Wait for image to load after swipe

      // Capture image directly (no need to check hasNext in fullscreen mode)
      const imagePath = path.join(folder, `${String(imageIndex + 1).padStart(2, '0')}.png`);
      await takeScreenshot(agent, imagePath);
      screenshots.push(imagePath);
      logger.debug('截图完成', { index: imageIndex + 1, path: imagePath });

      imageIndex++;
    } catch (error) {
      logger.info('滑动失败，可能没有更多图片', { collected: screenshots.length, error: String(error) });
      break;
    }
  }

  // Exit gallery (need to go back multiple times)
  await agent.back(); // Exit fullscreen
  await sleep(500);
  await agent.back(); // Exit display page
  await sleep(500);
  await agent.back(); // Exit vertical list
  await sleep(500);

  logger.info('图片抓取完成', { count: screenshots.length, max: MAX_IMAGES });

  return screenshots;
}

/**
 * Extract description by scrolling and entering full description page
 */
export async function extractDescription(agent: AndroidAgent): Promise<string> {
  logger.debug('提取描述信息');

  // Scroll down 500 pixels from save button position
  await agent.aiScroll('保存按钮', {
    scrollType: 'singleAction',
    direction: 'down',
    distance: 500,
  });
  await sleep(500);

  // Click "查看完整描述" to enter description page
  await agent.aiTap('查看完整描述');
  await sleep(1000);

  // Extract text content from description page
  const description = await agent.aiQuery<string>('提取当前页面的所有文本内容，作为房源描述信息');

  // Go back to detail page
  await agent.back();
  await sleep(500);

  return description;
}

/**
 * Extract property data from detail page
 */
export async function extractPropertyData(
  agent: AndroidAgent,
  previewTitle: string
): Promise<Property> {
  logger.info('Extracting property data', { previewTitle });

  // Enter detail page by title
  await enterPropertyDetail(agent, previewTitle);
  await sleep(2000);

  // Extract basic info (use previewTitle as fallback for title)
  const extractedTitle = await agent.aiQuery<string>('提取当前页面的标题文字');
  const title = extractedTitle || previewTitle;
  const priceText = await agent.aiQuery<string>('提取当前页面的价格，只返回数字');
  const areaText = await agent.aiQuery<string>('提取当前页面的面积（平方米），只返回数字');
  const roomsText = await agent.aiQuery<string>('提取当前页面的房间数量，只返回数字');
  const location = await agent.aiQuery<string>('提取当前页面的位置或地址信息');

  // Parse numbers (use safeParseNumber to handle non-string results)
  const price = safeParseNumber(priceText);
  const area = safeParseNumber(areaText);
  const rooms = safeParseNumber(roomsText);

  // Get phone number
  const phone = await showPhone(agent);

  // Extract description with scroll and click
  const description = await extractDescription(agent);
  // Generate unique ID
  const propertyId = require('uuid').v4();

  // Capture screenshots
  const screenshots = await captureGalleryImages(agent, propertyId);

  // Create property object
  const property = createProperty({
    id: propertyId,
    title,
    price,
    area,
    rooms,
    location,
    description,
    phone,
    screenshots,
    crawledAt: new Date(),
  });

  // Go back to list
  await goBackToList(agent);

  logger.info('Property extracted', { id: propertyId, title });

  return property;
}