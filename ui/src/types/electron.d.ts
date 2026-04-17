// ui/src/types/electron.d.ts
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

declare global {
  interface Window {
    electron: {
      adb: {
        listDevices: () => Promise<DeviceInfo[]>;
        connect: (deviceId: string) => Promise<boolean>;
        disconnect: () => Promise<void>;
      };
      config: {
        get: () => Promise<FullConfig>;
        update: (partial: Partial<FullConfig>) => Promise<void>;
        validate: () => Promise<{ valid: boolean; errors: string[] }>;
      };
      crawler: {
        start: (deviceId: string, config: FullConfig) => Promise<void>;
        stop: () => Promise<void>;
        getStatus: () => Promise<TaskStatus>;
        onProgress: (callback: (progress: ProgressInfo) => void) => () => void;
        onLog: (callback: (log: LogEntry) => void) => () => void;
        onStatusChange: (callback: (status: TaskStatus) => void) => () => void;
      };
      file: {
        openCsvFolder: (date: string) => Promise<void>;
      };
    };
  }
}

export {};