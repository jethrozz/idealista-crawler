import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';
import { WatermarkRegion, inpaintRegion, detectIdealistaWatermarks, cropToContentArea, initOpenCV } from './watermark';
import { detectWatermarksWithGLM } from './watermark-glm';
import { WatermarkConfig, validateConfig } from './watermark-config';

/**
 * Process watermark removal with unified strategy
 */
export async function processWatermark(
  imagePath: string,
  outputPath: string,
  config: WatermarkConfig
): Promise<void> {
  validateConfig(config);
  await initOpenCV();

  logger.info('Starting watermark processing', {
    path: imagePath,
    strategy: config.detectionStrategy,
    inpaintMethod: config.inpaintMethod,
  });

  try {
    // Step 1: Crop to content area (skip for fixed strategy)
    let croppedPath = imagePath;
    if (config.detectionStrategy !== 'fixed') {
      croppedPath = outputPath.replace('.png', '-cropped.png');
      await cropToContentArea(imagePath, croppedPath);
    }

    // Step 2: Detect watermarks based on strategy
    let regions: WatermarkRegion[] = [];
    let detectionSource = '';

    if (config.detectionStrategy === 'fixed') {
      // Use fixed regions from config
      regions = config.fixedRegions || [];
      detectionSource = 'fixed';
      logger.info('Using fixed watermark regions', { regions });
    } else if (config.detectionStrategy === 'opencv') {
      regions = await detectIdealistaWatermarks(croppedPath);
      detectionSource = 'opencv';
    } else {
      // Try GLM first
      try {
        regions = await detectWatermarksWithGLM(croppedPath, config.glm);
        detectionSource = 'glm';
      } catch (glmError) {
        logger.warn('GLM detection failed, falling back to OpenCV', {
          error: String(glmError),
        });

        if (config.detectionStrategy === 'glm-fallback-opencv') {
          regions = await detectIdealistaWatermarks(croppedPath);
          detectionSource = 'opencv-fallback';
        } else {
          throw glmError;
        }
      }
    }

    logger.info('Watermark detection complete', {
      source: detectionSource,
      regionsFound: regions.length,
    });

    // Step 3: Inpaint if regions found
    if (regions.length === 0) {
      if (config.detectionStrategy === 'fixed') {
        fs.copyFileSync(imagePath, outputPath);
      } else {
        fs.copyFileSync(croppedPath, outputPath);
        if (croppedPath !== imagePath) fs.unlinkSync(croppedPath);
      }
      logger.info('No watermarks detected, saved image');
      return;
    }

    // For fixed strategy, use original image path
    const sourcePath = config.detectionStrategy === 'fixed' ? imagePath : croppedPath;
    await inpaintRegion(sourcePath, regions, outputPath, config.inpaintMethod, config.inpaintRadius);

    // Cleanup cropped file if created
    if (croppedPath !== imagePath) {
      fs.unlinkSync(croppedPath);
    }
    logger.info('Watermark processing complete', { outputPath });
  } catch (error) {
    logger.error('Watermark processing failed', { path: imagePath, error: String(error) });
    fs.copyFileSync(imagePath, outputPath);
  }
}

/**
 * Process all images in folder with unified strategy
 */
export async function processFolderWithConfig(
  folderPath: string,
  config: WatermarkConfig
): Promise<string[]> {
  const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.png'));
  const processedPaths: string[] = [];

  logger.info('Processing folder', { folder: folderPath, count: files.length });

  for (const file of files) {
    const inputPath = path.join(folderPath, file);
    const outputPath = path.join(folderPath, `processed-${file}`);

    await processWatermark(inputPath, outputPath, config);
    processedPaths.push(outputPath);

    fs.unlinkSync(inputPath);
    fs.renameSync(outputPath, inputPath);
  }

  logger.info('Folder processing complete', { count: processedPaths.length });
  return processedPaths;
}