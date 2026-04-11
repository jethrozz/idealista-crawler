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

export type InpaintMethod = 'telea' | 'ns' | 'blur' | 'smooth';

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
      logger.debug('OpenCV 已初始化');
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
        logger.debug('OpenCV 初始化成功');
        resolve();
        return;
      }

      if (attempts >= maxAttempts) {
        reject(new Error('OpenCV 初始化超时'));
        return;
      }

      setTimeout(checkReady, 500);
    };

    // Set up the runtime initialization callback as backup
    const originalCallback = cv.onRuntimeInitialized;
    cv.onRuntimeInitialized = () => {
      opencvInitialized = true;
      logger.debug('OpenCV 通过回调初始化');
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
 * 判断一行是否主要是黑白文字（非实际图片内容）
 * 用于跳过图片上方的文字描述区域
 */
function isBlackWhiteTextRow(
  mat: cv.Mat,
  y: number,
  width: number,
  blackThreshold: number
): boolean {
  let blackCount = 0;
  let whiteCount = 0;
  let colorCount = 0; // 彩色或灰色（非纯黑白）

  for (let x = 0; x < width; x++) {
    const idx = y * width + x;
    const pixel = mat.data[idx];

    if (pixel <= blackThreshold) {
      blackCount++;
    } else if (pixel >= 250) {
      whiteCount++;
    } else {
      colorCount++;
    }
  }

  const total = width;
  const blackRatio = blackCount / total;
  const whiteRatio = whiteCount / total;
  const colorRatio = colorCount / total;

  // 如果彩色/灰色像素占比超过 30%，说明是有实际内容的行
  if (colorRatio > 0.3) {
    return false;
  }

  // 如果主要是黑白两色，且白色（文字）比例在 5%-50% 之间，很可能是文字描述区域
  if (colorRatio < 0.15 && whiteRatio > 0.05 && whiteRatio < 0.5) {
    return true;
  }

  return false;
}

/**
 * 裁剪图片中间有效区域，去除上下黑色边框和文字描述区域
 * @param imagePath 输入图片路径
 * @param outputPath 输出图片路径
 * @returns 裁剪后的图片尺寸
 */
export async function cropToContentArea(
  imagePath: string,
  outputPath: string
): Promise<{ width: number; height: number }> {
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

  // 黑色像素阈值（接近黑色的都视为黑色）
  const blackThreshold = 30;

  let topY = 0;
  let bottomY = info.height - 1;

  // 从上往下找第一个有效内容行（跳过纯黑边框和文字描述区域）
  for (let y = 0; y < info.height; y++) {
    // 先检查是否是文字描述区域（黑白文字）
    if (isBlackWhiteTextRow(gray, y, info.width, blackThreshold)) {
      continue; // 跳过文字描述行，继续向下
    }

    // 检查是否有实际图片内容
    let hasContent = false;
    let colorPixelCount = 0;

    for (let x = 0; x < info.width; x++) {
      const pixel = gray.data[y * info.width + x];
      if (pixel > blackThreshold) {
        hasContent = true;
        if (pixel < 250) {
          colorPixelCount++; // 非纯白的像素
        }
      }
    }

    // 如果有内容且彩色像素占比超过 15%，认为是有效图片区域
    if (hasContent && colorPixelCount / info.width > 0.15) {
      topY = y;
      break;
    }
  }

  // 从下往上找第一个非黑色行
  for (let y = info.height - 1; y >= 0; y--) {
    let hasContent = false;
    for (let x = 0; x < info.width; x++) {
      const pixel = gray.data[y * info.width + x];
      if (pixel > blackThreshold) {
        hasContent = true;
        break;
      }
    }
    if (hasContent) {
      bottomY = y;
      break;
    }
  }

  // 清理 OpenCV 对象
  mat.delete();
  gray.delete();

  // 计算裁剪区域
  const cropHeight = bottomY - topY + 1;

  logger.debug('裁剪图片区域', {
    originalHeight: info.height,
    topY,
    bottomY,
    cropHeight
  });

  // 使用 sharp 裁剪并保存
  await sharp(imagePath)
    .extract({
      left: 0,
      top: topY,
      width: info.width,
      height: cropHeight
    })
    .toFile(outputPath);

  return { width: info.width, height: cropHeight };
}

/**
 * 检测 idealista 水印区域（可能多个）
 * idealista 水印颜色为 #969796，可能出现在图片角落或中间
 * 需要区分水印和家具（如沙发）
 */
export async function detectIdealistaWatermarks(imagePath: string): Promise<WatermarkRegion[]> {
  await initOpenCV();

  const imageBuffer = await sharp(imagePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  // Create OpenCV Mat from image data (RGBA format)
  const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  mat.data.set(data);

  // Convert to RGB for color detection
  const matRGB = new cv.Mat();
  cv.cvtColor(mat, matRGB, cv.COLOR_RGBA2RGB);

  // 检测 #969796 颜色 (RGB: 150, 151, 150)
  // 设置颜色范围，允许一定误差 ±25
  const targetR = 150, targetG = 151, targetB = 150;
  const tolerance = 25;

  // 使用 Scalar 创建上下限
  const lower = new cv.Mat(matRGB.rows, matRGB.cols, matRGB.type());
  const upper = new cv.Mat(matRGB.rows, matRGB.cols, matRGB.type());

  const lowerScalar = new cv.Scalar(
    Math.max(0, targetB - tolerance),
    Math.max(0, targetG - tolerance),
    Math.max(0, targetR - tolerance),
    0
  );
  const upperScalar = new cv.Scalar(
    Math.min(255, targetB + tolerance),
    Math.min(255, targetG + tolerance),
    Math.min(255, targetR + tolerance),
    255
  );

  lower.setTo(lowerScalar);
  upper.setTo(upperScalar);

  const colorMask = new cv.Mat();
  cv.inRange(matRGB, lower, upper, colorMask);

  // 形态学操作，去除噪点
  const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
  const cleanedMask = new cv.Mat();
  cv.morphologyEx(colorMask, cleanedMask, cv.MORPH_CLOSE, kernel);
  cv.morphologyEx(cleanedMask, cleanedMask, cv.MORPH_OPEN, kernel);

  // 查找轮廓
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(cleanedMask, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

  const watermarkRegions: WatermarkRegion[] = [];

  // 角落区域定义
  const cornerMarginX = info.width * 0.25;
  const cornerMarginY = info.height * 0.20;

  // 水印尺寸特征
  const minWatermarkWidth = 40;
  const minWatermarkHeight = 8;
  const maxWatermarkWidth = info.width * 0.40;
  const maxWatermarkHeight = info.height * 0.10;

  const numContours = (contours as unknown as { size(): number }).size();

  for (let i = 0; i < numContours; i++) {
    const contour = contours.get(i);
    const boundingRect = cv.boundingRect(contour);

    // 计算轮廓面积和凸包面积比（用于判断形状规则度）
    const area = cv.contourArea(contour);
    const hull = new cv.Mat();
    cv.convexHull(contour, hull);
    const hullArea = cv.contourArea(hull);
    const solidity = hullArea > 0 ? area / hullArea : 0;

    // 检查是否在角落区域
    const isInCorner = (
      (boundingRect.x < cornerMarginX ||
       boundingRect.x + boundingRect.width > info.width - cornerMarginX) &&
      (boundingRect.y < cornerMarginY ||
       boundingRect.y + boundingRect.height > info.height - cornerMarginY)
    );

    // 检查尺寸是否符合水印特征
    const isValidSize = (
      boundingRect.width >= minWatermarkWidth &&
      boundingRect.height >= minWatermarkHeight &&
      boundingRect.width <= maxWatermarkWidth &&
      boundingRect.height <= maxWatermarkHeight
    );

    // 检查宽高比（水印通常是扁平的文字）
    const aspectRatio = boundingRect.width / boundingRect.height;
    const isValidAspectRatio = aspectRatio > 1.5 && aspectRatio < 25;

    // 判断是否为水印
    // 角落区域：条件较宽松
    // 中间区域：需要更高的 solidity (> 0.4) 且宽高比更严格
    const isWatermark = isInCorner
      ? isValidSize && isValidAspectRatio
      : isValidSize && isValidAspectRatio && solidity > 0.35;

    if (isWatermark) {
      watermarkRegions.push({
        x: Math.max(0, boundingRect.x - 8),
        y: Math.max(0, boundingRect.y - 5),
        width: Math.min(info.width - boundingRect.x, boundingRect.width + 16),
        height: Math.min(info.height - boundingRect.y, boundingRect.height + 10),
      });

      logger.debug('检测到水印', {
        x: boundingRect.x,
        y: boundingRect.y,
        width: boundingRect.width,
        height: boundingRect.height,
        aspectRatio: aspectRatio.toFixed(2),
        solidity: solidity.toFixed(2),
        isInCorner
      });
    }

    hull.delete();
  }

  // Cleanup OpenCV objects
  mat.delete();
  matRGB.delete();
  colorMask.delete();
  cleanedMask.delete();
  lower.delete();
  upper.delete();
  kernel.delete();
  contours.delete();
  hierarchy.delete();

  logger.debug('检测到水印数量', { count: watermarkRegions.length });

  return watermarkRegions;
}

/**
 * 在指定区域附近精确定位水印
 * 用于 GLM 返回的大概坐标，用 OpenCV 颜色检测精确定位
 * @param imagePath 图片路径
 * @param glmRegion GLM 返回的大概坐标
 * @param expandRadius 扩展半径（默认40像素）
 * @returns 精确的水印坐标，如果未找到则返回原坐标
 */
export async function refineWatermarkRegion(
  imagePath: string,
  glmRegion: WatermarkRegion,
  expandRadius: number = 40
): Promise<WatermarkRegion> {
  await initOpenCV();

  const imageBuffer = await sharp(imagePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  // Create OpenCV Mat
  const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  mat.data.set(data);

  // Convert to RGB
  const matRGB = new cv.Mat();
  cv.cvtColor(mat, matRGB, cv.COLOR_RGBA2RGB);

  // 定义搜索区域（GLM坐标 ± expandRadius）
  const searchX = Math.max(0, glmRegion.x - expandRadius);
  const searchY = Math.max(0, glmRegion.y - expandRadius);
  const searchWidth = Math.min(info.width - searchX, glmRegion.width + 2 * expandRadius);
  const searchHeight = Math.min(info.height - searchY, glmRegion.height + 2 * expandRadius);

  logger.debug('搜索区域', {
    glm: glmRegion,
    search: { x: searchX, y: searchY, w: searchWidth, h: searchHeight },
    expandRadius
  });

  // 检测 #969796 颜色
  const targetR = 150, targetG = 151, targetB = 150;
  const tolerance = 25;

  const lower = new cv.Mat(matRGB.rows, matRGB.cols, matRGB.type());
  const upper = new cv.Mat(matRGB.rows, matRGB.cols, matRGB.type());

  lower.setTo(new cv.Scalar(
    Math.max(0, targetB - tolerance),
    Math.max(0, targetG - tolerance),
    Math.max(0, targetR - tolerance),
    0
  ));
  upper.setTo(new cv.Scalar(
    Math.min(255, targetB + tolerance),
    Math.min(255, targetG + tolerance),
    Math.min(255, targetR + tolerance),
    255
  ));

  const colorMask = new cv.Mat();
  cv.inRange(matRGB, lower, upper, colorMask);

  // 形态学操作
  const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
  cv.morphologyEx(colorMask, colorMask, cv.MORPH_CLOSE, kernel);
  cv.morphologyEx(colorMask, colorMask, cv.MORPH_OPEN, kernel);

  // 查找轮廓
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(colorMask, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

  // 在搜索区域内找最匹配的轮廓
  const numContours = (contours as unknown as { size(): number }).size();
  let bestRegion: WatermarkRegion | null = null;
  let bestScore = 0;

  for (let i = 0; i < numContours; i++) {
    const contour = contours.get(i);
    const boundingRect = cv.boundingRect(contour);

    // 检查轮廓是否在搜索区域内
    const centerX = boundingRect.x + boundingRect.width / 2;
    const centerY = boundingRect.y + boundingRect.height / 2;

    const isInSearchArea = (
      centerX >= searchX && centerX <= searchX + searchWidth &&
      centerY >= searchY && centerY <= searchY + searchHeight
    );

    if (!isInSearchArea) {
      continue;
    }

    // 计算匹配分数：尺寸合适 + 距离 GLM 中心近
    const aspectRatio = boundingRect.width / boundingRect.height;
    const isFlatText = aspectRatio > 2 && aspectRatio < 20; // 水印通常是扁平文字
    const hasValidSize = boundingRect.width >= 30 && boundingRect.height >= 8;

    if (isFlatText && hasValidSize) {
      // 计算与 GLM 中心的距离
      const glmCenterX = glmRegion.x + glmRegion.width / 2;
      const glmCenterY = glmRegion.y + glmRegion.height / 2;
      const distance = Math.sqrt(
        Math.pow(centerX - glmCenterX, 2) + Math.pow(centerY - glmCenterY, 2)
      );

      // 分数：尺寸越大越好，距离越近越好
      const sizeScore = boundingRect.width * boundingRect.height;
      const distanceScore = Math.max(0, 100 - distance); // 距离100像素内得分
      const score = sizeScore + distanceScore * 10;

      if (score > bestScore) {
        bestScore = score;
        bestRegion = {
          x: Math.max(0, boundingRect.x - 5),
          y: Math.max(0, boundingRect.y - 3),
          width: Math.min(info.width - boundingRect.x, boundingRect.width + 10),
          height: Math.min(info.height - boundingRect.y, boundingRect.height + 6),
        };
      }
    }
  }

  // Cleanup
  mat.delete();
  matRGB.delete();
  colorMask.delete();
  lower.delete();
  upper.delete();
  kernel.delete();
  contours.delete();
  hierarchy.delete();

  if (bestRegion) {
    logger.info('OpenCV 精确定位成功', {
      glm: glmRegion,
      refined: bestRegion,
      score: bestScore
    });
    return bestRegion;
  } else {
    logger.warn('OpenCV 精确定位未找到，使用 GLM 原坐标', { glm: glmRegion });
    return glmRegion;
  }
}

/**
 * 批量精确定位水印区域
 */
export async function refineWatermarkRegions(
  imagePath: string,
  glmRegions: WatermarkRegion[],
  expandRadius: number = 40
): Promise<WatermarkRegion[]> {
  const refinedRegions: WatermarkRegion[] = [];

  for (const region of glmRegions) {
    const refined = await refineWatermarkRegion(imagePath, region, expandRadius);
    refinedRegions.push(refined);
  }

  return refinedRegions;
}

/**
 * 检测 idealista 水印区域（单个，兼容旧接口）
 */
export async function detectIdealistaWatermark(imagePath: string): Promise<WatermarkRegion | null> {
  const regions = await detectIdealistaWatermarks(imagePath);
  return regions.length > 0 ? regions[0] : null;
}

// 固定水印位置
const FIXED_WATERMARK_REGIONS: WatermarkRegion[] = [
  { x: 415, y: 340, width: 245, height: 40 },  // idealista 水印
  { x: 950, y: 660, width: 80, height: 10 },   // 角落水印
];

/**
 * 去除水印使用 OpenCV inpainting（固定坐标）
 */
export async function removeWatermark(
  imagePath: string,
  outputPath: string
): Promise<void> {
  await initOpenCV();

  try {
    // 1. 先裁剪图片去除上下黑边
    const croppedPath = outputPath.replace('.png', '-cropped.png');
    await cropToContentArea(imagePath, croppedPath);

    // 2. 使用固定水印位置
    const watermarkRegions = FIXED_WATERMARK_REGIONS;

    // 3. 去除所有水印
    const imageBuffer = await sharp(croppedPath)
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const { data, info } = imageBuffer;

    // Create Mat from image (RGBA format)
    const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
    mat.data.set(data);

    // Create mask for inpainting (single channel, 8-bit)
    const mask = cv.Mat.zeros(info.height, info.width, cv.CV_8UC1) as cv.Mat;

    // 在 mask 上绘制所有水印区域
    const color = new cv.Scalar(255);
    for (const region of watermarkRegions) {
      const pt1 = new cv.Point(region.x, region.y);
      const pt2 = new cv.Point(
        Math.min(info.width, region.x + region.width),
        Math.min(info.height, region.y + region.height)
      );
      cv.rectangle(mask, pt1, pt2, color, -1, cv.LINE_8, 0);
      logger.debug('绘制水印区域到 mask', { ...region });
    }

    // For inpainting, we need RGB format (3 channels)
    const matRGB = new cv.Mat();
    cv.cvtColor(mat, matRGB, cv.COLOR_RGBA2RGB);

    // Apply inpainting
    const result = new cv.Mat();
    cv.inpaint(matRGB, mask, result, 5, cv.INPAINT_TELEA);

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

    // 删除临时裁剪文件
    fs.unlinkSync(croppedPath);

    logger.info('水印去除完成（固定坐标）', {
      input: imagePath,
      output: outputPath,
      watermarkRegions
    });
  } catch (error) {
    logger.error('水印处理失败', { path: imagePath, error: String(error) });
    // Copy original file as fallback
    fs.copyFileSync(imagePath, outputPath);
  }
}

/**
 * 处理文件夹中的所有截图
 */
export async function processScreenshotsInFolder(
  folderPath: string
): Promise<string[]> {
  await initOpenCV();

  const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.png'));
  const processedPaths: string[] = [];

  logger.info('开始处理图片', { folder: folderPath, count: files.length });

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

  logger.info('图片处理完成', { count: processedPaths.length });

  return processedPaths;
}

/**
 * Inpaint specified regions using selected method
 */
export async function inpaintRegion(
  imagePath: string,
  regions: WatermarkRegion[],
  outputPath: string,
  method: InpaintMethod = 'telea',
  radius: number = 5
): Promise<void> {
  await initOpenCV();

  // If no regions, just copy the image
  if (regions.length === 0) {
    fs.copyFileSync(imagePath, outputPath);
    return;
  }

  const imageBuffer = await sharp(imagePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  // Create Mat from image (RGBA format)
  const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  mat.data.set(data);

  // Create mask for inpainting
  const mask = cv.Mat.zeros(info.height, info.width, cv.CV_8UC1) as cv.Mat;

  // Draw all regions on mask
  const color = new cv.Scalar(255);
  for (const region of regions) {
    const pt1 = new cv.Point(region.x, region.y);
    const pt2 = new cv.Point(
      Math.min(info.width, region.x + region.width),
      Math.min(info.height, region.y + region.height)
    );
    cv.rectangle(mask, pt1, pt2, color, -1, cv.LINE_8, 0);
  }

  // Convert to RGB for inpainting
  const matRGB = new cv.Mat();
  cv.cvtColor(mat, matRGB, cv.COLOR_RGBA2RGB);

  // Apply inpainting based on method
  const result = new cv.Mat();
  if (method === 'smooth') {
    // Smooth method: feathered mask + multi-pass blur + edge sampling
    // 1. Create feathered mask (edges are softer)
    const featheredMask = new cv.Mat();
    const blurKernel = new cv.Size(21, 21);
    cv.GaussianBlur(mask, featheredMask, blurKernel, 0);

    // 2. Apply strong blur to the original image
    const stronglyBlurred = new cv.Mat();
    cv.GaussianBlur(matRGB, stronglyBlurred, new cv.Size(31, 31), 0);

    // 3. Create result by blending based on feathered mask
    matRGB.copyTo(result);
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const maskValue = featheredMask.data[y * info.width + x];
        if (maskValue > 0) {
          const idx = (y * info.width + x) * 3;
          // Blend factor based on mask value (0-255)
          const blend = maskValue / 255;
          result.data[idx] = Math.round(matRGB.data[idx] * (1 - blend) + stronglyBlurred.data[idx] * blend);
          result.data[idx + 1] = Math.round(matRGB.data[idx + 1] * (1 - blend) + stronglyBlurred.data[idx + 1] * blend);
          result.data[idx + 2] = Math.round(matRGB.data[idx + 2] * (1 - blend) + stronglyBlurred.data[idx + 2] * blend);
        }
      }
    }

    // 4. Apply final light blur to smooth edges
    cv.GaussianBlur(result, result, new cv.Size(5, 5), 0);

    featheredMask.delete();
    stronglyBlurred.delete();
  } else if (method === 'blur') {
    // Gaussian blur approach (simple)
    const blurred = new cv.Mat();
    const ksize = new cv.Size(radius * 2 + 1, radius * 2 + 1);
    cv.GaussianBlur(matRGB, blurred, ksize, 0);
    // Initialize result with original RGB
    matRGB.copyTo(result);
    // Copy blurred pixels to masked regions
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        if (mask.data[y * info.width + x] > 0) {
          const idx = (y * info.width + x) * 3;
          result.data[idx] = blurred.data[idx];
          result.data[idx + 1] = blurred.data[idx + 1];
          result.data[idx + 2] = blurred.data[idx + 2];
        }
      }
    }
    blurred.delete();
  } else {
    const inpaintFlag = method === 'ns' ? cv.INPAINT_NS : cv.INPAINT_TELEA;
    cv.inpaint(matRGB, mask, result, radius, inpaintFlag);
  }

  // Convert result back to RGBA
  const resultRGBA = new cv.Mat();
  cv.cvtColor(result, resultRGBA, cv.COLOR_RGB2RGBA);

  // Save result
  const resultData = Uint8Array.from(resultRGBA.data);
  await sharp(Buffer.from(resultData), {
    raw: { width: info.width, height: info.height, channels: 4 },
  }).png().toFile(outputPath);

  // Cleanup
  mat.delete();
  matRGB.delete();
  mask.delete();
  result.delete();
  resultRGBA.delete();

  logger.info('Inpainting complete', { method, regionsCount: regions.length });
}

/**
 * Remove watermark with configurable inpaint method
 */
export async function removeWatermarkWithMethod(
  imagePath: string,
  outputPath: string,
  method: InpaintMethod = 'telea',
  radius: number = 5
): Promise<void> {
  await initOpenCV();

  try {
    // Crop first
    const croppedPath = outputPath.replace('.png', '-cropped.png');
    await cropToContentArea(imagePath, croppedPath);

    // Detect watermarks
    const watermarkRegions = await detectIdealistaWatermarks(croppedPath);

    if (watermarkRegions.length === 0) {
      fs.copyFileSync(croppedPath, outputPath);
      fs.unlinkSync(croppedPath);
      logger.info('No watermarks detected, saved cropped image');
      return;
    }

    // Inpaint with specified method
    await inpaintRegion(croppedPath, watermarkRegions, outputPath, method, radius);

    fs.unlinkSync(croppedPath);
    logger.info('Watermark removal complete', { method, count: watermarkRegions.length });
  } catch (error) {
    logger.error('Watermark processing failed', { path: imagePath, error: String(error) });
    fs.copyFileSync(imagePath, outputPath);
  }
}