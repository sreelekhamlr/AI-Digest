// background/index.ts
import { fetchAllSources, decodeHtmlEntities } from "./fetcher";
import { getPreferences, getArticles, setArticles, getArticleHistory, setArticleHistory, getReleases, setReleases, setPreferences } from "./storage";
import { detectTopicTags, calculateScore, deduplicateArticles } from "./ranker";
import { Article, UserPreferences } from "../shared/types";
import { summarizePioneerArticle } from "./summariser";
import { detectTrends } from "./signals";
import { getGmailAuthToken, disconnectGmail, fetchUserEmail } from "./gmail";
import { sendWeeklyDigest, compileWeeklyData, generateWeeklyHtml } from "./digest";

// Message Handler
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === "FETCH_NEWS") {
    handleFetchNews(sendResponse);
    return true;
  } else if (message.action === "TEST_BRIEFING") {
    generateDailyBriefing().then(() => {
      sendResponse({ success: true });
    }).catch((err: any) => {
      sendResponse({ success: false, error: err.message || err });
    });
    return true;
  } else if (message.action === "CONNECT_GMAIL") {
    handleConnectGmail().then((res) => {
      sendResponse(res);
    }).catch((err: any) => {
      sendResponse({ success: false, error: err.message || err });
    });
    return true;
  } else if (message.action === "DISCONNECT_GMAIL") {
    handleDisconnectGmail().then(() => {
      sendResponse({ success: true });
    }).catch((err: any) => {
      sendResponse({ success: false, error: err.message || err });
    });
    return true;
  } else if (message.action === "SEND_DIGEST_NOW") {
    sendWeeklyDigest(true).then((res) => {
      sendResponse(res);
    }).catch((err: any) => {
      sendResponse({ success: false, error: err.message || err });
    });
    return true;
  } else if (message.action === "GENERATE_PREVIEW") {
    handleGeneratePreview().then((res) => {
      sendResponse(res);
    }).catch((err: any) => {
      sendResponse({ success: false, error: err.message || err });
    });
    return true;
  }
});

