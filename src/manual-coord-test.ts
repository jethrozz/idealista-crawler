import dotenv from 'dotenv';
import sharp from 'sharp';
import cv from '@techstark/opencv-js';
import fs from 'fs';

dotenv.config();

async function drawTestRect(
  imagePath: string,
  outputPath: string,
  x: number,
  y: number,
  width: number,
  height: number
) {
  const imageBuffer = await sharp(imagePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  mat.data.set(data);

  // Draw red rectangle
  const scalar = new cv.Scalar(255, 0, 0, 255);
  const pt1 = new cv.Point(x, y);
  const pt2 = new cv.Point(x + width, y + height);
  cv.rectangle(mat, pt1, pt2, scalar, 3, cv.LINE_8, 0);

  // Also draw a small circle at the top-left corner to verify position
  const center = new cv.Point(x, y);
  cv.circle(mat, center, 10, new cv.Scalar(0, 255, 0, 255), -1, cv.LINE_8, 0);

  const resultData = Uint8Array.from(mat.data);
  await sharp(Buffer.from(resultData), {
    raw: { width: info.width, height: info.height, channels: 4 },
  }).png().toFile(outputPath);

  mat.delete();
  
  console.log(`图片尺寸: ${info.width} x ${info.height}`);
  console.log(`标记坐标: x=${x}, y=${y}, w=${width}, h=${height}`);
  console.log(`保存位置: ${outputPath}`);
}

// Usage
const args = process.argv.slice(2);
if (args.length < 5) {
  console.log('使用方式:');
  console.log('  npx ts-node src/manual-coord-test.ts <图片> <x> <y> <width> <height>');
  console.log('');
  console.log('示例:');
  console.log('  # 测试 GLM 返回的坐标 (y=460)');
  console.log('  npx ts-node src/manual-coord-test.ts ./tests/fixtures/04.png 385 460 210 35');
  console.log('');
  console.log('  # 测试正确的中间位置 (y≈1200)');
  console.log('  npx ts-node src/manual-coord-test.ts ./tests/fixtures/04.png 385 1200 210 35');
  process.exit(0);
}

const imagePath = args[0];
const x = parseInt(args[1]);
const y = parseInt(args[2]);
const width = parseInt(args[3]);
const height = parseInt(args[4]);
const outputPath = './output/manual-coord-test.png';

(async () => {
  // Wait for OpenCV to initialize
  await new Promise<void>((resolve) => {
    if (cv.Mat) resolve();
    else cv.onRuntimeInitialized = () => resolve();
  });
  
  await drawTestRect(imagePath, outputPath, x, y, width, height);
})().catch(console.error);
