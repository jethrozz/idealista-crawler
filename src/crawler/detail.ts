// src/crawler/detail.ts
import { Browser } from 'webdriverio';
import { AppiumAgent } from '@midscene/web';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';
import { Property, createProperty } from '../types/property';
import {
  enterImageGallery,
  nextImage,
  exitGallery,
  showPhone,
  goBackToList
} from './navigation';

/**
 * Capture a screenshot from the current screen
 */
export async function captureScreenshot(
  browser: Browser,
  outputPath: string
): Promise<string> {
  logger.debug('Capturing screenshot', { path: outputPath });

  // Ensure output directory exists
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Take screenshot using webdriverio
  const screenshot = await browser.takeScreenshot();

  // Save to file
  fs.writeFileSync(outputPath, screenshot, 'base64');

  logger.debug('Screenshot saved', { path: outputPath });

  return outputPath;
}

/**
 * Capture all gallery images for a property
 */
export async function captureGalleryImages(
  agent: AppiumAgent,
  browser: Browser,
  propertyId: string,
  outputDir: string
): Promise<string[]> {
  logger.info('Capturing gallery images', { propertyId });

  const screenshots: string[] = [];

  try {
    // Enter the gallery
    await enterImageGallery(agent);
    await sleep(500);

    // Capture first image
    const firstImagePath = path.join(outputDir, `${propertyId}_gallery_0.png`);
    await captureScreenshot(browser, firstImagePath);
    screenshots.push(firstImagePath);

    // Navigate through all images
    let imageIndex = 1;
    let hasMore = true;

    while (hasMore) {
      hasMore = await nextImage(agent);
      await sleep(300);

      if (hasMore) {
        const imagePath = path.join(outputDir, `${propertyId}_gallery_${imageIndex}.png`);
        await captureScreenshot(browser, imagePath);
        screenshots.push(imagePath);
        imageIndex++;

        // Safety limit
        if (imageIndex >= 30) {
          logger.warn('Gallery image limit reached', { propertyId, count: imageIndex });
          break;
        }
      }
    }

    // Exit gallery
    await exitGallery(agent);
    await sleep(500);

  } catch (error) {
    logger.error('Error capturing gallery images', {
      propertyId,
      error: (error as Error).message
    });
    // Try to exit gallery on error
    try {
      await exitGallery(agent);
    } catch {
      // Ignore exit errors
    }
  }

  logger.info('Gallery images captured', { propertyId, count: screenshots.length });

  return screenshots;
}

/**
 * Extract property data from detail page
 */
export async function extractPropertyData(
  agent: AppiumAgent,
  browser: Browser,
  index: number,
  outputDir: string
): Promise<Property> {
  logger.info('Extracting property data', { index });

  // Generate unique property ID
  const propertyId = `prop_${Date.now()}_${index}`;

  // Capture main screenshot
  const screenshotPath = path.join(outputDir, `${propertyId}_main.png`);
  await captureScreenshot(browser, screenshotPath);

  // Use AI to extract structured data from the page
  const extractedData = (await agent.aiQuery(
    '提取房产详情信息：标题(title)、价格(price，仅数字)、面积(area，平方米数)、房间数(rooms)、位置(location)、描述(description)'
  )) as {
    title: string;
    price: number;
    area: number;
    rooms: number;
    location: string;
    description: string;
  };

  // Capture gallery images
  const galleryScreenshots = await captureGalleryImages(agent, browser, propertyId, outputDir);

  // Try to get phone number
  let phone = '';
  try {
    phone = await showPhone(agent) || '';
    await sleep(300);
  } catch (error) {
    logger.warn('Could not extract phone number', { propertyId });
  }

  // Create property object
  const property = createProperty({
    id: propertyId,
    title: extractedData.title,
    price: extractedData.price,
    area: extractedData.area,
    rooms: extractedData.rooms,
    location: extractedData.location,
    description: extractedData.description,
    phone: phone,
    screenshots: [screenshotPath, ...galleryScreenshots],
  });

  logger.info('Property data extracted', {
    propertyId,
    title: property.title.substring(0, 50),
    price: property.price
  });

  return property;
}

/**
 * Process a single property detail page
 */
export async function processPropertyDetail(
  agent: AppiumAgent,
  browser: Browser,
  index: number,
  outputDir: string
): Promise<Property | null> {
  try {
    const property = await extractPropertyData(agent, browser, index, outputDir);
    return property;
  } catch (error) {
    logger.error('Failed to process property detail', {
      index,
      error: (error as Error).message
    });
    return null;
  }
}