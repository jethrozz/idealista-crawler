// electron/preload.ts
import { contextBridge, ipcRenderer } from 'electron';

// 类型定义
interface DeviceInfo {
  id: string;
  name: string;
  type: 'emulator' | 'device';
  status: 'connected' | 'offline';
}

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

interface TaskStatus {
  state: 'idle' | 'connecting' | 'running' | 'completed' | 'error' | 'stopped';
  progress: number;
  message: string;
}

interface ProgressInfo {
  current: number;
  total: number;
  currentTitle: string;
}

interface LogEntry {
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: number;
}

// 暴露给渲染进程的 API
contextBridge.exposeInMainWorld('electron', {
  // 设备管理
  adb: {
    listDevices: () => ipcRenderer.invoke('adb:listDevices') as Promise<DeviceInfo[]>,
    connect: (deviceId: string) => ipcRenderer.invoke('adb:connect', deviceId) as Promise<boolean>,
    disconnect: () => ipcRenderer.invoke('adb:disconnect') as Promise<void>,
  },

  // 配置管理
  config: {
    get: () => ipcRenderer.invoke('config:get') as Promise<FullConfig>,
    update: (partial: Partial<FullConfig>) => ipcRenderer.invoke('config:update', partial) as Promise<void>,
    validate: () => ipcRenderer.invoke('config:validate') as Promise<{ valid: boolean; errors: string[] }>,
  },

  // 爬虫任务
  crawler: {
    start: (deviceId: string, config: FullConfig) => ipcRenderer.invoke('crawler:start', deviceId, config) as Promise<void>,
    stop: () => ipcRenderer.invoke('crawler:stop') as Promise<void>,
    getStatus: () => ipcRenderer.invoke('crawler:getStatus') as Promise<TaskStatus>,
    onProgress: (callback: (progress: ProgressInfo) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, progress: ProgressInfo) => callback(progress);
      ipcRenderer.on('crawler:progress', handler);
      return () => ipcRenderer.removeListener('crawler:progress', handler);
    },
    onLog: (callback: (log: LogEntry) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, log: LogEntry) => callback(log);
      ipcRenderer.on('crawler:log', handler);
      return () => ipcRenderer.removeListener('crawler:log', handler);
    },
    onStatusChange: (callback: (status: TaskStatus) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, status: TaskStatus) => callback(status);
      ipcRenderer.on('crawler:status', handler);
      return () => ipcRenderer.removeListener('crawler:status', handler);
    },
  },

  // 文件操作
  file: {
    openCsvFolder: (date: string) => ipcRenderer.invoke('file:openCsvFolder', date) as Promise<void>,
  },
});