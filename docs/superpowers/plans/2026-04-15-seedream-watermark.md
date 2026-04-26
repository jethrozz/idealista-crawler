# Seedream Watermark Removal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrate doubao-seedream-4.0 API as a new watermark removal strategy.

**Architecture:** Add `seedream` as a new `DetectionStrategy` option. The flow: crop image with OpenCV → send to Seedream API for whole-image repair → save result. Follows existing `meitu` pattern.

**Tech Stack:** TypeScript, Node.js fetch API, sharp for image metadata, fs for file operations.

---

## File Structure

| File | Responsibility |
|------|----------------|
| `src/processor/watermark-config.ts` | SeedreamConfig type, strategy enum, default config |
| `src/processor/watermark-seedream.ts` | Seedream API client, image processing |
| `src/processor/watermark-unified.ts` | Seedream strategy branch in processWatermark |
| `src/test-watermark-seedream.ts` | CLI test entry point |
| `.env.example` | DOUBAO_API_KEY and DOUBAO_ENDPOINT_ID |

---

### Task 1: Update watermark-config.ts

**Files:**
- Modify: `src/processor/watermark-config.ts:1-107`

- [ ] **Step 1: Add SeedreamConfig type and update DetectionStrategy**

Edit `src/processor/watermark-config.ts` to add:

```typescript
export interface SeedreamConfig {
  apiKey: string;          // 火山引擎 API Key
  endpointId: string;      // 推理接入点 ID（或 Model ID）
  timeout: number;         // API 请求超时时间（毫秒）
  prompt: string;          // 固定提示词
}
```

Update the `DetectionStrategy` type (line 5):

```typescript
export type DetectionStrategy = 'glm' | 'opencv' | 'glm-fallback-opencv' | 'fixed' | 'meitu' | 'seedream';
```

- [ ] **Step 2: Add seedream to WatermarkConfig interface**

Add `seedream: SeedreamConfig;` to the `WatermarkConfig` interface:

```typescript
export interface WatermarkConfig {
  detectionStrategy: DetectionStrategy;
  glm: GLMConfig;
  meitu: MeituConfig;
  seedream: SeedreamConfig;  // 新增
  inpaintMethod: InpaintMethod;
  inpaintRadius: number;
  fixedRegions: WatermarkRegion[];
}
```

- [ ] **Step 3: Add default seedream config to DEFAULT_CONFIG**

Add to `DEFAULT_CONFIG` object (around line 50):

```typescript
  seedream: {
    apiKey: process.env.DOUBAO_API_KEY || '',
    endpointId: process.env.DOUBAO_ENDPOINT_ID || '',
    timeout: 60000,
    prompt: '去除水印，保持原图内容和风格不变，生成一张干净的图片',
  },
```

- [ ] **Step 4: Update getWatermarkConfig to merge seedream config**

Ensure the `getWatermarkConfig` function merges seedream config:

```typescript
export function getWatermarkConfig(overrides?: Partial<WatermarkConfig>): WatermarkConfig {
  const config = {
    ...DEFAULT_CONFIG,
    ...overrides,
    glm: {
      ...DEFAULT_CONFIG.glm,
      ...overrides?.glm,
    },
    meitu: {
      ...DEFAULT_CONFIG.meitu,
      ...overrides?.meitu,
    },
    seedream: {
      ...DEFAULT_CONFIG.seedream,
      ...overrides?.seedream,
    },
  };

  // Use override fixedRegions if provided, otherwise use default
  if (overrides?.fixedRegions) {
    config.fixedRegions = overrides.fixedRegions;
  }

  return config;
}
```

- [ ] **Step 5: Update validateConfig to check seedream requirements**

Add validation for seedream strategy:

