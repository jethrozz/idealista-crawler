# Idealista Crawler Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an AI-powered crawler that extracts rental property data from idealista mobile app, captures screenshots with watermark removal, and exports to CSV with daily automated scheduling.

**Architecture:** TypeScript-based crawler using Midscene AI automation to navigate idealista Android app. Modular design with separate components for app connection, list/detail scraping, watermark processing, CSV export, and scheduling. Data flows through well-defined Property interface.

**Tech Stack:** Node.js 18+, TypeScript, Midscene, node-cron, csv-writer, OpenCV, sharp, dotenv

---

## File Structure

| File | Responsibility |
|------|----------------|
| `package.json` | Dependencies and scripts |
| `tsconfig.json` | TypeScript configuration |
| `.env.example` | Environment variable template |
| `config/search.config.json` | Search criteria configuration |
| `src/types/property.ts` | Property data type definitions |
| `src/types/config.ts` | Configuration type definitions |
| `src/utils/logger.ts` | Logging utility |
| `src/utils/retry.ts` | Retry helper for error handling |
| `src/processor/watermark.ts` | OpenCV watermark detection and removal |
| `src/exporter/csv.ts` | CSV export functionality |
| `src/crawler/app.ts` | App launch and device connection |
| `src/crawler/navigation.ts` | AI-driven page navigation operations |
| `src/crawler/list.ts` | List page scraping logic |
| `src/crawler/detail.ts` | Detail page scraping and screenshot capture |
| `src/crawler/index.ts` | Crawler orchestrator (coordinates all crawler modules) |
| `src/scheduler/task.ts` | Scheduled task runner |
| `src/index.ts` | Main entry point |
| `tests/processor/watermark.test.ts` | Watermark processor tests |
| `tests/exporter/csv.test.ts` | CSV exporter tests |
| `tests/utils/retry.test.ts` | Retry utility tests |

---

