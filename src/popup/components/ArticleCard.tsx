// popup/components/ArticleCard.tsx
import React from "react";
import { Bookmark } from "lucide-react";
import { Article } from "../../shared/types";
import { formatTimeAgo } from "./PioneerCard";

interface ArticleCardProps {
  article: Article;
  onBookmarkToggle: (id: string, e: React.MouseEvent) => void;
  onArticleClick: (article: Article) => void;
}

export const ArticleCard: React.FC<ArticleCardProps> = ({
  article,
  onBookmarkToggle,
  onArticleClick
}) => {
  const [showRelated, setShowRelated] = React.useState(false);

  const handleLinkClick = () => {
    onArticleClick(article);
  };

  return (
    <div className="group flex items-start justify-between gap-2.5 py-2 px-1 border-b border-slate-100/70 dark:border-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-900/30 rounded-md transition-colors duration-150">
      <div className="flex-1 min-w-0">
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleLinkClick}
          className="text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 leading-normal group-hover:underline"
        >
          <span className="font-bold text-slate-400 dark:text-slate-500 mr-1.5">•</span>
          {article.title}
        </a>
        <div className="flex items-center gap-1.5 mt-0.5 pl-3">
          <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400">
            {article.source}
          </span>
          <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium">·</span>
          <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium">
            {formatTimeAgo(article.publishedAt)}
          </span>
        </div>

        {article.relatedSources && article.relatedSources.length > 0 && (
          <div className="mt-1 pl-3">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowRelated(!showRelated);
              }}
              className="text-[9px] font-bold text-indigo-500 hover:text-indigo-600 dark:text-indigo-400 dark:hover:text-indigo-300 flex items-center gap-1"
            >
              <span>{showRelated ? "Hide" : "Show"} {article.relatedSources.length} related source{article.relatedSources.length > 1 ? "s" : ""}</span>
            </button>
            {showRelated && (
              <div className="mt-1.5 space-y-1 pl-1.5 border-l border-slate-200 dark:border-slate-800">
                {article.relatedSources.map((src, index) => (
                  <a
                    key={index}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[9px] text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 font-medium truncate"
                  >
                    <span className="text-[7px] text-slate-350 dark:text-slate-600">•</span>
                    <span className="underline font-bold">{src.source}</span>
                    <span className="text-slate-400 dark:text-slate-500 truncate max-w-[200px]">
                      — {src.title}
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center self-center shrink-0">
        <button
          onClick={(e) => onBookmarkToggle(article.id, e)}
          className={`p-1 rounded transition-all duration-150 hover:bg-slate-100 dark:hover:bg-slate-800 ${
            article.bookmarked
              ? "text-yellow-500 dark:text-yellow-400 fill-yellow-500 dark:fill-yellow-400"
              : "text-slate-300 hover:text-slate-500 dark:hover:text-slate-400"
          }`}
          title={article.bookmarked ? "Bookmarked" : "Bookmark article"}
        >
          <Bookmark size={13} />
        </button>
      </div>
    </div>
  );
};
