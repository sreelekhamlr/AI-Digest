// popup/components/Header.tsx
import React from "react";
import { Settings, RotateCw } from "lucide-react";

interface HeaderProps {
  isRefreshing: boolean;
  onRefresh: () => void;
}

export const Header: React.FC<HeaderProps> = ({ isRefreshing, onRefresh }) => {
  const handleOpenSettings = (e: React.MouseEvent) => {
    e.preventDefault();
    if (chrome?.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      // Fallback
      window.open(chrome.runtime.getURL("options/index.html"));
    }
  };

  return (
    <header className="sticky top-0 z-50 flex items-center justify-between px-4 py-3 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 shadow-sm">
      <div className="flex items-center gap-2">
        {/* Pulsating red live indicator dot */}
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
        </span>
        <h1 className="text-lg font-bold font-display tracking-tight text-slate-800 dark:text-slate-100">
          AI Digest
        </h1>
      </div>
      
      <div className="flex items-center gap-3">
        <button
          onClick={onRefresh}
          disabled={isRefreshing}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-150 disabled:opacity-50"
          title="Refresh Feed"
        >
          <RotateCw size={18} className={`${isRefreshing ? "animate-spin text-indigo-500" : ""}`} />
        </button>
        
        <button
          onClick={handleOpenSettings}
          className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all duration-150"
          title="Settings"
        >
          <Settings size={18} />
        </button>
      </div>
    </header>
  );
};
