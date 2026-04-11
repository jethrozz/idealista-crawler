import dotenv from 'dotenv';
import { processScreenshotsInFolder, removeWatermark, cropToContentArea, detectIdealistaWatermarks, initOpenCV } from './processor/watermark';
import path from 'path';
import fs from 'fs';

dotenv.config();

async function testSingleImage(imagePath: string) {
  console.log('=== 测试图片处理 ===');
  console.log('图片路径:', imagePath);

  if (!fs.existsSync(imagePath)) {
    console.error('文件不存在:', imagePath);
    return;
  }

  // 初始化 OpenCV
  console.log('\n1. 初始化 OpenCV...');
  await initOpenCV();
  console.log('   OpenCV 初始化完成');

  // 创建输出目录
  const outputDir = './output/test';
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const baseName = path.basename(imagePath, path.extname(imagePath));

  // 测试裁剪
  console.log('\n2. 测试裁剪功能...');
  const croppedPath = path.join(outputDir, `${baseName}-cropped.png`);
  const cropResult = await cropToContentArea(imagePath, croppedPath);
  console.log('   裁剪完成:', { width: cropResult.width, height: cropResult.height });
  console.log('   裁剪后图片:', croppedPath);

  // 测试水印检测（所有）
  console.log('\n3. 测试水印检测...');
  const watermarkRegions = await detectIdealistaWatermarks(croppedPath);
  if (watermarkRegions.length > 0) {
    console.log(`   检测到 ${watermarkRegions.length} 个水印区域:`);
    watermarkRegions.forEach((region, index) => {
      console.log(`   [${index + 1}] x=${region.x}, y=${region.y}, w=${region.width}, h=${region.height}`);
    });
  } else {
    console.log('   未检测到水印');
  }

  // 测试完整处理流程
  console.log('\n4. 测试完整处理流程（裁剪 + 去水印）...');
  const processedPath = path.join(outputDir, `${baseName}-processed.png`);
  await removeWatermark(imagePath, processedPath);
  console.log('   处理完成:', processedPath);

  console.log('\n=== 测试完成 ===');
  console.log('输出文件:');
  console.log('  - 裁剪后:', croppedPath);
  console.log('  - 完整处理:', processedPath);
}

async function testFolder(folderPath: string) {
  console.log('=== 测试文件夹处理 ===');
  console.log('文件夹路径:', folderPath);

  if (!fs.existsSync(folderPath)) {
    console.error('文件夹不存在:', folderPath);
    return;
  }

  // 初始化 OpenCV
  console.log('\n初始化 OpenCV...');
  await initOpenCV();
  console.log('OpenCV 初始化完成');

  // 处理文件夹
  console.log('\n处理图片...');
  const result = await processScreenshotsInFolder(folderPath);
  console.log('处理完成，共处理', result.length, '张图片');
}

// 使用方式
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('使用方式:');
  console.log('  测试单张图片: npx ts-node src/test-watermark.ts <图片路径>');
  console.log('  测试文件夹:   npx ts-node src/test-watermark.ts <文件夹路径> --folder');
  console.log('');
  console.log('示例:');
  console.log('  npx ts-node src/test-watermark.ts ./output/screenshots/xxx/01.png');
  console.log('  npx ts-node src/test-watermark.ts ./output/screenshots/xxx --folder');
  process.exit(0);
}

const targetPath = args[0];
const isFolder = args.includes('--folder');

if (isFolder) {
  testFolder(targetPath).catch(console.error);
} else {
  testSingleImage(targetPath).catch(console.error);
}