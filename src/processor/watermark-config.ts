import dotenv from 'dotenv';

dotenv.config();

export type DetectionStrategy = 'glm' | 'opencv' | 'glm-fallback-opencv' | 'fixed' | 'meitu' | 'seedream';
export type GLMModel = 'glm-4.6v' | 'glm-4.6v';
export type InpaintMethod = 'telea' | 'ns' | 'blur' | 'smooth';

export interface GLMConfig {
  model: GLMModel;
  apiKey: string;
  picgoApiKey: string;
  timeout: number;
}

export interface MeituConfig {
  apiKey: string;
  apiSecret: string;
  picgoApiKey: string;
  // Comma-separated watermark image URLs (these ARE the masks)
  watermarkUrls: string;
  submitTimeout: number;
  pollInterval: number;
  pollMaxAttempts: number;
}

export interface SeedreamConfig {
  apiKey: string;          // 火山引擎 API Key
  endpointId: string;      // 推理接入点 ID（或 Model ID）
  timeout: number;         // API 请求超时时间（毫秒）
  prompt: string;          // 固定提示词
}

export interface WatermarkConfig {
  detectionStrategy: DetectionStrategy;
  glm: GLMConfig;
  meitu: MeituConfig;
  seedream: SeedreamConfig;  // 新增
  inpaintMethod: InpaintMethod;
  inpaintRadius: number;
  // Fixed watermark regions (when detectionStrategy is 'fixed')
  fixedRegions: WatermarkRegion[];
}

export interface WatermarkRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Default fixed watermark regions for idealista screenshots
export const DEFAULT_FIXED_REGIONS: WatermarkRegion[] = [
  { x: 415, y: 340, width: 245, height: 40 },  // idealista watermark
  { x: 950, y: 660, width: 80, height: 10 },   // corner watermark
];

const DEFAULT_CONFIG: WatermarkConfig = {
  detectionStrategy: 'seedream',
  glm: {
    model: 'glm-4.6v',
    apiKey: process.env.ZHIPU_API_KEY || process.env.MIDSCENE_MODEL_API_KEY || '',
    picgoApiKey: process.env.PICGO_API_KEY || '',
    timeout: 30000,
  },
  meitu: {
    apiKey: process.env.MEITU_API_KEY || '',
    apiSecret: process.env.MEITU_API_SECRET || '',
    picgoApiKey: process.env.PICGO_API_KEY || '',
    watermarkUrls: process.env.MEITU_WATERMARK_URLS || '',
    submitTimeout: 30000,
    pollInterval: 2000,
    pollMaxAttempts: 60,
  },
  seedream: {
    apiKey: process.env.DOUBAO_API_KEY || '',
    endpointId: process.env.DOUBAO_ENDPOINT_ID || '',
    timeout: 60000,
    prompt: '去除所有水印(尤其是图片中间的idealista字样的水印)，保持原图内容和风格不变，生成一张干净的图片',
  },
  inpaintMethod: 'smooth',
  inpaintRadius: 5,
  fixedRegions: DEFAULT_FIXED_REGIONS,
};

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
