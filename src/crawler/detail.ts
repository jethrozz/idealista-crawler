import { AndroidAgent } from '@midscene/android';
import { Property, createProperty } from '../types/property';
import {
  enterPropertyDetail,
  goBackToList,
  enterImageGallery,
  nextImage,
  exitGallery,
  showPhone,
} from './navigation';
import { takeScreenshot } from './app';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = './output/screenshots';

/**
 * Capture all images from gallery
 */
export async function captureGalleryImages(
  agent: AndroidAgent,
  propertyId: string
): Promise<string[]> {
  logger.info('Capturing gallery images', { propertyId });

  const folder = path.join(SCREENSHOT_DIR, propertyId);
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
  }

  const screenshots: string[] = [];
  let imageIndex = 0;

  // Enter gallery
  await enterImageGallery(agent);

  // Capture first image
  const firstPath = path.join(folder, `${String(imageIndex + 1).padStart(2, '0')}.png`);
  await takeScreenshot(agent, firstPath);
  screenshots.push(firstPath);
  imageIndex++;

  // Navigate through all images
  let hasNext = true;
  while (hasNext) {
    hasNext = await nextImage(agent);

    if (hasNext) {
      const imagePath = path.join(folder, `${String(imageIndex + 1).padStart(2, '0')}.png`);
      await takeScreenshot(agent, imagePath);
      screenshots.push(imagePath);
      imageIndex++;

      // Safety limit
      if (imageIndex >= 30) {
        logger.warn('Reached max image capture limit', { limit: 30 });
        break;
      }
    }
  }

  // Exit gallery
  await exitGallery(agent);

  logger.info('Gallery capture completed', { count: screenshots.length });

  return screenshots;
}

/**
 * Extract description by scrolling and entering full description page
 */
export async function extractDescription(agent: AndroidAgent): Promise<string> {
  logger.debug('Extracting full description');

  // Scroll down 500 pixels from save button position
  await agent.aiAct('找到"保存"按钮的位置，然后从该位置向下滚动500像素');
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

  // Extract description with scroll and click
  const description = await extractDescription(agent);

  // Parse numbers
  const price = parseInt(priceText.replace(/[^\d]/g, ''), 10) || 0;
  const area = parseInt(areaText.replace(/[^\d]/g, ''), 10) || 0;
  const rooms = parseInt(roomsText.replace(/[^\d]/g, ''), 10) || 0;

  // Get phone number
  const phone = await showPhone(agent);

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