import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { processWatermark } from './processor/watermark-unified';
import { getWatermarkConfig } from './processor/watermark-config';

dotenv.config();

async function testFullWatermarkProcess(imagePath: string) {
  console.log('=== 测试完整水印处理流程（裁剪 + Seedream） ===');
  console.log('图片路径:', imagePath);

  if (!fs.existsSync(imagePath)) {
    console.error('文件不存在:', imagePath);
    return;
  }

  // 检查环境变量
  const apiKey = process.env.DOUBAO_API_KEY;
  const endpointId = process.env.DOUBAO_ENDPOINT_ID;

  if (!apiKey) {
    console.error('请在 .env 中配置 DOUBAO_API_KEY');
    process.exit(1);
  }
  if (!endpointId) {
    console.error('请在 .env 中配置 DOUBAO_ENDPOINT_ID');
    process.exit(1);
  }

  console.log('API Key:', apiKey.substring(0, 8) + '...');
  console.log('Endpoint ID:', endpointId);

  // 创建输出目录
  const outputDir = './output/test-watermark-full';
  fs.mkdirSync(outputDir, { recursive: true });

  const baseName = path.basename(imagePath, path.extname(imagePath));
  const outputPath = path.join(outputDir, `${baseName}-processed.png`);

  // 复制原图到临时位置（避免覆盖原图）
  const tempInput = path.join(outputDir, `${baseName}-input.png`);
  fs.copyFileSync(imagePath, tempInput);

  console.log('\n开始处理...');
  console.log('Step 1: 裁剪图片');
  console.log('Step 2: Seedream 去水印');

  const config = getWatermarkConfig();

  try {
    await processWatermark(tempInput, outputPath, config);
    console.log('\n处理完成:', outputPath);

    // 检查输出文件
    if (fs.existsSync(outputPath)) {
      const stats = fs.statSync(outputPath);
      console.log('输出文件大小:', stats.size, 'bytes');
    }
  } catch (error) {
    console.error('\n处理失败:', error);
  }

  console.log('=== 测试结束 ===');
}

const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('使用方式:');
  console.log('  npx ts-node src/test-watermark-full.ts <图片路径>');
  console.log('');
  console.log('示例:');
  console.log('  npx ts-node src/test-watermark-full.ts ./output/screenshots/xxx/01.png');
  process.exit(0);
}

const targetPath = args[0];

testFullWatermarkProcess(targetPath).catch(console.error);