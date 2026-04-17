// electron/services/config.ts
import fs from 'fs';
import path from 'path';
import { IpcMainInvokeEvent } from 'electron';

interface FullConfig {
  city: string;
  maxResults: number;
  filters: {
    areaMin?: number;
    roomsMin?: number;
  };
  watermarkStrategy: 'seedream' | 'meitu' | 'glm' | 'fixed' | 'opencv';
  seedream: {
    apiKey: string;
    endpointId: string;
    prompt: string;
  };
  meitu: {
    apiKey: string;
    apiSecret: string;
  };
}

const CONFIG_PATH = path.join(process.cwd(), 'config', 'search.config.json');
const ENV_PATH = path.join(process.cwd(), '.env');

export async function handleConfigGet(event?: IpcMainInvokeEvent): Promise<FullConfig> {
  // 读取 search.config.json
  const searchConfigRaw = fs.readFileSync(CONFIG_PATH, 'utf-8');
  const searchConfig = JSON.parse(searchConfigRaw);

  // 读取 .env
  const envRaw = fs.readFileSync(ENV_PATH, 'utf-8');
  const env: Record<string, string> = {};

  for (const line of envRaw.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [key, ...valueParts] = line.split('=');
    env[key.trim()] = valueParts.join('=').trim().replace(/^"|"$/g, '');
  }

  return {
    city: searchConfig.city || 'Milano',
    maxResults: searchConfig.maxResults || 10,
    filters: {
      areaMin: searchConfig.filters?.areaMin,
      roomsMin: searchConfig.filters?.roomsMin,
    },
    watermarkStrategy: 'seedream', // 默认值
    seedream: {
      apiKey: env.DOUBAO_API_KEY || '',
      endpointId: env.DOUBAO_ENDPOINT_ID || '',
      prompt: '去除所有水印(尤其是图片中间的idealista字样的水印)，保持原图内容和风格不变，生成一张干净的图片',
    },
    meitu: {
      apiKey: env.MEITU_API_KEY || '',
      apiSecret: env.MEITU_API_SECRET || '',
    },
  };
}

export async function handleConfigUpdate(event: IpcMainInvokeEvent, partial: Partial<FullConfig>): Promise<void> {
  const currentConfig = await handleConfigGet();
  const newConfig = { ...currentConfig, ...partial };

  // 更新 search.config.json
  const searchConfig = {
    city: newConfig.city,
    maxResults: newConfig.maxResults,
    filters: newConfig.filters,
    propertyType: 'rent',
  };

  fs.writeFileSync(CONFIG_PATH, JSON.stringify(searchConfig, null, 2));

  // 更新 .env（如果 API keys 有变化）
  const envRaw = fs.readFileSync(ENV_PATH, 'utf-8');
  let envLines = envRaw.split('\n');

  const updates: Record<string, string> = {};

  if (partial.seedream?.apiKey !== undefined) {
    updates.DOUBAO_API_KEY = partial.seedream.apiKey;
  }
  if (partial.seedream?.endpointId !== undefined) {
    updates.DOUBAO_ENDPOINT_ID = partial.seedream.endpointId;
  }
  if (partial.meitu?.apiKey !== undefined) {
    updates.MEITU_API_KEY = partial.meitu.apiKey;
  }
  if (partial.meitu?.apiSecret !== undefined) {
    updates.MEITU_API_SECRET = partial.meitu.apiSecret;
  }

  envLines = envLines.map(line => {
    if (!line.trim() || line.startsWith('#')) return line;
    const [key] = line.split('=');
    const trimmedKey = key.trim();
    if (updates[trimmedKey] !== undefined) {
      return `${trimmedKey}=${updates[trimmedKey]}`;
    }
    return line;
  });

  // 添加新的环境变量（如果不存在）
  for (const [key, value] of Object.entries(updates)) {
    if (!envLines.some(l => l.startsWith(`${key}=`))) {
      envLines.push(`${key}=${value}`);
    }
  }

  fs.writeFileSync(ENV_PATH, envLines.join('\n'));
}

export async function handleConfigValidate(event?: IpcMainInvokeEvent): Promise<{ valid: boolean; errors: string[] }> {
  const config = await handleConfigGet();
  const errors: string[] = [];

  if (!config.city) {
    errors.push('城市不能为空');
  }

  if (!config.maxResults || config.maxResults < 1) {
    errors.push('爬取数量必须大于 0');
  }

  if (config.watermarkStrategy === 'seedream') {
    if (!config.seedream.apiKey) {
      errors.push('Seedream 策略需要配置 DOUBAO_API_KEY');
    }
    if (!config.seedream.endpointId) {
      errors.push('Seedream 策略需要配置 DOUBAO_ENDPOINT_ID');
    }
  }

  if (config.watermarkStrategy === 'meitu') {
    if (!config.meitu.apiKey) {
      errors.push('Meitu 策略需要配置 MEITU_API_KEY');
    }
    if (!config.meitu.apiSecret) {
      errors.push('Meitu 策略需要配置 MEITU_API_SECRET');
    }
  }

  return { valid: errors.length === 0, errors };
}