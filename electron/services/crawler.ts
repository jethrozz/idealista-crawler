// electron/services/crawler.ts
// Placeholder for crawler service - will be implemented in Task 7

import { IpcMainInvokeEvent } from 'electron';

export async function handleCrawlerStart(
  event: IpcMainInvokeEvent,
  deviceId: string,
  config: unknown
): Promise<void> {
  // TODO: Implement in Task 7
}

export async function handleCrawlerStop(event: IpcMainInvokeEvent): Promise<void> {
  // TODO: Implement in Task 7
}

export async function handleCrawlerGetStatus(event: IpcMainInvokeEvent): Promise<{ state: string; progress: number; message: string }> {
  // TODO: Implement in Task 7
  return { state: 'idle', progress: 0, message: '' };
}