// ui/src/hooks/useConfig.ts
import { useState, useEffect, useCallback } from 'react';
import { api } from '../ipc';

export function useConfig() {
  const [config, setConfig] = useState<FullConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await api.config.get();
      setConfig(cfg);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载配置失败');
    }
    setLoading(false);
  }, []);

  const updateConfig = useCallback(async (partial: Partial<FullConfig>) => {
    setLoading(true);
    try {
      await api.config.update(partial);
      await loadConfig();
    } catch (e) {
      setError(e instanceof Error ? e.message : '更新配置失败');
    }
    setLoading(false);
  }, [loadConfig]);

  const validateConfig = useCallback(async () => {
    return api.config.validate();
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  return { config, loading, error, loadConfig, updateConfig, validateConfig };
}