async function handleFetchNews(sendResponse: (response: any) => void) {
  try {
    const prefs = await getPreferences();
    const existingArticles = await getArticles();
    
    // Filter existing articles to keep only recent ones (from the last 14 days)
    const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
    const recentExisting = existingArticles.filter(art => {
      const pubTime = Date.parse(art.publishedAt);
      return !isNaN(pubTime) && pubTime >= fourteenDaysAgo;
    });
    
    // Clean existing articles' summaries if they contain escaped html tags or tags that weren't stripped
    recentExisting.forEach(art => {
      if (art.summary && (art.summary.includes("&lt;") || art.summary.includes("<"))) {
        art.summary = decodeHtmlEntities(art.summary)
          .replace(/<\/?[^>]+(>|$)/g, " ")
          .replace(/\s+/g, " ")
          .trim();
      }
    });

    // 1. Fetch from all sources
    const { articles: fetchedArticles, failedSourcesCount } = await fetchAllSources(prefs.newsApiKey);
    
    // Create lookup map of existing articles to avoid overwriting summaries / state
    const existingMap = new Map<string, Article>();
    recentExisting.forEach(art => existingMap.set(art.id, art));
    
    const mergedList: Article[] = [];
    const newPioneerToSummarize: Article[] = [];
    
    // 2. Process fetched articles
    for (const art of fetchedArticles) {
      if (existingMap.has(art.id)) {
        // Keep existing article (with its read state, bookmarks, and Claude summary if exists)
        const existing = existingMap.get(art.id)!;
        if (!existing.topicTags || !Array.isArray(existing.topicTags)) {
          existing.topicTags = detectTopicTags(existing.title, existing.summary || "");
        }
        mergedList.push(existing);
      } else {
        // Classify new article
        art.topicTags = detectTopicTags(art.title, art.summary || "");
        
        // Skip opinion pieces if user has that option toggled on
        if (prefs.skipOpinionPieces && art.topicTags.includes("opinion")) {
          continue;
        }
        
        // Collect new pioneer articles to summarize
        if (art.isPioneer && prefs.geminiApiKey) {
          newPioneerToSummarize.push(art);
        }
        
        mergedList.push(art);
      }
    }
    
    // 2.5 Summarize new pioneer articles in parallel using Gemini
    if (newPioneerToSummarize.length > 0 && prefs.geminiApiKey) {
      const summaryPromises = newPioneerToSummarize.map(async (art) => {
        const result = await summarizePioneerArticle(art, prefs.geminiApiKey);
        if (result) {
          art.summary = result.summary;
          art.whyItMatters = result.whyItMatters;
          
          if (result.detectedRelease) {
            await upsertRelease(result.detectedRelease);
          }
        }
      });
      await Promise.allSettled(summaryPromises);
    }
    
    // Also include other stored articles that weren't in the active fetch batch
    const fetchedIds = new Set(fetchedArticles.map(a => a.id));
    recentExisting.forEach(art => {
      if (!fetchedIds.has(art.id)) {
        if (!art.topicTags || !Array.isArray(art.topicTags)) {
          art.topicTags = detectTopicTags(art.title, art.summary || "");
        }
        mergedList.push(art);
      }
    });

    // 3. Recalculate scores for all merged articles (due to recency decay)
    mergedList.forEach(art => {
      art.score = calculateScore(art, prefs);
    });
    
    // 4. Deduplicate (clustering & cross-source merging)
    let finalArticles = deduplicateArticles(mergedList);
    
    // 5. Sort by published date descending (latest on top)
    finalArticles.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
    
    // 6. Prune to maximum 500 articles
    if (finalArticles.length > 500) {
      finalArticles = finalArticles.slice(0, 500);
    }
    
    // 7. Save back to storage
    await setArticles(finalArticles);

    // 7.5. Record brand new articles in the long-term history index
    const brandNewArticles = finalArticles.filter(art => !existingMap.has(art.id));
    await updateHistory(brandNewArticles);

    // 7.6. Run background trend and signal detection engine
    await detectTrends();
    
    sendResponse({
      success: true,
      articles: finalArticles,
      failedSourcesCount
    });
  } catch (err: any) {
    console.error("Error handling news fetch request:", err);
    sendResponse({
      success: false,
      error: err.message || "Failed to fetch and process news"
    });
  }
}

// Interactive OAuth token retriever and user account connection helper
async function handleConnectGmail(): Promise<{ success: boolean; email?: string; error?: string }> {
  try {
    const token = await getGmailAuthToken(true); // interactive prompt
    const email = await fetchUserEmail(token);
    if (!email) {
      throw new Error("Could not retrieve email address from authorized profile.");
    }

    const prefs = await getPreferences();
    prefs.gmailConnected = true;
    prefs.connectedEmail = email;
    await setPreferences(prefs);

    return { success: true, email };
  } catch (err: any) {
    console.error("Gmail OAuth2 connection failure:", err);
    return { success: false, error: err.message || err };
  }
}

// Disconnect helper clearing cache and resetting sync preference state
async function handleDisconnectGmail(): Promise<void> {
  await disconnectGmail();
  const prefs = await getPreferences();
  prefs.gmailConnected = false;
  prefs.connectedEmail = "";
  await setPreferences(prefs);
}

// Compile weekly data and generate a preview HTML block inside storage
async function handleGeneratePreview(): Promise<{ success: boolean; previewHtml?: string; error?: string }> {
  try {
    const prefs = await getPreferences();
    const digestData = await compileWeeklyData();

    if (digestData.articles.length === 0 && digestData.bookmarks.length === 0 && digestData.signals.length === 0) {
      return { success: false, error: "No new activity found in the past 7 days to compile a digest." };
    }

    if (!prefs.geminiApiKey) {
      return { success: false, error: "Gemini API Key is required to compile your preview digest." };
    }

    const htmlBody = await generateWeeklyHtml(digestData, prefs.geminiApiKey);
    await chrome.storage.local.set({ previewHtml: htmlBody });

    return { success: true, previewHtml: htmlBody };
  } catch (err: any) {
    console.error("Failed to generate preview digest:", err);
    return { success: false, error: err.message || err };
  }
}

