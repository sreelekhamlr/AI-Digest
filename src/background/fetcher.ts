// background/fetcher.ts
import { Article } from "../shared/types";
import { PIONEER_SOURCES, GENERAL_SOURCES } from "../shared/constants";

// Helper to hash URL to SHA-256
export async function generateId(url: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(url);
  const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Helper to decode basic HTML entities
export function decodeHtmlEntities(str: string): string {
  if (!str) return "";
  return str
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

// Custom parser to handle RSS and Atom XML safely in Service Worker
export function parseFeedXml(xmlText: string, sourceName: string): Partial<Article>[] {
  const articles: Partial<Article>[] = [];
  
  // Clean comments and CDATA wrapper issues
  const cleanXml = xmlText.replace(/<!--[\s\S]*?-->/g, "");
  
  // Determine if it is RSS or Atom
  const isAtom = cleanXml.includes("<entry") || cleanXml.includes("<feed");
  
  const blocks = isAtom 
    ? cleanXml.split(/<entry[^>]*>/i).slice(1) 
    : cleanXml.split(/<item[^>]*>/i).slice(1);
    
  for (const block of blocks) {
    // End tags are not needed for splitting but might contain the end of the item/entry
    const cleanBlock = block.split(isAtom ? "</entry>" : "</item>")[0];
    
    // Extract Tag Helper
    const getTagValue = (tag: string): string => {
      const match = cleanBlock.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
      if (!match) return "";
      let val = match[1].trim();
      // Remove CDATA wrapper if present
      if (val.startsWith("<![CDATA[")) {
        val = val.replace(/^<!\[CDATA\[/, "").replace(/\]\]>$/, "").trim();
      }
      return val;
    };
    
    // Extract Title
    const rawTitle = getTagValue("title");
    const title = decodeHtmlEntities(rawTitle).replace(/<\/?[^>]+(>|$)/g, ""); // Strip any HTML tags inside title
    if (!title) continue;
    
    // Extract Link
    let url = "";
    if (isAtom) {
      // Atom link tag format: <link href="url"/> or <link rel="alternate" href="url"/>
      const linkMatch = cleanBlock.match(/<link\s+[^>]*href=["']([^"']+)["']/i);
      if (linkMatch) {
        url = linkMatch[1];
      } else {
        url = getTagValue("link");
      }
    } else {
      url = getTagValue("link");
    }
    if (!url) continue;
    
    // Normalize URL
    url = url.trim();
    
    // Extract Date
    let dateStr = getTagValue("pubDate") || getTagValue("pubdate") || getTagValue("updated") || getTagValue("published") || getTagValue("dc:date");
    let publishedAt = new Date().toISOString();
    if (dateStr) {
      const parsedDate = Date.parse(dateStr);
      if (!isNaN(parsedDate)) {
        publishedAt = new Date(parsedDate).toISOString();
      }
    }
    
    // Filter out articles older than 14 days to keep feed fresh
    const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const pubTime = new Date(publishedAt).getTime();
    if (pubTime < fourteenDaysAgo) {
      continue;
    }
    
    // Extract Description (as fallback summary)
    const description = getTagValue("description") || getTagValue("summary") || getTagValue("content") || getTagValue("content:encoded");
    // Strip HTML to get a clean text snippet
    const cleanDescription = decodeHtmlEntities(description)
      .replace(/<\/?[^>]+(>|$)/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .substring(0, 300); // Excerpt limit
      
    articles.push({
      title,
      url,
      source: sourceName,
      publishedAt,
      summary: cleanDescription,
      whyItMatters: "", // Loaded in Phase 2 via Claude summarizer
      read: false,
      bookmarked: false
    });
  }
  
  return articles;
}

// Fetch Hacker News articles using Algolia API
async function fetchHackerNews(): Promise<Partial<Article>[]> {
  try {
    const url = "https://hn.algolia.com/api/v1/search_by_date?tags=story&numericFilters=created_at_i%3E86400&query=AI";
    const res = await fetch(url);
    if (!res.ok) throw new Error("HN API request failed");
    const data = await res.json();
    
    return (data.hits || []).map((hit: any) => {
      const publishedAt = hit.created_at ? new Date(hit.created_at).toISOString() : new Date().toISOString();
      return {
        title: hit.title,
        url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
        source: "Hacker News",
        publishedAt,
        summary: `Hacker News Points: ${hit.points || 0} | Comments: ${hit.num_comments || 0}`,
        whyItMatters: "",
        read: false,
        bookmarked: false
      };
    });
  } catch (err) {
    console.error("Error fetching Hacker News:", err);
    return [];
  }
}

// Fetch general news using NewsAPI
async function fetchNewsApi(apiKey: string): Promise<Partial<Article>[]> {
  if (!apiKey) {
    console.warn("NewsAPI Key is not configured. Skipping NewsAPI fetch.");
    return [];
  }
  try {
    const query = encodeURIComponent('"artificial intelligence" OR "AI model" OR "large language model"');
    const url = `https://newsapi.org/v2/everything?q=${query}&sortBy=publishedAt&pageSize=20&apiKey=${apiKey}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`NewsAPI request failed: ${res.status}`);
    const data = await res.json();
    
    if (data.status !== "ok") {
      throw new Error(data.message || "NewsAPI error");
    }
    
    return (data.articles || []).map((article: any) => {
      return {
        title: article.title,
        url: article.url,
        source: article.source?.name || "NewsAPI",
        publishedAt: article.publishedAt ? new Date(article.publishedAt).toISOString() : new Date().toISOString(),
        summary: article.description || article.content || "",
        whyItMatters: "",
        read: false,
        bookmarked: false
      };
    });
  } catch (err) {
    console.error("Error fetching NewsAPI:", err);
    return [];
  }
}

// Main fetch engine function
export async function fetchAllSources(newsApiKey: string): Promise<{ articles: Article[], failedSourcesCount: number }> {
  let failedSourcesCount = 0;
  const allFetched: Partial<Article>[] = [];
  
  // 1. Fetch Pioneer RSS Feeds in parallel
  const pioneerPromises = PIONEER_SOURCES.map(async (src) => {
    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 8000); // 8s timeout
      
      const res = await fetch(src.url, { signal: controller.signal });
      clearTimeout(id);
      
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const xmlText = await res.text();
      const parsed = parseFeedXml(xmlText, src.name);
      
      parsed.forEach(art => {
        art.isPioneer = true;
      });
      
      return parsed;
    } catch (err) {
      console.error(`Failed to fetch pioneer feed: ${src.name} (${src.url})`, err);
      failedSourcesCount++;
      return [];
    }
  });
  
  // 2. Fetch General feeds (TechCrunch, VentureBeat, Verge, HackerNews)
  const generalRssPromises = GENERAL_SOURCES.filter(src => src.name !== "Hacker News").map(async (src) => {
    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 8000);
      
      const res = await fetch(src.url, { signal: controller.signal });
      clearTimeout(id);
      
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      const xmlText = await res.text();
      const parsed = parseFeedXml(xmlText, src.name);
      
      parsed.forEach(art => {
        art.isPioneer = false;
      });
      
      return parsed;
    } catch (err) {
      console.error(`Failed to fetch general feed: ${src.name} (${src.url})`, err);
      failedSourcesCount++;
      return [];
    }
  });
  
  const hnPromise = (async () => {
    try {
      const parsed = await fetchHackerNews();
      parsed.forEach(art => {
        art.isPioneer = false;
      });
      return parsed;
    } catch (err) {
      failedSourcesCount++;
      return [];
    }
  })();
  
  const newsApiPromise = (async () => {
    try {
      const parsed = await fetchNewsApi(newsApiKey);
      parsed.forEach(art => {
        art.isPioneer = false;
      });
      return parsed;
    } catch (err) {
      failedSourcesCount++;
      return [];
    }
  })();
  
  // Wait for all settle-able fetches
  const pioneerResults = await Promise.allSettled(pioneerPromises);
  const generalRssResults = await Promise.allSettled(generalRssPromises);
  const hnResult = await hnPromise;
  const newsApiResult = await newsApiPromise;
  
  // Collect Pioneer results
  pioneerResults.forEach(result => {
    if (result.status === "fulfilled") {
      allFetched.push(...result.value);
    }
  });
  
  // Collect General RSS results
  generalRssResults.forEach(result => {
    if (result.status === "fulfilled") {
      allFetched.push(...result.value);
    }
  });
  
  allFetched.push(...hnResult);
  allFetched.push(...newsApiResult);
  
  // Convert to full Article type (assign IDs and fetch dates)
  const fullArticles: Article[] = [];
  const fetchedAt = new Date().toISOString();
  const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
  
  for (const item of allFetched) {
    if (!item.url || !item.title) continue;
    
    // Double-check date to discard older items from all streams (including APIs)
    const pubTime = item.publishedAt ? Date.parse(item.publishedAt) : Date.now();
    if (!isNaN(pubTime) && pubTime < fourteenDaysAgo) {
      continue;
    }

    const id = await generateId(item.url);
    fullArticles.push({
      id,
      url: item.url,
      title: item.title,
      source: item.source || "Unknown",
      isPioneer: !!item.isPioneer,
      publishedAt: item.publishedAt || fetchedAt,
      fetchedAt,
      summary: item.summary || "",
      whyItMatters: item.whyItMatters || "",
      topicTags: [], // Generated by Ranker
      score: 0,      // Generated by Ranker
      read: false,
      bookmarked: false
    });
  }
  
  return {
    articles: fullArticles,
    failedSourcesCount
  };
}
