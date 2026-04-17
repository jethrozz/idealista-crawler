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
): Promise<{ success: boolean; error?: string }> {
  // TODO: Implement in Task 5
  return { success: false, error: 'Not implemented' };
}

export async function handleAdbDisconnect(
  event: IpcMainInvokeEvent,
  deviceId: string
): Promise<{ success: boolean; error?: string }> {
  // TODO: Implement in Task 5
  return { success: false, error: 'Not implemented' };
}