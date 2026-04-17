// ui/src/hooks/useTask.ts
import { useState, useEffect, useCallback } from 'react';
import { api } from '../ipc';

export function useTask() {
  const [status, setStatus] = useState<TaskStatus>({ state: 'idle', progress: 0, message: '就绪' });
  const [progress, setProgress] = useState<ProgressInfo | null>(null);

  const startTask = useCallback(async (deviceId: string, config: FullConfig) => {
    try {
      await api.crawler.start(deviceId, config);
    } catch (e) {
      console.error('启动任务失败:', e);
    }
  }, []);

  const stopTask = useCallback(async () => {
    try {
      await api.crawler.stop();
    } catch (e) {
      console.error('停止任务失败:', e);
    }
  }, []);

  useEffect(() => {
    const unsubscribeStatus = api.crawler.onStatusChange((s) => setStatus(s));
    const unsubscribeProgress = api.crawler.onProgress((p) => setProgress(p));

    // Get initial status
    api.crawler.getStatus().then(setStatus).catch(console.error);

    return () => {
      unsubscribeStatus();
      unsubscribeProgress();
    };
  }, []);

  return { status, progress, startTask, stopTask };
}