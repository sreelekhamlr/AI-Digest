// popup/App.tsx
import React, { useEffect, useState } from "react";
import { Header } from "./components/Header";
import { PioneerCard } from "./components/PioneerCard";
import { ArticleCard } from "./components/ArticleCard";
import { BookmarksTab } from "./components/BookmarksTab";
import { SignalsPanel } from "./components/SignalsPanel";
import { ReleaseTracker } from "./components/ReleaseTracker";
import { Newspaper, Bookmark as BookmarkIcon } from "lucide-react";
import { Article, Bookmark, UserPreferences, Signal, ReleaseEntry } from "../shared/types";
import { getArticles, getBookmarks, getPreferences, getSignals, getReleases, setArticles, setBookmarks, setPreferences } from "../background/storage";

const App: React.FC = () => {
  const [articles, setArticlesState] = useState<Article[]>([]);
  const [bookmarks, setBookmarksState] = useState<Bookmark[]>([]);
  const [signals, setSignalsState] = useState<Signal[]>([]);
  const [releases, setReleasesState] = useState<ReleaseEntry[]>([]);
  const [prefs, setPrefsState] = useState<UserPreferences | null>(null);
  const [activeTab, setActiveTab] = useState<"feed" | "bookmarks">("feed");
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [failedSources, setFailedSources] = useState<number>(0);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  // Load initial data
  useEffect(() => {
    async function loadData() {
      try {
        const loadedPrefs = await getPreferences();
        setPrefsState(loadedPrefs);
        applyTheme(loadedPrefs.darkMode);

        const loadedArticles = await getArticles();
        
        // Filter out articles older than 14 days immediately to clean legacy cache
        const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
        const freshArticles = loadedArticles.filter((art) => {
          const pubTime = Date.parse(art.publishedAt);
          return !isNaN(pubTime) && pubTime >= fourteenDaysAgo;
        });

        // Sort articles by published date descending (latest on top)
        freshArticles.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());

        if (freshArticles.length !== loadedArticles.length) {
          await setArticles(freshArticles);
        }
        setArticlesState(freshArticles);

        const loadedBookmarks = await getBookmarks();
        setBookmarksState(loadedBookmarks);

        const loadedSignals = await getSignals();
        setSignalsState(loadedSignals);

        const loadedReleases = await getReleases();
        setReleasesState(loadedReleases);

        if (freshArticles.length > 0) {
          const newestFetched = freshArticles.reduce(
            (newest, art) => (art.fetchedAt > newest ? art.fetchedAt : newest),
            ""
          );
          if (newestFetched) {
            setLastUpdated(formatTimeAgo(newestFetched));
          }
          setLoading(false);
        } else {
          // No cached articles, fetch automatically
          fetchNews();
        }
      } catch (err) {
        console.error("Failed to load initial data", err);
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Update "Last updated..." timer
  useEffect(() => {
    if (articles.length === 0) return;
    
    const interval = setInterval(() => {
      const newestFetched = articles.reduce(
        (newest, art) => (art.fetchedAt > newest ? art.fetchedAt : newest),
        ""
      );
      if (newestFetched) {
        setLastUpdated(formatTimeAgo(newestFetched));
      }
    }, 60000); // update every minute

    return () => clearInterval(interval);
  }, [articles]);

  const applyTheme = (theme: "system" | "light" | "dark") => {
    const isDark =
      theme === "dark" ||
      (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const fetchNews = async () => {
    setRefreshing(true);
    chrome.runtime.sendMessage({ action: "FETCH_NEWS" }, (response) => {
      setRefreshing(false);
      setLoading(false);
      if (response && response.success) {
        setArticlesState(response.articles);
        setFailedSources(response.failedSourcesCount || 0);
        setLastUpdated("just now");
        
        // Load fresh signals after fetch
        getSignals().then(loadedSignals => {
          setSignalsState(loadedSignals);
        });

        // Load fresh releases after fetch
        getReleases().then(loadedReleases => {
          setReleasesState(loadedReleases);
        });
      } else {
        console.error("Failed to fetch news:", response?.error);
      }
    });
  };

  // Helper to format "Updated X ago" in footer
  const formatTimeAgo = (dateStr: string): string => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    if (diffMins < 1) return "just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    return `${diffHours}h ago`;
  };

  // Toggle Bookmark
  const handleBookmarkToggle = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const article = articles.find((a) => a.id === id);
      if (!article) return;

      const isBookmarked = article.bookmarked;
      
      // Update article state in the UI list
      const updatedArticles = articles.map((a) =>
        a.id === id ? { ...a, bookmarked: !isBookmarked } : a
      );
      setArticlesState(updatedArticles);
      await setArticles(updatedArticles);

      // Update bookmarks array in storage
      let updatedBookmarks = [...bookmarks];
      if (isBookmarked) {
        updatedBookmarks = updatedBookmarks.filter((b) => b.articleId !== id);
      } else {
        const newBookmark: Bookmark = {
          articleId: id,
          savedAt: new Date().toISOString(),
          tags: [],
          summary: article.summary || "",
          whyItMatters: article.whyItMatters || "",
          title: article.title,
          url: article.url,
          source: article.source,
          publishedAt: article.publishedAt,
          isPioneer: article.isPioneer
        };
        updatedBookmarks.push(newBookmark);

        // Trigger implicit weight learning on bookmarking
        await handleArticleClick(article);
      }
      setBookmarksState(updatedBookmarks);
      await setBookmarks(updatedBookmarks);
    } catch (err) {
      console.error("Failed to toggle bookmark", err);
    }
  };

  // Delete bookmark from Bookmarks Tab
  const handleBookmarkDelete = async (id: string) => {
    try {
      // Update article bookmarked state in active list
      const updatedArticles = articles.map((a) =>
        a.id === id ? { ...a, bookmarked: false } : a
      );
      setArticlesState(updatedArticles);
      await setArticles(updatedArticles);

      // Remove from bookmarks
      const updatedBookmarks = bookmarks.filter((b) => b.articleId !== id);
      setBookmarksState(updatedBookmarks);
      await setBookmarks(updatedBookmarks);
    } catch (err) {
      console.error("Failed to delete bookmark", err);
    }
  };

  // Update tags of a bookmark
  const handleUpdateBookmarkTags = async (id: string, tags: string[]) => {
    try {
      const updatedBookmarks = bookmarks.map((b) =>
        b.articleId === id ? { ...b, tags } : b
      );
      setBookmarksState(updatedBookmarks);
      await setBookmarks(updatedBookmarks);
    } catch (err) {
      console.error("Failed to update bookmark tags", err);
    }
  };

  // Handle article clicks to track implicit learning
  const handleArticleClick = async (article: Article) => {
    if (!prefs) return;
    try {
      const updatedWeights = { ...prefs.focusWeights };
      let updated = false;

      article.topicTags.forEach((tag) => {
        const currentWeight = updatedWeights[tag] || 1.0;
        if (currentWeight < 2.0) {
          updatedWeights[tag] = Math.min(2.0, parseFloat((currentWeight + 0.05).toFixed(2)));
          updated = true;
        }
      });

      if (updated) {
        const newPrefs = { ...prefs, focusWeights: updatedWeights };
        setPrefsState(newPrefs);
        await setPreferences(newPrefs);
      }
    } catch (err) {
      console.error("Failed to update implicit learning weights", err);
    }
  };

  // Split items
  const pioneerArticles = articles.filter((a) => a.isPioneer);
  const generalArticles = articles.filter((a) => !a.isPioneer);

  const isTab = new URLSearchParams(window.location.search).get("mode") === "tab";

  return (
    <div className={
      isTab
        ? "flex flex-col w-full max-w-3xl mx-auto h-screen bg-slate-50 dark:bg-slate-950 font-sans border-x border-slate-200/50 dark:border-slate-800/50 shadow-sm overflow-hidden"
        : "flex flex-col min-w-[380px] max-w-[380px] h-[600px] overflow-hidden bg-slate-50 dark:bg-slate-950 font-sans"
    }>
      <Header isRefreshing={refreshing} onRefresh={fetchNews} />

      {/* Tab Switcher */}
      <div className="flex border-b border-slate-150 dark:border-slate-800/80 bg-white/70 dark:bg-slate-900/60 px-4 py-2 gap-2 shrink-0">
        <button
          onClick={() => setActiveTab("feed")}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
            activeTab === "feed"
              ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400"
              : "text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-350"
          }`}
        >
          <Newspaper size={13} />
          Feed
        </button>
        <button
          onClick={() => setActiveTab("bookmarks")}
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all ${
            activeTab === "bookmarks"
              ? "bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400"
              : "text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-350"
          }`}
        >
          <BookmarkIcon size={13} className={activeTab === "bookmarks" ? "fill-indigo-600 dark:fill-indigo-400" : ""} />
          Bookmarks ({bookmarks.length})
        </button>
      </div>

      {activeTab === "feed" ? (
        <main className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
          {/* Release Tracker */}
          {releases.length > 0 && (
            <div className="shrink-0">
              <ReleaseTracker releases={releases} />
            </div>
          )}

          {loading ? (
            // Loading skeletons
            <div className="space-y-4 py-1">
              <div className="h-4 w-28 bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse" />
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <div key={i} className="border border-slate-100 dark:border-slate-800/80 rounded-xl p-4 bg-white dark:bg-slate-900/40 space-y-2">
                    <div className="flex justify-between items-center">
                      <div className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse" />
                      <div className="h-3 w-10 bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse" />
                    </div>
                    <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse" />
                    <div className="h-3 w-full bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse" />
                    <div className="h-3 w-5/6 bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse" />
                  </div>
                ))}
              </div>
              <div className="h-4 w-24 bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse mt-4" />
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex justify-between items-center py-2 px-1">
                    <div className="space-y-1.5 flex-1">
                      <div className="h-3.5 w-5/6 bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse" />
                      <div className="h-2.5 w-1/4 bg-slate-200 dark:bg-slate-800 rounded skeleton-pulse" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : articles.length === 0 ? (
            // Empty State
            <div className="flex flex-col items-center justify-center h-[350px] text-center px-4">
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                No articles loaded yet.
              </p>
              <button
                onClick={fetchNews}
                className="mt-3 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs rounded-lg shadow-sm transition duration-150"
              >
                Fetch AI Digest
              </button>
            </div>
          ) : (
            <>
              {/* Pioneer News Section */}
              {pioneerArticles.length > 0 && (
                <section className="space-y-2.5">
                  <h2 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 font-display">
                    Pioneer Announcements
                  </h2>
                  <div className="space-y-3">
                    {pioneerArticles.map((art) => (
                      <PioneerCard
                        key={art.id}
                        article={art}
                        onBookmarkToggle={handleBookmarkToggle}
                        onArticleClick={handleArticleClick}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* Signals Panel */}
              {signals.length > 0 && (
                <div className="my-1 shrink-0">
                  <SignalsPanel signals={signals} />
                </div>
              )}

              {/* General News Section */}
              {generalArticles.length > 0 && (
                <section className="space-y-2">
                  <h2 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 font-display">
                    General AI News
                  </h2>
                  <div className="bg-white dark:bg-slate-900/20 border border-slate-100 dark:border-slate-800/60 rounded-xl p-2.5 divide-y divide-slate-100/50 dark:divide-slate-800/30">
                    {generalArticles.map((art) => (
                      <ArticleCard
                        key={art.id}
                        article={art}
                        onBookmarkToggle={handleBookmarkToggle}
                        onArticleClick={handleArticleClick}
                      />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </main>
      ) : (
        <div className="flex-1 overflow-hidden">
          <BookmarksTab
            bookmarks={bookmarks}
            onBookmarkDelete={handleBookmarkDelete}
            onUpdateBookmarkTags={handleUpdateBookmarkTags}
          />
        </div>
      )}

      {/* Footer Status Bar */}
      <footer className="flex items-center justify-between px-4 py-2 border-t border-slate-100 dark:border-slate-800/80 bg-white/50 dark:bg-slate-900/30 backdrop-blur-sm text-[9px] text-slate-400 dark:text-slate-500 font-medium shrink-0">
        <span>
          {lastUpdated ? `Updated ${lastUpdated}` : "Updating..."}
        </span>
        {failedSources > 0 && (
          <span className="text-red-500 dark:text-red-400 font-semibold">
            {failedSources} source{failedSources > 1 ? "s" : ""} unavailable
          </span>
        )}
      </footer>
    </div>
  );
};

export default App;
