// ui/src/components/TaskPanel.tsx
import React from 'react';
import { useTask } from '../hooks/useTask';
import { useDevices } from '../contexts/DeviceContext';
import { useConfig } from '../hooks/useConfig';

function TaskPanel() {
  const { status, progress, startTask, stopTask } = useTask();
  const { connectedDevice } = useDevices();
  const { config, loading, error } = useConfig();

  const handleStart = async () => {
    if (!connectedDevice || !config) return;
    await startTask(connectedDevice, config);
  };

  const handleStop = async () => {
    await stopTask();
  };

  const getStateColor = () => {
    switch (status.state) {
      case 'idle':
        return 'text-gray-500';
      case 'connecting':
        return 'text-blue-500';
      case 'running':
        return 'text-green-500';
      case 'completed':
        return 'text-blue-600';
      case 'error':
        return 'text-red-500';
      case 'stopped':
        return 'text-yellow-500';
      default:
        return 'text-gray-500';
    }
  };

  const getStateLabel = () => {
    switch (status.state) {
      case 'idle':
        return '空闲';
      case 'connecting':
        return '连接中...';
      case 'running':
        return '运行中';
      case 'completed':
        return '已完成';
      case 'error':
        return '错误';
      case 'stopped':
        return '已停止';
      default:
        return status.state;
    }
  };

  const isRunning = status.state === 'running' || status.state === 'connecting';
  const canStart = !isRunning && connectedDevice && config && !loading;

  // Debug: show why button is disabled
  const getDisabledReason = () => {
    if (isRunning) return '任务运行中';
    if (!connectedDevice) return '请先连接设备';
    if (loading) return '加载配置中...';
    if (!config) return '配置未加载';
    return null;
  };

  return (
    <div className="p-4 bg-white rounded-lg shadow-sm mb-4">
      {/* Status Display */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center">
          <div
            className={`w-3 h-3 rounded-full mr-2 ${
              isRunning ? 'bg-green-500 animate-pulse' :
              status.state === 'error' ? 'bg-red-500' :
              status.state === 'completed' ? 'bg-blue-500' :
              'bg-gray-400'
            }`}
          />
          <span className={`text-sm font-medium ${getStateColor()}`}>
            {getStateLabel()}
          </span>
        </div>
        <span className="text-xs text-gray-500">{status.message}</span>
      </div>

      {/* Progress Bar */}
      {isRunning && progress && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs text-gray-500">
              {progress.currentTitle || '处理中...'}
            </span>
            <span className="text-xs text-gray-500">
              {progress.current} / {progress.total}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${status.progress}%` }}
            />
          </div>
          <div className="text-right text-xs text-gray-400 mt-1">
            {status.progress}%
          </div>
        </div>
      )}

      {/* Progress Bar for Completed Tasks */}
      {status.state === 'completed' && (
        <div className="mb-4">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div className="bg-blue-500 h-2 rounded-full w-full" />
          </div>
        </div>
      )}

      {/* Control Buttons */}
      <div className="flex gap-2">
        <button
          onClick={handleStart}
          disabled={!canStart}
          className={`flex-1 py-2 px-4 rounded text-sm font-medium transition-colors ${
            canStart
              ? 'bg-blue-500 text-white hover:bg-blue-600'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
          }`}
        >
          开始爬取
        </button>
        <button
          onClick={handleStop}
          disabled={!isRunning}
          className={`py-2 px-4 rounded text-sm font-medium transition-colors ${
            isRunning
              ? 'bg-red-500 text-white hover:bg-red-600'
              : 'bg-gray-200 text-gray-400 cursor-not-allowed'
          }`}
        >
          停止
        </button>
      </div>

      {/* Status Messages */}
      {!connectedDevice && (
        <div className="mt-3 text-xs text-yellow-600 bg-yellow-50 rounded p-2">
          请先连接设备
        </div>
      )}

      {loading && (
        <div className="mt-3 text-xs text-blue-600 bg-blue-50 rounded p-2">
          加载配置中...
        </div>
      )}

      {error && (
        <div className="mt-3 text-xs text-red-600 bg-red-50 rounded p-2">
          配置加载错误: {error}
        </div>
      )}

      {!config && !loading && !error && (
        <div className="mt-3 text-xs text-orange-600 bg-orange-50 rounded p-2">
          配置未加载
        </div>
      )}

      {status.state === 'error' && (
        <div className="mt-3 text-xs text-red-600 bg-red-50 rounded p-2">
          {status.message}
        </div>
      )}
    </div>
  );
}

export default TaskPanel;