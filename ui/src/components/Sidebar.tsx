// ui/src/components/Sidebar.tsx
import React from 'react';
import DevicePanel from './DevicePanel';
import ConfigPanel from './ConfigPanel';

function Sidebar() {
  return (
    <div className="w-56 bg-white border-r border-gray-200 flex flex-col">
      <div className="p-4 border-b border-gray-200">
        <h1 className="text-lg font-semibold text-gray-800">Idealista Crawler</h1>
      </div>

      <div className="flex-1 overflow-y-auto">
        <DevicePanel />
        <ConfigPanel />
      </div>
    </div>
  );
}

export default Sidebar;