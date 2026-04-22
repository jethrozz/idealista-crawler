---
name: Qiniu Cloud Storage Integration Design
description: 将爬虫图片存储改为七牛云对象存储，水印处理后上传，CSV保存云端URL
type: project
---

# 七牛云存储集成设计

## 概述

将 idealista-crawler 的图片存储从本地改为七牛云对象存储。流程变更：
- **原流程**：截图 → 去水印 → 本地保存 → CSV导出本地路径
- **新流程**：截图 → 去水印 → 上传七牛云 → 删除本地文件 → CSV导出云端URL

## 配置设计

### 环境变量（`.env`）

```
QINIU_ACCESS_KEY=your_access_key
QINIU_SECRET_KEY=your_secret_key
QINIU_BUCKET=your_bucket_name
QINIU_DOMAIN=https://your-domain.com
```

### 配置类型（`src/types/storage.ts`）

```typescript
export interface QiniuConfig {
  accessKey: string;
  secretKey: string;
  bucket: string;
  domain: string;  // 访问域名，用于拼接最终URL
}

export function loadQiniuConfig(): QiniuConfig {
  // 从环境变量加载，验证必填项
}
```

## 上传模块设计

### 文件结构

```
src/storage/
  qiniu.ts       # 上传逻辑
  index.ts       # 导出入口
```

### 核心接口

```typescript
/**
 * 上传单张图片到七牛云
 * @param imagePath 本地图片路径
 * @returns 上传后的云端URL，失败时返回 null
 */
export async function uploadImage(imagePath: string): Promise<string | null>

/**
 * 上传文件夹中所有图片
 * @param folderPath 图片文件夹路径
 * @returns URL数组（成功=云端URL，失败=本地路径）
 */
export async function uploadFolder(folderPath: string): Promise<string[]>
```

### 上传流程

1. **生成上传凭证**：使用 `qiniu` SDK 的 `mac.uploadToken(bucket, key, 3600)`
2. **生成文件名**：`idealista/{propertyId}/{timestamp}-{index}.png`
   - `propertyId`：房源唯一ID
   - `timestamp`：上传时间戳
   - `index`：图片序号（01, 02...）
3. **调用上传**：使用 `formUploader.putFile()`
4. **返回URL**：拼接 `{domain}/{key}`

### 重试机制

- 失败时最多重试 **3 次**
- 每次重试间隔 **1 秒**
- 最终失败返回 `null`
- `uploadFolder` 中失败的图片保留本地路径（不阻塞整体流程）

### 错误处理

```typescript
async function uploadWithRetry(imagePath: string, maxRetries = 3): Promise<string | null> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const url = await uploadImage(imagePath);
      if (url) return url;
    } catch (error) {
      logger.warn('上传失败，准备重试', { attempt, error: String(error) });
      if (attempt < maxRetries) {
        await sleep(1000);
      }
    }
  }
  return null;
}
```

## 主流程修改

### `src/crawler/index.ts`

在去水印后调用上传：

```typescript
// 原代码：去水印
if (property.screenshots.length > 0) {
  const folder = path.dirname(property.screenshots[0]);
  const watermarkConfig = getWatermarkConfig();
  await processFolderWithConfig(folder, watermarkConfig);
}

// 新增：上传到七牛云
if (property.screenshots.length > 0) {
  const folder = path.dirname(property.screenshots[0]);
  const uploadedUrls = await uploadFolder(folder);

  // 更新 screenshots 为云端URL（失败的保留本地路径）
  property.screenshots = uploadedUrls;

  // 检查是否全部上传成功
  const allUploaded = uploadedUrls.every(url => url.startsWith('http'));

  if (allUploaded) {
    // 全部成功，删除本地文件夹
    fs.rmSync(folder, { recursive: true, force: true });
    logger.info('图片上传完成，已清理本地文件', { folder });
  } else {
    // 有失败，保留本地文件供后续手动处理
    logger.warn('部分图片上传失败，保留本地文件', { folder });
  }
}
```

### `src/types/property.ts`

无需修改。`screenshots: string[]` 已经可以存储 URL 或本地路径。

### `src/exporter/csv.ts`

无需修改。现有逻辑已支持任意字符串路径，URL 格式可直接写入 CSV。

## 依赖变更

### 新增依赖

```bash
npm install qiniu
```

官方 Node.js SDK：https://developer.qiniu.com/kodo/sdk/nodejs

## 文件改动清单

| 文件 | 操作 |
|------|------|
| `.env.example` | 新增七牛配置示例 |
| `src/types/storage.ts` | 新建：七牛配置类型 |
| `src/storage/qiniu.ts` | 新建：上传模块 |
| `src/storage/index.ts` | 新建：导出入口 |
| `src/crawler/index.ts` | 修改：水印后调用上传 |
| `package.json` | 修改：添加 `qiniu` 依赖 |

## 测试策略

1. **单元测试**：`tests/storage/qiniu.test.ts`
   - 测试配置加载
   - 测试上传成功/失败场景
   - 测试重试逻辑

2. **手动测试**：
   - 使用真实七牛凭证测试上传
   - 验证 CSV 输出的 URL 格式正确

## 风险点

1. **网络稳定性**：上传依赖网络，重试机制可缓解但极端情况仍可能失败
2. **七牛凭证安全**：需确保 `.env` 不被提交到 git（已在 `.gitignore`）
3. **磁盘空间**：上传失败时保留本地文件，长期运行可能积累；建议定期清理