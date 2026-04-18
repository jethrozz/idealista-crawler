// ui/src/App.tsx
import React from 'react';
import Sidebar from './components/Sidebar';
import MainContent from './components/MainContent';
import { DeviceProvider } from './contexts/DeviceContext';

function App() {
  return (
    <DeviceProvider>
      <div className="flex h-screen bg-gray-100">
        <Sidebar />
        <MainContent />
      </div>
    </DeviceProvider>
  );
}

export default App;