// Update lightweight article history for trends analysis
async function updateHistory(newArticles: Article[]) {
  if (newArticles.length === 0) return;

  try {
    const history = await getArticleHistory();

    // Format new records
    const newRecords = newArticles.map((art) => ({
      id: art.id,
      source: art.source,
      topicTags: art.topicTags || [],
      publishedAt: art.publishedAt,
    }));

    // Combine existing history and new records
    const combined = [...history, ...newRecords];

    // Filter out duplicates
    const seenIds = new Set<string>();
    const uniqueHistory = [];
    for (let i = combined.length - 1; i >= 0; i--) {
      const item = combined[i];
      if (!seenIds.has(item.id)) {
        seenIds.add(item.id);
        uniqueHistory.push(item);
      }
    }
    uniqueHistory.reverse();

    // Prune entries older than 90 days
    const ninetyDaysAgo = Date.now() - 90 * 24 * 60 * 60 * 1000;
    let pruned = uniqueHistory.filter((item) => {
      const pubTime = Date.parse(item.publishedAt);
      return !isNaN(pubTime) && pubTime >= ninetyDaysAgo;
    });

    // Cap at 5,000 entries
    if (pruned.length > 5000) {
      pruned = pruned.slice(pruned.length - 5000);
    }

    await setArticleHistory(pruned);
    console.log(`Updated article history log. Total entries: ${pruned.length}`);
  } catch (err) {
    console.error("Failed to update article history:", err);
  }
}

// Upsert upcoming model/product releases
async function upsertRelease(detected: { company: string; product: string; status: "announced" | "expected"; expectedDate?: string }) {
  try {
    const releases = await getReleases();
    const now = new Date().toISOString();

    const existingIndex = releases.findIndex(
      (r) =>
        r.company.toLowerCase() === detected.company.toLowerCase() &&
        r.product.toLowerCase() === detected.product.toLowerCase()
    );

    const newEntry = {
      company: detected.company,
      product: detected.product,
      status: detected.status,
      expectedDate: detected.expectedDate,
      lastUpdated: now,
    };

    if (existingIndex >= 0) {
      releases[existingIndex] = {
        ...releases[existingIndex],
        ...newEntry,
      };
    } else {
      releases.push(newEntry);
    }

    await setReleases(releases);
    console.log(`Upserted release tracker card: ${detected.company} - ${detected.product}`);
  } catch (err) {
    console.error("Failed to upsert release tracker:", err);
  }
}

// Schedule/Reschedule the daily briefing alarm
export async function scheduleBriefingAlarm() {
  const prefs = await getPreferences();
  await chrome.alarms.clear("daily-briefing");
  
  if (!prefs.briefingTime) return;
  
  // Parse briefingTime "HH:MM"
  const [hours, minutes] = prefs.briefingTime.split(":").map(Number);
  const now = new Date();
  const nextAlarm = new Date();
  nextAlarm.setHours(hours, minutes, 0, 0);
  
  if (nextAlarm.getTime() <= now.getTime()) {
    nextAlarm.setDate(nextAlarm.getDate() + 1);
  }
  
  chrome.alarms.create("daily-briefing", {
    when: nextAlarm.getTime(),
    periodInMinutes: 1440 // 24 hours
  });
  console.log(`Daily briefing alarm scheduled for ${nextAlarm.toString()}`);
}

// Generate Morning Briefing with Gemini
async function getGeminiBriefing(stories: Article[], apiKey: string): Promise<string | null> {
  if (!apiKey || stories.length === 0) return null;
  
  const systemPrompt = "You are a sharp AI analyst writing a morning briefing. Respond with plain text only. No bullet points. Max 60 words.";
  
  const storiesList = stories.map(s => `${s.title} — ${s.source}`).join("\n");
  const userContent = `Write a 2-3 sentence morning briefing based on these top AI stories from the last 24 hours. Write it like a knowledgeable colleague texted you — direct, insightful, no fluff. Highlight the most strategically significant development and any notable pattern.
  
Stories:
${storiesList}`;
  
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ parts: [{ text: userContent }] }]
      })
    });
    
    if (!response.ok) throw new Error(`Gemini morning briefing API returned HTTP ${response.status}`);
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch (err) {
    console.error("Failed to generate Gemini morning briefing:", err);
    return null;
  }
}

