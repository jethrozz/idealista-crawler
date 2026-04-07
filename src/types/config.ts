import fs from 'fs';
import dotenv from 'dotenv';

dotenv.config();

export interface SearchFilters {
  priceMin?: number;
  priceMax?: number;
  areaMin?: number;
  roomsMin?: number;
}

export interface SearchConfig {
  city: string;
  filters: SearchFilters;
  propertyType: 'rent' | 'sale';
  maxResults: number;
}

export interface AppConfig {
  cronSchedule: string;
  deviceType: 'emulator' | 'device';
  deviceId: string;
  adbPath: string;
  appiumUrl: string;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

export function loadSearchConfig(): SearchConfig {
  const configPath = './config/search.config.json';
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const config = JSON.parse(raw) as SearchConfig;

    // Basic validation
    if (!config.city || typeof config.city !== 'string') {
      throw new Error('Invalid config: city is required and must be a string');
    }
    if (!['rent', 'sale'].includes(config.propertyType)) {
      throw new Error('Invalid config: propertyType must be "rent" or "sale"');
    }
    if (typeof config.maxResults !== 'number' || config.maxResults < 1) {
      throw new Error('Invalid config: maxResults must be a positive number');
    }

    return config;
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to load search config from ${configPath}: ${error.message}`);
    }
    throw new Error(`Failed to load search config from ${configPath}: Unknown error`);
  }
}

export function loadAppConfig(): AppConfig {
  const deviceType = process.env.DEVICE_TYPE;
  const logLevel = process.env.LOG_LEVEL;

  // Validate deviceType
  if (deviceType && !['emulator', 'device'].includes(deviceType)) {
    throw new Error('Invalid DEVICE_TYPE: must be "emulator" or "device"');
  }

  // Validate logLevel
  const validLogLevels = ['debug', 'info', 'warn', 'error'];
  if (logLevel && !validLogLevels.includes(logLevel)) {
    throw new Error(`Invalid LOG_LEVEL: must be one of ${validLogLevels.join(', ')}`);
  }

  return {
    cronSchedule: process.env.CRON_SCHEDULE || '0 8 * * *',
    deviceType: (deviceType as 'emulator' | 'device') || 'emulator',
    deviceId: process.env.DEVICE_ID || '',
    adbPath: process.env.ADB_PATH || '/usr/local/bin/adb',
    appiumUrl: process.env.APPIUM_URL || 'http://localhost:4723',
    logLevel: (logLevel as AppConfig['logLevel']) || 'info',
  };
}