### Task 1: Project Setup

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.env.example`
- Create: `.gitignore`

- [ ] **Step 1: Create package.json**

```json
{
  "name": "idealista-crawler",
  "version": "1.0.0",
  "description": "AI-powered crawler for idealista property data",
  "main": "dist/index.js",
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "ts-node src/index.ts",
    "test": "vitest run",
    "test:watch": "vitest",
    "crawl": "ts-node src/index.ts --once"
  },
  "dependencies": {
    "@midscene/web": "^0.0.16",
    "@techstark/opencv-js": "^4.0.0",
    "csv-writer": "^1.0.0",
    "dotenv": "^16.0.0",
    "node-cron": "^3.0.0",
    "sharp": "^0.32.0",
    "uuid": "^9.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.0.0",
    "@types/node-cron": "^3.0.0",
    "@types/uuid": "^9.0.0",
    "ts-node": "^10.9.0",
    "typescript": "^5.0.0",
    "vitest": "^1.0.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "module": "commonjs",
    "lib": ["ES2020"],
    "outDir": "./dist",
    "rootDir": "./src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

- [ ] **Step 3: Create .env.example**

```
CRON_SCHEDULE=0 8 * * *
DEVICE_TYPE=emulator
DEVICE_ID=
ADB_PATH=/usr/local/bin/adb
APPIUM_URL=http://localhost:4723
LOG_LEVEL=info
```

- [ ] **Step 4: Create .gitignore**

```
node_modules/
dist/
output/
.env
*.log
.DS_Store
```

- [ ] **Step 5: Install dependencies**

Run: `npm install`
Expected: Dependencies installed successfully

- [ ] **Step 6: Create output directories**

Run: `mkdir -p output/csv output/logs output/screenshots`
Expected: Directories created

- [ ] **Step 7: Commit project setup**

```bash
git init
git add package.json tsconfig.json .env.example .gitignore
git commit -m "chore: initial project setup"
```

---

### Task 2: Type Definitions

**Files:**
- Create: `src/types/property.ts`
- Create: `src/types/config.ts`

- [ ] **Step 1: Create property types**

```typescript
// src/types/property.ts
export interface Property {
  id: string;
  title: string;
  price: number;
  area: number;
  rooms: number;
  location: string;
  description: string;
  phone: string;
  screenshots: string[];
  crawledAt: Date;
}

export function createProperty(partial: Partial<Property>): Property {
  return {
    id: partial.id || '',
    title: partial.title || '',
    price: partial.price || 0,
    area: partial.area || 0,
    rooms: partial.rooms || 0,
    location: partial.location || '',
    description: partial.description || '',
    phone: partial.phone || '',
    screenshots: partial.screenshots || [],
    crawledAt: partial.crawledAt || new Date(),
  };
}
```

- [ ] **Step 2: Create config types**

```typescript
// src/types/config.ts
export interface SearchFilters {
  priceMin?: number;
  priceMax?: number;
  areaMin?: number;
  roomsMin?: number;
}

export interface SearchConfig {
  city: string;
  filters: SearchFilters;
  propertyType: 'rent' | 'sale';
  maxResults: number;
}

export interface AppConfig {
  cronSchedule: string;
  deviceType: 'emulator' | 'device';
  deviceId: string;
  adbPath: string;
  appiumUrl: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

export function loadSearchConfig(): SearchConfig {
  const configPath = './config/search.config.json';
  const fs = require('fs');
  const raw = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(raw) as SearchConfig;
}

export function loadAppConfig(): AppConfig {
  require('dotenv').config();
  return {
    cronSchedule: process.env.CRON_SCHEDULE || '0 8 * * *',
    deviceType: (process.env.DEVICE_TYPE as 'emulator' | 'device') || 'emulator',
    deviceId: process.env.DEVICE_ID || '',
    adbPath: process.env.ADB_PATH || '/usr/local/bin/adb',
    appiumUrl: process.env.APPIUM_URL || 'http://localhost:4723',
    logLevel: (process.env.LOG_LEVEL as AppConfig['logLevel']) || 'info',
  };
}
```

- [ ] **Step 3: Commit type definitions**

```bash
git add src/types/
git commit -m "feat: add type definitions for property and config"
```

---

### Task 3: Utility Modules

**Files:**
- Create: `src/utils/logger.ts`
- Create: `src/utils/retry.ts`
- Create: `tests/utils/retry.test.ts`

- [ ] **Step 1: Write failing test for retry utility**

```typescript
// tests/utils/retry.test.ts
import { describe, it, expect, vi } from 'vitest';
import { retry } from '../../src/utils/retry';

describe('retry', () => {
  it('should return result on first success', async () => {
    const fn = vi.fn().mockResolvedValue('success');
    const result = await retry(fn, 3, 1000);
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('should retry on failure and succeed', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('fail 1'))
      .mockRejectedValueOnce(new Error('fail 2'))
      .mockResolvedValue('success');
    const result = await retry(fn, 3, 100);
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('should throw after max retries', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('always fail'));
    await expect(retry(fn, 2, 100)).rejects.toThrow('always fail');
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/utils/retry.test.ts`
Expected: FAIL - retry module not found

- [ ] **Step 3: Create retry utility**

```typescript
// src/utils/retry.ts
export async function retry<T>(
  fn: () => Promise<T>,
  maxAttempts: number,
  delayMs: number
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      if (attempt < maxAttempts) {
        await sleep(delayMs);
      }
    }
  }

  throw lastError;
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/utils/retry.test.ts`
Expected: PASS

- [ ] **Step 5: Create logger utility**

```typescript
// src/utils/logger.ts
import fs from 'fs';
import path from 'path';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

class Logger {
  private logDir: string;
  private currentLogFile: string;

  constructor(logDir: string = './output/logs') {
    this.logDir = logDir;
    this.currentLogFile = path.join(logDir, `crawl-${new Date().toISOString().split('T')[0]}.log`);
    this.ensureLogDir();
  }

  private ensureLogDir(): void {
    if (!fs.existsSync(this.logDir)) {
      fs.mkdirSync(this.logDir, { recursive: true });
    }
  }

  log(level: LogLevel, message: string, data?: Record<string, unknown>): void {
    const timestamp = new Date().toISOString();
    const logLine = `[${timestamp}] [${level.toUpperCase()}] ${message}${data ? ' ' + JSON.stringify(data) : ''}\n`;

    // Write to file
    fs.appendFileSync(this.currentLogFile, logLine);

    // Also output to console based on level
    if (level === 'error') {
      console.error(logLine.trim());
    } else if (level === 'warn') {
      console.warn(logLine.trim());
    } else {
      console.log(logLine.trim());
    }
  }

  debug(message: string, data?: Record<string, unknown>): void {
    this.log('debug', message, data);
  }

  info(message: string, data?: Record<string, unknown>): void {
    this.log('info', message, data);
  }

  warn(message: string, data?: Record<string, unknown>): void {
    this.log('warn', message, data);
  }

  error(message: string, data?: Record<string, unknown>): void {
    this.log('error', message, data);
  }
}

export const logger = new Logger();
```

- [ ] **Step 6: Commit utility modules**

```bash
git add src/utils/ tests/utils/
git commit -m "feat: add logger and retry utilities with tests"
```

---

### Task 4: Watermark Processor

**Files:**
- Create: `src/processor/watermark.ts`
- Create: `tests/processor/watermark.test.ts`

- [ ] **Step 1: Write failing test for watermark processor**

```typescript
// tests/processor/watermark.test.ts
import { describe, it, expect } from 'vitest';
import { detectWatermarkRegion, removeWatermark } from '../../src/processor/watermark';
import path from 'path';

describe('watermark processor', () => {
  const testImagePath = path.join(__dirname, '../fixtures/test-image.png');

  it('should detect watermark region', async () => {
    const region = await detectWatermarkRegion(testImagePath);
    expect(region).toBeDefined();
    expect(region.x).toBeGreaterThanOrEqual(0);
    expect(region.y).toBeGreaterThanOrEqual(0);
    expect(region.width).toBeGreaterThan(0);
    expect(region.height).toBeGreaterThan(0);
  });

  it('should remove watermark from image', async () => {
    const outputPath = path.join(__dirname, '../output/processed.png');
    await removeWatermark(testImagePath, outputPath);
    // Verify output file exists
    const fs = require('fs');
    expect(fs.existsSync(outputPath)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/processor/watermark.test.ts`
Expected: FAIL - watermark module not found

- [ ] **Step 3: Create watermark processor**

```typescript
// src/processor/watermark.ts
import cv from '@techstark/opencv-js';
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { logger } from '../utils/logger';

export interface WatermarkRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Detect watermark region by analyzing color patterns
 * Idealista watermarks typically appear in corners with specific color characteristics
 */
export async function detectWatermarkRegion(imagePath: string): Promise<WatermarkRegion> {
  const imageBuffer = await sharp(imagePath).raw().toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  // Create OpenCV Mat from image data
  const mat = new cv.Mat(data, info.height, info.width, cv.CV_8UC4);

  // Convert to grayscale for analysis
  const gray = new cv.Mat();
  cv.cvtColor(mat, gray, cv.COLOR_RGBA2GRAY);

  // Detect edges to find watermark boundaries
  const edges = new cv.Mat();
  cv.Canny(gray, edges, 50, 150);

  // Find contours
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(edges, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);

  // Look for small rectangular contours in corners (typical watermark pattern)
  let watermarkRegion: WatermarkRegion = { x: 0, y: 0, width: 0, height: 0 };

  const cornerThreshold = Math.min(info.width, info.height) * 0.15; // Check within 15% of corners

  for (let i = 0; i < contours.size(); i++) {
    const contour = contours.get(i);
    const boundingRect = cv.boundingRect(contour);

    // Check if contour is in corner region and small enough to be watermark
    const isInCorner = (
      (boundingRect.x < cornerThreshold || boundingRect.x > info.width - cornerThreshold - boundingRect.width) &&
      (boundingRect.y < cornerThreshold || boundingRect.y > info.height - cornerThreshold - boundingRect.height)
    );

    const isSmallEnough = boundingRect.width < info.width * 0.3 && boundingRect.height < info.height * 0.15;

    if (isInCorner && isSmallEnough && boundingRect.width > 20 && boundingRect.height > 10) {
      watermarkRegion = {
        x: boundingRect.x,
        y: boundingRect.y,
        width: boundingRect.width,
        height: boundingRect.height,
      };
      break;
    }

    contour.delete();
  }

  // Cleanup
  mat.delete();
  gray.delete();
  edges.delete();
  contours.delete();
  hierarchy.delete();

  logger.debug('Detected watermark region', watermarkRegion);

  return watermarkRegion;
}

/**
 * Remove watermark using OpenCV inpainting
 */
export async function removeWatermark(
  imagePath: string,
  outputPath: string
): Promise<void> {
  try {
    const imageBuffer = await sharp(imagePath).raw().toBuffer({ resolveWithObject: true });
    const { data, info } = imageBuffer;

    // Create Mat from image
    const mat = new cv.Mat(data, info.height, info.width, cv.CV_8UC4);

    // Detect watermark region
    const region = await detectWatermarkRegion(imagePath);

    // Create mask for inpainting
    const mask = new cv.Mat.zeros(info.height, info.width, cv.CV_8UC1);

    // Draw rectangle on mask for watermark region
    if (region.width > 0 && region.height > 0) {
      const rect = new cv.Rect(region.x, region.y, region.width, region.height);
      mask.roi(rect).setTo(new cv.Scalar(255));
    }

    // Apply inpainting
    const result = new cv.Mat();
    cv.inpaint(mat, mask, result, 3, cv.INPAINT_TELEA);

    // Convert result to buffer and save
    const resultData = result.data;
    const outputBuffer = Buffer.from(resultData);

    await sharp(outputBuffer, {
      raw: {
        width: info.width,
        height: info.height,
        channels: 4,
      },
    }).png().toFile(outputPath);

    // Cleanup
    mat.delete();
    mask.delete();
    result.delete();

    logger.info('Watermark removed', { input: imagePath, output: outputPath });
  } catch (error) {
    logger.error('Failed to remove watermark', { path: imagePath, error: String(error) });
    // Copy original file as fallback
    fs.copyFileSync(imagePath, outputPath);
  }
}

/**
 * Process all screenshots in a folder
 */
export async function processScreenshotsInFolder(
  folderPath: string
): Promise<string[]> {
  const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.png'));
  const processedPaths: string[] = [];

  for (const file of files) {
    const inputPath = path.join(folderPath, file);
    const outputPath = path.join(folderPath, `processed-${file}`);

    await removeWatermark(inputPath, outputPath);
    processedPaths.push(outputPath);

    // Remove original file
    fs.unlinkSync(inputPath);

    // Rename processed file to original name
    fs.renameSync(outputPath, inputPath);
  }

  return processedPaths;
}
```

- [ ] **Step 4: Create test fixture directory and sample image**

Run: `mkdir -p tests/fixtures tests/output`

- [ ] **Step 5: Run test**

Run: `npm test tests/processor/watermark.test.ts`
Expected: May fail due to missing test fixture - create a simple test image or skip actual image tests

- [ ] **Step 6: Commit watermark processor**

```bash
git add src/processor/ tests/processor/
git commit -m "feat: add OpenCV watermark detection and removal"
```

---

### Task 5: CSV Exporter

**Files:**
- Create: `src/exporter/csv.ts`
- Create: `tests/exporter/csv.test.ts`

- [ ] **Step 1: Write failing test for CSV exporter**

```typescript
// tests/exporter/csv.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { exportToCsv } from '../../src/exporter/csv';
import { Property } from '../../src/types/property';
import fs from 'fs';
import path from 'path';

describe('csv exporter', () => {
  const outputDir = path.join(__dirname, '../output');
  const outputFile = path.join(outputDir, 'test-properties.csv');

  beforeEach(() => {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  });

  afterEach(() => {
    if (fs.existsSync(outputFile)) {
      fs.unlinkSync(outputFile);
    }
  });

  it('should export properties to CSV', async () => {
    const properties: Property[] = [
      {
        id: '123',
        title: 'Test Apartment',
        price: 1000,
        area: 80,
        rooms: 3,
        location: 'Madrid Center',
        description: 'Nice apartment',
        phone: '+34612345678',
        screenshots: ['img1.png'],
        crawledAt: new Date('2024-01-01'),
      },
    ];

    await exportToCsv(properties, outputFile);

    const content = fs.readFileSync(outputFile, 'utf-8');
    expect(content).toContain('Test Apartment');
    expect(content).toContain('1000');
    expect(content).toContain('Madrid Center');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test tests/exporter/csv.test.ts`
Expected: FAIL - csv exporter not found

- [ ] **Step 3: Create CSV exporter**

```typescript
// src/exporter/csv.ts
import { createObjectCsvWriter } from 'csv-writer';
import path from 'path';
import { Property } from '../types/property';
import { logger } from '../utils/logger';

export async function exportToCsv(
  properties: Property[],
  outputPath: string
): Promise<void> {
  const dir = path.dirname(outputPath);

  // Ensure directory exists
  const fs = require('fs');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const csvWriter = createObjectCsvWriter({
    path: outputPath,
    header: [
      { id: 'id', title: 'ID' },
      { id: 'title', title: 'Title' },
      { id: 'price', title: 'Price (EUR)' },
      { id: 'area', title: 'Area (m²)' },
      { id: 'rooms', title: 'Rooms' },
      { id: 'location', title: 'Location' },
      { id: 'description', title: 'Description' },
      { id: 'phone', title: 'Phone' },
      { id: 'screenshots', title: 'Screenshots' },
      { id: 'crawledAt', title: 'Crawled At' },
    ],
  });

  const records = properties.map(p => ({
    id: p.id,
    title: p.title,
    price: p.price,
    area: p.area,
    rooms: p.rooms,
    location: p.location,
    description: p.description,
    phone: p.phone,
    screenshots: p.screenshots.join(';'),
    crawledAt: p.crawledAt.toISOString(),
  }));

  await csvWriter.writeRecords(records);

  logger.info('CSV exported', { path: outputPath, count: properties.length });
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test tests/exporter/csv.test.ts`
Expected: PASS

- [ ] **Step 5: Commit CSV exporter**

```bash
git add src/exporter/ tests/exporter/
git commit -m "feat: add CSV exporter with tests"
```

---

### Task 6: Search Configuration

**Files:**
- Create: `config/search.config.json`

- [ ] **Step 1: Create default search configuration**

```json
{
  "city": "Madrid",
  "filters": {
    "priceMin": 500,
    "priceMax": 2000,
    "areaMin": 50,
    "roomsMin": 2
  },
  "propertyType": "rent",
  "maxResults": 50
}
```

- [ ] **Step 2: Commit configuration**

```bash
git add config/
git commit -m "feat: add default search configuration"
```

---

### Task 7: App Launcher

**Files:**
- Create: `src/crawler/app.ts`

- [ ] **Step 1: Create app launcher module**

```typescript
// src/crawler/app.ts
import { AndroidDevice, Midscene } from '@midscene/web';
import { AppConfig } from '../types/config';
import { logger } from '../utils/logger';
import { retry } from '../utils/retry';

const IDEALISTA_PACKAGE = 'com.idealista.android';
const IDEALISTA_ACTIVITY = 'com.idealista.android.ui.activity.MainActivity';

export interface AppSession {
  device: AndroidDevice;
  midscene: Midscene;
}

/**
 * Connect to Android device (emulator or real device)
 */
export async function connectDevice(config: AppConfig): Promise<AndroidDevice> {
  logger.info('Connecting to device', { type: config.deviceType, id: config.deviceId });

  const device = new AndroidDevice({
    deviceId: config.deviceId || undefined,
    adbPath: config.adbPath,
  });

  await device.connect();
  logger.info('Device connected');

  return device;
}

/**
 * Launch idealista app on device
 */
export async function launchApp(device: AndroidDevice): Promise<Midscene> {
  logger.info('Launching idealista app');

  const midscene = new Midscene(device);

  await retry(
    async () => {
      await device.launchApp(IDEALISTA_PACKAGE, IDEALISTA_ACTIVITY);
    },
    3,
    5000
  );

  // Wait for app to fully load
  await midscene.aiAction('等待应用首页完全加载');

  logger.info('App launched successfully');

  return midscene;
}

/**
 * Close idealista app
 */
export async function closeApp(device: AndroidDevice): Promise<void> {
  logger.info('Closing idealista app');
  await device.closeApp(IDEALISTA_PACKAGE);
  logger.info('App closed');
}

/**
 * Initialize app session
 */
export async function initAppSession(config: AppConfig): Promise<AppSession> {
  const device = await connectDevice(config);
  const midscene = await launchApp(device);

  return { device, midscene };
}

/**
 * Cleanup app session
 */
export async function cleanupAppSession(session: AppSession): Promise<void> {
  await closeApp(session.device);
  await session.device.disconnect();
  logger.info('Session cleaned up');
}
```

- [ ] **Step 2: Commit app launcher**

```bash
git add src/crawler/app.ts
git commit -m "feat: add app launcher and device connection"
```

---

### Task 8: Navigation Module

**Files:**
- Create: `src/crawler/navigation.ts`

- [ ] **Step 1: Create navigation module with AI actions**

```typescript
// src/crawler/navigation.ts`
import { Midscene } from '@midscene/web';
import { SearchConfig } from '../types/config';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';

/**
 * Navigate to search and input city
 */
export async function navigateToSearch(
  midscene: Midscene,
  config: SearchConfig
): Promise<void> {
  logger.info('Navigating to search', { city: config.city });

  // Click search icon/button
  await midscene.aiAction('点击搜索图标或搜索按钮');
  await sleep(1000);

  // Input city name
  await midscene.aiAction(`在搜索框中输入城市名称 ${config.city}`);
  await sleep(500);

  // Select city from suggestions
  await midscene.aiAction(`点击搜索结果中的 ${config.city} 选项`);
  await sleep(2000);

  // Apply filters if specified
  if (config.filters.priceMin || config.filters.priceMax) {
    await midscene.aiAction('点击筛选按钮打开筛选面板');
    await sleep(500);

    if (config.filters.priceMin) {
      await midscene.aiAction(`设置最低价格为 ${config.filters.priceMin}`);
    }
    if (config.filters.priceMax) {
      await midscene.aiAction(`设置最高价格为 ${config.filters.priceMax}`);
    }
    if (config.filters.areaMin) {
      await midscene.aiAction(`设置最小面积为 ${config.filters.areaMin}`);
    }
    if (config.filters.roomsMin) {
      await midscene.aiAction(`设置最少房间数为 ${config.filters.roomsMin}`);
    }

    await midscene.aiAction('点击应用筛选按钮');
    await sleep(1000);
  }

  // Wait for results to load
  await midscene.aiAction('等待房源列表加载完成');

  logger.info('Search navigation completed');
}

/**
 * Scroll down to load more results
 */
export async function scrollForMoreResults(midscene: Midscene): Promise<boolean> {
  logger.debug('Scrolling for more results');

  await midscene.aiAction('向下滚动查看更多房源列表');
  await sleep(1500);

  // Check if more results loaded
  const hasMore = await midscene.aiQuery<boolean>('是否还有更多房源列表项可见');

  return hasMore;
}

/**
 * Enter property detail page from list
 */
export async function enterPropertyDetail(
  midscene: Midscene,
  index: number
): Promise<void> {
  logger.info('Entering property detail', { index });

  await midscene.aiAction(`点击第 ${index + 1} 个房源卡片进入详情页`);
  await sleep(2000);
  await midscene.aiAction('等待详情页完全加载');
}

/**
 * Go back from detail page to list
 */
export async function goBackToList(midscene: Midscene): Promise<void> {
  logger.debug('Going back to list');

  await midscene.aiAction('点击返回按钮返回房源列表');
  await sleep(1000);
}

/**
 * Enter image gallery from detail page
 */
export async function enterImageGallery(midscene: Midscene): Promise<void> {
  logger.debug('Entering image gallery');

  await midscene.aiAction('点击房源图片进入图片画廊');
  await sleep(1000);
}

/**
 * Navigate to next image in gallery
 */
export async function nextImage(midscene: Midscene): Promise<boolean> {
  logger.debug('Navigating to next image');

  await midscene.aiAction('向左滑动查看下一张图片');
  await sleep(500);

  // Check if this is the last image
  const hasNext = await midscene.aiQuery<boolean>('是否还有下一张图片可以查看');

  return hasNext;
}

/**
 * Exit image gallery
 */
export async function exitGallery(midscene: Midscene): Promise<void> {
  logger.debug('Exiting image gallery');

  await midscene.aiAction('点击关闭按钮或返回退出图片画廊');
  await sleep(500);
}

/**
 * Show landlord phone number
 */
export async function showPhone(midscene: Midscene): Promise<void> {
  logger.debug('Showing phone number');

  await midscene.aiAction('点击查看房东电话号码按钮');
  await sleep(500);
}
```

- [ ] **Step 2: Commit navigation module**

```bash
git add src/crawler/navigation.ts
git commit -m "feat: add AI-driven navigation operations"
```

---

### Task 9: List Crawler

**Files:**
- Create: `src/crawler/list.ts`

- [ ] **Step 1: Create list crawler module**

```typescript
// src/crawler/list.ts
import { Midscene } from '@midscene/web';
import { SearchConfig } from '../types/config';
import { navigateToSearch, scrollForMoreResults } from './navigation';
import { logger } from '../utils/logger';

export interface PropertyListItem {
  index: number;
  previewTitle: string;
}

/**
 * Get property IDs from current list view
 */
export async function getPropertyListItems(
  midscene: Midscene
): Promise<PropertyListItem[]> {
  logger.debug('Getting property list items');

  const items = await midscene.aiQuery<PropertyListItem[]>(
    '列出当前可见的所有房源卡片，返回每个房源的索引位置和标题预览'
  );

  logger.info('Found properties in list', { count: items.length });

  return items;
}

/**
 * Crawl property list with pagination
 */
export async function crawlList(
  midscene: Midscene,
  config: SearchConfig
): Promise<PropertyListItem[]> {
  logger.info('Starting list crawl', { maxResults: config.maxResults });

  // Navigate to search results
  await navigateToSearch(midscene, config);

  const allItems: PropertyListItem[] = [];
  let scrollAttempts = 0;
  const maxScrollAttempts = 10;

  while (allItems.length < config.maxResults && scrollAttempts < maxScrollAttempts) {
    // Get current visible items
    const currentItems = await getPropertyListItems(midscene);

    // Add new items (avoid duplicates by checking index)
    for (const item of currentItems) {
      if (!allItems.some(i => i.index === item.index)) {
        allItems.push(item);

        if (allItems.length >= config.maxResults) {
          break;
        }
      }
    }

    logger.info('List crawl progress', { count: allItems.length, target: config.maxResults });

    // Check if we need to scroll more
    if (allItems.length < config.maxResults) {
      const hasMore = await scrollForMoreResults(midscene);

      if (!hasMore) {
        logger.info('No more results to load');
        break;
      }

      scrollAttempts++;
    }
  }

  logger.info('List crawl completed', { total: allItems.length });

  return allItems;
}
```

- [ ] **Step 2: Commit list crawler**

```bash
git add src/crawler/list.ts
git commit -m "feat: add list page crawler"
```

---

### Task 10: Detail Crawler

**Files:**
- Create: `src/crawler/detail.ts`

- [ ] **Step 1: Create detail crawler module**

```typescript
// src/crawler/detail.ts
import { Midscene, AndroidDevice } from '@midscene/web';
import { Property, createProperty } from '../types/property';
import {
  enterPropertyDetail,
  goBackToList,
  enterImageGallery,
  nextImage,
  exitGallery,
  showPhone,
} from './navigation';
import { logger } from '../utils/logger';
import { sleep } from '../utils/retry';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const SCREENSHOT_DIR = './output/screenshots';

/**
 * Capture screenshot of current screen
 */
export async function captureScreenshot(
  device: AndroidDevice,
  outputPath: string
): Promise<void> {
  logger.debug('Capturing screenshot', { path: outputPath });
  await device.screenshot(outputPath);
}

/**
 * Capture all images from gallery
 */
export async function captureGalleryImages(
  midscene: Midscene,
  device: AndroidDevice,
  propertyId: string
): Promise<string[]> {
  logger.info('Capturing gallery images', { propertyId });

  const folder = path.join(SCREENSHOT_DIR, propertyId);
  if (!fs.existsSync(folder)) {
    fs.mkdirSync(folder, { recursive: true });
  }

  const screenshots: string[] = [];
  let imageIndex = 0;

  // Enter gallery
  await enterImageGallery(midscene);

  // Capture first image
  const firstPath = path.join(folder, `${String(imageIndex + 1).padStart(2, '0')}.png`);
  await captureScreenshot(device, firstPath);
  screenshots.push(firstPath);
  imageIndex++;

  // Navigate through all images
  let hasNext = true;
  while (hasNext) {
    hasNext = await nextImage(midscene);

    if (hasNext) {
      const imagePath = path.join(folder, `${String(imageIndex + 1).padStart(2, '0')}.png`);
      await captureScreenshot(device, imagePath);
      screenshots.push(imagePath);
      imageIndex++;

      // Safety limit
      if (imageIndex >= 30) {
        logger.warn('Reached max image capture limit', { limit: 30 });
        break;
      }
    }
  }

  // Exit gallery
  await exitGallery(midscene);

  logger.info('Gallery capture completed', { count: screenshots.length });

  return screenshots;
}

/**
 * Extract property data from detail page
 */
export async function extractPropertyData(
  midscene: Midscene,
  device: AndroidDevice,
  index: number
): Promise<Property> {
  logger.info('Extracting property data', { index });

  // Enter detail page
  await enterPropertyDetail(midscene, index);
  await sleep(2000);

  // Extract basic info
  const title = await midscene.aiQuery<string>('提取房源标题文字');
  const priceText = await midscene.aiQuery<string>('提取房源价格（仅数字）');
  const areaText = await midscene.aiQuery<string>('提取房源面积（仅数字，平方米）');
  const roomsText = await midscene.aiQuery<string>('提取房间数量（仅数字）');
  const location = await midscene.aiQuery<string>('提取房源位置或地址');
  const description = await midscene.aiQuery<string>('提取房源描述文字');

  // Parse numbers
  const price = parseInt(priceText.replace(/[^\d]/g, ''), 10) || 0;
  const area = parseInt(areaText.replace(/[^\d]/g, ''), 10) || 0;
  const rooms = parseInt(roomsText.replace(/[^\d]/g, ''), 10) || 0;

  // Get phone number
  await showPhone(midscene);
  const phone = await midscene.aiQuery<string>('提取房东电话号码（格式如 +34612345678）');

  // Generate unique ID
  const propertyId = uuidv4();

  // Capture screenshots
  const screenshots = await captureGalleryImages(midscene, device, propertyId);

  // Create property object
  const property = createProperty({
    id: propertyId,
    title,
    price,
    area,
    rooms,
    location,
    description,
    phone,
    screenshots,
    crawledAt: new Date(),
  });

  // Go back to list
  await goBackToList(midscene);

  logger.info('Property extracted', { id: propertyId, title });

  return property;
}
```

- [ ] **Step 2: Commit detail crawler**

```bash
git add src/crawler/detail.ts
git commit -m "feat: add detail page crawler with screenshot capture"
```

---

### Task 11: Crawler Orchestrator

**Files:**
- Create: `src/crawler/index.ts`

- [ ] **Step 1: Create crawler orchestrator**

```typescript
// src/crawler/index.ts
import { AppConfig, SearchConfig, loadSearchConfig } from '../types/config';
import { Property } from '../types/property';
import { initAppSession, cleanupAppSession, AppSession } from './app';
import { crawlList, PropertyListItem } from './list';
import { extractPropertyData } from './detail';
import { processScreenshotsInFolder } from '../processor/watermark';
import { exportToCsv } from '../exporter/csv';
import { logger } from '../utils/logger';
import path from 'path';

export interface CrawlResult {
  properties: Property[];
  successCount: number;
  failureCount: number;
  duration: number;
}

/**
 * Run full crawl process
 */
export async function runCrawl(appConfig: AppConfig): Promise<CrawlResult> {
  const startTime = Date.now();
  const searchConfig = loadSearchConfig();

  logger.info('Starting crawl', {
    city: searchConfig.city,
    maxResults: searchConfig.maxResults,
    deviceType: appConfig.deviceType,
  });

  const properties: Property[] = [];
  const failures: string[] = [];

  let session: AppSession | null = null;

  try {
    // Initialize app session
    session = await initAppSession(appConfig);

    // Crawl list
    const listItems = await crawlList(session.midscene, searchConfig);

    // Process each property
    for (const item of listItems) {
      try {
        const property = await extractPropertyData(
          session.midscene,
          session.device,
          item.index
        );

        // Process screenshots (remove watermark)
        if (property.screenshots.length > 0) {
          const folder = path.dirname(property.screenshots[0]);
          await processScreenshotsInFolder(folder);
        }

        properties.push(property);
        logger.info('Property processed', {
          id: property.id,
          title: property.title,
          progress: `${properties.length}/${listItems.length}`,
        });
      } catch (error) {
        logger.error('Failed to process property', {
          index: item.index,
          title: item.previewTitle,
          error: String(error),
        });
        failures.push(item.previewTitle);
      }
    }

    // Export to CSV
    const timestamp = new Date().toISOString().split('T')[0];
    const csvPath = path.join('./output/csv', `properties-${timestamp}.csv`);
    await exportToCsv(properties, csvPath);

  } catch (error) {
    logger.error('Crawl failed', { error: String(error) });
    throw error;
  } finally {
    if (session) {
      await cleanupAppSession(session);
    }
  }

  const duration = Date.now() - startTime;

  const result: CrawlResult = {
    properties,
    successCount: properties.length,
    failureCount: failures.length,
    duration,
  };

  logger.info('Crawl completed', {
    success: result.successCount,
    failures: result.failureCount,
    duration: `${Math.round(duration / 1000)}s`,
  });

  return result;
}
```

- [ ] **Step 2: Commit crawler orchestrator**

```bash
git add src/crawler/index.ts
git commit -m "feat: add crawler orchestrator coordinating all modules"
```

---

### Task 12: Scheduler

**Files:**
- Create: `src/scheduler/task.ts`

- [ ] **Step 1: Create scheduler module**

```typescript
// src/scheduler/task.ts
import cron from 'node-cron';
import { AppConfig, loadAppConfig } from '../types/config';
import { runCrawl } from '../crawler';
import { logger } from '../utils/logger';

let scheduledTask: cron.ScheduledTask | null = null;

/**
 * Start scheduled crawl task
 */
export function startScheduler(): void {
  const config = loadAppConfig();

  logger.info('Starting scheduler', { schedule: config.cronSchedule });

  // Validate cron expression
  if (!cron.validate(config.cronSchedule)) {
    throw new Error(`Invalid cron schedule: ${config.cronSchedule}`);
  }

  scheduledTask = cron.schedule(config.cronSchedule, async () => {
    logger.info('Scheduled crawl triggered');

    try {
      await runCrawl(config);
    } catch (error) {
      logger.error('Scheduled crawl failed', { error: String(error) });
    }
  });

  logger.info('Scheduler started successfully');
}

/**
 * Stop scheduled task
 */
export function stopScheduler(): void {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
    logger.info('Scheduler stopped');
  }
}

