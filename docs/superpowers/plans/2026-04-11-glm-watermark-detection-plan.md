# GLM-4.6V 水印检测集成实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 集成 GLM-4.6V 视觉大模型，提升水印检测准确率，支持多种修复策略

**Architecture:** 模块化架构 - GLM 检测策略与 OpenCV 检测策略并行，通过统一入口调度，GLM 失败时自动回退到 OpenCV

**Tech Stack:** TypeScript, Node.js fetch API, OpenCV.js, GLM-4.6V API

---

## 文件结构

| 文件 | 操作 | 职责 |
|------|------|------|
| `src/processor/watermark-config.ts` | 创建 | 配置类型定义、默认配置、环境变量读取 |
| `src/processor/watermark-glm.ts` | 创建 | GLM API 调用、图片转 base64、响应解析 |
| `src/processor/watermark-unified.ts` | 创建 | 统一入口、策略调度、错误处理与 fallback |
| `src/processor/watermark.ts` | 修改 | 扩展 inpaintMethod 参数支持 |
| `src/test-watermark-glm.ts` | 创建 | 本地测试 CLI |
| `tests/processor/watermark-glm.test.ts` | 创建 | GLM 检测单元测试 |
| `.env.example` | 修改 | 新增 ZHIPU_API_KEY 说明 |

---

### Task 1: 配置模块

**Files:**
- Create: `src/processor/watermark-config.ts`

- [ ] **Step 1: 创建配置类型和默认配置**

```typescript
// src/processor/watermark-config.ts
import dotenv from 'dotenv';

dotenv.config();

export type DetectionStrategy = 'glm' | 'opencv' | 'glm-fallback-opencv';
export type GLMModel = 'glm-4.6v-flash' | 'glm-4.6v';
export type InpaintMethod = 'telea' | 'ns' | 'blur';

export interface GLMConfig {
  model: GLMModel;
  apiKey: string;
  timeout: number;
}

export interface WatermarkConfig {
  detectionStrategy: DetectionStrategy;
  glm: GLMConfig;
  inpaintMethod: InpaintMethod;
  inpaintRadius: number;
}

const DEFAULT_CONFIG: WatermarkConfig = {
  detectionStrategy: 'glm-fallback-opencv',
  glm: {
    model: 'glm-4.6v-flash',
    apiKey: process.env.ZHIPU_API_KEY || process.env.MIDSCENE_MODEL_API_KEY || '',
    timeout: 30000,
  },
  inpaintMethod: 'telea',
  inpaintRadius: 5,
};

export function getWatermarkConfig(overrides?: Partial<WatermarkConfig>): WatermarkConfig {
  return {
    ...DEFAULT_CONFIG,
    ...overrides,
    glm: {
      ...DEFAULT_CONFIG.glm,
      ...overrides?.glm,
    },
  };
}

export function validateConfig(config: WatermarkConfig): void {
  if (config.detectionStrategy.includes('glm') && !config.glm.apiKey) {
    throw new Error('GLM detection requires ZHIPU_API_KEY or MIDSCENE_MODEL_API_KEY environment variable');
  }
}
```

- [ ] **Step 2: 验证配置模块可以导入**

```bash
npx ts-node -e "import { getWatermarkConfig, validateConfig } from './src/processor/watermark-config'; console.log(getWatermarkConfig());"
```

Expected: 打印默认配置对象

- [ ] **Step 3: 更新 .env.example**

添加 ZHIPU_API_KEY 说明：

```bash
# 在 .env.example 末尾添加
# GLM API Key for watermark detection (optional, fallback to MIDSCENE_MODEL_API_KEY)
ZHIPU_API_KEY=
```

- [ ] **Step 4: Commit**

```bash
git add src/processor/watermark-config.ts .env.example
git commit -m "feat: add watermark detection configuration module

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

### Task 2: GLM API 模块

**Files:**
- Create: `src/processor/watermark-glm.ts`
- Test: `tests/processor/watermark-glm.test.ts`

- [ ] **Step 1: 编写 GLM API 调用失败测试**

```typescript
// tests/processor/watermark-glm.test.ts
import { describe, it, expect, vi } from 'vitest';
import { detectWatermarksWithGLM } from '../../src/processor/watermark-glm';

