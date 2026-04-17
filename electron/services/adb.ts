// electron/services/adb.ts
// Placeholder for ADB service - will be implemented in Task 5

import { IpcMainInvokeEvent } from 'electron';

export async function handleAdbListDevices(event: IpcMainInvokeEvent): Promise<unknown[]> {
  // TODO: Implement in Task 5
  return [];
}

export async function handleAdbConnect(
  event: IpcMainInvokeEvent,
  deviceId: string
): Promise<boolean> {
  // TODO: Implement in Task 5
  return false;
}

export async function handleAdbDisconnect(
  event: IpcMainInvokeEvent
): Promise<void> {
  // TODO: Implement in Task 5
}