// ui/src/hooks/useLogStream.ts
import { useState, useEffect, useCallback } from 'react';
import { api } from '../ipc';

export function useLogStream() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const maxLogs = 100;

  useEffect(() => {
    const unsubscribe = api.crawler.onLog((log) => {
      setLogs((prev) => {
        const newLogs = [...prev, log];
        if (newLogs.length > maxLogs) {
          return newLogs.slice(-maxLogs);
        }
        return newLogs;
      });
    });

    return unsubscribe;
  }, []);

  const clearLogs = useCallback(() => {
    setLogs([]);
  }, []);

  return { logs, clearLogs };
}