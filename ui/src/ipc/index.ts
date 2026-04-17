// ui/src/ipc/index.ts
// IPC API wrapper for React components

export const api = {
  adb: {
    async listDevices() {
      return window.electron.adb.listDevices();
    },
    async connect(deviceId: string) {
      return window.electron.adb.connect(deviceId);
    },
    async disconnect() {
      return window.electron.adb.disconnect();
    },
  },

  config: {
    async get() {
      return window.electron.config.get();
    },
    async update(partial: Partial<FullConfig>) {
      return window.electron.config.update(partial);
    },
    async validate() {
      return window.electron.config.validate();
    },
  },

  crawler: {
    async start(deviceId: string, config: FullConfig) {
      return window.electron.crawler.start(deviceId, config);
    },
    async stop() {
      return window.electron.crawler.stop();
    },
    async getStatus() {
      return window.electron.crawler.getStatus();
    },
    onProgress(callback: (progress: ProgressInfo) => void) {
      return window.electron.crawler.onProgress(callback);
    },
    onLog(callback: (log: LogEntry) => void) {
      return window.electron.crawler.onLog(callback);
    },
    onStatusChange(callback: (status: TaskStatus) => void) {
      return window.electron.crawler.onStatusChange(callback);
    },
  },

  file: {
    async openCsvFolder(date: string) {
      return window.electron.file.openCsvFolder(date);
    },
  },
};