```typescript
export function validateConfig(config: WatermarkConfig): void {
  if (config.detectionStrategy.includes('glm') && !config.glm.apiKey) {
    throw new Error('GLM detection requires ZHIPU_API_KEY or MIDSCENE_MODEL_API_KEY environment variable');
  }
  if (config.detectionStrategy.includes('glm') && !config.glm.picgoApiKey) {
    throw new Error('GLM detection requires PICGO_API_KEY environment variable for image upload');
  }
  if (config.detectionStrategy === 'meitu') {
    if (!config.meitu.apiKey || !config.meitu.apiSecret) {
      throw new Error('Meitu detection requires MEITU_API_KEY and MEITU_API_SECRET environment variables');
    }
  }
  if (config.detectionStrategy === 'seedream') {
    if (!config.seedream.apiKey || !config.seedream.endpointId) {
      throw new Error('Seedream detection requires DOUBAO_API_KEY and DOUBAO_ENDPOINT_ID environment variables');
    }
  }
}
```

- [ ] **Step 6: Commit config changes**

```bash
git add src/processor/watermark-config.ts
git commit -m "feat: add SeedreamConfig and seedream strategy to watermark config"
```

---

### Task 2: Create watermark-seedream.ts module

**Files:**
- Create: `src/processor/watermark-seedream.ts`

- [ ] **Step 1: Create file with imports and interface**

```typescript
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { logger } from '../utils/logger';
import { SeedreamConfig } from './watermark-config';

const SEEDREAM_API_URL = 'https://ark.cn-beijing.volces.com/api/v3/images/generations';
```

- [ ] **Step 2: Add imageToBase64 helper function**

```typescript
/**
 * Read image file and convert to base64 data URL format
 */
function imageToBase64DataUrl(imagePath: string): string {
  const buffer = fs.readFileSync(imagePath);
  const base64 = buffer.toString('base64');
  return `data:image/png;base64,${base64}`;
}
```

- [ ] **Step 3: Add downloadImage helper function**

```typescript
/**
 * Download image from URL and save to file
 */
async function downloadImage(url: string, outputPath: string): Promise<void> {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new Error(`Failed to download image: ${response.status} ${response.statusText}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, buffer);
}
```

- [ ] **Step 4: Add callSeedreamAPI function**

```typescript
/**
 * Call doubao-seedream-4.0 API to remove watermark
 */
async function callSeedreamAPI(
  imageBase64Url: string,
  width: number,
  height: number,
  config: SeedreamConfig
): Promise<string> {
  const body = JSON.stringify({
    model: config.endpointId,
    prompt: config.prompt,
    image: [{ url: imageBase64Url }],
    size: `${width}x${height}`,
    output_format: 'png',
    watermark: false,
  });

  logger.info('Calling Seedream API', {
    endpointId: config.endpointId,
    size: `${width}x${height}`,
    promptLength: config.prompt.length,
  });

  const response = await fetch(SEEDREAM_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.apiKey}`,
    },
    body,
    signal: AbortSignal.timeout(config.timeout),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Seedream API error: ${response.status} - ${errorText}`);
  }

  const json = await response.json() as {
    data: Array<{ url: string; size: string }>;
    error?: { code: string; message: string };
  };

  if (json.error) {
    throw new Error(`Seedream API error: ${json.error.code} - ${json.error.message}`);
  }

  if (!json.data || json.data.length === 0 || !json.data[0].url) {
    throw new Error('Seedream API returned no image data');
  }

  logger.info('Seedream API response', {
    imageSize: json.data[0].size,
  });

  return json.data[0].url;
}
```

- [ ] **Step 5: Add main removeWatermarkWithSeedream function**

```typescript
/**
 * Remove watermark using doubao-seedream-4.0 API
 * Sends image as base64, receives generated image URL, downloads and saves
 */
