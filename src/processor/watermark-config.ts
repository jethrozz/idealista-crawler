import dotenv from 'dotenv';

dotenv.config();

export type DetectionStrategy = 'glm' | 'opencv' | 'glm-fallback-opencv' | 'fixed';
export type GLMModel = 'glm-4.6v' | 'glm-4.6v';
export type InpaintMethod = 'telea' | 'ns' | 'blur' | 'smooth';

export interface GLMConfig {
  model: GLMModel;
  apiKey: string;
  picgoApiKey: string;
  timeout: number;
}

export interface WatermarkConfig {
  detectionStrategy: DetectionStrategy;
  glm: GLMConfig;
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
const DEFAULT_FIXED_REGIONS: WatermarkRegion[] = [
  { x: 415, y: 340, width: 245, height: 40 },  // idealista watermark
  { x: 950, y: 660, width: 80, height: 10 },   // corner watermark
];

const DEFAULT_CONFIG: WatermarkConfig = {
  detectionStrategy: 'fixed',
  glm: {
    model: 'glm-4.6v',
    apiKey: process.env.ZHIPU_API_KEY || process.env.MIDSCENE_MODEL_API_KEY || '',
    picgoApiKey: process.env.PICGO_API_KEY || '',
    timeout: 30000,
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
}