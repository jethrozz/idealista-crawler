import dotenv from 'dotenv';

dotenv.config();

export type DetectionStrategy = 'glm' | 'opencv' | 'glm-fallback-opencv';
export type GLMModel = 'glm-4.6v-flash' | 'glm-4.6v';
export type InpaintMethod = 'telea' | 'ns' | 'blur';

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
}

const DEFAULT_CONFIG: WatermarkConfig = {
  detectionStrategy: 'glm-fallback-opencv',
  glm: {
    model: 'glm-4.6v-flash',
    apiKey: process.env.ZHIPU_API_KEY || process.env.MIDSCENE_MODEL_API_KEY || '',
    picgoApiKey: process.env.PICGO_API_KEY || '',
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
  if (config.detectionStrategy.includes('glm') && !config.glm.picgoApiKey) {
    throw new Error('GLM detection requires PICGO_API_KEY environment variable for image upload');
  }
}