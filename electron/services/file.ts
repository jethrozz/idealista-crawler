// electron/services/file.ts
import { shell } from 'electron';
import path from 'path';

export async function handleFileOpenCsvFolder(event: Electron.IpcMainInvokeEvent, date: string): Promise<void> {
  const csvFolder = path.join(process.cwd(), 'output', 'csv');
  shell.openPath(csvFolder);
}