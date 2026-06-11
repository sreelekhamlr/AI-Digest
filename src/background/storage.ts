// background/storage.ts
import { Article, Bookmark, Signal, ReleaseEntry, UserPreferences } from "../shared/types";
import { DEFAULT_PREFERENCES } from "../shared/constants";

export async function getPreferences(): Promise<UserPreferences> {
  return new Promise((resolve) => {
    chrome.storage.sync.get("preferences", (result) => {
      if (result.preferences) {
        // Merge with defaults in case new preferences are added in future
        resolve({ ...DEFAULT_PREFERENCES, ...result.preferences });
      } else {
        resolve(DEFAULT_PREFERENCES);
      }
    });
  });
}

export async function setPreferences(prefs: UserPreferences): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.sync.set({ preferences: prefs }, () => {
      resolve();
    });
  });
}

export async function getArticles(): Promise<Article[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get("articles", (result) => {
      resolve(result.articles || []);
    });
  });
}

export async function setArticles(articles: Article[]): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ articles }, () => {
      resolve();
    });
  });
}

export async function getBookmarks(): Promise<Bookmark[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get("bookmarks", (result) => {
      resolve(result.bookmarks || []);
    });
  });
}

export async function setBookmarks(bookmarks: Bookmark[]): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ bookmarks }, () => {
      resolve();
    });
  });
}

export async function getSignals(): Promise<Signal[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get("signals", (result) => {
      resolve(result.signals || []);
    });
  });
}

export async function setSignals(signals: Signal[]): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ signals }, () => {
      resolve();
    });
  });
}

export async function getReleases(): Promise<ReleaseEntry[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get("releaseTracker", (result) => {
      resolve(result.releaseTracker || []);
    });
  });
}

export async function setReleases(releases: ReleaseEntry[]): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ releaseTracker: releases }, () => {
      resolve();
    });
  });
}

export async function getArticleHistory(): Promise<any[]> {
  return new Promise((resolve) => {
    chrome.storage.local.get("articleHistory", (result) => {
      resolve(result.articleHistory || []);
    });
  });
}

export async function setArticleHistory(history: any[]): Promise<void> {
  return new Promise((resolve) => {
    chrome.storage.local.set({ articleHistory: history }, () => {
      resolve();
    });
  });
}

// Initialize defaults on install
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install") {
    const existingPrefs = await getPreferences();
    await setPreferences(existingPrefs);
    
    // Seed default upcoming releases
    const defaultReleases: ReleaseEntry[] = [
      {
        company: "OpenAI",
        product: "GPT-5",
        status: "expected",
        expectedDate: "Q3 2025",
        lastUpdated: new Date().toISOString()
      },
      {
        company: "Google",
        product: "Gemini Ultra 2",
        status: "announced",
        lastUpdated: new Date().toISOString()
      }
    ];
    await setReleases(defaultReleases);
  }
});
