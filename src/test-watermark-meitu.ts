import dotenv from 'dotenv';
import { removeWatermarkWithMeitu } from './processor/watermark-meitu';
import path from 'path';
import fs from 'fs';

dotenv.config();

async function testMeituRemoval(imagePath: string) {
  console.log('=== 测试美图 AI 去水印 ===');
  console.log('图片路径:', imagePath);

  if (!fs.existsSync(imagePath)) {
    console.error('文件不存在:', imagePath);
    return;
  }

  // 检查环境变量
  const apiKey = process.env.MEITU_API_KEY;
  const apiSecret = process.env.MEITU_API_SECRET;
  const picgoApiKey = process.env.PICGO_API_KEY;
  const watermarkUrlsStr = process.env.MEITU_WATERMARK_URLS;

  if (!apiKey || !apiSecret) {
    console.error('请在 .env 中配置 MEITU_API_KEY 和 MEITU_API_SECRET');
    process.exit(1);
  }
  if (!picgoApiKey) {
    console.error('请在 .env 中配置 PICGO_API_KEY');
    process.exit(1);
  }
  if (!watermarkUrlsStr) {
    console.error('请在 .env 中配置 MEITU_WATERMARK_URLS (逗号分隔的水印图片URL)');
    process.exit(1);
  }

  const watermarkUrls = watermarkUrlsStr.split(',').map(url => url.trim());
  console.log('API Key:', apiKey.substring(0, 8) + '...');
  console.log('水印图片数量:', watermarkUrls.length);

  // 创建输出目录
  const outputDir = './output/test-meitu';
  fs.mkdirSync(outputDir, { recursive: true });

  const baseName = path.basename(imagePath, path.extname(imagePath));
  const outputPath = path.join(outputDir, `${baseName}-meitu.png`);

  console.log('\n水印图片 URLs:');
  for (const url of watermarkUrls) {
    console.log(' ', url);
  }

  console.log('\n开始处理...');

  const config = {
    apiKey,
    apiSecret,
    picgoApiKey,
    watermarkUrls: watermarkUrlsStr,
    submitTimeout: 30000,
    pollInterval: 2000,
    pollMaxAttempts: 60,
  };

  await removeWatermarkWithMeitu(imagePath, outputPath, watermarkUrls, config);

  console.log('\n处理完成:', outputPath);
  console.log('=== 测试结束 ===');
}

const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('使用方式:');
  console.log('  npx ts-node src/test-watermark-meitu.ts <图片路径>');
  console.log('');
  console.log('示例:');
  console.log('  npx ts-node src/test-watermark-meitu.ts ./tests/fixtures/04.png');
  process.exit(0);
}

const targetPath = args[0];

testMeituRemoval(targetPath).catch(console.error);
