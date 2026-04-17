// ui/src/components/ResultActions.tsx
import React from 'react';
import { api } from '../ipc';

function ResultActions() {
  const handleOpenFolder = async () => {
    const today = new Date().toISOString().split('T')[0];
    await api.file.openCsvFolder(today);
  };

  return (
    <div className="bg-green-50 rounded-lg p-4 mt-4 border border-green-200">
      <h2 className="text-sm font-medium text-green-700 mb-2">爬取完成</h2>
      <p className="text-xs text-green-600 mb-3">CSV 文件已保存到 output/csv 目录</p>
      <button
        onClick={handleOpenFolder}
        className="px-3 py-1 text-sm bg-green-500 text-white rounded hover:bg-green-600"
      >
        打开 CSV 文件夹
      </button>
    </div>
  );
}

export default ResultActions;