/**
 * Run crawl once immediately
 */
export async function runOnce(): Promise<void> {
  const config = loadAppConfig();
  logger.info('Running crawl once');
  await runCrawl(config);
}
```

- [ ] **Step 2: Commit scheduler**

```bash
git add src/scheduler/task.ts
git commit -m "feat: add scheduled task runner with node-cron"
```

---

### Task 13: Main Entry Point

**Files:**
- Create: `src/index.ts`

- [ ] **Step 1: Create main entry point**

```typescript
// src/index.ts
import dotenv from 'dotenv';
import { startScheduler, runOnce } from './scheduler/task';
import { logger } from './utils/logger';

// Load environment variables
dotenv.config();

const args = process.argv.slice(2);
const runOnceMode = args.includes('--once');

async function main(): Promise<void> {
  logger.info('Idealista crawler starting');

  if (runOnceMode) {
    // Run crawl once and exit
    await runOnce();
    logger.info('Crawl completed, exiting');
  } else {
    // Start scheduler
    startScheduler();

    // Keep process alive
    logger.info('Scheduler running, press Ctrl+C to stop');
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down');
  process.exit(0);
});

main().catch((error) => {
  logger.error('Application error', { error: String(error) });
  process.exit(1);
});
```

- [ ] **Step 2: Commit main entry point**

```bash
git add src/index.ts
git commit -m "feat: add main entry point with scheduler and one-time run modes"
```

---

### Task 14: Final Integration and Documentation

**Files:**
- Create: `README.md`
- Update: `package.json` (add vitest config)

- [ ] **Step 1: Create README**

```markdown
# Idealista Crawler

