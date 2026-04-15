---
name: seedream-watermark-removal
description: doubao-seedream-4.0 API integration for watermark removal
type: project
---

# Doubao Seedream 4.0 去水印功能设计

## 概述

使用火山引擎 doubao-seedream-4.0 图片生成模型，实现整图修复方式的去水印功能。

## 配置结构

### 新增类型定义

在 `src/processor/watermark-config.ts` 中添加：

```typescript
export interface SeedreamConfig {
  apiKey: string;          // 火山引擎 API Key
  endpointId: string;      // 推理接入点 ID（或 Model ID）
  timeout: number;         // API 请求超时时间（毫秒）
  prompt: string;          // 固定提示词
}

// 扩展 DetectionStrategy
export type DetectionStrategy = 'glm' | 'opencv' | 'glm-fallback-opencv' | 'fixed' | 'meitu' | 'seedream';

// 扩展 WatermarkConfig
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

### 默认配置

```typescript
seedream: {
  apiKey: process.env.DOUBAO_API_KEY || '',
  endpointId: process.env.DOUBAO_ENDPOINT_ID || '',
  timeout: 60000,
  prompt: '去除水印，保持原图内容和风格不变，生成一张干净的图片',
}
```

### 环境变量

在 `.env.example` 中添加：

```bash
# Doubao Seedream Configuration (required for seedream watermark removal)
DOUBAO_API_KEY=
DOUBAO_ENDPOINT_ID=
```

## Seedream 处理模块

新建 `src/processor/watermark-seedream.ts`：

### 核心函数

```typescript
export async function removeWatermarkWithSeedream(
  imagePath: string,
  outputPath: string,
  config: SeedreamConfig
): Promise<void>
```

### 完整处理流程

当 `detectionStrategy` 为 `seedream` 时，完整流程如下：

1. **裁剪图片**（在 `watermark-unified.ts` 中）
   - 调用 `cropToContentArea()` 去除上下黑边和文字描述区域
   - 生成临时裁剪文件

2. **Seedream API 处理**（在 `watermark-seedream.ts` 中）
   - 读取裁剪后的图片文件
   - 转换为 Base64 格式：`data:image/png;base64,<base64_data>`
   - 获取图片尺寸（用于 `size` 参数）
   - 调用 doubao-seedream-4.0 API：
     - URL: `POST https://ark.cn-beijing.volces.com/api/v3/images/generations`
     - Headers: `Authorization: Bearer <apiKey>`
     - 请求体：
       ```json
       {
         "model": "<endpointId>",
         "prompt": "<prompt>",
         "image": [{ "url": "data:image/png;base64,<base64>" }],
         "size": "<width>x<height>",
         "output_format": "png",
         "watermark": false
       }
       ```
   - 从响应解析 `data[0].url` 获取生成图片 URL
   - 下载图片并保存到 outputPath

3. **清理临时文件**（在 `watermark-unified.ts` 中）
   - 删除临时裁剪文件

### API 响应格式示例

```json
{
  "model": "doubao-seedream-5-0-260128",
  "created": 1757321139,
  "data": [
    {
      "url": "https://...",
      "size": "3104x1312"
    }
  ],
  "usage": {
    "generated_images": 1,
    "output_tokens": xxx,
    "total_tokens": xxx
  }
}
```

### 错误处理

- 图片读取失败：抛出错误
- API 调用失败：记录日志，复制原图作为 fallback
- 图片下载失败：记录日志，复制原图作为 fallback

## 集成到统一处理流程

在 `src/processor/watermark-unified.ts` 的 `processWatermark()` 函数中添加：

```typescript
if (config.detectionStrategy === 'seedream') {
  // 1. 先裁剪图片（去除上下黑边和文字描述区域）
  const croppedPath = outputPath.replace('.png', '-cropped.png');
  await cropToContentArea(imagePath, croppedPath);

  // 2. 用 Seedream 对裁剪后的图片进行去水印
  await removeWatermarkWithSeedream(croppedPath, outputPath, config.seedream);

  // 3. 清理临时裁剪文件
  fs.unlinkSync(croppedPath);

  logger.info('Seedream watermark removal complete', { outputPath });
  return;
}
```

**流程：**
- 输入图片 → OpenCV 裁剪（cropToContentArea） → Seedream 整图去水印 → 输出图片

**说明：**
- 裁剪步骤保留，用于去除上下黑边和文字描述区域
- Seedream 负责整图去水印修复，无需单独检测水印位置

## 本地测试入口

新建 `src/test-watermark-seedream.ts`：

### 使用方式

```bash
npx ts-node src/test-watermark-seedream.ts <图片路径>
```

### 工作流程

1. 从 `.env` 读取 `DOUBAO_API_KEY` 和 `DOUBAO_ENDPOINT_ID`
2. 验证环境变量存在
3. 创建输出目录 `./output/test-seedream`
4. 调用 `removeWatermarkWithSeedream()`
5. 打印处理结果

### 环境变量检查

- 缺少 `DOUBAO_API_KEY`：提示配置并退出
- 缺少 `DOUBAO_ENDPOINT_ID`：提示配置并退出

## 文件清单

| 文件 | 操作 |
|------|------|
| `src/processor/watermark-config.ts` | 修改（添加 SeedreamConfig 和策略） |
| `src/processor/watermark-seedream.ts` | 新建 |
| `src/processor/watermark-unified.ts` | 修改（添加 seedream 分支） |
| `src/test-watermark-seedream.ts` | 新建 |
| `.env.example` | 修改（添加 DOUBAO 配置） |