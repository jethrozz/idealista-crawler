import cv from '@techstark/opencv-js';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';

export interface WatermarkRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Track if OpenCV has been initialized
let opencvInitialized = false;
let opencvInitPromise: Promise<void> | null = null;

/**
 * Check if OpenCV WASM is ready
 */
function isCvReady(): boolean {
  try {
    return typeof cv.Mat === 'function' && typeof cv.getBuildInformation === 'function';
  } catch {
    return false;
  }
}

/**
 * Initialize OpenCV WASM module
 * Must be called before using any OpenCV functions
 */
export async function initOpenCV(): Promise<void> {
  if (opencvInitialized) {
    return;
  }

  if (opencvInitPromise) {
    return opencvInitPromise;
  }

  opencvInitPromise = new Promise<void>((resolve, reject) => {
    // If cv is already ready (WASM loaded)
    if (isCvReady()) {
      opencvInitialized = true;
      logger.debug('OpenCV already initialized');
      resolve();
      return;
    }

    // Poll for readiness with a timeout
    const maxAttempts = 60; // 60 attempts * 500ms = 30 seconds
    let attempts = 0;

    const checkReady = () => {
      attempts++;
      if (isCvReady()) {
        opencvInitialized = true;
        logger.debug('OpenCV initialized successfully');
        resolve();
        return;
      }

      if (attempts >= maxAttempts) {
        reject(new Error('OpenCV initialization timeout'));
        return;
      }

      setTimeout(checkReady, 500);
    };

    // Set up the runtime initialization callback as backup
    const originalCallback = cv.onRuntimeInitialized;
    cv.onRuntimeInitialized = () => {
      opencvInitialized = true;
      logger.debug('OpenCV initialized via callback');
      if (originalCallback) {
        originalCallback();
      }
      resolve();
    };

    // Start polling
    checkReady();
  });

  return opencvInitPromise;
}

/**
 * Detect watermark region by analyzing color patterns
 * Idealista watermarks typically appear in corners with specific color characteristics
 */
export async function detectWatermarkRegion(imagePath: string): Promise<WatermarkRegion> {
  await initOpenCV();

  const imageBuffer = await sharp(imagePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  // Create OpenCV Mat from image data (RGBA format)
  const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  mat.data.set(data);

  // Convert to grayscale for analysis
  const gray = new cv.Mat();
  cv.cvtColor(mat, gray, cv.COLOR_RGBA2GRAY);

  // Detect edges to find watermark boundaries
  const edges = new cv.Mat();
  cv.Canny(gray, edges, 50, 150);

  // Find contours
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

  // Look for small rectangular contours in corners (typical watermark pattern)
  let watermarkRegion: WatermarkRegion = { x: 0, y: 0, width: 0, height: 0 };

  const cornerThreshold = Math.min(info.width, info.height) * 0.15; // Check within 15% of corners

  // Get the number of contours - size() returns a number at runtime but Size in types
  const numContours = (contours as unknown as { size(): number }).size();

  for (let i = 0; i < numContours; i++) {
    const contour = contours.get(i);
    const boundingRect = cv.boundingRect(contour);

    // Check if contour is in corner region and small enough to be watermark
    const isInCorner = (
      (boundingRect.x < cornerThreshold || boundingRect.x > info.width - cornerThreshold - boundingRect.width) &&
      (boundingRect.y < cornerThreshold || boundingRect.y > info.height - cornerThreshold - boundingRect.height)
    );

    const isSmallEnough = boundingRect.width < info.width * 0.3 && boundingRect.height < info.height * 0.15;

    if (isInCorner && isSmallEnough && boundingRect.width > 20 && boundingRect.height > 10) {
      watermarkRegion = {
        x: boundingRect.x,
        y: boundingRect.y,
        width: boundingRect.width,
        height: boundingRect.height,
      };
      break;
    }
  }

  // Cleanup OpenCV objects
  mat.delete();
  gray.delete();
  edges.delete();
  contours.delete();
  hierarchy.delete();

  logger.debug('Detected watermark region', { ...watermarkRegion });

  return watermarkRegion;
}

/**
 * Remove watermark using OpenCV inpainting
 */
export async function removeWatermark(
  imagePath: string,
  outputPath: string
): Promise<void> {
  await initOpenCV();

  try {
    const imageBuffer = await sharp(imagePath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { data, info } = imageBuffer;

    // Create Mat from image (RGBA format)
    const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
    mat.data.set(data);

    // Detect watermark region
    const region = await detectWatermarkRegion(imagePath);

    // Create mask for inpainting (single channel, 8-bit)
    // Mat.zeros returns MatExpr in types but Mat at runtime, so we cast
    const mask = cv.Mat.zeros(info.height, info.width, cv.CV_8UC1) as cv.Mat;

    // Draw rectangle on mask for watermark region
    if (region.width > 0 && region.height > 0) {
      // Draw filled rectangle on mask
      const color = new cv.Scalar(255);
      const pt1 = new cv.Point(region.x, region.y);
      const pt2 = new cv.Point(region.x + region.width, region.y + region.height);
      cv.rectangle(mask, pt1, pt2, color, -1, cv.LINE_8, 0);
    }

    // For inpainting, we need RGB format (3 channels)
    const matRGB = new cv.Mat();
    cv.cvtColor(mat, matRGB, cv.COLOR_RGBA2RGB);

    // Apply inpainting
    const result = new cv.Mat();
    cv.inpaint(matRGB, mask, result, 3, cv.INPAINT_TELEA);

    // Convert result back to RGBA for saving
    const resultRGBA = new cv.Mat();
    cv.cvtColor(result, resultRGBA, cv.COLOR_RGB2RGBA);

    // Convert result to buffer and save
    const resultData = Uint8Array.from(resultRGBA.data);
    await sharp(Buffer.from(resultData), {
      raw: {
        width: info.width,
        height: info.height,
        channels: 4,
      },
    }).png().toFile(outputPath);

    // Cleanup OpenCV objects
    mat.delete();
    matRGB.delete();
    mask.delete();
    result.delete();
    resultRGBA.delete();

    logger.info('Watermark removed', { input: imagePath, output: outputPath });
  } catch (error) {
    logger.error('Failed to remove watermark', { path: imagePath, error: String(error) });
    // Copy original file as fallback
    fs.copyFileSync(imagePath, outputPath);
  }
}

/**
 * Process all screenshots in a folder
 */
export async function processScreenshotsInFolder(
  folderPath: string
): Promise<string[]> {
  await initOpenCV();

  const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.png'));
  const processedPaths: string[] = [];

  for (const file of files) {
    const inputPath = path.join(folderPath, file);
    const outputPath = path.join(folderPath, `processed-${file}`);

    await removeWatermark(inputPath, outputPath);
    processedPaths.push(outputPath);

    // Remove original file
    fs.unlinkSync(inputPath);

    // Rename processed file to original name
    fs.renameSync(outputPath, inputPath);
  }

  return processedPaths;
}