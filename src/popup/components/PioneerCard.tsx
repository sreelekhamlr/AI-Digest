// popup/components/PioneerCard.tsx
import React from "react";
import { Bookmark, ExternalLink } from "lucide-react";
import { Article, TopicTag } from "../../shared/types";
import { PIONEER_SOURCES } from "../../shared/constants";

interface PioneerCardProps {
  article: Article;
  onBookmarkToggle: (id: string, e: React.MouseEvent) => void;
  onArticleClick: (article: Article) => void;
}

export function formatTimeAgo(dateStr: string): string {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  if (diffMins < 1) return "just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export const tagColors: Record<TopicTag, string> = {
  model: "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400 border-red-100 dark:border-red-900/40",
  product: "bg-blue-50 text-blue-700 dark:bg-blue-950/30 dark:text-blue-400 border-blue-100 dark:border-blue-900/40",
  regulation: "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border-amber-100 dark:border-amber-900/40",
  funding: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border-emerald-100 dark:border-emerald-900/40",
  opinion: "bg-purple-50 text-purple-700 dark:bg-purple-950/30 dark:text-purple-400 border-purple-100 dark:border-purple-900/40",
  research: "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/30 dark:text-indigo-400 border-indigo-100 dark:border-indigo-900/40",
};

export const PioneerCard: React.FC<PioneerCardProps> = ({
  article,
  onBookmarkToggle,
  onArticleClick
}) => {
  const [showRelated, setShowRelated] = React.useState(false);

  // Get source meta to determine brand color
  const sourceMeta = PIONEER_SOURCES.find(
    (s) => s.name.toLowerCase() === article.source.toLowerCase()
  );
  const brandColor = sourceMeta?.color || "#64748B";

  const handleLinkClick = () => {
    onArticleClick(article);
  };

  return (
    <div className="group relative overflow-hidden rounded-xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/40 p-4 shadow-sm hover:shadow-md hover:border-slate-200 dark:hover:border-slate-700/60 transition-all duration-200">
      {/* Background Accent Glow */}
      <div 
        className="absolute top-0 left-0 w-1 h-full opacity-80"
        style={{ backgroundColor: brandColor }}
      />

      <div className="flex justify-between items-start gap-3 mb-2.5">
        {/* Source Badge */}
        <span 
          className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider text-white shadow-sm"
          style={{ backgroundColor: brandColor }}
        >
          {article.source}
        </span>
        
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
            {formatTimeAgo(article.publishedAt)}
          </span>
          <button
            onClick={(e) => onBookmarkToggle(article.id, e)}
            className={`p-1 rounded-md transition-all duration-150 hover:bg-slate-100 dark:hover:bg-slate-800 ${
              article.bookmarked 
                ? "text-yellow-500 dark:text-yellow-400 fill-yellow-500 dark:fill-yellow-400" 
                : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            }`}
            title={article.bookmarked ? "Bookmarked" : "Bookmark article"}
          >
            <Bookmark size={15} />
          </button>
        </div>
      </div>

      {/* Article Title */}
      <a
        href={article.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={handleLinkClick}
        className="block font-semibold font-display text-xs text-slate-800 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 leading-snug mb-2 group-hover:underline"
      >
        <span className="inline-flex items-center gap-1">
          {article.title}
          <ExternalLink size={11} className="inline opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-slate-400" />
        </span>
      </a>

      {/* Summary (description in Phase 1) */}
      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mb-3 line-clamp-3">
        {article.summary}
      </p>

      {/* Why it Matters (Loaded in Phase 2) */}
      {article.whyItMatters && (
        <div className="mb-3 px-2 py-1.5 rounded bg-slate-50 dark:bg-slate-900/60 border-l-2 border-indigo-400 dark:border-indigo-500">
          <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">
            <span className="font-semibold text-[10px] not-italic text-indigo-600 dark:text-indigo-400 mr-1">Why it matters:</span>
            {article.whyItMatters}
          </p>
        </div>
      )}

      {/* Footer tags */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {article.topicTags.map((tag) => (
            <span
              key={tag}
              className={`px-1.5 py-0.5 rounded-full text-[9px] font-semibold border ${
                tagColors[tag] || "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {/* Related Sources (cross-source merges) */}
      {article.relatedSources && article.relatedSources.length > 0 && (
        <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/40">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowRelated(!showRelated);
            }}
            className="text-[9px] font-bold text-indigo-500 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1 uppercase tracking-wider mb-1"
          >
            <span>Also reported by {article.relatedSources.length} source{article.relatedSources.length > 1 ? "s" : ""} ({showRelated ? "hide" : "show"})</span>
          </button>
          {showRelated && (
            <div className="space-y-1 mt-1 pl-1">
              {article.relatedSources.map((src, index) => (
                <a
                  key={index}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/item flex items-center gap-1.5 text-[9px] text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 font-medium truncate"
                >
                  <span className="text-[7px] text-slate-350 dark:text-slate-600">•</span>
                  <span className="underline font-bold">{src.source}</span>
                  <span className="text-slate-400 dark:text-slate-500 truncate group-hover/item:underline max-w-[200px]">
                    — {src.title}
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
