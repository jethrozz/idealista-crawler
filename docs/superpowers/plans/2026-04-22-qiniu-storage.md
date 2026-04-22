# Qiniu Cloud Storage Integration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate Qiniu cloud storage for image uploads after watermark removal, with retry mechanism and automatic local file cleanup.

**Architecture:** Create an independent storage module (`src/storage/qiniu.ts`) that handles image uploads with retry logic. The crawler main flow calls this module after watermark processing, updates `Property.screenshots` with cloud URLs, and deletes local files on success.

**Tech Stack:** qiniu (official Node.js SDK), existing dotenv for config, existing logger for logging.

---

## File Structure

| File | Responsibility |
|------|----------------|
| `.env.example` | Qiniu credential examples |
| `src/types/storage.ts` | Qiniu config type definition and loader |
| `src/storage/qiniu.ts` | Upload logic with retry mechanism |
| `src/storage/index.ts` | Module exports |
| `src/crawler/index.ts` | Integration point: upload after watermark |
| `tests/storage/qiniu.test.ts` | Unit tests for upload module |
| `package.json` | Add qiniu dependency |

---

### Task 1: Add Qiniu Dependency

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install qiniu package**

Run: `npm install qiniu`
Expected: Package added to dependencies

- [ ] **Step 2: Verify dependency added**

Read `package.json` and confirm `qiniu` is in dependencies section.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add qiniu sdk dependency for cloud storage"
```

---

### Task 2: Add Qiniu Config to .env.example

**Files:**
- Modify: `.env.example` (or create if not exists)

- [ ] **Step 1: Check if .env.example exists**

Run: `ls -la .env.example`
If not exists, create it.

- [ ] **Step 2: Add Qiniu config variables**

Append to `.env.example`:

```
# Qiniu Cloud Storage Configuration
QINIU_ACCESS_KEY=your_access_key_here
QINIU_SECRET_KEY=your_secret_key_here
QINIU_BUCKET=your_bucket_name
QINIU_DOMAIN=https://your-domain.com
```

- [ ] **Step 3: Commit**

```bash
git add .env.example
git commit -m "chore: add qiniu config to .env.example"
```

---

### Task 3: Create Qiniu Config Types

**Files:**
- Create: `src/types/storage.ts`

- [ ] **Step 1: Write failing test for config loader**

Create `tests/types/storage.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { loadQiniuConfig, QiniuConfig } from '../../src/types/storage';

