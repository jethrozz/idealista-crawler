# MySQL Storage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add MySQL storage capability to save property data when Qiniu cloud storage is enabled.

**Architecture:** New `mysql.ts` module in storage layer follows existing `qiniu.ts` patterns. MySQL config loaded from env vars, connection pool managed for batch writes, errors logged but don't affect CSV export.

**Tech Stack:** TypeScript, mysql2 (Promise support), vitest for testing

---

## File Structure

```
src/
├── types/
│   └── storage.ts          # Modify: Add MySQLConfig, loadMySQLConfig, isMySQLEnabled
├── storage/
│   ├── index.ts            # Modify: Export saveToMySQL, isMySQLEnabled
│   ├── qiniu.ts            # No change
│   └── mysql.ts            # Create: MySQL connection pool and saveProperties
├── crawler/
│   └── index.ts            # Modify: Call saveToMySQL after CSV export
config/
├── .env.example            # Modify: Add MySQL env vars
tests/
├── types/
│   └── storage.test.ts     # Modify: Add MySQL config tests
├── storage/
│   └── mysql.test.ts       # Create: MySQL saveProperties tests
```

---

### Task 1: Add mysql2 Dependency

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install mysql2 package**

Run: `npm install mysql2`
Expected: Package added to dependencies

- [ ] **Step 2: Verify installation**

Run: `npm list mysql2`
Expected: `mysql2@x.x.x` listed

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "feat: add mysql2 dependency for MySQL storage"
```

---

### Task 2: Add MySQL Environment Variables

**Files:**
- Modify: `.env.example:1-40`

- [ ] **Step 1: Add MySQL config variables to .env.example**

Append after Qiniu section (line 40):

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

- [ ] **Step 2: Commit**

```bash
git add .env.example
git commit -m "feat: add MySQL environment variables to .env.example"
```

---

### Task 3: Add MySQL Config Types and Loaders

**Files:**
- Modify: `src/types/storage.ts:1-65`
- Modify: `tests/types/storage.test.ts:1-113`

- [ ] **Step 1: Write failing tests for MySQL config**

Append to `tests/types/storage.test.ts`:

```typescript
describe('isMySQLEnabled', () => {
  it('should return false when MYSQL_ENABLED is not set', () => {
    delete process.env.MYSQL_ENABLED;
    expect(isMySQLEnabled()).toBe(false);
  });

  it('should return false when MYSQL_ENABLED is false', () => {
    process.env.MYSQL_ENABLED = 'false';
    expect(isMySQLEnabled()).toBe(false);
    delete process.env.MYSQL_ENABLED;
  });

  it('should return true when MYSQL_ENABLED is true', () => {
    process.env.MYSQL_ENABLED = 'true';
    expect(isMySQLEnabled()).toBe(true);
    delete process.env.MYSQL_ENABLED;
  });
});

