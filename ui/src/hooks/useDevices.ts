// ui/src/hooks/useDevices.ts
import { useState, useEffect, useCallback } from 'react';
import { api } from '../ipc';

interface DeviceInfo {
  id: string;
  name: string;
  type: 'emulator' | 'device';
  status: 'connected' | 'offline';
}

export function useDevices() {
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshDevices = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {     
      const list = await api.adb.listDevices();
      setDevices(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : '获取设备列表失败');
    }
    setLoading(false);
  }, []);

  const connectDevice = useCallback(async (deviceId: string) => {
    setLoading(true);
    setError(null);
    try {
      await api.adb.connect(deviceId);
      setConnectedDevice(deviceId);
    } catch (e) {
      setError(e instanceof Error ? e.message : '连接设备失败');
      setConnectedDevice(null);
    }
    setLoading(false);
  }, []);

  const disconnect = useCallback(async () => {
    await api.adb.disconnect();
    setConnectedDevice(null);
  }, []);

  // 初始化时获取设备列表
  useEffect(() => {
    refreshDevices();
  }, [refreshDevices]);

  return {
    devices,
    connectedDevice,
    loading,
    error,
    refreshDevices,
    connectDevice,
    disconnect,
  };
}