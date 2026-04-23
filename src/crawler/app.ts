import { AndroidAgent, AndroidDevice, getConnectedDevices } from '@midscene/android';
import { AppConfig } from '../types/config';
import { logger } from '../utils/logger';
import { retry, RetryOptions } from '../utils/retry';
import fs from 'fs';
import path from 'path';

const IDEALISTA_PACKAGE = 'com.idealista.android';

const LAUNCH_RETRY_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  delayMs: 5000,
};

export interface AppSession {
  device: AndroidDevice;
  agent: AndroidAgent;
}

/**
 * Connect to Android device
 */
export async function connectDevice(config: AppConfig): Promise<AndroidDevice> {
  logger.info('Connecting to device', { type: config.deviceType, id: config.deviceId || 'auto' });

  // Get connected devices
  const devices = await getConnectedDevices();

  if (devices.length === 0) {
    throw new Error('No Android devices found. Please connect a device or start an emulator.');
  }

  // Select device
  let targetDevice = devices[0];
  if (config.deviceId) {
    const found = devices.find(d => d.udid === config.deviceId);
    if (!found) {
      throw new Error(`Device ${config.deviceId} not found. Available devices: ${devices.map(d => d.udid).join(', ')}`);
    }
    targetDevice = found;
  }

  logger.info('Device found', { udid: targetDevice.udid });

  // Create device instance
  const device = new AndroidDevice(targetDevice.udid, {
    androidAdbPath: config.adbPath,
  });

  await device.connect();
  logger.info('Device connected');

  return device;
}

/**
 * Launch idealista app
 */
export async function launchApp(device: AndroidDevice): Promise<AndroidAgent> {
  logger.info('Launching idealista app');

  const agent = new AndroidAgent(device, {
    aiActContext: 'If any permission dialogs appear, accept them. If login page appears, close it.',
  });

  await retry(
    async () => {
      await agent.launch(IDEALISTA_PACKAGE);
    },
    LAUNCH_RETRY_OPTIONS
  );

  // Wait for app to fully load
  await agent.aiWaitFor('The app home page is fully loaded');

  logger.info('App launched successfully');

  return agent;
}

/**
 * Close idealista app
 */
export async function closeApp(agent: AndroidAgent): Promise<void> {
  logger.info('Closing idealista app');
  try {
    await agent.terminate(IDEALISTA_PACKAGE);
    logger.info('App closed');
  } catch (error) {
    logger.warn('Failed to close app', { error: String(error) });
  }
}

/**
 * Initialize app session
 */
export async function initAppSession(config: AppConfig): Promise<AppSession> {
  const device = await connectDevice(config);
  const agent = await launchApp(device);

  return { device, agent };
}

/**
 * Cleanup app session
 */
export async function cleanupAppSession(session: AppSession): Promise<void> {
  await closeApp(session.agent);
  await session.device.destroy();
  logger.info('Session cleaned up');
}

/**
 * Take screenshot and save to file
 */
export async function takeScreenshot(
  agent: AndroidAgent,
  outputPath: string
): Promise<void> {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Use adb screencap to capture screenshot
  const tempPath = '/sdcard/midscene_screenshot.png';
  await agent.runAdbShell(`screencap -p ${tempPath}`);

  // Pull the file to local
  const deviceId = (await getConnectedDevices())[0]?.udid;
  const adbPath = process.env.ADB_PATH || 'adb';

  // Use adb pull to get the file
  const { execSync } = require('child_process');
  execSync(`${adbPath} -s ${deviceId} pull ${tempPath} ${outputPath}`, { stdio: 'pipe' });

  // Clean up temp file
  await agent.runAdbShell(`rm ${tempPath}`);

  logger.debug('Screenshot saved', { path: outputPath });
}