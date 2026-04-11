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
 * Convert image file to base64 data URL
 */
export async function imageToBase64(imagePath: string): Promise<string> {
  if (!fs.existsSync(imagePath)) {
    throw new Error(`Image file not found: ${imagePath}`);
  }

  const imageBuffer = await sharp(imagePath)
    .png()
    .toBuffer();

  return `data:image/png;base64,${imageBuffer.toString('base64')}`;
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