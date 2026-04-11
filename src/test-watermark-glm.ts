import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import cv from '@techstark/opencv-js';
import { initOpenCV, detectIdealistaWatermarks } from './processor/watermark';
import { detectWatermarksWithGLM } from './processor/watermark-glm';
import { getWatermarkConfig } from './processor/watermark-config';

dotenv.config();

/**
 * Draw regions on image for visualization
 */
async function drawRegionsOnImage(
  imagePath: string,
  regions: Array<{ x: number; y: number; width: number; height: number }>,
  outputPath: string,
  color: [number, number, number] = [255, 0, 0] // Red
): Promise<void> {
  await initOpenCV();

  const imageBuffer = await sharp(imagePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  try {
    mat.data.set(data);

    const scalar = new cv.Scalar(color[0], color[1], color[2], 255);
    for (const region of regions) {
      const pt1 = new cv.Point(region.x, region.y);
      const pt2 = new cv.Point(region.x + region.width, region.y + region.height);
      cv.rectangle(mat, pt1, pt2, scalar, 2, cv.LINE_8, 0);
    }

    const resultData = Uint8Array.from(mat.data);
    await sharp(Buffer.from(resultData), {
      raw: { width: info.width, height: info.height, channels: 4 },
    }).png().toFile(outputPath);
  } finally {
    mat.delete();
  }
}

async function testGLMDetection(imagePath: string, compare: boolean) {
  console.log('=== 测试 GLM 水印检测 ===');
  console.log('图片路径:', imagePath);

  if (!fs.existsSync(imagePath)) {
    console.error('文件不存在:', imagePath);
    return;
  }

  // Initialize OpenCV
  console.log('\n初始化 OpenCV...');
  await initOpenCV();
  console.log('OpenCV 初始化完成');

  // Create output directory
  const outputDir = './output/test-glm';
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const baseName = path.basename(imagePath, path.extname(imagePath));

  // Test GLM detection
  console.log('\n1. GLM 水印检测...');
  const config = getWatermarkConfig();

  // Check and set API keys
  if (!config.glm.apiKey) {
    config.glm.apiKey = process.env.MIDSCENE_MODEL_API_KEY || '';
    if (!config.glm.apiKey) {
      console.error('缺少 GLM API Key，请设置 ZHIPU_API_KEY 或 MIDSCENE_MODEL_API_KEY');
      return;
    }
  }

  if (!config.glm.picgoApiKey) {
    config.glm.picgoApiKey = process.env.PICGO_API_KEY || '';
    if (!config.glm.picgoApiKey) {
      console.error('缺少 PicGo API Key，请设置 PICGO_API_KEY（用于图片上传）');
      return;
    }
  }

  console.log('   配置信息:');
  console.log('   - GLM Model:', config.glm.model);
  console.log('   - PicGo API Key: 已配置');

  try {
    const glmRegions = await detectWatermarksWithGLM(imagePath, config.glm);
    console.log(`   GLM 检测到 ${glmRegions.length} 个水印区域:`);
    glmRegions.forEach((region, index) => {
      console.log(`   [${index + 1}] x=${region.x}, y=${region.y}, w=${region.width}, h=${region.height}`);
    });

    // Draw GLM regions on image
    const glmMarkedPath = path.join(outputDir, `${baseName}-glm-marked.png`);
    await drawRegionsOnImage(imagePath, glmRegions, glmMarkedPath, [255, 0, 0]);
    console.log('   GLM 标记图片:', glmMarkedPath);
  } catch (error) {
    console.error('   GLM 检测失败:', String(error));
  }

  // Compare with OpenCV (optional)
  if (compare) {
    console.log('\n2. OpenCV 水印检测...');
    try {
      const opencvRegions = await detectIdealistaWatermarks(imagePath);
      console.log(`   OpenCV 检测到 ${opencvRegions.length} 个水印区域:`);
      opencvRegions.forEach((region, index) => {
        console.log(`   [${index + 1}] x=${region.x}, y=${region.y}, w=${region.width}, h=${region.height}`);
      });

      // Draw OpenCV regions on image
      const opencvMarkedPath = path.join(outputDir, `${baseName}-opencv-marked.png`);
      await drawRegionsOnImage(imagePath, opencvRegions, opencvMarkedPath, [0, 255, 0]);
      console.log('   OpenCV 标记图片:', opencvMarkedPath);
    } catch (error) {
      console.error('   OpenCV 检测失败:', String(error));
    }
  }

  console.log('\n=== 测试完成 ===');
}

// Usage
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('使用方式:');
  console.log('  测试 GLM 检测:     npx ts-node src/test-watermark-glm.ts <图片路径>');
  console.log('  对比 GLM/OpenCV:   npx ts-node src/test-watermark-glm.ts <图片路径> --compare');
  console.log('');
  console.log('示例:');
  console.log('  npx ts-node src/test-watermark-glm.ts ./tests/fixtures/04.png');
  console.log('  npx ts-node src/test-watermark-glm.ts ./tests/fixtures/04.png --compare');
  process.exit(0);
}

const targetPath = args[0];
const shouldCompare = args.includes('--compare');

testGLMDetection(targetPath, shouldCompare).catch(console.error);