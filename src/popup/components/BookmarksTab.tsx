// popup/components/BookmarksTab.tsx
import React, { useState, useMemo } from "react";
import { Search, Plus, X, Trash2, Tag, BookmarkIcon, ExternalLink } from "lucide-react";
import { Bookmark } from "../../shared/types";
import { formatTimeAgo } from "./PioneerCard";

interface BookmarksTabProps {
  bookmarks: Bookmark[];
  onBookmarkDelete: (id: string) => void;
  onUpdateBookmarkTags: (id: string, tags: string[]) => void;
}

export const BookmarksTab: React.FC<BookmarksTabProps> = ({
  bookmarks,
  onBookmarkDelete,
  onUpdateBookmarkTags,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTagFilter, setSelectedTagFilter] = useState<string | null>(null);
  const [editingBookmarkId, setEditingBookmarkId] = useState<string | null>(null);
  const [newTagInput, setNewTagInput] = useState("");

  const standardTags = ["model", "product", "regulation", "funding", "research", "opinion"];

  // Aggregate all unique user tags across all bookmarks for autocomplete and filtering
  const allUserTags = useMemo(() => {
    const tagsSet = new Set<string>();
    bookmarks.forEach((b) => {
      if (b.tags) {
        b.tags.forEach((t) => tagsSet.add(t.toLowerCase()));
      }
    });
    return Array.from(tagsSet);
  }, [bookmarks]);

  // Combine standard tags with custom user tags
  const autocompleteSuggestions = useMemo(() => {
    const combined = new Set([...standardTags, ...allUserTags]);
    if (!newTagInput.trim()) return [];
    return Array.from(combined).filter(
      (tag) => tag.toLowerCase().includes(newTagInput.toLowerCase()) && !newTagInput.toLowerCase().startsWith(tag.toLowerCase())
    );
  }, [newTagInput, allUserTags]);

  // Filter bookmarks by search query and tag selection
  const filteredBookmarks = useMemo(() => {
    return bookmarks.filter((b) => {
      const matchesSearch =
        b.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.summary.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (b.tags && b.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase())));

      const matchesTag = selectedTagFilter
        ? b.tags && b.tags.some((t) => t.toLowerCase() === selectedTagFilter.toLowerCase())
        : true;

      return matchesSearch && matchesTag;
    });
  }, [bookmarks, searchQuery, selectedTagFilter]);

  const handleAddTag = (bookmarkId: string, tagToAdd: string) => {
    const trimmed = tagToAdd.trim().toLowerCase();
    if (!trimmed) return;

    const b = bookmarks.find((item) => item.articleId === bookmarkId);
    if (!b) return;

    const currentTags = b.tags || [];
    if (!currentTags.includes(trimmed)) {
      const updatedTags = [...currentTags, trimmed];
      onUpdateBookmarkTags(bookmarkId, updatedTags);
    }
    setNewTagInput("");
    setEditingBookmarkId(null);
  };

  const handleRemoveTag = (bookmarkId: string, tagToRemove: string) => {
    const b = bookmarks.find((item) => item.articleId === bookmarkId);
    if (!b) return;

    const updatedTags = (b.tags || []).filter((t) => t !== tagToRemove);
    onUpdateBookmarkTags(bookmarkId, updatedTags);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-950">
      {/* Search & Filters */}
      <div className="p-4 border-b border-slate-100 dark:border-slate-900 bg-white dark:bg-slate-900/40 space-y-3">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-2.5 text-slate-400 dark:text-slate-500" size={14} />
          <input
            type="text"
            placeholder="Search bookmarks by title, content, or tags..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50/50 dark:bg-slate-950/50 text-slate-800 dark:text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all"
          />
        </div>

        {/* Tag Filters Header */}
        {allUserTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1.5 items-center">
            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider mr-1">
              Filter:
            </span>
            <button
              onClick={() => setSelectedTagFilter(null)}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all ${
                selectedTagFilter === null
                  ? "bg-indigo-600 text-white"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-350 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              All
            </button>
            {allUserTags.map((tag) => (
              <button
                key={tag}
                onClick={() => setSelectedTagFilter(tag)}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold transition-all ${
                  selectedTagFilter === tag
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-350 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Bookmarks List */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {filteredBookmarks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <BookmarkIcon className="text-slate-300 dark:text-slate-700 mb-2.5" size={32} />
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {bookmarks.length === 0 ? "No bookmarks saved yet." : "No bookmarks match your filter."}
            </p>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 max-w-[200px]">
              {bookmarks.length === 0 
                ? "Click the bookmark icon on any article in your news feed to save it here."
                : "Try resetting your search query or tag filter."}
            </p>
          </div>
        ) : (
          filteredBookmarks.map((bookmark) => (
            <div
              key={bookmark.articleId}
              className="relative rounded-xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900/40 p-4 shadow-sm hover:shadow-md hover:border-slate-200 dark:hover:border-slate-700/60 transition-all duration-200"
            >
              {/* Header metadata */}
              <div className="flex justify-between items-start gap-3 mb-2">
                <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider text-slate-500 bg-slate-100 dark:bg-slate-850 dark:text-slate-400">
                  {bookmark.source}
                </span>

                <div className="flex items-center gap-2">
                  <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium">
                    {formatTimeAgo(bookmark.publishedAt)}
                  </span>
                  <button
                    onClick={() => onBookmarkDelete(bookmark.articleId)}
                    className="p-1 rounded text-slate-400 hover:text-red-500 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-850 transition duration-150"
                    title="Remove Bookmark"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Title */}
              <a
                href={bookmark.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block font-semibold text-xs text-slate-800 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 leading-snug mb-1.5 hover:underline"
              >
                <span className="inline-flex items-center gap-1">
                  {bookmark.title}
                  <ExternalLink size={11} className="inline opacity-0 group-hover:opacity-100 transition-opacity duration-150 text-slate-400" />
                </span>
              </a>

              {/* Summary snapshot */}
              {bookmark.summary && (
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mb-2.5 line-clamp-3">
                  {bookmark.summary}
                </p>
              )}

              {/* Why it matters snapshot */}
              {bookmark.whyItMatters && (
                <div className="mb-2.5 px-2 py-1.5 rounded bg-slate-50 dark:bg-slate-900/60 border-l-2 border-indigo-400 dark:border-indigo-500">
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 italic">
                    <span className="font-semibold text-[10px] not-italic text-indigo-600 dark:text-indigo-400 mr-1">Why it matters:</span>
                    {bookmark.whyItMatters}
                  </p>
                </div>
              )}

              {/* Bookmark Tag Editor / Pills */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/40">
                <Tag size={10} className="text-slate-400 dark:text-slate-500" />
                
                {/* Custom Tags */}
                {bookmark.tags && bookmark.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400 border border-indigo-100/30"
                  >
                    {tag}
                    <button
                      onClick={() => handleRemoveTag(bookmark.articleId, tag)}
                      className="text-indigo-400 hover:text-indigo-700 dark:text-indigo-500 dark:hover:text-indigo-200 ml-0.5"
                    >
                      <X size={8} />
                    </button>
                  </span>
                ))}

                {/* Add Tag Switcher */}
                {editingBookmarkId === bookmark.articleId ? (
                  <div className="relative inline-block">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleAddTag(bookmark.articleId, newTagInput);
                      }}
                      className="inline-flex items-center"
                    >
                      <input
                        type="text"
                        autoFocus
                        placeholder="Tag name..."
                        value={newTagInput}
                        onChange={(e) => setNewTagInput(e.target.value)}
                        onBlur={() => {
                          setTimeout(() => {
                            setEditingBookmarkId(null);
                            setNewTagInput("");
                          }, 200); // safety delay for clicks
                        }}
                        className="px-1.5 py-0.5 border border-slate-200 dark:border-slate-800 rounded bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-150 text-[9px] outline-none max-w-[80px]"
                      />
                    </form>
                    
                    {/* Autocomplete Dropdown */}
                    {autocompleteSuggestions.length > 0 && (
                      <div className="absolute left-0 bottom-full mb-1 z-50 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-md max-h-24 overflow-y-auto min-w-[100px] text-[9px] divide-y divide-slate-100 dark:divide-slate-800">
                        {autocompleteSuggestions.map((suggestion) => (
                          <div
                            key={suggestion}
                            onMouseDown={() => handleAddTag(bookmark.articleId, suggestion)}
                            className="px-2 py-1 cursor-pointer text-slate-600 hover:bg-indigo-50 hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 font-semibold"
                          >
                            {suggestion}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <button
                    onClick={() => setEditingBookmarkId(bookmark.articleId)}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-semibold border border-dashed border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 hover:border-slate-350 dark:hover:border-slate-650 hover:text-slate-600 dark:hover:text-slate-350 transition-all duration-150"
                  >
                    <Plus size={8} /> Add Tag
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
