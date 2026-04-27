import dotenv from 'dotenv';
import { saveProperties, closePool } from './storage/mysql';
import { loadMySQLConfig } from './types/storage';
import { createProperty } from './types/property';

dotenv.config();

async function testMySQLConnection() {
  console.log('=== 测试 MySQL 连接 ===\n');

  // 检查配置
  const config = loadMySQLConfig();
  console.log('配置信息:');
  console.log('  Host:', config.host);
  console.log('  Port:', config.port);
  console.log('  User:', config.user || '未设置');
  console.log('  Database:', config.database);
  console.log('  Table:', config.table);
  console.log('');

  if (!config.enabled) {
    console.log('⚠️  MySQL 存储未启用 (MYSQL_ENABLED != true)');
    console.log('如需测试真实连接，请在 .env 中设置 MYSQL_ENABLED=true');
    return;
  }

  // 测试连接
  console.log('--- 测试数据库连接 ---');

  try {
    // 创建测试数据
    const testProperty = createProperty({
      id: `test-${Date.now()}`,
      title: '测试房源 - MySQL连接测试',
      price: 999,
      area: 99,
      rooms: 1,
      location: '测试城市',
      description: '这是一条用于测试 MySQL 连接的测试数据',
      phone: '0000000000',
      screenshots: ['https://test.example.com/test.png'],
      crawledAt: new Date(),
    });

    console.log('测试数据:');
    console.log('  ID:', testProperty.id);
    console.log('  Title:', testProperty.title);
    console.log('');

    // 尝试写入
    const savedIds = await saveProperties([testProperty]);

    if (savedIds.length > 0) {
      console.log('✅ 写入成功:', savedIds[0]);
      console.log('');
      console.log('提示: 测试数据已写入数据库，请手动清理或保留查看');
    } else {
      console.log('❌ 写入失败，未返回成功 ID');
    }

  } catch (error) {
    console.log('❌ 连接/写入失败:', error);
    console.log('');
    console.log('可能原因:');
    console.log('  1. 数据库连接配置错误');
    console.log('  2. 数据库不存在或无法访问');
    console.log('  3. 表不存在 (需先执行 schema)');
  }

  // 关闭连接池
  await closePool();
  console.log('');
  console.log('=== 测试结束 ===');
}

testMySQLConnection().catch(console.error);