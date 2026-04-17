// electron/services/crawler.ts
import { BrowserWindow, IpcMainInvokeEvent } from 'electron';
import { getConnectedDevice, getAdbPath } from './adb';
import { handleConfigValidate } from './config';
import { runCrawl } from '../../src/crawler';
import { AppConfig } from '../../src/types/config';

interface TaskStatus {
  state: 'idle' | 'connecting' | 'running' | 'completed' | 'error' | 'stopped';
  progress: number;
  message: string;
}

/**
 * Configuration for crawler start.
 * Note: Currently unused but reserved for future extension (e.g., passing search params to runCrawl).
 */
interface CrawlerStartConfig {
  city: string;
  maxResults: number;
  watermarkStrategy: string;
}

let currentStatus: TaskStatus = { state: 'idle', progress: 0, message: '就绪' };
let mainWindow: BrowserWindow | null = null;
let isRunning = false;

export function setMainWindow(window: BrowserWindow): void {
  mainWindow = window;
}

function sendStatus(status: TaskStatus): void {
  currentStatus = status;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('crawler:status', status);
  }
}

function sendProgress(current: number, total: number, title: string): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('crawler:progress', {
      current,
      total,
      currentTitle: title,
    });
  }
}

function sendLog(level: 'info' | 'warn' | 'error' | 'debug', message: string): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('crawler:log', {
      level,
      message,
      timestamp: Date.now(),
    });
  }
}

export async function handleCrawlerStart(
  event: IpcMainInvokeEvent,
  deviceId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  config: CrawlerStartConfig
): Promise<void> {
  if (isRunning) {
    throw new Error('任务已在运行中');
  }

  // 验证设备
  const connectedDevice = getConnectedDevice();
  if (!connectedDevice) {
    throw new Error('请先连接设备');
  }

  // 验证配置
  const validation = await handleConfigValidate();
  if (!validation.valid) {
    throw new Error(`配置无效: ${validation.errors.join(', ')}`);
  }

  isRunning = true;
  sendStatus({ state: 'connecting', progress: 0, message: '正在连接设备...' });

  try {
    sendLog('info', `开始爬取任务，设备: ${deviceId}`);
    sendStatus({ state: 'running', progress: 0, message: '正在爬取...' });

    // 设置环境变量（ADB 路径）
    process.env.ADB_PATH = getAdbPath();

    // 构建应用配置
    const appConfig: AppConfig = {
      cronSchedule: '',
      deviceType: deviceId.startsWith('emulator') ? 'emulator' : 'device',
      deviceId,
      adbPath: getAdbPath(),
      appiumUrl: '',
      logLevel: 'info',
    };

    // 调用现有爬虫代码
    const result = await runCrawl(appConfig);

    sendLog('info', `爬取完成，成功: ${result.successCount}，失败: ${result.failureCount}`);
    sendStatus({
      state: 'completed',
      progress: 100,
      message: `完成！成功: ${result.successCount}，失败: ${result.failureCount}`,
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    sendLog('error', `爬取失败: ${errorMessage}`);
    sendStatus({
      state: 'error',
      progress: 0,
      message: `失败: ${errorMessage}`,
    });
  } finally {
    isRunning = false;
  }
}

export async function handleCrawlerStop(_event: IpcMainInvokeEvent): Promise<void> {
  if (!isRunning) {
    return;
  }

  isRunning = false;
  sendLog('info', '用户停止任务');
  sendStatus({ state: 'stopped', progress: 0, message: '已停止' });
}

export async function handleCrawlerGetStatus(_event: IpcMainInvokeEvent): Promise<TaskStatus> {
  return currentStatus;
}