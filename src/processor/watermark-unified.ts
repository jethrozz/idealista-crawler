import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';
import { WatermarkRegion, inpaintRegion, detectIdealistaWatermarks, cropToContentArea, initOpenCV } from './watermark';
import { detectWatermarksWithGLM } from './watermark-glm';
import { removeWatermarkWithMeitu } from './watermark-meitu';
import { removeWatermarkWithSeedream } from './watermark-seedream';
import { WatermarkConfig, validateConfig, DEFAULT_FIXED_REGIONS } from './watermark-config';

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
    if (config.detectionStrategy !== 'fixed' && config.detectionStrategy !== 'meitu' && config.detectionStrategy !== 'seedream') {
      croppedPath = outputPath.replace('.png', '-cropped.png');
      await cropToContentArea(imagePath, croppedPath);
    }

    // Step 2: Detect watermarks based on strategy
    let regions: WatermarkRegion[] = [];
    let detectionSource = '';

    if (config.detectionStrategy === 'fixed') {
      logger.info('使用固定去水印', { outputPath });
      regions = config.fixedRegions || [];
      detectionSource = 'fixed';
      logger.info('Using fixed watermark regions', { regions });
    } else if (config.detectionStrategy === 'meitu') {
      logger.info('使用美图去水印', { outputPath });
      // Meitu AI handles removal using pre-configured watermark URLs as masks
      const watermarkUrls = config.meitu.watermarkUrls.split(',').map(url => url.trim());
      await removeWatermarkWithMeitu(imagePath, outputPath, watermarkUrls, config.meitu);
      logger.info('Meitu watermark removal complete', { outputPath });
      return;
    } else if (config.detectionStrategy === 'seedream') {
      logger.info('使用豆包去水印', { outputPath });

      // Step 1: 先裁剪图片到临时文件（sharp 不支持同文件输入输出）
      const croppedPath = imagePath.replace('.png', '-cropped.png');

      try {
        await cropToContentArea(imagePath, croppedPath);
        logger.info('裁剪完成', { croppedPath });

        // 用裁剪后的文件覆盖原图
        fs.copyFileSync(croppedPath, imagePath);
        fs.unlinkSync(croppedPath);
        logger.info('已覆盖原图', { path: imagePath });
      } catch (cropError) {
        logger.error('裁剪失败，使用原图', { error: String(cropError) });
      }

      // Step 2: 用 Seedream 对图片进行去水印（基于裁剪后的图片）
      try {
        await removeWatermarkWithSeedream(imagePath, outputPath, config.seedream);
        logger.info('Seedream watermark removal complete', { outputPath });
      } catch (seedreamError) {
        logger.warn('Seedream API 失败，保存裁剪后的图片', { error: String(seedreamError) });
        // API 失败时，保存裁剪后的图片
        fs.copyFileSync(imagePath, outputPath);
      }
      return;
    } else if (config.detectionStrategy === 'opencv') {
      logger.info('使用OpenCV去水印', { outputPath });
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