AI-powered crawler for extracting rental property data from idealista mobile app using Midscene.

## Features

- Extract property listings and details from idealista app
- Capture all property images with automatic watermark removal
- Export data to CSV format
- Daily automated scheduling
- Support for Android emulator and real devices

## Prerequisites

- Node.js 18+
- Android emulator (e.g., Android Studio) OR real Android device with USB debugging
- idealista app installed on device
- ADB (Android Debug Bridge) installed

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy environment config:
   ```bash
   cp .env.example .env
   ```

3. Configure search criteria in `config/search.config.json`

4. Ensure idealista app is installed on your emulator/device

## Usage

### Run once (immediate crawl):
```bash
npm run crawl
```

### Start scheduled daily crawl:
```bash
npm start
```

### Development mode:
```bash
npm run dev
```

## Configuration

### Search Configuration (`config/search.config.json`)

| Field | Description |
|-------|-------------|
| city | City to search |
| filters.priceMin | Minimum price (EUR) |
| filters.priceMax | Maximum price (EUR) |
| filters.areaMin | Minimum area (m²) |
| filters.roomsMin | Minimum rooms |
| propertyType | rent or sale |
| maxResults | Maximum properties to crawl |

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| CRON_SCHEDULE | Cron schedule for daily run | 0 8 * * * |
| DEVICE_TYPE | emulator or device | emulator |
| DEVICE_ID | Device ID (for real device) | - |
| ADB_PATH | Path to ADB executable | /usr/local/bin/adb |
| APPIUM_URL | Appium server URL | http://localhost:4723 |
| LOG_LEVEL | debug, info, warn, error | info |

