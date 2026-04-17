// ui/src/components/MainContent.tsx
import React from 'react';
import TaskPanel from './TaskPanel';
import LogPanel from './LogPanel';
import ResultActions from './ResultActions';
import { useTask } from '../hooks/useTask';

function MainContent() {
  const { status } = useTask();

  return (
    <main className="flex-1 overflow-auto p-4">
      {/* Task Control Panel */}
      <TaskPanel />

      {/* Log Panel */}
      <LogPanel />

      {/* Result Actions - shown when task completed */}
      {status.state === 'completed' && <ResultActions />}
    </main>
  );
}

export default MainContent;