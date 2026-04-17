// ui/src/components/ConfigPanel.tsx
import React, { useState } from 'react';
import { useConfig } from '../hooks/useConfig';
import ConfigEditModal from './ConfigEditModal';

function ConfigPanel() {
  const { config, loading, error } = useConfig();
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'crawler' | 'filters' | 'watermark' | 'api'>('crawler');

  const getWatermarkStrategyLabel = (strategy: string) => {
    const labels: Record<string, string> = {
      seedream: 'Seedream API',
      meitu: '美图 API',
      glm: 'GLM Vision',
      fixed: '固定坐标',
      opencv: 'OpenCV 检测',
    };
    return labels[strategy] || strategy;
  };

  const openEditModal = (tab: 'crawler' | 'filters' | 'watermark' | 'api') => {
    setActiveTab(tab);
    setEditModalOpen(true);
  };

  if (loading && !config) {
    return (
      <div className="p-4 border-t border-gray-200">
        <div className="text-xs text-gray-400 text-center">加载中...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 border-t border-gray-200">
        <div className="text-xs text-red-500 text-center">{error}</div>
      </div>
    );
  }

  if (!config) {
    return null;
  }

  return (
    <div className="p-4 border-t border-gray-200">
      <h2 className="text-sm font-medium text-gray-700 mb-3">配置</h2>

      {/* 爬虫配置 */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500">爬虫配置</span>
          <button
            onClick={() => openEditModal('crawler')}
            className="text-xs text-blue-500 hover:text-blue-700"
          >
            编辑
          </button>
        </div>
        <div className="bg-gray-50 rounded p-2 text-xs">
          <div className="flex justify-between mb-1">
            <span className="text-gray-500">城市:</span>
            <span className="text-gray-700">{config.city}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-500">最大结果:</span>
            <span className="text-gray-700">{config.maxResults}</span>
          </div>
        </div>
      </div>

      {/* 筛选条件 */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500">筛选条件</span>
          <button
            onClick={() => openEditModal('filters')}
            className="text-xs text-blue-500 hover:text-blue-700"
          >
            编辑
          </button>
        </div>
        <div className="bg-gray-50 rounded p-2 text-xs">
          {config.filters.areaMin ? (
            <div className="flex justify-between mb-1">
              <span className="text-gray-500">最小面积:</span>
              <span className="text-gray-700">{config.filters.areaMin}m²</span>
            </div>
          ) : null}
          {config.filters.roomsMin ? (
            <div className="flex justify-between">
              <span className="text-gray-500">最少房间:</span>
              <span className="text-gray-700">{config.filters.roomsMin}间</span>
            </div>
          ) : null}
          {!config.filters.areaMin && !config.filters.roomsMin ? (
            <div className="text-gray-400 text-center">无筛选条件</div>
          ) : null}
        </div>
      </div>

      {/* 去水印策略 */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500">去水印策略</span>
          <button
            onClick={() => openEditModal('watermark')}
            className="text-xs text-blue-500 hover:text-blue-700"
          >
            编辑
          </button>
        </div>
        <div className="bg-gray-50 rounded p-2 text-xs">
          <div className="flex justify-between">
            <span className="text-gray-500">策略:</span>
            <span className="text-gray-700">{getWatermarkStrategyLabel(config.watermarkStrategy)}</span>
          </div>
        </div>
      </div>

      {/* API Keys */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-xs text-gray-500">API Keys</span>
          <button
            onClick={() => openEditModal('api')}
            className="text-xs text-blue-500 hover:text-blue-700"
          >
            编辑
          </button>
        </div>
        <div className="bg-gray-50 rounded p-2 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-gray-500">Seedream:</span>
            <span className="text-gray-400">
              {config.seedream.apiKey ? '已配置' : '未配置'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-500">美图:</span>
            <span className="text-gray-400">
              {config.meitu.apiKey ? '已配置' : '未配置'}
            </span>
          </div>
        </div>
      </div>

      <ConfigEditModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        initialTab={activeTab}
      />
    </div>
  );
}

export default ConfigPanel;