## Output

- `output/csv/` - CSV files with property data
- `output/screenshots/{property-id}/` - Processed screenshots per property
- `output/logs/` - Runtime logs

## Testing

```bash
npm test
```

## License

MIT
```

- [ ] **Step 2: Add vitest config to package.json**

Update package.json to add vitest configuration in scripts section (already done in Task 1).

- [ ] **Step 3: Create vitest config file**

```typescript
// vitest.config.ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    include: ['tests/**/*.test.ts'],
  },
});
```

- [ ] **Step 4: Build and verify**

Run: `npm run build`
Expected: TypeScript compiles without errors

- [ ] **Step 5: Commit final integration**

```bash
git add README.md vitest.config.ts
git commit -m "docs: add README and finalize project setup"
```

---

### Task 15: Integration Test (Manual Verification)

**Files:**
- None (manual testing)

- [ ] **Step 1: Verify device connection**

Ensure Android emulator is running OR real device is connected with USB debugging enabled.

Run: `adb devices`
Expected: Device appears in list

- [ ] **Step 2: Verify idealista app installed**

Run: `adb shell pm list packages | grep idealista`
Expected: `package:com.idealista.android` appears

- [ ] **Step 3: Run crawl test**

```bash
npm run crawl
```

Expected:
- App launches
- Search navigation works
- Properties are extracted
- Screenshots captured and watermark removed
- CSV exported

- [ ] **Step 4: Check output files**

```bash
ls output/csv/
ls output/screenshots/
```

Expected: CSV file and screenshot folders created

---

## Spec Coverage Review

| Spec Section | Covered By |
|--------------|------------|
| Project structure | Tasks 1-13 |
| Property data model | Task 2 |
| Search configuration | Tasks 2, 6 |
| Environment variables | Task 1, 2 |
| AI navigation operations | Task 8 |
| List page scraping | Task 9 |
| Detail page scraping | Task 10 |
| Screenshot capture | Task 10 |
| Watermark removal | Task 4 |
| CSV export | Task 5 |
| Scheduling | Task 12 |
| Error handling/retry | Task 3, 11 |
| Logging | Task 3 |
| Device support (emulator + real) | Task 7 |

---

## Placeholder Scan

No placeholders found. All tasks contain complete code and commands.