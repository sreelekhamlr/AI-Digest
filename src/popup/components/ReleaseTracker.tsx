// popup/components/ReleaseTracker.tsx
import React, { useState } from "react";
import { Calendar, ChevronDown, ChevronUp, Bell } from "lucide-react";
import { ReleaseEntry } from "../../shared/types";
import { formatTimeAgo } from "./PioneerCard";

interface ReleaseTrackerProps {
  releases: ReleaseEntry[];
}

export const ReleaseTracker: React.FC<ReleaseTrackerProps> = ({ releases }) => {
  const [isOpen, setIsOpen] = useState(false);

  if (releases.length === 0) return null;

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(!isOpen);
  };

  const statusColors = {
    announced: "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400 border-blue-100 dark:border-blue-900/30",
    expected: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border-amber-100 dark:border-amber-900/30",
    released: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/30",
  };

  return (
    <div className="rounded-xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/40 overflow-hidden shadow-sm transition-all duration-200">
      {/* Header */}
      <div
        onClick={handleToggleExpand}
        className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/20 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <Calendar size={12} />
          </div>
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200 font-display">
            Upcoming Release Tracker
          </span>
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400">
            {releases.length}
          </span>
        </div>
        {isOpen ? (
          <ChevronUp size={14} className="text-slate-400" />
        ) : (
          <ChevronDown size={14} className="text-slate-400" />
        )}
      </div>

      {/* Release Cards list */}
      {isOpen && (
        <div className="border-t border-slate-100 dark:border-slate-850 p-3 bg-slate-50/50 dark:bg-slate-950/20">
          <div className="grid grid-cols-2 gap-2">
            {releases.map((rel, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900/60 flex flex-col justify-between"
              >
                <div>
                  <div className="flex justify-between items-start gap-1 mb-1">
                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-250 truncate max-w-[80px]">
                      {rel.company}
                    </span>
                    <span
                      className={`px-1 py-0.5 rounded text-[7px] font-extrabold uppercase border tracking-wider shrink-0 ${
                        statusColors[rel.status] || "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {rel.status}
                    </span>
                  </div>
                  <h4 className="text-[10px] font-bold text-slate-800 dark:text-slate-100 line-clamp-1 mb-1">
                    {rel.product}
                  </h4>
                </div>

                <div className="mt-1 flex items-center justify-between text-[8px] text-slate-400 dark:text-slate-500 font-semibold pt-1 border-t border-slate-50 dark:border-slate-850">
                  <span className="flex items-center gap-0.5 truncate max-w-[70px]">
                    <Bell size={8} />
                    {rel.expectedDate || "TBA"}
                  </span>
                  <span className="shrink-0">{formatTimeAgo(rel.lastUpdated)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