async function generateDailyBriefing() {
  try {
    const prefs = await getPreferences();
    const articles = await getArticles();
    
    const past24Hours = Date.now() - 24 * 60 * 60 * 1000;
    const recentArticles = articles.filter(art => {
      const pubTime = Date.parse(art.publishedAt);
      return !isNaN(pubTime) && pubTime >= past24Hours;
    });
    
    recentArticles.sort((a, b) => b.score - a.score);
    const top3 = recentArticles.slice(0, 3);
    
    if (top3.length === 0) {
      console.log("No recent articles found in the past 24 hours for daily briefing.");
      return;
    }
    
    const briefingText = await getGeminiBriefing(top3, prefs.geminiApiKey);
    const finalBody = briefingText || top3.map(t => `${t.title} (${t.source})`).join(" · ");
    
    chrome.notifications.create("morning-briefing-notification", {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: "AI Digest — Morning Briefing",
      message: finalBody.substring(0, 200), // Safety cap for notification body length
      priority: 2
    });
  } catch (err) {
    console.error("Error generating daily morning briefing:", err);
  }
}

// Alarm Trigger Listener
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "daily-briefing") {
    await generateDailyBriefing();
  } else if (alarm.name === "weekly-digest") {
    await sendWeeklyDigest(false);
  }
});

// Extension Icon Click Listener (Opens in new tab)
chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL("popup/index.html?mode=tab") });
});

// Notification Click Listener
chrome.notifications.onClicked.addListener((notificationId) => {
  if (notificationId === "morning-briefing-notification") {
    chrome.tabs.create({ url: chrome.runtime.getURL("popup/index.html?mode=tab") });
  }
});

// Storage Change Listener to automatically reschedule briefing alarm if time changes
chrome.storage.onChanged.addListener(async (changes, areaName) => {
  if (areaName === "sync" && changes.preferences) {
    const oldPrefs = changes.preferences.oldValue as UserPreferences | undefined;
    const newPrefs = changes.preferences.newValue as UserPreferences;
    
    if (!oldPrefs || oldPrefs.briefingTime !== newPrefs.briefingTime) {
      await scheduleBriefingAlarm();
    }

    if (
      !oldPrefs ||
      oldPrefs.weeklyDigestEnabled !== newPrefs.weeklyDigestEnabled ||
      oldPrefs.weeklyDigestDay !== newPrefs.weeklyDigestDay ||
      oldPrefs.weeklyDigestTime !== newPrefs.weeklyDigestTime
    ) {
      await scheduleWeeklyDigestAlarm();
    }
  }
});

// Schedule/Reschedule the weekly newsletter alarm
export async function scheduleWeeklyDigestAlarm() {
  const prefs = await getPreferences();
  await chrome.alarms.clear("weekly-digest");

  if (!prefs.weeklyDigestEnabled || !prefs.weeklyDigestDay || !prefs.weeklyDigestTime) {
    console.log("Weekly digest is disabled or missing configuration. Alarm cleared.");
    return;
  }

  const daysOfWeek = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const targetDayIndex = daysOfWeek.indexOf(prefs.weeklyDigestDay);
  if (targetDayIndex === -1) return;

  const [hours, minutes] = prefs.weeklyDigestTime.split(":").map(Number);
  const now = new Date();
  const nextAlarm = new Date();
  nextAlarm.setHours(hours, minutes, 0, 0);

  // Calculate day difference
  let daysDiff = targetDayIndex - now.getDay();
  if (daysDiff === 0) {
    if (nextAlarm.getTime() <= now.getTime()) {
      daysDiff = 7;
    }
  } else if (daysDiff < 0) {
    daysDiff += 7;
  }

  nextAlarm.setDate(nextAlarm.getDate() + daysDiff);

  chrome.alarms.create("weekly-digest", {
    when: nextAlarm.getTime(),
    periodInMinutes: 10080, // 7 days in minutes
  });
  console.log(`Weekly digest alarm scheduled for ${nextAlarm.toString()}`);
}

// Schedule on service worker startup
scheduleBriefingAlarm();
scheduleWeeklyDigestAlarm();
