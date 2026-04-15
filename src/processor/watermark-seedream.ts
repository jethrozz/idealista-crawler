import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { logger } from '../utils/logger';
import { SeedreamConfig } from './watermark-config';

const SEEDREAM_API_URL = 'https://ark.cn-beijing.volces.com/api/v3/images/generations';

/**
 * Read image file and convert to base64 data URL format
 */
function imageToBase64DataUrl(imagePath: string): string {
  const buffer = fs.readFileSync(imagePath);
  const base64 = buffer.toString('base64');
  const ext = path.extname(imagePath).toLowerCase().slice(1);
  const format = ext === 'jpg' ? 'jpeg' : ext || 'png';
  return `data:image/${format};base64,${base64}`;
}

/**
 * Download image from URL and save to file
 */
async function downloadImage(url: string, outputPath: string): Promise<void> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`Failed to download image: ${response.status} ${response.statusText}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, buffer);
}

/**
 * Call doubao-seedream-4.0 API to remove watermark
 */
async function callSeedreamAPI(
  imageBase64Url: string,
  width: number,
  height: number,
  config: SeedreamConfig
): Promise<string> {
  const body = JSON.stringify({
    model: config.endpointId,
    prompt: config.prompt,
    image: [{ url: imageBase64Url }],
    size: `${width}x${height}`,
    output_format: 'png',
    watermark: false,
  });

  logger.info('Calling Seedream API', {
    endpointId: config.endpointId,
    size: `${width}x${height}`,
    promptLength: config.prompt.length,
  });

  const response = await fetch(SEEDREAM_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
    },
    body,
    signal: AbortSignal.timeout(config.timeout),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Seedream API error: ${response.status} - ${errorText}`);
  }

  const json = await response.json() as {
    data: Array<{ url: string; size: string }>;
    error?: { code: string; message: string };
  };

  if (json.error) {
    throw new Error(`Seedream API error: ${json.error.code} - ${json.error.message}`);
  }

  if (!json.data || json.data.length === 0 || !json.data[0].url) {
    throw new Error('Seedream API returned no image data');
  }

  logger.info('Seedream API response', {
    imageSize: json.data[0].size,
  });

  return json.data[0].url;
}

/**
 * Remove watermark using doubao-seedream-4.0 API
 * Sends image as base64, receives generated image URL, downloads and saves
 */
export async function removeWatermarkWithSeedream(
  imagePath: string,
  outputPath: string,
  config: SeedreamConfig
): Promise<void> {
  try {
    // 1. Read image and convert to base64
    const imageBase64Url = imageToBase64DataUrl(imagePath);

    // 2. Get image dimensions
    const metadata = await sharp(imagePath).metadata();
    const width = metadata.width || 2048;
    const height = metadata.height || 2048;

    logger.info('Starting Seedream watermark removal', {
      imagePath,
      width,
      height,
    });

    // 3. Call Seedream API
    const resultUrl = await callSeedreamAPI(imageBase64Url, width, height, config);

    // 4. Download result image
    await downloadImage(resultUrl, outputPath);

    logger.info('Seedream watermark removal complete', { outputPath });
  } catch (error) {
    logger.error('Seedream watermark removal failed', {
      path: imagePath,
      error: String(error),
    });
    throw error;
  }
}