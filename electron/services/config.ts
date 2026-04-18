// electron/services/config.ts
import fs from 'fs';
import path from 'path';
import { app, IpcMainInvokeEvent } from 'electron';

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

/**
 * Get the project root directory
 * In development: __dirname is dist/electron/electron/services/, need to go up 4 levels
 * In production: use app.getAppPath()
 */
function getProjectRoot(): string {
  if (!app.isPackaged) {
    // Development mode
    return path.resolve(__dirname, '..', '..', '..', '..');
  }
  // Production mode
  return app.getAppPath();
}

const PROJECT_ROOT = getProjectRoot();
const CONFIG_PATH = path.join(PROJECT_ROOT, 'config', 'search.config.json');
const ENV_PATH = path.join(PROJECT_ROOT, '.env');

/**
 * Deep merge helper for nested objects
 */
function deepMerge<T>(target: T, source: Partial<T>): T {
  const result = { ...target };
  for (const key in source) {
    if (source[key] !== undefined) {
      if (
        typeof source[key] === 'object' &&
        source[key] !== null &&
        !Array.isArray(source[key])
      ) {
        result[key] = deepMerge(result[key], source[key] as any);
      } else {
        result[key] = source[key] as any;
      }
    }
  }
  return result;
}

/**
 * Atomic file write: write to temp file first, then rename
 * This prevents data corruption if the write is interrupted
 */
function atomicWriteFile(filePath: string, content: string): void {
  const tempPath = filePath + '.tmp';
  fs.writeFileSync(tempPath, content, 'utf-8');
  fs.renameSync(tempPath, filePath);
}

/**
 * Safely read and parse JSON file
 */
function safeReadJsonFile(filePath: string): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(filePath)) {
      return null;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    try {
      return JSON.parse(raw);
    } catch (parseError) {
      throw new Error(`Failed to parse JSON from ${filePath}: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Failed to parse JSON')) {
      throw error;
    }
    throw new Error(`Failed to read file ${filePath}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Safely read file content
 */
function safeReadFile(filePath: string): string | null {
  try {
    if (!fs.existsSync(filePath)) {
      return null;
    }
    return fs.readFileSync(filePath, 'utf-8');
  } catch (error) {
    throw new Error(`Failed to read file ${filePath}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Parse .env file content into key-value object
 */
function parseEnvContent(content: string): Record<string, string> {
  const env: Record<string, string> = {};
  for (const line of content.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue;
    const [key, ...valueParts] = line.split('=');
    env[key.trim()] = valueParts.join('=').trim().replace(/^"|"$/g, '');
  }
  return env;
}

export async function handleConfigGet(event?: IpcMainInvokeEvent): Promise<FullConfig> {
  // Read search.config.json with error handling
  const searchConfig = safeReadJsonFile(CONFIG_PATH) || {};

  // Read .env with error handling
  const envRaw = safeReadFile(ENV_PATH);
  const env: Record<string, string> = envRaw ? parseEnvContent(envRaw) : {};

  // Get watermarkStrategy from config or default to 'seedream'
  const watermarkStrategy = (searchConfig.watermarkStrategy as FullConfig['watermarkStrategy']) || 'seedream';

  return {
    city: (searchConfig.city as string) || 'Milano',
    maxResults: (searchConfig.maxResults as number) || 10,
    filters: {
      areaMin: (searchConfig.filters as Record<string, unknown>)?.areaMin as number | undefined,
      roomsMin: (searchConfig.filters as Record<string, unknown>)?.roomsMin as number | undefined,
    },
    watermarkStrategy,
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
  // Use deep merge to properly handle nested objects
  const newConfig = deepMerge(currentConfig, partial);

  // Update search.config.json with atomic write
  const searchConfig = {
    city: newConfig.city,
    maxResults: newConfig.maxResults,
    filters: newConfig.filters,
    watermarkStrategy: newConfig.watermarkStrategy,
    propertyType: 'rent',
  };

  try {
    // Ensure config directory exists
    const configDir = path.dirname(CONFIG_PATH);
    if (!fs.existsSync(configDir)) {
      fs.mkdirSync(configDir, { recursive: true });
    }
    atomicWriteFile(CONFIG_PATH, JSON.stringify(searchConfig, null, 2));
  } catch (error) {
    throw new Error(`Failed to update config file: ${error instanceof Error ? error.message : String(error)}`);
  }

  // Update .env if API keys have changed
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

  if (Object.keys(updates).length === 0) {
    return; // No env updates needed
  }

  try {
    const envRaw = safeReadFile(ENV_PATH) || '';
    let envLines = envRaw.split('\n');

    envLines = envLines.map(line => {
      if (!line.trim() || line.startsWith('#')) return line;
      const [key] = line.split('=');
      const trimmedKey = key.trim();
      if (updates[trimmedKey] !== undefined) {
        return `${trimmedKey}=${updates[trimmedKey]}`;
      }
      return line;
    });

    // Add new environment variables if they don't exist
    for (const [key, value] of Object.entries(updates)) {
      if (!envLines.some(l => l.startsWith(`${key}=`))) {
        envLines.push(`${key}=${value}`);
      }
    }

    atomicWriteFile(ENV_PATH, envLines.join('\n'));
  } catch (error) {
    throw new Error(`Failed to update .env file: ${error instanceof Error ? error.message : String(error)}`);
  }
}

export async function handleConfigValidate(event?: IpcMainInvokeEvent): Promise<{ valid: boolean; errors: string[] }> {
  let config: FullConfig;
  try {
    config = await handleConfigGet();
  } catch (error) {
    return {
      valid: false,
      errors: [`Failed to load config: ${error instanceof Error ? error.message : String(error)}`],
    };
  }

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