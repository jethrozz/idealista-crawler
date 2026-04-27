import dotenv from 'dotenv';
import { uploadImage, uploadFolder } from './storage/qiniu';
import { loadQiniuConfig } from './types/storage';
import path from 'path';
import fs from 'fs';

dotenv.config();

async function testQiniuUpload() {
  console.log('=== 测试七牛云上传 ===\n');

  // 检查配置
  const config = loadQiniuConfig();
  console.log('配置信息:');
  console.log('  AccessKey:', config.accessKey ? '已设置' : '未设置');
  console.log('  SecretKey:', config.secretKey ? '已设置' : '未设置');
  console.log('  Bucket:', config.bucket);
  console.log('  Domain:', config.domain);
  console.log('');

  if (!config.enabled) {
    console.log('⚠️  七牛云上传未启用 (QINIU_ENABLED != true)');
    console.log('如需测试真实上传，请在 .env 中设置 QINIU_ENABLED=true');
    return;
  }

  // 创建测试图片
  const testDir = './output/test-qiniu';
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  const testImagePath = path.join(testDir, 'test-image.png');
  // 创建一个简单的 PNG 文件 (1x1 像素)
  const simplePng = Buffer.from([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, // PNG signature
    0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, // IHDR chunk
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41, // IDAT chunk
    0x54, 0x08, 0xD7, 0x63, 0xF8, 0xFF, 0xFF, 0x3F,
    0x00, 0x05, 0xFE, 0x02, 0xFE, 0xDC, 0xCC, 0x59,
    0xE7, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, // IEND chunk
    0x44, 0xAE, 0x42, 0x60, 0x82
  ]);
  fs.writeFileSync(testImagePath, simplePng);
  console.log('✅ 创建测试图片:', testImagePath);
  console.log('');

  // 测试单张图片上传
  console.log('--- 测试单张图片上传 ---');
  const testKey = `test/test-${Date.now()}.png`;
  console.log('上传路径:', testKey);

  try {
    const url = await uploadImage(testImagePath, testKey);
    if (url) {
      console.log('✅ 上传成功:', url);
    } else {
      console.log('❌ 上传失败');
    }
  } catch (error) {
    console.log('❌ 上传异常:', error);
  }

  console.log('');

  // 测试文件夹上传
  console.log('--- 测试文件夹上传 ---');
  // 创建另一张测试图片
  const testImage2Path = path.join(testDir, 'test-image-2.png');
  fs.writeFileSync(testImage2Path, simplePng);
  console.log('测试文件夹:', testDir);

  try {
    const urls = await uploadFolder(testDir);
    console.log('上传结果:');
    urls.forEach((url, i) => {
      console.log(`  [${i + 1}] ${url}`);
    });
    const successCount = urls.filter(u => u.startsWith('http')).length;
    console.log(`✅ 成功: ${successCount}/${urls.length}`);
  } catch (error) {
    console.log('❌ 文件夹上传异常:', error);
  }

  console.log('');
  console.log('=== 测试结束 ===');

  // 清理测试文件
  fs.rmSync(testDir, { recursive: true, force: true });
  console.log('已清理测试文件');
}

testQiniuUpload().catch(console.error);