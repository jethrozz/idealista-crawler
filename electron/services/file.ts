// electron/services/file.ts
import { shell } from 'electron';
import path from 'path';

export async function handleFileOpenCsvFolder(
  _event: Electron.IpcMainInvokeEvent,
  // date parameter reserved for potential future use (opening date-specific folders)
  _date: string
): Promise<void> {
  // Using process.cwd() is appropriate here as this is a dev tool where output
  // is relative to the project root directory
  const csvFolder = path.join(process.cwd(), 'output', 'csv');

  const result = await shell.openPath(csvFolder);
  if (result !== '') {
    // openPath returns empty string on success, error message on failure
    throw new Error(`Failed to open CSV folder: ${result}`);
  }
}