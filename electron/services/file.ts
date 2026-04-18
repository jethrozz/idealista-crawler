// electron/services/file.ts
import { app, shell } from 'electron';
import path from 'path';

function getProjectRoot(): string {
  if (!app.isPackaged) {
    return path.resolve(__dirname, '..', '..', '..', '..');
  }
  return app.getAppPath();
}

export async function handleFileOpenCsvFolder(
  _event: Electron.IpcMainInvokeEvent,
  _date: string
): Promise<void> {
  const PROJECT_ROOT = getProjectRoot();
  const csvFolder = path.join(PROJECT_ROOT, 'output', 'csv');

  const result = await shell.openPath(csvFolder);
  if (result !== '') {
    throw new Error(`Failed to open CSV folder: ${result}`);
  }
}