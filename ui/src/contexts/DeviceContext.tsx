// ui/src/contexts/DeviceContext.tsx
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { api } from '../ipc';

interface DeviceInfo {
  id: string;
  name: string;
  type: 'emulator' | 'device';
  status: 'connected' | 'offline';
}

interface DeviceContextType {
  devices: DeviceInfo[];
  connectedDevice: string | null;
  loading: boolean;
  error: string | null;
  refreshDevices: () => Promise<void>;
  connectDevice: (deviceId: string) => Promise<void>;
  disconnect: () => Promise<void>;
}

const DeviceContext = createContext<DeviceContextType | null>(null);

export function DeviceProvider({ children }: { children: ReactNode }) {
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

  useEffect(() => {
    refreshDevices();
  }, [refreshDevices]);

  return (
    <DeviceContext.Provider value={{
      devices,
      connectedDevice,
      loading,
      error,
      refreshDevices,
      connectDevice,
      disconnect,
    }}>
      {children}
    </DeviceContext.Provider>
  );
}

export function useDevices() {
  const context = useContext(DeviceContext);
  if (!context) {
    throw new Error('useDevices must be used within DeviceProvider');
  }
  return context;
}