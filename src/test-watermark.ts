import dotenv from 'dotenv';
import { removeWatermark, initOpenCV } from './processor/watermark';
import path from 'path';
import fs from 'fs';

dotenv.config();

async function testFixedWatermarkRemoval(imagePath: string) {
  console.log('=== 测试固定坐标去水印 ===');
  console.log('图片路径:', imagePath);

  if (!fs.existsSync(imagePath)) {
    console.error('文件不存在:', imagePath);
    return;
  }

  // 初始化 OpenCV
  console.log('\n初始化 OpenCV...');
  await initOpenCV();
  console.log('OpenCV 初始化完成');

  // 创建输出目录
  const outputDir = './output/test-fixed';
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const baseName = path.basename(imagePath, path.extname(imagePath));

  // 测试去水印
  console.log('\n固定坐标去水印...');
  console.log('坐标1: (415, 340, 245, 40) - idealista水印');
  console.log('坐标2: (950, 660, 80, 10) - 角落水印');

  const outputPath = path.join(outputDir, `${baseName}-processed.png`);
  await removeWatermark(imagePath, outputPath);

  console.log('\n处理完成:', outputPath);
  console.log('=== 测试结束 ===');
}

// 使用方式
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('使用方式:');
  console.log('  npx ts-node src/test-watermark.ts <图片路径>');
  console.log('');
  console.log('示例:');
  console.log('  npx ts-node src/test-watermark.ts ./tests/fixtures/04.png');
  process.exit(0);
}

const targetPath = args[0];

testFixedWatermarkRemoval(targetPath).catch(console.error);