describe('loadMySQLConfig', () => {
  it('should return disabled config when MYSQL_ENABLED is false', () => {
    process.env.MYSQL_ENABLED = 'false';
    process.env.MYSQL_HOST = '';
    process.env.MYSQL_USER = '';

    const config = loadMySQLConfig();

    expect(config.enabled).toBe(false);

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_USER;
  });

  it('should load and validate config when MYSQL_ENABLED is true', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    process.env.MYSQL_PORT = '3306';
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_password';
    process.env.MYSQL_DATABASE = 'test_db';
    process.env.MYSQL_TABLE = 'properties';

    const config = loadMySQLConfig();

    expect(config.enabled).toBe(true);
    expect(config.host).toBe('localhost');
    expect(config.port).toBe(3306);
    expect(config.user).toBe('test_user');
    expect(config.password).toBe('test_password');
    expect(config.database).toBe('test_db');
    expect(config.table).toBe('properties');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_PORT;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
    delete process.env.MYSQL_TABLE;
  });

  it('should throw error when MYSQL_HOST is missing and enabled', () => {
    process.env.MYSQL_ENABLED = 'true';
    delete process.env.MYSQL_HOST;
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_pass';
    process.env.MYSQL_DATABASE = 'test_db';

    expect(() => loadMySQLConfig()).toThrow('MYSQL_HOST is required when MYSQL_ENABLED=true');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
  });

  it('should throw error when MYSQL_USER is missing and enabled', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    delete process.env.MYSQL_USER;
    process.env.MYSQL_PASSWORD = 'test_pass';
    process.env.MYSQL_DATABASE = 'test_db';

    expect(() => loadMySQLConfig()).toThrow('MYSQL_USER is required when MYSQL_ENABLED=true');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
  });

  it('should throw error when MYSQL_DATABASE is missing and enabled', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_pass';
    delete process.env.MYSQL_DATABASE;

    expect(() => loadMySQLConfig()).toThrow('MYSQL_DATABASE is required when MYSQL_ENABLED=true');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
  });

  it('should use default port 3306 when MYSQL_PORT is not set', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    delete process.env.MYSQL_PORT;
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_pass';
    process.env.MYSQL_DATABASE = 'test_db';
    process.env.MYSQL_TABLE = 'properties';

    const config = loadMySQLConfig();

    expect(config.port).toBe(3306);

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
    delete process.env.MYSQL_TABLE;
  });

  it('should use default table "properties" when MYSQL_TABLE is not set', () => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_pass';
    process.env.MYSQL_DATABASE = 'test_db';
    delete process.env.MYSQL_TABLE;

    const config = loadMySQLConfig();

    expect(config.table).toBe('properties');

    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test tests/types/storage.test.ts`
Expected: Tests fail with "isMySQLEnabled is not defined" or "loadMySQLConfig is not defined"

- [ ] **Step 3: Add MySQL config types to src/types/storage.ts**

Append after QiniuConfig section:

```typescript
export interface MySQLConfig {
  enabled: boolean;
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  table: string;
}

/**
 * Check if MySQL storage is enabled
 */
export function isMySQLEnabled(): boolean {
  return process.env.MYSQL_ENABLED === 'true';
}

export function loadMySQLConfig(): MySQLConfig {
  const enabled = isMySQLEnabled();
  const host = process.env.MYSQL_HOST || '';
  const port = parseInt(process.env.MYSQL_PORT || '3306', 10);
  const user = process.env.MYSQL_USER || '';
  const password = process.env.MYSQL_PASSWORD || '';
  const database = process.env.MYSQL_DATABASE || '';
  const table = process.env.MYSQL_TABLE || 'properties';

  // If not enabled, return config with empty values (no validation needed)
  if (!enabled) {
    return {
      enabled: false,
      host,
      port,
      user,
      password,
      database,
      table,
    };
  }

  // Validate required fields when enabled
  if (!host) {
    throw new Error('MYSQL_HOST is required when MYSQL_ENABLED=true');
  }
  if (!user) {
    throw new Error('MYSQL_USER is required when MYSQL_ENABLED=true');
  }
  if (!database) {
    throw new Error('MYSQL_DATABASE is required when MYSQL_ENABLED=true');
  }

  return {
    enabled: true,
    host,
    port,
    user,
    password,
    database,
    table,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test tests/types/storage.test.ts`
Expected: All tests pass

- [ ] **Step 5: Commit**

```bash
git add src/types/storage.ts tests/types/storage.test.ts
git commit -m "feat: add MySQL config types and loaders"
```

---

### Task 4: Create MySQL Storage Module

**Files:**
- Create: `src/storage/mysql.ts`
- Create: `tests/storage/mysql.test.ts`

- [ ] **Step 1: Write failing tests for MySQL saveProperties**

Create `tests/storage/mysql.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { saveProperties } from '../../src/storage/mysql';
import { Property, createProperty } from '../../src/types/property';

// Track mock behavior
const mockState = {
  shouldFail: false,
  shouldFailConnection: false,
  executedQueries: [] as string[],
  insertedRecords: [] as object[],
};

// Mock mysql2
vi.mock('mysql2/promise', () => {
  return {
    createPool: () => ({
      execute: async (query: string, values: any[]) => {
        mockState.executedQueries.push(query);
        mockState.insertedRecords.push({ query, values });

        if (mockState.shouldFailConnection) {
          throw new Error('Connection failed');
        }
        if (mockState.shouldFail) {
          throw new Error('Insert failed');
        }
        return [{ affectedRows: values.length }];
      },
      end: async () => {},
    }),
  };
});

describe('saveProperties', () => {
  beforeEach(() => {
    process.env.MYSQL_ENABLED = 'true';
    process.env.MYSQL_HOST = 'localhost';
    process.env.MYSQL_PORT = '3306';
    process.env.MYSQL_USER = 'test_user';
    process.env.MYSQL_PASSWORD = 'test_password';
    process.env.MYSQL_DATABASE = 'test_db';
    process.env.MYSQL_TABLE = 'properties';
    mockState.shouldFail = false;
    mockState.shouldFailConnection = false;
    mockState.executedQueries = [];
    mockState.insertedRecords = [];
  });

  afterEach(() => {
    delete process.env.MYSQL_ENABLED;
    delete process.env.MYSQL_HOST;
    delete process.env.MYSQL_PORT;
    delete process.env.MYSQL_USER;
    delete process.env.MYSQL_PASSWORD;
    delete process.env.MYSQL_DATABASE;
    delete process.env.MYSQL_TABLE;
    mockState.executedQueries = [];
    mockState.insertedRecords = [];
  });

  it('should insert properties to MySQL', async () => {
    const properties: Property[] = [
      createProperty({
        id: 'test-id-1',
        title: 'Test Property 1',
        price: 1000,
        area: 50,
        rooms: 2,
        location: 'Milano',
        description: 'Nice apartment',
        phone: '123456789',
        screenshots: ['https://cloud.url/1.png', 'https://cloud.url/2.png'],
        crawledAt: new Date('2026-04-26T10:00:00Z'),
      }),
      createProperty({
        id: 'test-id-2',
        title: 'Test Property 2',
        price: 2000,
        area: 80,
        rooms: 3,
        location: 'Roma',
        description: 'Spacious flat',
        phone: '987654321',
        screenshots: ['https://cloud.url/3.png'],
        crawledAt: new Date('2026-04-26T11:00:00Z'),
      }),
    ];

    await saveProperties(properties);

    expect(mockState.executedQueries.length).toBe(2);
    expect(mockState.executedQueries[0]).toContain('INSERT INTO properties');
  });

  it('should use correct table name from config', async () => {
    process.env.MYSQL_TABLE = 'custom_table';

    const properties: Property[] = [
      createProperty({
        id: 'test-id',
        title: 'Test',
        price: 500,
        area: 30,
        rooms: 1,
        location: 'Test Location',
        description: 'Test Desc',
        phone: '111111',
        screenshots: [],
        crawledAt: new Date(),
      }),
    ];

    await saveProperties(properties);

    expect(mockState.executedQueries[0]).toContain('INSERT INTO custom_table');
  });

  it('should join screenshots URLs with comma', async () => {
    const properties: Property[] = [
      createProperty({
        id: 'test-id',
        title: 'Test',
        price: 500,
        area: 30,
        rooms: 1,
        location: 'Test',
        description: 'Desc',
        phone: '111',
        screenshots: ['url1.png', 'url2.png', 'url3.png'],
        crawledAt: new Date(),
      }),
    ];

    await saveProperties(properties);

    const record = mockState.insertedRecords[0];
    const screenshotsValue = record.values[8]; // screenshots is 9th field
    expect(screenshotsValue).toBe('url1.png,url2.png,url3.png');
  });

  it('should return empty array when MySQL is disabled', async () => {
    process.env.MYSQL_ENABLED = 'false';

    const properties: Property[] = [
      createProperty({
        id: 'test-id',
        title: 'Test',
        price: 500,
        area: 30,
        rooms: 1,
        location: 'Test',
        description: 'Desc',
        phone: '111',
        screenshots: [],
        crawledAt: new Date(),
      }),
    ];

    const result = await saveProperties(properties);

    expect(result).toEqual([]);
    expect(mockState.executedQueries.length).toBe(0);
  });

  it('should throw error when connection fails', async () => {
    mockState.shouldFailConnection = true;

    const properties: Property[] = [
      createProperty({
        id: 'test-id',
        title: 'Test',
        price: 500,
        area: 30,
        rooms: 1,
        location: 'Test',
        description: 'Desc',
        phone: '111',
        screenshots: [],
        crawledAt: new Date(),
      }),
    ];

    await expect(saveProperties(properties)).rejects.toThrow('Connection failed');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test tests/storage/mysql.test.ts`
Expected: Tests fail with "Cannot find module '../../src/storage/mysql'"

- [ ] **Step 3: Create src/storage/mysql.ts**

```typescript
import mysql, { Pool } from 'mysql2/promise';
import { Property } from '../types/property';
import { loadMySQLConfig, MySQLConfig } from '../types/storage';
import { logger } from '../utils/logger';

let pool: Pool | null = null;

/**
 * Get or create MySQL connection pool
 */
function getPool(config: MySQLConfig): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
      database: config.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

/**
 * Close connection pool
 */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info('MySQL connection pool closed');
  }
}

/**
 * Save properties to MySQL database
 * @param properties Array of properties to save
 * @returns Array of saved property IDs
 */
export async function saveProperties(properties: Property[]): Promise<string[]> {
  const config = loadMySQLConfig();

  if (!config.enabled) {
    logger.info('MySQL storage is disabled, skipping save');
    return [];
  }

  if (properties.length === 0) {
    logger.info('No properties to save to MySQL');
    return [];
  }

  logger.info('开始写入MySQL', { count: properties.length });

  const savedIds: string[] = [];

  try {
    const pool = getPool(config);

    for (const property of properties) {
      try {
        // Convert screenshots array to comma-separated string
        const screenshotsStr = property.screenshots.join(',');
        const crawledAtStr = property.crawledAt.toISOString().slice(0, 19).replace('T', ' ');

        const query = `
          INSERT INTO ${config.table}
          (id, title, price, area, rooms, location, description, phone, screenshots, crawled_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        const values = [
          property.id,
          property.title,
          property.price,
          property.area,
          property.rooms,
          property.location,
          property.description,
          property.phone,
          screenshotsStr,
          crawledAtStr,
        ];

        await pool.execute(query, values);
        savedIds.push(property.id);

        logger.debug('房源写入成功', { id: property.id, title: property.title });
      } catch (error) {
        // Single record failure - log and continue
        logger.warn('房源写入失败', {
          id: property.id,
          title: property.title,
          error: String(error),
        });
      }
    }

    logger.info('MySQL写入完成', { count: savedIds.length, total: properties.length });

    return savedIds;
  } catch (error) {
    // Connection failure - throw to let caller handle
    logger.error('MySQL连接失败', { error: String(error) });
    throw error;
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test tests/storage/mysql.test.ts`
Expected: All tests pass

- [ ] **Step 5: Commit**

```bash
git add src/storage/mysql.ts tests/storage/mysql.test.ts
git commit -m "feat: add MySQL storage module with saveProperties"
```

---

### Task 5: Update Storage Index Exports

**Files:**
- Modify: `src/storage/index.ts:1`

- [ ] **Step 1: Update storage index to export MySQL functions**

Replace entire file:

```typescript
export { uploadImage, uploadFolder } from './qiniu';
export { saveProperties, closePool } from './mysql';
```

- [ ] **Step 2: Verify exports work**

Run: `npm run build`
Expected: Build succeeds without errors

- [ ] **Step 3: Commit**

```bash
git add src/storage/index.ts
git commit -m "feat: export MySQL storage functions from storage index"
```

---

### Task 6: Integrate MySQL Save in Crawler Flow

**Files:**
- Modify: `src/crawler/index.ts:100-110`

- [ ] **Step 1: Add import for saveProperties and isMySQLEnabled**

At line 9 (after existing imports), add:

```typescript
import { saveProperties, isMySQLEnabled } from '../storage';
```

- [ ] **Step 2: Add MySQL save call after CSV export**

At line 101 (after `await exportToCsv(properties, csvPath);`), add:

```typescript
    // Save to MySQL when Qiniu is enabled
    if (isQiniuEnabled()) {
      try {
        await saveProperties(properties);
      } catch (error) {
        // MySQL failure doesn't affect CSV export
        logger.error('MySQL保存失败，CSV已保存', { error: String(error) });
      }
    }
```

- [ ] **Step 3: Verify build succeeds**

Run: `npm run build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/crawler/index.ts
git commit -m "feat: integrate MySQL save into crawler flow"
```

---

### Task 7: Create Database Schema File

**Files:**
- Create: `database/schema.sql`

- [ ] **Step 1: Create database schema file**

```sql
-- Properties table schema for idealista crawler
CREATE TABLE IF NOT EXISTS properties (
  id VARCHAR(36) PRIMARY KEY,              -- UUID
  title VARCHAR(255) NOT NULL,             -- 标题
  price INT NOT NULL,                      -- 月租价格 (EUR)
  area INT NOT NULL,                       -- 面积 (m²)
  rooms INT NOT NULL,                      -- 房间数
  location VARCHAR(255),                   -- 位置
  description TEXT,                        -- 描述
  phone VARCHAR(50),                       -- 电话
  screenshots TEXT,                        -- 截图URL列表 (逗号分隔)
  crawled_at DATETIME NOT NULL,            -- 抓取时间
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP  -- 记录创建时间
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_properties_crawled_at ON properties(crawled_at);
CREATE INDEX IF NOT EXISTS idx_properties_price ON properties(price);
CREATE INDEX IF NOT EXISTS idx_properties_location ON properties(location);
```

- [ ] **Step 2: Commit**

```bash
git add database/schema.sql
git commit -m "feat: add MySQL database schema file"
```

---

### Task 8: Final Verification

- [ ] **Step 1: Run all tests**

Run: `npm test`
Expected: All tests pass

- [ ] **Step 2: Run full build**

Run: `npm run build`
Expected: Build succeeds with no errors

- [ ] **Step 3: Final commit (if any uncommitted changes)**

```bash
git status
# If clean, no action needed
```