// electron/ipc-handlers.ts
// IPC handlers registration - connects renderer calls to backend services

import { ipcMain } from 'electron';
import { handleAdbListDevices, handleAdbConnect, handleAdbDisconnect } from './services/adb';
import { handleConfigGet, handleConfigUpdate, handleConfigValidate } from './services/config';
import { handleCrawlerStart, handleCrawlerStop, handleCrawlerGetStatus } from './services/crawler';
import { handleFileOpenCsvFolder } from './services/file';

export function registerIpcHandlers(): void {
  // 设备管理
  ipcMain.handle('adb:listDevices', handleAdbListDevices);
  ipcMain.handle('adb:connect', handleAdbConnect);
  ipcMain.handle('adb:disconnect', handleAdbDisconnect);

  // 配置管理
  ipcMain.handle('config:get', handleConfigGet);
  ipcMain.handle('config:update', handleConfigUpdate);
  ipcMain.handle('config:validate', handleConfigValidate);

  // 爬虫任务
  ipcMain.handle('crawler:start', handleCrawlerStart);
  ipcMain.handle('crawler:stop', handleCrawlerStop);
  ipcMain.handle('crawler:getStatus', handleCrawlerGetStatus);

  // 文件操作
  ipcMain.handle('file:openCsvFolder', handleFileOpenCsvFolder);
}