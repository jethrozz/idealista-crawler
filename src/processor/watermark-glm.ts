import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { logger } from '../utils/logger';
import { WatermarkRegion, refineWatermarkRegions } from './watermark';
import { GLMConfig } from './watermark-config';

const GLM_API_URL = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
const PICGO_API_URL = 'https://www.picgo.net/api/1/upload';

/**
 * Build watermark detection prompt with image dimensions
 */
function buildWatermarkPrompt(imageWidth: number, imageHeight: number): string {
  return `这是一张尺寸为 ${imageWidth} x ${imageHeight} 像素的房产截图，请检测图片中所有水印的位置。

水印包括：
1. "idealista" 灰色文字水印 - 通常在图片中间区域
2. 其他可能的水印 - 可能出现在四个角落（左上、右上、左下、右下）

请以 JSON 数组格式返回所有水印区域的精确坐标（基于图片实际尺寸 ${imageWidth} x ${imageHeight}）：
[{"x": 100, "y": 50, "width": 200, "height": 30}, ...]

其中：
- x: 水印区域左上角的 x 坐标（0 到 ${imageWidth}）
- y: 水印区域左上角的 y 坐标（0 到 ${imageHeight}）
- width: 水印区域的宽度
- height: 水印区域的高度

如果没有检测到水印，返回空数组：[]

只返回 JSON，不要其他解释。`;
}

/**
 * Upload image to PicGo and get URL
 */
export async function uploadImageToPicGo(
  imagePath: string,
  picgoApiKey: string
): Promise<string> {
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Image file not found: ${imagePath}`);
  }

  if (!picgoApiKey) {
    throw new Error('PicGo API key is required');
  }

  // Read image file
  const imageBuffer = fs.readFileSync(imagePath);
  const fileName = path.basename(imagePath);

  // Create FormData
  const formData = new FormData();
  formData.append('source', new Blob([imageBuffer]), fileName);

  logger.info('Uploading image to PicGo', { imagePath, fileName });

  let response: Response;
  try {
    response = await fetch(PICGO_API_URL, {
      method: 'POST',
      headers: {
        'X-API-Key': picgoApiKey,
      },
      body: formData,
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    throw new Error(`Failed to connect to PicGo API: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`PicGo API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json() as {
    status_code: number;
    image?: { url?: string };
  };

  if (data.status_code !== 200 || !data.image?.url) {
    throw new Error(`PicGo upload failed: ${JSON.stringify(data)}`);
  }

  const imageUrl = data.image.url;
  logger.info('Image uploaded to PicGo', { imageUrl });

  return imageUrl;
}

/**
 * Call GLM API to detect watermarks using image URL
 */
export async function callGLMAPI(
  imageUrl: string,
  config: GLMConfig,
  imageWidth: number,
  imageHeight: number
): Promise<string> {
  if (!config.apiKey) {
    throw new Error('API key is required');
  }

  const prompt = buildWatermarkPrompt(imageWidth, imageHeight);

  let response: Response;
  try {
    response = await fetch(GLM_API_URL, {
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
                url: imageUrl,
              },
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
        }],
      }),
      signal: AbortSignal.timeout(config.timeout),
    });
  } catch (error) {
    throw new Error(`Failed to connect to GLM API: ${error instanceof Error ? error.message : String(error)}`);
  }

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`GLM API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json() as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (content === undefined || content === null) {
    logger.warn('Unexpected GLM API response structure', { response: data });
    return '';
  }
  return content;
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
    jsonText = jsonText.replace(/```(?:json)?\n?/g, '').replace(/```$/g, '').trim();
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
 * Detect watermarks using GLM vision model + OpenCV refinement
 */
export async function detectWatermarksWithGLM(
  imagePath: string,
  config: GLMConfig
): Promise<WatermarkRegion[]> {
  logger.info('Starting GLM watermark detection', { imagePath, model: config.model });

  // Upload image to PicGo first
  if (!config.picgoApiKey) {
    throw new Error('PicGo API key is required for GLM detection. Set PICGO_API_KEY environment variable.');
  }
  const imageUrl = await uploadImageToPicGo(imagePath, config.picgoApiKey);

  // Get image dimensions
  const metadata = await sharp(imagePath).metadata();
  const imageWidth = metadata.width || 0;
  const imageHeight = metadata.height || 0;

  logger.info('Image dimensions', { width: imageWidth, height: imageHeight });

  // Call GLM API with image URL and dimensions
  const responseText = await callGLMAPI(imageUrl, config, imageWidth, imageHeight);

  // Parse GLM response (rough coordinates)
  const glmRegions = parseGLMResponse(responseText, imageWidth, imageHeight);

  logger.info('GLM detection found regions', { count: glmRegions.length, regions: glmRegions });

  // Refine with OpenCV (±40 pixels around GLM coordinates)
  const refinedRegions = await refineWatermarkRegions(imagePath, glmRegions, 40);

  logger.info('OpenCV refinement complete', {
    original: glmRegions.length,
    refined: refinedRegions.length
  });

  return refinedRegions;
}