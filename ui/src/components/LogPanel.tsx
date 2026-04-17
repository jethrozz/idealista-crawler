// ui/src/components/LogPanel.tsx
import React, { useRef, useEffect } from 'react';
import { useLogStream } from '../hooks/useLogStream';

function LogPanel() {
  const { logs, clearLogs } = useLogStream();
  const logContainerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  const getLogColor = (level: LogEntry['level']) => {
    switch (level) {
      case 'info':
        return 'text-gray-400';
      case 'warn':
        return 'text-yellow-400';
      case 'error':
        return 'text-red-400';
      case 'debug':
        return 'text-green-400';
      default:
        return 'text-gray-400';
    }
  };

  const getLevelBadge = (level: LogEntry['level']) => {
    const badgeColors = {
      info: 'bg-gray-600 text-gray-200',
      warn: 'bg-yellow-600 text-yellow-100',
      error: 'bg-red-600 text-red-100',
      debug: 'bg-green-600 text-green-100',
    };

    return (
      <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${badgeColors[level]}`}>
        {level.toUpperCase()}
      </span>
    );
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
        <div className="flex items-center">
          <span className="text-gray-300 text-sm font-medium">运行日志</span>
          <span className="ml-2 text-gray-500 text-xs">({logs.length} 条)</span>
        </div>
        <button
          onClick={clearLogs}
          className="px-2 py-1 text-xs text-gray-400 hover:text-gray-200 hover:bg-gray-700 rounded transition-colors"
        >
          清空
        </button>
      </div>

      {/* Log Container */}
      <div
        ref={logContainerRef}
        className="flex-1 overflow-y-auto p-3 font-mono text-sm"
      >
        {logs.length === 0 ? (
          <div className="text-gray-500 text-center py-8">
            暂无日志
          </div>
        ) : (
          logs.map((log, index) => (
            <div
              key={`${log.timestamp}-${index}`}
              className="flex items-start mb-1.5 hover:bg-gray-800/50 px-1 py-0.5 rounded"
            >
              <span className="text-gray-500 text-xs mr-2 shrink-0">
                {formatTimestamp(log.timestamp)}
              </span>
              {getLevelBadge(log.level)}
              <span className={`ml-2 ${getLogColor(log.level)} break-all`}>
                {log.message}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default LogPanel;