export async function removeWatermarkWithSeedream(
  imagePath: string,
  outputPath: string,
  config: SeedreamConfig
): Promise<void> {
  try {
    // 1. Read image and convert to base64
    const imageBase64Url = imageToBase64DataUrl(imagePath);

    // 2. Get image dimensions
    const metadata = await sharp(imagePath).metadata();
    const width = metadata.width || 2048;
    const height = metadata.height || 2048;

    logger.info('Starting Seedream watermark removal', {
      imagePath,
      width,
      height,
    });

    // 3. Call Seedream API
    const resultUrl = await callSeedreamAPI(imageBase64Url, width, height, config);

    // 4. Download result image
    await downloadImage(resultUrl, outputPath);

    logger.info('Seedream watermark removal complete', { outputPath });
  } catch (error) {
    logger.error('Seedream watermark removal failed', {
      path: imagePath,
      error: String(error),
    });
    // Fallback: copy original file
    fs.copyFileSync(imagePath, outputPath);
  }
}
```

- [ ] **Step 6: Commit seedream module**

```bash
git add src/processor/watermark-seedream.ts
git commit -m "feat: add watermark-seedream.ts module for doubao-seedream API"
```

---

### Task 3: Integrate seedream into watermark-unified.ts

**Files:**
- Modify: `src/processor/watermark-unified.ts:1-128`

- [ ] **Step 1: Add import for removeWatermarkWithSeedream**

Add at the top of file (after line 6):

```typescript
import { removeWatermarkWithSeedream } from './watermark-seedream';
```

- [ ] **Step 2: Add seedream branch in processWatermark function**

Insert before the `else` block (around line 38), after the `meitu` branch:

```typescript
    } else if (config.detectionStrategy === 'seedream') {
      // 1. 先裁剪图片（去除上下黑边和文字描述区域）
      const croppedPath = outputPath.replace('.png', '-cropped.png');
      await cropToContentArea(imagePath, croppedPath);

      // 2. 用 Seedream 对裁剪后的图片进行去水印
      await removeWatermarkWithSeedream(croppedPath, outputPath, config.seedream);

      // 3. 清理临时裁剪文件
      fs.unlinkSync(croppedPath);

      logger.info('Seedream watermark removal complete', { outputPath });
      return;
```

- [ ] **Step 3: Commit unified module changes**

```bash
git add src/processor/watermark-unified.ts
git commit -m "feat: integrate seedream strategy into watermark-unified"
```

---

### Task 4: Create test entry script

**Files:**
- Create: `src/test-watermark-seedream.ts`

- [ ] **Step 1: Create test script file**

```typescript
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
```

- [ ] **Step 2: Add npm script to package.json**

Add to `scripts` section in `package.json`:

```json
"test:seedream": "ts-node src/test-watermark-seedream.ts"
```

- [ ] **Step 3: Commit test script**

```bash
git add src/test-watermark-seedream.ts package.json
git commit -m "feat: add seedream test entry script"
```

---

### Task 5: Update .env.example

**Files:**
- Modify: `.env.example`

- [ ] **Step 1: Add DOUBAO configuration**

Append to `.env.example`:

```bash

# Doubao Seedream Configuration (required for seedream watermark removal)
DOUBAO_API_KEY=
DOUBAO_ENDPOINT_ID=
```

- [ ] **Step 2: Commit env example**

```bash
git add .env.example
git commit -m "feat: add DOUBAO env vars to .env.example"
```

---

## Self-Review

**1. Spec coverage:**
- ✓ SeedreamConfig type and DetectionStrategy extension → Task 1
- ✓ Default config values → Task 1
- ✓ removeWatermarkWithSeedream function → Task 2
- ✓ Base64 conversion → Task 2
- ✓ API call with correct request body → Task 2
- ✓ Download result image → Task 2
- ✓ Integration in watermark-unified → Task 3
- ✓ Crop → Seedream → Cleanup flow → Task 3
- ✓ Test entry script → Task 4
- ✓ Environment variables → Task 5

**2. Placeholder scan:**
- No TBD, TODO, or vague descriptions found
- All code blocks contain complete implementation
- All commands are specific and testable

**3. Type consistency:**
- SeedreamConfig defined in Task 1 matches usage in Task 2, 3, 4
- removeWatermarkWithSeedream signature consistent across all tasks
- DetectionStrategy enum includes 'seedream' throughout

---

Plan complete and saved to `docs/superpowers/plans/2026-04-15-seedream-watermark.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?