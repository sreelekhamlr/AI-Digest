// popup/components/SignalsPanel.tsx
import React, { useState } from "react";
import { TrendingUp, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";
import { Signal } from "../../shared/types";
import { PIONEER_SOURCES } from "../../shared/constants";
import { tagColors } from "./PioneerCard";

interface SignalsPanelProps {
  signals: Signal[];
}

export const SignalsPanel: React.FC<SignalsPanelProps> = ({ signals }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedSignalId, setExpandedSignalId] = useState<string | null>(null);

  if (signals.length === 0) return null;

  const handleToggleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsOpen(!isOpen);
  };

  const handleSignalClick = (signalId: string) => {
    setExpandedSignalId(expandedSignalId === signalId ? null : signalId);
  };

  return (
    <div className="rounded-xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/40 overflow-hidden shadow-sm transition-all duration-200">
      {/* Panel Header */}
      <div
        onClick={handleToggleExpand}
        className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/20 transition-colors"
      >
        <div className="flex items-center gap-2">
          <div className="flex h-5 w-5 items-center justify-center rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <TrendingUp size={12} />
          </div>
          <span className="text-xs font-bold text-slate-700 dark:text-slate-200 font-display">
            Active Trend Signals
          </span>
          <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400">
            {signals.length}
          </span>
        </div>
        {isOpen ? (
          <ChevronUp size={14} className="text-slate-400" />
        ) : (
          <ChevronDown size={14} className="text-slate-400" />
        )}
      </div>

      {/* Signals List */}
      {isOpen && (
        <div className="border-t border-slate-100 dark:border-slate-850 p-3 space-y-2.5 divide-y divide-slate-100 dark:divide-slate-850">
          {signals.map((signal) => {
            const company = signal.relatedCompanies[0] || "Unknown";
            const tag = signal.relatedTags[0] || "model";
            const isExpanded = expandedSignalId === signal.id;

            // Get source meta to determine brand color
            const sourceMeta = PIONEER_SOURCES.find(
              (s) => s.name.toLowerCase() === company.toLowerCase()
            );
            const brandColor = sourceMeta?.color || "#64748B";

            return (
              <div key={signal.id} className={`pt-2.5 first:pt-0`}>
                {/* Signal Info */}
                <div
                  onClick={() => handleSignalClick(signal.id)}
                  className="flex items-start gap-2 cursor-pointer group"
                >
                  {/* Company Badge */}
                  <span
                    className="shrink-0 px-1.5 py-0.5 rounded text-[8px] font-bold uppercase tracking-wider text-white shadow-sm"
                    style={{ backgroundColor: brandColor }}
                  >
                    {company}
                  </span>

                  {/* Tag badge */}
                  <span
                    className={`shrink-0 px-1 py-0.5 rounded-full text-[8px] font-bold border ${
                      tagColors[tag] || "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {tag}
                  </span>

                  {/* Trend Indicator */}
                  <span className="shrink-0 flex items-center justify-center h-4 w-4 rounded-full bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                    ↑
                  </span>

                  {/* Description */}
                  <p className="text-[10px] font-medium text-slate-600 dark:text-slate-350 leading-relaxed group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors flex-1">
                    {signal.description}
                  </p>

                  <ChevronDown
                    size={11}
                    className={`text-slate-400 self-center transition-transform duration-200 shrink-0 ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                </div>

                {/* Expanded Supporting Articles */}
                {isExpanded && signal.supportingArticles && (
                  <div className="mt-2.5 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1.5">
                    <p className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                      Supporting Announcements:
                    </p>
                    <div className="space-y-1">
                      {signal.supportingArticles.map((art) => (
                        <a
                          key={art.id}
                          href={art.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between gap-2 text-[9px] text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 font-medium group/item truncate"
                        >
                          <span className="truncate flex items-center gap-1">
                            <span className="text-[7px] text-slate-350 dark:text-slate-600">•</span>
                            <span className="truncate underline font-bold group-hover/item:text-indigo-600 dark:group-hover/item:text-indigo-400">
                              {art.title}
                            </span>
                          </span>
                          <ExternalLink size={8} className="shrink-0 text-slate-400" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
