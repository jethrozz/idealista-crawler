// ui/src/components/MainContent.tsx
import React from 'react';
import TaskPanel from './TaskPanel';
// import LogPanel from './LogPanel';
// import ResultActions from './ResultActions';

function MainContent() {
  return (
    <main className="flex-1 overflow-auto p-4">
      {/* Task Control Panel */}
      <TaskPanel />

      {/* Log Panel - Will be created in Task 18 */}
      {/* <LogPanel /> */}
      <div className="p-4 bg-white rounded-lg shadow-sm mb-4">
        <h3 className="text-sm font-medium text-gray-700 mb-2">日志面板</h3>
        <div className="log-panel h-64 rounded overflow-auto p-3">
          <div className="text-xs text-gray-500">
            日志面板将在 Task 18 中实现
          </div>
        </div>
      </div>

      {/* Result Actions - Will be created in Task 19 */}
      {/* <ResultActions /> */}
      <div className="p-4 bg-white rounded-lg shadow-sm">
        <h3 className="text-sm font-medium text-gray-700 mb-2">结果操作</h3>
        <div className="text-xs text-gray-500">
          结果操作面板将在 Task 19 中实现
        </div>
      </div>
    </main>
  );
}

export default MainContent;