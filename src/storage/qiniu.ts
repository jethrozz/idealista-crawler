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
  const putPolicy = new qiniu.rs.PutPolicy(options);
  return putPolicy.uploadToken(mac);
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
  // Check if file exists before attempting upload
  if (!fs.existsSync(imagePath)) {
    logger.warn('文件不存在，跳过上传', { path: imagePath });
    return null;
  }

  const config = loadQiniuConfig();

  // Generate key if not provided
  const actualKey = key || generateKey(imagePath);

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const token = generateUploadToken(config, actualKey);
      // @ts-ignore - qiniu SDK types are incomplete
      const uploader = new qiniu.form_up.FormUploader();

      await new Promise<void>((resolve, reject) => {
        uploader.putFile(
          token,
          actualKey,
          imagePath,
          null,
          (err: Error | undefined, result: any) => {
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