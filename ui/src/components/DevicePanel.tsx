// ui/src/components/DevicePanel.tsx
import React from 'react';
import { useDevices } from '../contexts/DeviceContext';

function DevicePanel() {
  const { devices, connectedDevice, loading, error, refreshDevices, connectDevice, disconnect } = useDevices();

  const emulators = devices.filter(d => d.type === 'emulator');
  const realDevices = devices.filter(d => d.type === 'device');

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-medium text-gray-700">设备连接</h2>
        <button
          onClick={refreshDevices}
          disabled={loading}
          className="text-xs text-blue-500 hover:text-blue-700 disabled:opacity-50"
        >
          刷新
        </button>
      </div>

      {error && (
        <div className="text-xs text-red-500 mb-2">{error}</div>
      )}

      {emulators.length > 0 && (
        <div className="mb-3">
          <div className="text-xs text-gray-500 mb-1">模拟器</div>
          {emulators.map(device => (
            <div
              key={device.id}
              className={`p-2 mb-1 rounded text-xs flex items-center justify-between ${
                connectedDevice === device.id
                  ? 'bg-blue-100 border border-blue-300'
                  : 'bg-gray-50'
              }`}
            >
              <div className={`${device.status === 'offline' ? 'text-gray-400' : 'text-gray-700'}`}>
                <span className="mr-2">📱</span>
                {device.name}
                {device.status === 'offline' && <span className="text-red-400 ml-1">(离线)</span>}
              </div>
              {connectedDevice === device.id ? (
                <button
                  onClick={() => disconnect()}
                  className="text-xs text-red-500 hover:text-red-700"
                >
                  断开
                </button>
              ) : device.status === 'connected' && (
                <button
                  onClick={() => connectDevice(device.id)}
                  disabled={loading}
                  className="text-xs text-blue-500 hover:text-blue-700 disabled:opacity-50"
                >
                  连接
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {realDevices.length > 0 && (
        <div className="mb-3">
          <div className="text-xs text-gray-500 mb-1">真机</div>
          {realDevices.map(device => (
            <div
              key={device.id}
              className={`p-2 mb-1 rounded text-xs flex items-center justify-between ${
                connectedDevice === device.id
                  ? 'bg-blue-100 border border-blue-300'
                  : 'bg-gray-50'
              }`}
            >
              <div className={`${device.status === 'offline' ? 'text-gray-400' : 'text-gray-700'}`}>
                <span className="mr-2">📱</span>
                {device.name}
                {device.status === 'offline' && <span className="text-red-400 ml-1">(离线)</span>}
              </div>
              {connectedDevice === device.id ? (
                <button
                  onClick={() => disconnect()}
                  className="text-xs text-red-500 hover:text-red-700"
                >
                  断开
                </button>
              ) : device.status === 'connected' && (
                <button
                  onClick={() => connectDevice(device.id)}
                  disabled={loading}
                  className="text-xs text-blue-500 hover:text-blue-700 disabled:opacity-50"
                >
                  连接
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {devices.length === 0 && !loading && (
        <div className="text-xs text-gray-400 text-center py-2">
          未检测到设备
        </div>
      )}

      <div className="text-xs text-gray-500 mt-2">
        当前: {connectedDevice || '未连接'}
      </div>
    </div>
  );
}

export default DevicePanel;