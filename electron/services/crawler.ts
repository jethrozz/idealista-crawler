// electron/services/crawler.ts
// Placeholder for crawler service - will be implemented in Task 7

import { IpcMainInvokeEvent } from 'electron';

export async function handleCrawlerStart(
  event: IpcMainInvokeEvent,
  options: unknown
): Promise<{ success: boolean; error?: string }> {
  // TODO: Implement in Task 7
  return { success: false, error: 'Not implemented' };
}

export async function handleCrawlerStop(event: IpcMainInvokeEvent): Promise<{ success: boolean; error?: string }> {
  // TODO: Implement in Task 7
  return { success: false, error: 'Not implemented' };
}

export async function handleCrawlerGetStatus(event: IpcMainInvokeEvent): Promise<unknown> {
  // TODO: Implement in Task 7
  return { status: 'idle' };
}