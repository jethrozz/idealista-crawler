// electron/services/adb.ts
import { execSync } from 'child_process';
import path from 'path';
import { IpcMainInvokeEvent } from 'electron';

let adbPath: string;
let connectedDevice: string | null = null;

// 初始化 ADB 路径（根据平台选择内置 ADB）
function initAdbPath(): void {
  const platform = process.platform;
  const resourcesPath = process.resourcesPath || path.join(__dirname, '../resources');

  if (platform === 'darwin') {
    adbPath = path.join(resourcesPath, 'adb', 'mac', 'adb');
  } else if (platform === 'win32') {
    adbPath = path.join(resourcesPath, 'adb', 'win', 'adb.exe');
  } else {
    // Linux 或使用系统 ADB
    adbPath = 'adb';
  }
}

// 在模块加载时初始化
initAdbPath();

interface DeviceInfo {
  id: string;
  name: string;
  type: 'emulator' | 'device';
  status: 'connected' | 'offline';
}

function runAdbCommand(args: string): string {
  try {
    return execSync(`"${adbPath}" ${args}`, { encoding: 'utf-8', timeout: 10000 });
  } catch (error) {
    throw new Error(`ADB command failed: ${error}`);
  }
}

export async function handleAdbListDevices(_event: IpcMainInvokeEvent): Promise<DeviceInfo[]> {
  const output = runAdbCommand('devices -l');
  const lines = output.split('\n').slice(1); // 跳过 "List of devices attached"

  const devices: DeviceInfo[] = [];

  for (const line of lines) {
    if (!line.trim()) continue;

    const parts = line.split(/\s+/);
    const id = parts[0];
    const status = parts[1] === 'device' ? 'connected' : 'offline';

    // 判断是模拟器还是真机
    const isEmulator = id.startsWith('emulator-');

    // 获取设备名称
    let name = id;
    if (isEmulator) {
      name = `Emulator ${id.split('-')[1]}`;
    } else {
      // 尝试获取设备型号
      try {
        const modelOutput = runAdbCommand(`-s ${id} shell getprop ro.product.model`);
        name = modelOutput.trim() || id;
      } catch {
        name = id;
      }
    }

    devices.push({
      id,
      name,
      type: isEmulator ? 'emulator' : 'device',
      status,
    });
  }

  return devices;
}

export async function handleAdbConnect(
  _event: IpcMainInvokeEvent,
  deviceId: string
): Promise<boolean> {
  try {
    // 检查设备状态
    const devices = await handleAdbListDevices(_event);
    const device = devices.find(d => d.id === deviceId);

    if (!device) {
      throw new Error(`Device ${deviceId} not found`);
    }

    if (device.status !== 'connected') {
      throw new Error(`Device ${deviceId} is offline`);
    }

    connectedDevice = deviceId;
    return true;
  } catch (error) {
    connectedDevice = null;
    throw error;
  }
}

export async function handleAdbDisconnect(_event: IpcMainInvokeEvent): Promise<void> {
  connectedDevice = null;
}

export function getConnectedDevice(): string | null {
  return connectedDevice;
}

export function getAdbPath(): string {
  return adbPath;
}