// electron/services/adb.ts
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { IpcMainInvokeEvent } from 'electron';

let adbPath: string;
let connectedDevice: string | null = null;

// Device ID validation pattern: alphanumeric, emulator-XXXX, or IP:PORT format
const DEVICE_ID_PATTERN = /^(emulator-\d{4}|[\w.-]+:\d{1,5}|[\w.-]+)$/;

// Initialize ADB path with binary validation
function initAdbPath(): void {
  const platform = process.platform;
  const resourcesPath = process.resourcesPath || path.join(__dirname, '../resources');

  let candidatePath: string;

  if (platform === 'darwin') {
    candidatePath = path.join(resourcesPath, 'adb', 'mac', 'adb');
  } else if (platform === 'win32') {
    candidatePath = path.join(resourcesPath, 'adb', 'win', 'adb.exe');
  } else {
    // Linux - use system ADB
    candidatePath = 'adb';
  }

  // Use bundled ADB if exists, otherwise fallback to system ADB from PATH
  if (candidatePath !== 'adb' && fs.existsSync(candidatePath)) {
    adbPath = candidatePath;
  } else {
    adbPath = 'adb'; // Use system ADB
    console.log('Using system ADB from PATH');
  }
}

// Validate device ID format
function validateDeviceId(deviceId: string): boolean {
  return DEVICE_ID_PATTERN.test(deviceId);
}

// Run ADB command using spawn with array arguments to avoid command injection
function runAdbCommand(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawn(adbPath, args, { timeout: 10000 });
    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data;
    });

    proc.stderr.on('data', (data) => {
      stderr += data;
    });

    proc.on('close', (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        const error = new Error(`ADB command failed: ${stderr || `exit code ${code}`}`);
        (error as any).cause = { code, stderr, stdout };
        reject(error);
      }
    });

    proc.on('error', (err) => {
      const error = new Error(`ADB process error: ${err.message}`);
      (error as any).cause = err;
      reject(error);
    });
  });
}

// Initialize on module load
initAdbPath();

interface DeviceInfo {
  id: string;
  name: string;
  type: 'emulator' | 'device';
  status: 'connected' | 'offline';
}

export async function handleAdbListDevices(_event: IpcMainInvokeEvent): Promise<DeviceInfo[]> {
  const output = await runAdbCommand(['devices', '-l']);
  const lines = output.split('\n').slice(1); // Skip "List of devices attached"

  const devices: DeviceInfo[] = [];

  for (const line of lines) {
    if (!line.trim()) continue;

    const parts = line.split(/\s+/);
    const id = parts[0];
    const status = parts[1] === 'device' ? 'connected' : 'offline';

    // Validate device ID
    if (!validateDeviceId(id)) {
      console.warn(`Invalid device ID format: ${id}`);
      continue;
    }

    // Determine if emulator or real device
    const isEmulator = id.startsWith('emulator-');

    // Get device name
    let name = id;
    if (isEmulator) {
      name = `Emulator ${id.split('-')[1]}`;
    } else {
      // Try to get device model
      try {
        const modelOutput = await runAdbCommand(['-s', id, 'shell', 'getprop', 'ro.product.model']);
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
  // Validate device ID format before using in commands
  if (!validateDeviceId(deviceId)) {
    throw new Error(`Invalid device ID format: ${deviceId}`);
  }

  try {
    // Check device status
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