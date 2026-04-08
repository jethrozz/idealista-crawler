// src/crawler/app.ts
import { AppiumAgent } from '@midscene/web';
import { remote, Browser } from 'webdriverio';
import { AppConfig } from '../types/config';
import { logger } from '../utils/logger';
import { retry } from '../utils/retry';

const IDEALISTA_PACKAGE = 'com.idealista.android';
const IDEALISTA_ACTIVITY = 'com.idealista.android.ui.activity.MainActivity';

export interface AppSession {
  browser: Browser;
  agent: AppiumAgent;
}

/**
 * Connect to Android device via Appium
 */
export async function connectDevice(config: AppConfig): Promise<Browser> {
  logger.info('Connecting to device', { type: config.deviceType, id: config.deviceId });

  const browser = await remote({
    hostname: config.appiumUrl.replace('http://', '').split(':')[0] || 'localhost',
    port: parseInt(config.appiumUrl.split(':').pop() || '4723', 10),
    path: '/wd/hub',
    capabilities: {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:deviceName': config.deviceId || 'emulator-5554',
      'appium:appPackage': IDEALISTA_PACKAGE,
      'appium:appActivity': IDEALISTA_ACTIVITY,
      'appium:noReset': true,
      'appium:newCommandTimeout': 300,
    },
    connectionRetryTimeout: 60000,
    connectionRetryCount: 3,
  });

  logger.info('Device connected');
  return browser;
}

/**
 * Launch idealista app on device
 */
export async function launchApp(browser: Browser): Promise<AppiumAgent> {
  logger.info('Launching idealista app');

  const agent = new AppiumAgent(browser as any);

  // Wait for app to fully load using AI action
  await agent.aiAction('等待应用首页完全加载');

  logger.info('App launched successfully');
  return agent;
}

/**
 * Close idealista app
 */
export async function closeApp(browser: Browser): Promise<void> {
  logger.info('Closing idealista app');
  await browser.closeApp();
  logger.info('App closed');
}

/**
 * Initialize app session
 */
export async function initAppSession(config: AppConfig): Promise<AppSession> {
  const browser = await retry(
    async () => connectDevice(config),
    3,
    5000
  );

  const agent = await launchApp(browser);

  return { browser, agent };
}

/**
 * Cleanup app session
 */
export async function cleanupAppSession(session: AppSession): Promise<void> {
  try {
    await closeApp(session.browser);
  } catch (error) {
    logger.warn('Error closing app', { error: (error as Error).message });
  }

  try {
    await session.browser.deleteSession();
    logger.info('Session cleaned up');
  } catch (error) {
    logger.warn('Error deleting session', { error: (error as Error).message });
  }
}