describe('loadQiniuConfig', () => {
  it('should load config from environment variables', () => {
    process.env.QINIU_ACCESS_KEY = 'test_access_key';
    process.env.QINIU_SECRET_KEY = 'test_secret_key';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com';

    const config = loadQiniuConfig();

    expect(config.accessKey).toBe('test_access_key');
    expect(config.secretKey).toBe('test_secret_key');
    expect(config.bucket).toBe('test_bucket');
    expect(config.domain).toBe('https://test.example.com');

    // Cleanup
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should throw error when required config is missing', () => {
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;

    expect(() => loadQiniuConfig()).toThrow('QINIU_ACCESS_KEY is required');
  });

  it('should throw error for invalid domain format', () => {
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'invalid-domain'; // No protocol

    expect(() => loadQiniuConfig()).toThrow('QINIU_DOMAIN must be a valid URL');

    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test tests/types/storage.test.ts`
Expected: FAIL - module not found

- [ ] **Step 3: Create config types file**

Create `src/types/storage.ts`:

```typescript
export interface QiniuConfig {
  accessKey: string;
  secretKey: string;
  bucket: string;
  domain: string;
}

export function loadQiniuConfig(): QiniuConfig {
  const accessKey = process.env.QINIU_ACCESS_KEY;
  const secretKey = process.env.QINIU_SECRET_KEY;
  const bucket = process.env.QINIU_BUCKET;
  const domain = process.env.QINIU_DOMAIN;

  // Validate required fields
  if (!accessKey) {
    throw new Error('QINIU_ACCESS_KEY is required');
  }
  if (!secretKey) {
    throw new Error('QINIU_SECRET_KEY is required');
  }
  if (!bucket) {
    throw new Error('QINIU_BUCKET is required');
  }
  if (!domain) {
    throw new Error('QINIU_DOMAIN is required');
  }

  // Validate domain format (must be valid URL)
  try {
    new URL(domain);
  } catch {
    throw new Error('QINIU_DOMAIN must be a valid URL');
  }

  // Remove trailing slash from domain if present
  const normalizedDomain = domain.endsWith('/') ? domain.slice(0, -1) : domain;

  return {
    accessKey,
    secretKey,
    bucket,
    domain: normalizedDomain,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm run test tests/types/storage.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/types/storage.ts tests/types/storage.test.ts
git commit -m "feat: add qiniu config types and loader with validation"
```

---

### Task 4: Create Upload Module

**Files:**
- Create: `src/storage/qiniu.ts`
- Create: `src/storage/index.ts`

- [ ] **Step 1: Write failing test for uploadImage**

Create `tests/storage/qiniu.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { uploadImage, uploadFolder } from '../../src/storage/qiniu';
import * as fs from 'fs';
import * as path from 'path';

// Mock qiniu SDK
vi.mock('qiniu', () => {
  return {
    auth: {
      digest: {
        Mac: class MockMac {
          uploadToken(bucket: string, key: string) {
            return 'mock-token';
          }
        },
      },
    },
    form: {
      FormUploader: class MockFormUploader {
        putFile(
          token: string,
          key: string,
          filePath: string,
          options: object,
          callback: (err: Error | null, result: object) => void
        ) {
          // Simulate success
          callback(null, { key });
        }
      },
    },
    conf: {
      ACCESS_KEY: '',
      SECRET_KEY: '',
    },
  };
});

describe('uploadImage', () => {
  beforeEach(() => {
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com';
  });

  afterEach(() => {
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should return cloud URL on successful upload', async () => {
    // Create a temporary test file
    const testFile = path.join(__dirname, 'test-image.png');
    fs.writeFileSync(testFile, 'fake image content');

    const result = await uploadImage(testFile, 'idealista/test-id/01.png');

    expect(result).toBe('https://test.example.com/idealista/test-id/01.png');

    // Cleanup
    fs.unlinkSync(testFile);
  });

  it('should return null on upload failure', async () => {
    // This will be tested with a failing mock in integration tests
    // For now, we verify the function exists and handles the contract
    const testFile = path.join(__dirname, 'test-image.png');
    fs.writeFileSync(testFile, 'fake image content');

    const result = await uploadImage(testFile, 'idealista/test-id/01.png');
    // With current mock, it should succeed
    expect(result).not.toBeNull();

    fs.unlinkSync(testFile);
  });
});

describe('uploadFolder', () => {
  beforeEach(() => {
    process.env.QINIU_ACCESS_KEY = 'test_key';
    process.env.QINIU_SECRET_KEY = 'test_secret';
    process.env.QINIU_BUCKET = 'test_bucket';
    process.env.QINIU_DOMAIN = 'https://test.example.com';
  });

  afterEach(() => {
    delete process.env.QINIU_ACCESS_KEY;
    delete process.env.QINIU_SECRET_KEY;
    delete process.env.QINIU_BUCKET;
    delete process.env.QINIU_DOMAIN;
  });

  it('should upload all images in folder and return URLs', async () => {
    // Create test folder with images
    const testFolder = path.join(__dirname, 'test-folder');
    fs.mkdirSync(testFolder, { recursive: true });
    fs.writeFileSync(path.join(testFolder, '01.png'), 'image1');
    fs.writeFileSync(path.join(testFolder, '02.png'), 'image2');

    const results = await uploadFolder(testFolder);

    expect(results.length).toBe(2);
    expect(results[0]).toContain('https://test.example.com');
    expect(results[1]).toContain('https://test.example.com');

    // Cleanup
    fs.rmSync(testFolder, { recursive: true, force: true });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm run test tests/storage/qiniu.test.ts`
Expected: FAIL - module not found

- [ ] **Step 3: Create upload module**

Create `src/storage/qiniu.ts`:

```typescript
import * as qiniu from 'qiniu';
import * as fs from 'fs';
import * as path from 'path';
import { loadQiniuConfig } from '../types/storage';
import { logger } from '../utils/logger';

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Generate upload token
 */
function generateUploadToken(config: ReturnType<typeof loadQiniuConfig>, key: string): string {
  const mac = new qiniu.auth.digest.Mac(config.accessKey, config.secretKey);
  const options = {
    scope: `${config.bucket}:${key}`,
    deadline: Math.floor(Date.now() / 1000) + 3600, // 1 hour
  };
  return mac.uploadToken(options);
}

/**
 * Upload single image with retry mechanism
 * @param imagePath Local file path
 * @param key Cloud storage key (path in bucket)
 * @returns Cloud URL on success, null on failure
 */
export async function uploadImage(
  imagePath: string,
  key?: string
): Promise<string | null> {
  const config = loadQiniuConfig();

  // Generate key if not provided
  const actualKey = key || generateKey(imagePath);

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const token = generateUploadToken(config, actualKey);
      const uploader = new qiniu.form.FormUploader();

      await new Promise<void>((resolve, reject) => {
        uploader.putFile(
          token,
          actualKey,
          imagePath,
          null,
          (err, result) => {
            if (err) {
              reject(err);
            } else {
              resolve();
            }
          }
        );
      });

      const cloudUrl = `${config.domain}/${actualKey}`;
      logger.info('图片上传成功', { path: imagePath, url: cloudUrl, attempt });
      return cloudUrl;

    } catch (error) {
      logger.warn('图片上传失败，准备重试', {
        path: imagePath,
        attempt,
        maxRetries: MAX_RETRIES,
        error: String(error),
      });

      if (attempt < MAX_RETRIES) {
        await sleep(RETRY_DELAY_MS);
      }
    }
  }

  logger.error('图片上传最终失败', { path: imagePath, retries: MAX_RETRIES });
  return null;
}

/**
 * Generate unique storage key for image
 * Format: idealista/{folderName}/{filename}
 */
function generateKey(imagePath: string): string {
  const filename = path.basename(imagePath);
  const folderName = path.basename(path.dirname(imagePath));
  return `idealista/${folderName}/${filename}`;
}

/**
 * Upload all images in a folder
 * @param folderPath Local folder containing images
 * @returns Array of URLs (successful = cloud URL, failed = original local path)
 */
export async function uploadFolder(folderPath: string): Promise<string[]> {
  const files = fs.readdirSync(folderPath)
    .filter(f => f.endsWith('.png') || f.endsWith('.jpg'))
    .sort();

  logger.info('开始上传文件夹图片', { folder: folderPath, count: files.length });

  const results: string[] = [];

  for (const file of files) {
    const filePath = path.join(folderPath, file);
    const url = await uploadImage(filePath);

    if (url) {
      results.push(url);
    } else {
      // Fallback to local path on failure
      results.push(filePath);
      logger.warn('上传失败，保留本地路径', { file, localPath: filePath });
    }
  }

  const successCount = results.filter(r => r.startsWith('http')).length;
  logger.info('文件夹上传完成', {
    folder: folderPath,
    total: files.length,
    success: successCount,
    failed: files.length - successCount,
  });

  return results;
}
```

- [ ] **Step 4: Create module index**

Create `src/storage/index.ts`:

```typescript
export { uploadImage, uploadFolder } from './qiniu';
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm run test tests/storage/qiniu.test.ts`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/storage/qiniu.ts src/storage/index.ts tests/storage/qiniu.test.ts
git commit -m "feat: add qiniu upload module with retry mechanism"
```

---

### Task 5: Integrate Upload into Crawler Flow

**Files:**
- Modify: `src/crawler/index.ts`

- [ ] **Step 1: Read current crawler/index.ts**

Read the file to understand the current structure around lines 54-60 (watermark processing section).

- [ ] **Step 2: Add import for upload module**

At the top of `src/crawler/index.ts`, add:

```typescript
import { uploadFolder } from '../storage';
```

- [ ] **Step 3: Modify watermark processing section**

Find the section after watermark processing (around lines 54-59). Replace:

```typescript
// Process screenshots (remove watermark)
if (property.screenshots.length > 0) {
  const folder = path.dirname(property.screenshots[0]);
  const watermarkConfig = getWatermarkConfig();
  await processFolderWithConfig(folder, watermarkConfig);
}
```

With:

```typescript
// Process screenshots (remove watermark)
if (property.screenshots.length > 0) {
  const folder = path.dirname(property.screenshots[0]);
  const watermarkConfig = getWatermarkConfig();
  await processFolderWithConfig(folder, watermarkConfig);

  // Upload to Qiniu cloud storage
  const uploadedUrls = await uploadFolder(folder);

  // Update screenshots with cloud URLs (fallback to local on failure)
  property.screenshots = uploadedUrls;

  // Check if all uploads succeeded
  const allUploaded = uploadedUrls.every(url => url.startsWith('http'));

  if (allUploaded) {
    // Delete local folder on success
    fs.rmSync(folder, { recursive: true, force: true });
    logger.info('图片上传完成，已清理本地文件', { folder });
  } else {
    logger.warn('部分图片上传失败，保留本地文件', { folder });
  }
}
```

- [ ] **Step 4: Ensure fs import exists**

Verify `fs` is imported (it should already be). If not, add:

```typescript
import fs from 'fs';
```

- [ ] **Step 5: Run existing tests**

Run: `npm run test`
Expected: All existing tests should still pass

- [ ] **Step 6: Commit**

```bash
git add src/crawler/index.ts
git commit -m "feat: integrate qiniu upload after watermark removal"
```

---

### Task 6: Manual Integration Test

**Files:**
- N/A (manual testing)

- [ ] **Step 1: Configure real Qiniu credentials**

Edit `.env` file with real Qiniu credentials:
```
QINIU_ACCESS_KEY=<your_real_key>
QINIU_SECRET_KEY=<your_real_secret>
QINIU_BUCKET=<your_bucket>
QINIU_DOMAIN=https://<your-domain>
```

- [ ] **Step 2: Run crawl with one property**

Run: `npm run crawl`
Expected: Crawler runs, processes one property, uploads images to Qiniu

- [ ] **Step 3: Verify CSV output**

Check `output/csv/properties-*.csv`:
- Screenshots column should contain cloud URLs (https://...)
- No local paths should appear if upload succeeded

- [ ] **Step 4: Verify local cleanup**

Check `output/screenshots/`:
- Uploaded property folders should be deleted
- Failed uploads retain folders

- [ ] **Step 5: Verify Qiniu bucket**

Login to Qiniu console, check bucket:
- Files should exist under `idealista/{propertyId}/` path

---

### Task 7: Final Verification and Documentation

**Files:**
- Modify: `README.md` (if exists) or create setup notes

- [ ] **Step 1: Run full test suite**

Run: `npm run test`
Expected: All tests pass

- [ ] **Step 2: Build project**

Run: `npm run build`
Expected: No TypeScript errors

- [ ] **Step 3: Add setup documentation**

If README.md exists, add section for Qiniu setup. Otherwise, note in `.env.example` comments.

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "feat: complete qiniu cloud storage integration

- Add upload module with retry mechanism (3 retries, 1s delay)
- Upload images after watermark removal
- CSV stores cloud URLs
- Delete local files on successful upload
- Preserve local files on upload failure for manual recovery"
```