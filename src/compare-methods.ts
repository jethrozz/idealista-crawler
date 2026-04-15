import dotenv from 'dotenv';
import { initOpenCV, inpaintRegion } from './processor/watermark';
import { InpaintMethod } from './processor/watermark-config';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

dotenv.config();

// 固定水印位置
const FIXED_REGIONS = [
  { x: 415, y: 340, width: 245, height: 40 },
  { x: 950, y: 660, width: 80, height: 10 },
];

async function compareMethods(imagePath: string) {
  console.log('=== 对比去水印方法效果 ===');
  console.log('图片:', imagePath);

  if (!fs.existsSync(imagePath)) {
    console.error('文件不存在');
    return;
  }

  await initOpenCV();

  const outputDir = './output/method-comparison';
  fs.mkdirSync(outputDir, { recursive: true });

  const baseName = path.basename(imagePath, path.extname(imagePath));

  const methods: InpaintMethod[] = ['telea', 'ns', 'blur', 'smooth'];

  for (const method of methods) {
    console.log(`\n处理: ${method}...`);
    const outputPath = path.join(outputDir, `${baseName}-${method}.png`);

    await inpaintRegion(imagePath, FIXED_REGIONS, outputPath, method, 5);
    console.log(`  输出: ${outputPath}`);
  }

  console.log('\n=== 对比完成 ===');
  console.log('打开 ./output/method-comparison/ 目录对比四种方法效果:');
  console.log('- telea: 快速，边缘可能明显');
  console.log('- ns: 流体动力学，更平滑');
  console.log('- blur: 高斯模糊填充');
  console.log('- smooth: 边缘羽化 + 多次模糊（推荐）');
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.log('使用方式:');
  console.log('  npx ts-node src/compare-methods.ts <图片路径>');
  process.exit(0);
}

compareMethods(args[0]).catch(console.error);