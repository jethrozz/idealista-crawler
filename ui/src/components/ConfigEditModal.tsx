// ui/src/components/ConfigEditModal.tsx
import React, { useState, useEffect } from 'react';
import { useConfig } from '../hooks/useConfig';

interface ConfigEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'crawler' | 'filters' | 'watermark' | 'api';
}

function ConfigEditModal({ isOpen, onClose, initialTab = 'crawler' }: ConfigEditModalProps) {
  const { config, updateConfig, loading, error } = useConfig();
  const [activeTab, setActiveTab] = useState<'crawler' | 'filters' | 'watermark' | 'api'>(initialTab);
  const [formData, setFormData] = useState<Partial<FullConfig>>({});
  const [saving, setSaving] = useState(false);

  // Initialize form data when config loads
  useEffect(() => {
    if (config) {
      setFormData({
        city: config.city,
        maxResults: config.maxResults,
        filters: { ...config.filters },
        watermarkStrategy: config.watermarkStrategy,
        seedream: { ...config.seedream },
        meitu: { ...config.meitu },
      });
    }
  }, [config]);

  // Update active tab when initialTab changes
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateConfig(formData);
      onClose();
    } catch (e) {
      console.error('Failed to save config:', e);
    }
    setSaving(false);
  };

  const updateFormData = (updates: Partial<FullConfig>) => {
    setFormData(prev => ({ ...prev, ...updates }));
  };

  if (!isOpen || !config) return null;

  const tabs = [
    { id: 'crawler', label: '爬虫' },
    { id: 'filters', label: '筛选' },
    { id: 'watermark', label: '水印' },
    { id: 'api', label: 'API' },
  ] as const;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl w-[480px] max-h-[80vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h3 className="text-base font-medium text-gray-800">编辑配置</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl leading-none"
          >
            &times;
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="p-4 overflow-y-auto max-h-[400px]">
          {error && (
            <div className="mb-4 p-2 bg-red-50 text-red-600 text-sm rounded">
              {error}
            </div>
          )}

          {/* Crawler Tab */}
          {activeTab === 'crawler' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  城市
                </label>
                <input
                  type="text"
                  value={formData.city || ''}
                  onChange={e => updateFormData({ city: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  placeholder="例如: madrid"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  最大结果数
                </label>
                <input
                  type="number"
                  value={formData.maxResults || ''}
                  onChange={e => updateFormData({ maxResults: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  min="1"
                />
              </div>
            </div>
          )}

          {/* Filters Tab */}
          {activeTab === 'filters' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  最小面积 (m²)
                </label>
                <input
                  type="number"
                  value={formData.filters?.areaMin || ''}
                  onChange={e => updateFormData({
                    filters: { ...formData.filters, areaMin: parseInt(e.target.value) || undefined }
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  min="0"
                  placeholder="可选"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  最少房间数
                </label>
                <input
                  type="number"
                  value={formData.filters?.roomsMin || ''}
                  onChange={e => updateFormData({
                    filters: { ...formData.filters, roomsMin: parseInt(e.target.value) || undefined }
                  })}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                  min="0"
                  placeholder="可选"
                />
              </div>
            </div>
          )}

          {/* Watermark Tab */}
          {activeTab === 'watermark' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  去水印策略
                </label>
                <select
                  value={formData.watermarkStrategy || 'fixed'}
                  onChange={e => updateFormData({ watermarkStrategy: e.target.value as FullConfig['watermarkStrategy'] })}
                  className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="seedream">Seedream API</option>
                  <option value="meitu">美图 API</option>
                  <option value="glm">GLM Vision</option>
                  <option value="fixed">固定坐标</option>
                  <option value="opencv">OpenCV 检测</option>
                </select>
              </div>
              <div className="text-xs text-gray-500 bg-gray-50 p-2 rounded">
                <p className="font-medium mb-1">策略说明:</p>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>Seedream API - 使用Seedream服务去除水印</li>
                  <li>美图 API - 使用美图开放API去除水印</li>
                  <li>GLM Vision - 使用GLM视觉模型检测并去除</li>
                  <li>固定坐标 - 使用预设坐标位置去除</li>
                  <li>OpenCV 检测 - 使用OpenCV自动检测水印位置</li>
                </ul>
              </div>
            </div>
          )}

          {/* API Tab */}
          {activeTab === 'api' && (
            <div className="space-y-4">
              <div className="border-b border-gray-200 pb-4">
                <h4 className="text-sm font-medium text-gray-700 mb-2">Seedream API</h4>
                <div className="space-y-2">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">API Key</label>
                    <input
                      type="password"
                      value={formData.seedream?.apiKey || ''}
                      onChange={e => updateFormData({
                        seedream: { ...formData.seedream, apiKey: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="API Key"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Endpoint ID</label>
                    <input
                      type="text"
                      value={formData.seedream?.endpointId || ''}
                      onChange={e => updateFormData({
                        seedream: { ...formData.seedream, endpointId: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="Endpoint ID"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">Prompt</label>
                    <textarea
                      value={formData.seedream?.prompt || ''}
                      onChange={e => updateFormData({
                        seedream: { ...formData.seedream, prompt: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      rows={3}
                      placeholder="水印去除提示词"
                    />
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-sm font-medium text-gray-700 mb-2">美图 API</h4>
                <div className="space-y-2">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">API Key</label>
                    <input
                      type="password"
                      value={formData.meitu?.apiKey || ''}
                      onChange={e => updateFormData({
                        meitu: { ...formData.meitu, apiKey: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="API Key"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">API Secret</label>
                    <input
                      type="password"
                      value={formData.meitu?.apiSecret || ''}
                      onChange={e => updateFormData({
                        meitu: { ...formData.meitu, apiSecret: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      placeholder="API Secret"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-4 py-3 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
          >
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={saving || loading}
            className="px-4 py-2 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfigEditModal;