import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { removeWatermarkWithSeedream } from './processor/watermark-seedream';

dotenv.config();

async function testSeedreamRemoval(imagePath: string) {
  console.log('=== 测试 Doubao Seedream 去水印 ===');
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
  const outputDir = './output/test-seedream';
  fs.mkdirSync(outputDir, { recursive: true });

  const baseName = path.basename(imagePath, path.extname(imagePath));
  const outputPath = path.join(outputDir, `${baseName}-seedream.png`);

  console.log('\n开始处理...');

  const config = {
    apiKey,
    endpointId,
    timeout: 60000,
    prompt: '去除水印，保持原图内容和风格不变，生成一张干净的图片',
  };

  await removeWatermarkWithSeedream(imagePath, outputPath, config);

  console.log('\n处理完成:', outputPath);
  console.log('=== 测试结束 ===');
}

const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('使用方式:');
  console.log('  npx ts-node src/test-watermark-seedream.ts <图片路径>');
  console.log('');
  console.log('示例:');
  console.log('  npx ts-node src/test-watermark-seedream.ts ./tests/fixtures/04.png');
  process.exit(0);
}

const targetPath = args[0];

testSeedreamRemoval(targetPath).catch(console.error);