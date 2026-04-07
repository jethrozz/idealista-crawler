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
  const fs = require('fs');
  const raw = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(raw) as SearchConfig;
}

export function loadAppConfig(): AppConfig {
  require('dotenv').config();
  return {
    cronSchedule: process.env.CRON_SCHEDULE || '0 8 * * *',
    deviceType: (process.env.DEVICE_TYPE as 'emulator' | 'device') || 'emulator',
    deviceId: process.env.DEVICE_ID || '',
    adbPath: process.env.ADB_PATH || '/usr/local/bin/adb',
    appiumUrl: process.env.APPIUM_URL || 'http://localhost:4723',
    logLevel: (process.env.LOG_LEVEL as AppConfig['logLevel']) || 'info',
  };
}