describe('detectWatermarksWithGLM', () => {
  it('should throw error when API key is missing', async () => {
    await expect(detectWatermarksWithGLM('./tests/fixtures/04.png', {
      model: 'glm-4.6v-flash',
      apiKey: '',
      timeout: 30000,
    })).rejects.toThrow('API key is required');
  });

  it('should throw error when image file does not exist', async () => {
    await expect(detectWatermarksWithGLM('./nonexistent.png', {
      model: 'glm-4.6v-flash',
      apiKey: 'test-key',
      timeout: 30000,
    })).rejects.toThrow('Image file not found');
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
npm run test tests/processor/watermark-glm.test.ts
```

Expected: FAIL - 模块不存在

- [ ] **Step 3: 创建 GLM API 模块基础结构**

```typescript
// src/processor/watermark-glm.ts
import fs from 'fs';
import sharp from 'sharp';
import { logger } from '../utils/logger';
import { WatermarkRegion } from './watermark';
import { GLMConfig } from './watermark-config';

const GLM_API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';

const WATERMARK_PROMPT = `这是一张房产截图，请检测图片中所有水印的位置。

水印包括：
1. "idealista" 灰色文字水印 - 通常在图片中间区域
2. 其他可能的水印 - 可能出现在四个角落（左上、右上、左下、右下）

请以 JSON 数组格式返回所有水印区域的坐标：
[{"x": 100, "y": 50, "width": 200, "height": 30}, ...]

如果没有检测到水印，返回空数组：[]

只返回 JSON，不要其他解释。`;

/**
 * Convert image file to base64 string
 */
export async function imageToBase64(imagePath: string): Promise<string> {
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Image file not found: ${imagePath}`);
  }

  const imageBuffer = await sharp(imagePath)
    .png()
    .toBuffer();

  return imageBuffer.toString('base64');
}

/**
 * Call GLM API to detect watermarks
 */
export async function callGLMAPI(
  base64Image: string,
  config: GLMConfig
): Promise<string> {
  if (!config.apiKey) {
    throw new Error('API key is required');
  }

  const response = await fetch(GLM_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: config.model,
      messages: [{
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: {
              url: base64Image,
            },
          },
          {
            type: 'text',
            text: WATERMARK_PROMPT,
          },
        ],
      }],
    }),
    signal: AbortSignal.timeout(config.timeout),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`GLM API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || '';
}

/**
 * Parse GLM response to extract watermark regions
 */
export function parseGLMResponse(
  responseText: string,
  imageWidth: number,
  imageHeight: number
): WatermarkRegion[] {
  // Extract JSON from response (handle potential markdown code blocks)
  let jsonText = responseText.trim();

  // Remove markdown code block if present
  if (jsonText.startsWith('```')) {
    jsonText = jsonText.replace(/```json?\n?/g, '').replace(/```$/g, '').trim();
  }

  // Parse JSON
  let regions: Array<{ x: number; y: number; width: number; height: number }>;
  try {
    regions = JSON.parse(jsonText);
  } catch {
    throw new Error(`Failed to parse GLM response as JSON: ${responseText}`);
  }

  // Validate and clamp coordinates
  return regions.map(region => ({
    x: Math.max(0, Math.min(region.x, imageWidth)),
    y: Math.max(0, Math.min(region.y, imageHeight)),
    width: Math.max(0, Math.min(region.width, imageWidth - region.x)),
    height: Math.max(0, Math.min(region.height, imageHeight - region.y)),
  }));
}

/**
 * Detect watermarks using GLM vision model
 */
export async function detectWatermarksWithGLM(
  imagePath: string,
  config: GLMConfig
): Promise<WatermarkRegion[]> {
  logger.info('Starting GLM watermark detection', { imagePath, model: config.model });

  // Convert image to base64
  const base64Image = await imageToBase64(imagePath);

  // Get image dimensions
  const metadata = await sharp(imagePath).metadata();
  const imageWidth = metadata.width || 0;
  const imageHeight = metadata.height || 0;

  // Call GLM API
  const responseText = await callGLMAPI(base64Image, config);

  // Parse response
  const regions = parseGLMResponse(responseText, imageWidth, imageHeight);

  logger.info('GLM detection complete', { regionsFound: regions.length });

  return regions;
}
```

- [ ] **Step 4: 运行测试验证通过**

```bash
npm run test tests/processor/watermark-glm.test.ts
```

Expected: PASS - API key missing 和 file not found 测试通过

- [ ] **Step 5: 编写响应解析测试**

```typescript
// 在 tests/processor/watermark-glm.test.ts 添加
import { parseGLMResponse } from '../../src/processor/watermark-glm';

describe('parseGLMResponse', () => {
  it('should parse valid JSON array', () => {
    const response = '[{"x": 100, "y": 50, "width": 200, "height": 30}]';
    const result = parseGLMResponse(response, 800, 600);
    expect(result).toEqual([{ x: 100, y: 50, width: 200, height: 30 }]);
  });

  it('should parse empty array', () => {
    const result = parseGLMResponse('[]', 800, 600);
    expect(result).toEqual([]);
  });

  it('should clamp out-of-bounds coordinates', () => {
    const response = '[{"x": 900, "y": 50, "width": 200, "height": 30}]';
    const result = parseGLMResponse(response, 800, 600);
    expect(result[0].x).toBe(800);
    expect(result[0].width).toBe(0);
  });

  it('should handle markdown code blocks', () => {
    const response = '```json\n[{"x": 100, "y": 50, "width": 200, "height": 30}]\n```';
    const result = parseGLMResponse(response, 800, 600);
    expect(result).toEqual([{ x: 100, y: 50, width: 200, height: 30 }]);
  });

  it('should throw on invalid JSON', () => {
    expect(() => parseGLMResponse('not json', 800, 600)).toThrow('Failed to parse');
  });
});
```

- [ ] **Step 6: 运行测试验证通过**

```bash
npm run test tests/processor/watermark-glm.test.ts
```

Expected: PASS - 所有 parseGLMResponse 测试通过

- [ ] **Step 7: Commit**

```bash
git add src/processor/watermark-glm.ts tests/processor/watermark-glm.test.ts
git commit -m "feat: add GLM API watermark detection module

- imageToBase64 conversion
- callGLMAPI with fetch
- parseGLMResponse with coordinate validation
- detectWatermarksWithGLM entry function

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

### Task 3: 扩展 Inpaint 方法

**Files:**
- Modify: `src/processor/watermark.ts` (添加 inpaintMethod 参数)

- [ ] **Step 1: 编写 inpaint 方法测试**

```typescript
// tests/processor/watermark.test.ts 添加
import { describe, it, expect } from 'vitest';
import { inpaintRegion, InpaintMethod } from '../../src/processor/watermark';
import fs from 'fs';
import path from 'path';

describe('inpaintRegion', () => {
  const testImage = './tests/fixtures/04.png';
  const outputDir = './output/test-inpaint';

  beforeAll(async () => {
    await initOpenCV();
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  });

  it('should inpaint using telea method', async () => {
    const outputPath = path.join(outputDir, 'telea-test.png');
    await inpaintRegion(testImage, [{ x: 0, y: 0, width: 100, height: 20 }], outputPath, 'telea', 5);
    expect(fs.existsSync(outputPath)).toBe(true);
  });

  it('should inpaint using ns method', async () => {
    const outputPath = path.join(outputDir, 'ns-test.png');
    await inpaintRegion(testImage, [{ x: 0, y: 0, width: 100, height: 20 }], outputPath, 'ns', 5);
    expect(fs.existsSync(outputPath)).toBe(true);
  });

  it('should handle empty regions array', async () => {
    const outputPath = path.join(outputDir, 'empty-test.png');
    await inpaintRegion(testImage, [], outputPath, 'telea', 5);
    expect(fs.existsSync(outputPath)).toBe(true);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
npm run test tests/processor/watermark.test.ts
```

Expected: FAIL - inpaintRegion 函数不存在

- [ ] **Step 3: 在 watermark.ts 添加 inpaintMethod 导出和新函数**

在 `src/processor/watermark.ts` 末尾添加：

```typescript
// 在文件顶部添加导出
export type InpaintMethod = 'telea' | 'ns' | 'blur';

// 在文件末尾添加新函数
/**
 * Inpaint specified regions using selected method
 */
export async function inpaintRegion(
  imagePath: string,
  regions: WatermarkRegion[],
  outputPath: string,
  method: InpaintMethod = 'telea',
  radius: number = 5
): Promise<void> {
  await initOpenCV();

  // If no regions, just copy the image
  if (regions.length === 0) {
    fs.copyFileSync(imagePath, outputPath);
    return;
  }

  const imageBuffer = await sharp(imagePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  // Create Mat from image (RGBA format)
  const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  mat.data.set(data);

  // Create mask for inpainting
  const mask = cv.Mat.zeros(info.height, info.width, cv.CV_8UC1) as cv.Mat;

  // Draw all regions on mask
  const color = new cv.Scalar(255);
  for (const region of regions) {
    const pt1 = new cv.Point(region.x, region.y);
    const pt2 = new cv.Point(
      Math.min(info.width, region.x + region.width),
      Math.min(info.height, region.y + region.height)
    );
    cv.rectangle(mask, pt1, pt2, color, -1, cv.LINE_8, 0);
  }

  // Convert to RGB for inpainting
  const matRGB = new cv.Mat();
  cv.cvtColor(mat, matRGB, cv.COLOR_RGBA2RGB);

  // Apply inpainting based on method
  const result = new cv.Mat();
  if (method === 'blur') {
    // Gaussian blur approach
    const blurred = new cv.Mat();
    const ksize = new cv.Size(radius * 2 + 1, radius * 2 + 1);
    cv.GaussianBlur(matRGB, blurred, ksize, 0);
    // Copy blurred pixels to masked regions
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        if (mask.data[y * info.width + x] > 0) {
          const idx = (y * info.width + x) * 3;
          result.data[idx] = blurred.data[idx];
          result.data[idx + 1] = blurred.data[idx + 1];
          result.data[idx + 2] = blurred.data[idx + 2];
        } else {
          const idx = (y * info.width + x) * 3;
          result.data[idx] = matRGB.data[idx];
          result.data[idx + 1] = matRGB.data[idx + 1];
          result.data[idx + 2] = matRGB.data[idx + 2];
        }
      }
    }
    blurred.delete();
  } else {
    const inpaintFlag = method === 'ns' ? cv.INPAINT_NS : cv.INPAINT_TELEA;
    cv.inpaint(matRGB, mask, result, radius, inpaintFlag);
  }

  // Convert result back to RGBA
  const resultRGBA = new cv.Mat();
  cv.cvtColor(result, resultRGBA, cv.COLOR_RGB2RGBA);

  // Save result
  const resultData = Uint8Array.from(resultRGBA.data);
  await sharp(Buffer.from(resultData), {
    raw: { width: info.width, height: info.height, channels: 4 },
  }).png().toFile(outputPath);

  // Cleanup
  mat.delete();
  matRGB.delete();
  mask.delete();
  result.delete();
  resultRGBA.delete();

  logger.info('Inpainting complete', { method, regionsCount: regions.length });
}

/**
 * Remove watermark with configurable inpaint method
 */
export async function removeWatermarkWithMethod(
  imagePath: string,
  outputPath: string,
  method: InpaintMethod = 'telea',
  radius: number = 5
): Promise<void> {
  await initOpenCV();

  try {
    // Crop first
    const croppedPath = outputPath.replace('.png', '-cropped.png');
    await cropToContentArea(imagePath, croppedPath);

    // Detect watermarks
    const watermarkRegions = await detectIdealistaWatermarks(croppedPath);

    if (watermarkRegions.length === 0) {
      fs.copyFileSync(croppedPath, outputPath);
      fs.unlinkSync(croppedPath);
      logger.info('No watermarks detected, saved cropped image');
      return;
    }

    // Inpaint with specified method
    await inpaintRegion(croppedPath, watermarkRegions, outputPath, method, radius);

    fs.unlinkSync(croppedPath);
    logger.info('Watermark removal complete', { method, count: watermarkRegions.length });
  } catch (error) {
    logger.error('Watermark processing failed', { path: imagePath, error: String(error) });
    fs.copyFileSync(imagePath, outputPath);
  }
}
```

- [ ] **Step 4: 运行测试验证通过**

```bash
npm run test tests/processor/watermark.test.ts
```

Expected: PASS - inpaintRegion 测试通过

- [ ] **Step 5: Commit**

```bash
git add src/processor/watermark.ts tests/processor/watermark.test.ts
git commit -m "feat: add configurable inpaint methods (telea/ns/blur)

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

### Task 4: 统一入口模块

**Files:**
- Create: `src/processor/watermark-unified.ts`

- [ ] **Step 1: 编写统一入口测试**

```typescript
// tests/processor/watermark-unified.test.ts
import { describe, it, expect, vi } from 'vitest';
import { processWatermark } from '../../src/processor/watermark-unified';
import { getWatermarkConfig } from '../../src/processor/watermark-config';
import fs from 'fs';
import path from 'path';

describe('processWatermark', () => {
  const testImage = './tests/fixtures/04.png';
  const outputDir = './output/test-unified';

  beforeAll(() => {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }
  });

  it('should use opencv strategy directly', async () => {
    const config = getWatermarkConfig({ detectionStrategy: 'opencv' });
    const outputPath = path.join(outputDir, 'opencv-test.png');
    await processWatermark(testImage, outputPath, config);
    expect(fs.existsSync(outputPath)).toBe(true);
  });

  it('should handle glm-fallback-opencv when GLM fails', async () => {
    const config = getWatermarkConfig({
      detectionStrategy: 'glm-fallback-opencv',
      glm: { model: 'glm-4.6v-flash', apiKey: 'invalid-key', timeout: 5000 }
    });
    const outputPath = path.join(outputDir, 'fallback-test.png');
    await processWatermark(testImage, outputPath, config);
    expect(fs.existsSync(outputPath)).toBe(true);
  });
});
```

- [ ] **Step 2: 运行测试验证失败**

```bash
npm run test tests/processor/watermark-unified.test.ts
```

Expected: FAIL - 模块不存在

- [ ] **Step 3: 创建统一入口模块**

```typescript
// src/processor/watermark-unified.ts
import fs from 'fs';
import { logger } from '../utils/logger';
import { WatermarkRegion, inpaintRegion, detectIdealistaWatermarks, cropToContentArea, initOpenCV, InpaintMethod } from './watermark';
import { detectWatermarksWithGLM } from './watermark-glm';
import { WatermarkConfig, validateConfig } from './watermark-config';
import sharp from 'sharp';

/**
 * Process watermark removal with unified strategy
 */
export async function processWatermark(
  imagePath: string,
  outputPath: string,
  config: WatermarkConfig
): Promise<void> {
  validateConfig(config);
  await initOpenCV();

  logger.info('Starting watermark processing', {
    path: imagePath,
    strategy: config.detectionStrategy,
    inpaintMethod: config.inpaintMethod,
  });

  try {
    // Step 1: Crop to content area
    const croppedPath = outputPath.replace('.png', '-cropped.png');
    await cropToContentArea(imagePath, croppedPath);

    // Step 2: Detect watermarks based on strategy
    let regions: WatermarkRegion[] = [];
    let detectionSource = '';

    if (config.detectionStrategy === 'opencv') {
      regions = await detectIdealistaWatermarks(croppedPath);
      detectionSource = 'opencv';
    } else {
      // Try GLM first
      try {
        regions = await detectWatermarksWithGLM(croppedPath, config.glm);
        detectionSource = 'glm';
      } catch (glmError) {
        logger.warn('GLM detection failed, falling back to OpenCV', {
          error: String(glmError),
        });

        if (config.detectionStrategy === 'glm-fallback-opencv') {
          regions = await detectIdealistaWatermarks(croppedPath);
          detectionSource = 'opencv-fallback';
        } else {
          throw glmError;
        }
      }
    }

    logger.info('Watermark detection complete', {
      source: detectionSource,
      regionsFound: regions.length,
    });

    // Step 3: Inpaint if regions found
    if (regions.length === 0) {
      fs.copyFileSync(croppedPath, outputPath);
      fs.unlinkSync(croppedPath);
      logger.info('No watermarks detected, saved cropped image');
      return;
    }

    await inpaintRegion(croppedPath, regions, outputPath, config.inpaintMethod, config.inpaintRadius);

    fs.unlinkSync(croppedPath);
    logger.info('Watermark processing complete', { outputPath });
  } catch (error) {
    logger.error('Watermark processing failed', { path: imagePath, error: String(error) });
    fs.copyFileSync(imagePath, outputPath);
  }
}

/**
 * Process all images in folder with unified strategy
 */
export async function processFolderWithConfig(
  folderPath: string,
  config: WatermarkConfig
): Promise<string[]> {
  const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.png'));
  const processedPaths: string[] = [];

  logger.info('Processing folder', { folder: folderPath, count: files.length });

  for (const file of files) {
    const inputPath = path.join(folderPath, file);
    const outputPath = path.join(folderPath, `processed-${file}`);

    await processWatermark(inputPath, outputPath, config);
    processedPaths.push(outputPath);

    fs.unlinkSync(inputPath);
    fs.renameSync(outputPath, inputPath);
  }

  logger.info('Folder processing complete', { count: processedPaths.length });
  return processedPaths;
}

import path from 'path';
```

注意：文件顶部需要修复 import 顺序，将 `import path from 'path';` 移到顶部。

修正后的完整文件：

```typescript
// src/processor/watermark-unified.ts
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { logger } from '../utils/logger';
import { WatermarkRegion, inpaintRegion, detectIdealistaWatermarks, cropToContentArea, initOpenCV, InpaintMethod } from './watermark';
import { detectWatermarksWithGLM } from './watermark-glm';
import { WatermarkConfig, validateConfig } from './watermark-config';

/**
 * Process watermark removal with unified strategy
 */
export async function processWatermark(
  imagePath: string,
  outputPath: string,
  config: WatermarkConfig
): Promise<void> {
  validateConfig(config);
  await initOpenCV();

  logger.info('Starting watermark processing', {
    path: imagePath,
    strategy: config.detectionStrategy,
    inpaintMethod: config.inpaintMethod,
  });

  try {
    // Step 1: Crop to content area
    const croppedPath = outputPath.replace('.png', '-cropped.png');
    await cropToContentArea(imagePath, croppedPath);

    // Step 2: Detect watermarks based on strategy
    let regions: WatermarkRegion[] = [];
    let detectionSource = '';

    if (config.detectionStrategy === 'opencv') {
      regions = await detectIdealistaWatermarks(croppedPath);
      detectionSource = 'opencv';
    } else {
      // Try GLM first
      try {
        regions = await detectWatermarksWithGLM(croppedPath, config.glm);
        detectionSource = 'glm';
      } catch (glmError) {
        logger.warn('GLM detection failed, falling back to OpenCV', {
          error: String(glmError),
        });

        if (config.detectionStrategy === 'glm-fallback-opencv') {
          regions = await detectIdealistaWatermarks(croppedPath);
          detectionSource = 'opencv-fallback';
        } else {
          throw glmError;
        }
      }
    }

    logger.info('Watermark detection complete', {
      source: detectionSource,
      regionsFound: regions.length,
    });

    // Step 3: Inpaint if regions found
    if (regions.length === 0) {
      fs.copyFileSync(croppedPath, outputPath);
      fs.unlinkSync(croppedPath);
      logger.info('No watermarks detected, saved cropped image');
      return;
    }

    await inpaintRegion(croppedPath, regions, outputPath, config.inpaintMethod, config.inpaintRadius);

    fs.unlinkSync(croppedPath);
    logger.info('Watermark processing complete', { outputPath });
  } catch (error) {
    logger.error('Watermark processing failed', { path: imagePath, error: String(error) });
    fs.copyFileSync(imagePath, outputPath);
  }
}

/**
 * Process all images in folder with unified strategy
 */
export async function processFolderWithConfig(
  folderPath: string,
  config: WatermarkConfig
): Promise<string[]> {
  const files = fs.readdirSync(folderPath).filter(f => f.endsWith('.png'));
  const processedPaths: string[] = [];

  logger.info('Processing folder', { folder: folderPath, count: files.length });

  for (const file of files) {
    const inputPath = path.join(folderPath, file);
    const outputPath = path.join(folderPath, `processed-${file}`);

    await processWatermark(inputPath, outputPath, config);
    processedPaths.push(outputPath);

    fs.unlinkSync(inputPath);
    fs.renameSync(outputPath, inputPath);
  }

  logger.info('Folder processing complete', { count: processedPaths.length });
  return processedPaths;
}
```

- [ ] **Step 4: 运行测试验证通过**

```bash
npm run test tests/processor/watermark-unified.test.ts
```

Expected: PASS - opencv strategy 和 fallback 测试通过

- [ ] **Step 5: Commit**

```bash
git add src/processor/watermark-unified.ts tests/processor/watermark-unified.test.ts
git commit -m "feat: add unified watermark processing entry point

- Strategy dispatch (glm/opencv/glm-fallback-opencv)
- Error handling with automatic fallback
- processFolderWithConfig for batch processing

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

### Task 5: 本地测试 CLI

**Files:**
- Create: `src/test-watermark-glm.ts`

- [ ] **Step 1: 创建本地测试 CLI**

```typescript
// src/test-watermark-glm.ts
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import sharp from 'sharp';
import cv from '@techstark/opencv-js';
import { initOpenCV, detectIdealistaWatermarks } from './processor/watermark';
import { detectWatermarksWithGLM } from './processor/watermark-glm';
import { getWatermarkConfig } from './processor/watermark-config';

dotenv.config();

/**
 * Draw regions on image for visualization
 */
async function drawRegionsOnImage(
  imagePath: string,
  regions: Array<{ x: number; y: number; width: number; height: number }>,
  outputPath: string,
  color: [number, number, number] = [255, 0, 0] // Red
): Promise<void> {
  await initOpenCV();

  const imageBuffer = await sharp(imagePath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { data, info } = imageBuffer;

  const mat = new cv.Mat(info.height, info.width, cv.CV_8UC4);
  mat.data.set(data);

  const scalar = new cv.Scalar(color[0], color[1], color[2], 255);
  for (const region of regions) {
    const pt1 = new cv.Point(region.x, region.y);
    const pt2 = new cv.Point(region.x + region.width, region.y + region.height);
    cv.rectangle(mat, pt1, pt2, scalar, 2, cv.LINE_8, 0);
  }

  const resultData = Uint8Array.from(mat.data);
  await sharp(Buffer.from(resultData), {
    raw: { width: info.width, height: info.height, channels: 4 },
  }).png().toFile(outputPath);

  mat.delete();
}

async function testGLMDetection(imagePath: string, compare: boolean) {
  console.log('=== 测试 GLM 水印检测 ===');
  console.log('图片路径:', imagePath);

  if (!fs.existsSync(imagePath)) {
    console.error('文件不存在:', imagePath);
    return;
  }

  // Initialize OpenCV
  console.log('\n初始化 OpenCV...');
  await initOpenCV();
  console.log('OpenCV 初始化完成');

  // Create output directory
  const outputDir = './output/test-glm';
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const baseName = path.basename(imagePath, path.extname(imagePath));

  // Test GLM detection
  console.log('\n1. GLM 水印检测...');
  const config = getWatermarkConfig();

  if (!config.glm.apiKey) {
    console.error('缺少 API Key，请设置 ZHIPU_API_KEY 或 MIDSCENE_MODEL_API_KEY');
    console.log('\n使用环境变量中的 MIDSCENE_MODEL_API_KEY:');
    config.glm.apiKey = process.env.MIDSCENE_MODEL_API_KEY || '';
    if (!config.glm.apiKey) {
      console.error('仍未找到 API Key');
      return;
    }
  }

  try {
    const glmRegions = await detectWatermarksWithGLM(imagePath, config.glm);
    console.log(`   GLM 检测到 ${glmRegions.length} 个水印区域:`);
    glmRegions.forEach((region, index) => {
      console.log(`   [${index + 1}] x=${region.x}, y=${region.y}, w=${region.width}, h=${region.height}`);
    });

    // Draw GLM regions on image
    const glmMarkedPath = path.join(outputDir, `${baseName}-glm-marked.png`);
    await drawRegionsOnImage(imagePath, glmRegions, glmMarkedPath, [255, 0, 0]);
    console.log('   GLM 标记图片:', glmMarkedPath);
  } catch (error) {
    console.error('   GLM 检测失败:', String(error));
  }

  // Compare with OpenCV (optional)
  if (compare) {
    console.log('\n2. OpenCV 水印检测...');
    try {
      const opencvRegions = await detectIdealistaWatermarks(imagePath);
      console.log(`   OpenCV 检测到 ${opencvRegions.length} 个水印区域:`);
      opencvRegions.forEach((region, index) => {
        console.log(`   [${index + 1}] x=${region.x}, y=${region.y}, w=${region.width}, h=${region.height}`);
      });

      // Draw OpenCV regions on image
      const opencvMarkedPath = path.join(outputDir, `${baseName}-opencv-marked.png`);
      await drawRegionsOnImage(imagePath, opencvRegions, opencvMarkedPath, [0, 255, 0]);
      console.log('   OpenCV 标记图片:', opencvMarkedPath);
    } catch (error) {
      console.error('   OpenCV 检测失败:', String(error));
    }
  }

  console.log('\n=== 测试完成 ===');
}

// Usage
const args = process.argv.slice(2);

if (args.length === 0) {
  console.log('使用方式:');
  console.log('  测试 GLM 检测:     npx ts-node src/test-watermark-glm.ts <图片路径>');
  console.log('  对比 GLM/OpenCV:   npx ts-node src/test-watermark-glm.ts <图片路径> --compare');
  console.log('');
  console.log('示例:');
  console.log('  npx ts-node src/test-watermark-glm.ts ./tests/fixtures/04.png');
  console.log('  npx ts-node src/test-watermark-glm.ts ./tests/fixtures/04.png --compare');
  process.exit(0);
}

const targetPath = args[0];
const shouldCompare = args.includes('--compare');

testGLMDetection(targetPath, shouldCompare).catch(console.error);
```

- [ ] **Step 2: 验证 CLI 可以运行（帮助信息）**

```bash
npx ts-node src/test-watermark-glm.ts
```

Expected: 打印使用说明

- [ ] **Step 3: Commit**

```bash
git add src/test-watermark-glm.ts
git commit -m "feat: add local test CLI for GLM watermark detection

- testGLMDetection function with visualization
- --compare flag for GLM vs OpenCV comparison
- drawRegionsOnImage helper for marking regions

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

### Task 6: 集成测试与最终验证

**Files:**
- 测试完整流程

- [ ] **Step 1: 运行所有测试**

```bash
npm run test
```

Expected: 所有测试 PASS

- [ ] **Step 2: 测试 GLM 检测 CLI（真实 API 调用）**

```bash
npx ts-node src/test-watermark-glm.ts ./tests/fixtures/04.png --compare
```

Expected: GLM 和 OpenCV 检测结果对比，生成标记图片

- [ ] **Step 3: 更新 package.json 添加新测试命令**

```json
// 在 package.json scripts 中添加
"test:glm": "ts-node src/test-watermark-glm.ts"
```

- [ ] **Step 4: Final Commit**

```bash
git add package.json
git commit -m "feat: complete GLM watermark detection integration

- Add test:glm script
- All tests passing

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

## 自检清单

- [x] Spec coverage: 每个需求都有对应 Task
  - Task 1: 配置模块 → 配置项定义
  - Task 2: GLM API 模块 → API 调用、响应解析
  - Task 3: Inpaint 扩展 → 多种修复方法
  - Task 4: 统一入口 → 策略调度、fallback
  - Task 5: 本地测试 → CLI 工具
  - Task 6: 验证 → 最终测试

- [x] Placeholder scan: 无 TBD/TODO/等模糊描述

- [x] Type consistency:
  - `WatermarkRegion` 在 watermark.ts 定义，其他模块引用
  - `InpaintMethod` 在 watermark.ts 定义，watermark-config.ts 也定义相同类型
  - `GLMConfig` 在 watermark-config.ts 定义，watermark-glm.ts 使用
  - `WatermarkConfig` 在 watermark-config.ts 定义，watermark-unified.ts 使用