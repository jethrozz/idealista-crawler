# MySQL Storage Design

## Overview

Add MySQL storage capability to the crawler. When Qiniu cloud storage is enabled, property data should be saved to both local CSV and MySQL database, using Qiniu cloud URLs for screenshots.

## Requirements

- Store complete property data (title, price, area, rooms, location, description, phone, screenshots, crawled_at)
- Screenshot URLs should be Qiniu cloud URLs (already uploaded)
- Write to MySQL synchronously with CSV export (in `exportToCsv` call timing)
- Configure via environment variables (like Qiniu)
- MySQL write failures should not affect CSV export

## Database Schema

```sql
CREATE TABLE properties (
  id VARCHAR(36) PRIMARY KEY,              -- UUID
  title VARCHAR(255) NOT NULL,             -- 标题
  price INT NOT NULL,                      -- 月租价格 (EUR)
  area INT NOT NULL,                       -- 面积 (m²)
  rooms INT NOT NULL,                      -- 房间数
  location VARCHAR(255),                   -- 位置
  description TEXT,                        -- 描述 (可能较长)
  phone VARCHAR(50),                       -- 电话
  screenshots TEXT,                        -- 截图URL列表 (逗号分隔,与CSV格式一致)
  crawled_at DATETIME NOT NULL,            -- 抓取时间
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP  -- 记录创建时间
);

CREATE INDEX idx_properties_crawled_at ON properties(crawled_at);
CREATE INDEX idx_properties_price ON properties(price);
CREATE INDEX idx_properties_location ON properties(location);
```

## Module Architecture

### File Structure

```
src/
├── types/
│   ├── storage.ts          # 新增 MySQL 配置类型和加载函数
├── storage/
│   ├── index.ts            # 改造: 导出 uploadFolder, saveToMySQL
│   ├── qiniu.ts            # 保持不变
│   └── mysql.ts            # 新增: MySQL 连接和写入逻辑
```

### New Files

**`src/types/storage.ts`** - Add MySQL config:
- `MySQLConfig` interface (host, port, user, password, database, table)
- `loadMySQLConfig()` - Load config from environment variables
- `isMySQLEnabled()` - Check if MySQL storage is enabled

**`src/storage/mysql.ts`** - MySQL implementation:
- `saveProperties(properties: Property[])` - Batch write property data
- Use `mysql2/promise` package for async/await support
- Connection pool for efficient connection management

**`src/storage/index.ts`** - Update exports:
- Export `uploadFolder` (unchanged)
- Export `saveToMySQL` (new)
- Export `isMySQLEnabled` (new)

### Call Flow Change

In `src/crawler/index.ts` `runCrawl` function:

```typescript
// Existing logic
await exportToCsv(properties, csvPath);

// New: When Qiniu enabled, write to MySQL
if (isQiniuEnabled()) {
  await saveToMySQL(properties);
}
```

## Environment Variables

Add to `.env` and `.env.example`:

```bash
# MySQL Storage Configuration (required when QINIU_ENABLED=true)
MYSQL_ENABLED=false
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=your_username
MYSQL_PASSWORD=your_password
MYSQL_DATABASE=idealista_crawler
MYSQL_TABLE=properties
```

Config loading rules:
- `MYSQL_ENABLED` defaults to `false`
- When `QINIU_ENABLED=true`, must also enable `MYSQL_ENABLED=true` with complete config
- `loadMySQLConfig()` validates required parameters and throws error if missing

## Error Handling

1. **MySQL write failure does not affect CSV export** - MySQL is supplementary, log error and continue
2. **Single record failure continues batch write** - Failed records logged, others still written
3. **Connection failure retry** - Retry up to 3 times, then give up and log error

Logging:
- Success: `logger.info('MySQL写入完成', { count: properties.length })`
- Record failure: `logger.warn('房源写入失败', { id, title, error })`
- Connection failure: `logger.error('MySQL连接失败', { error, retries })`

## Dependencies

Add to `package.json`:
- `mysql2` - MySQL driver with Promise support

## Implementation Steps

1. Add `mysql2` dependency
2. Update `.env.example` with MySQL config variables
3. Add MySQL config types and loaders to `src/types/storage.ts`
4. Create `src/storage/mysql.ts` with connection pool and `saveProperties` function
5. Update `src/storage/index.ts` to export MySQL functions
6. Update `src/crawler/index.ts` to call `saveToMySQL` after CSV export when Qiniu enabled
5. Test with MySQL enabled and verify data is correctly stored