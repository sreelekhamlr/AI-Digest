// background/digest.ts
import { getArticles, getBookmarks, getSignals, getPreferences, setPreferences } from "./storage";
import { getGmailAuthToken, sendEmail, fetchUserEmail } from "./gmail";
import { Article, Bookmark, Signal } from "../shared/types";
import { PIONEER_SOURCES } from "../shared/constants";

/**
 * Compiles extension intelligence from the past 7 days.
 */
export async function compileWeeklyData() {
  const articles = await getArticles();
  const bookmarks = await getBookmarks();
  const signals = await getSignals();

  const now = Date.now();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  const isWithinLastWeek = (dateStr: string) => {
    const t = Date.parse(dateStr);
    return !isNaN(t) && (now - t) <= sevenDaysMs;
  };

  // 1. Top 10 articles from the last 7 days, sorted by score descending
  const recentArticles = articles
    .filter((art) => isWithinLastWeek(art.publishedAt))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  // 2. Bookmarks saved in the last 7 days
  const recentBookmarks = bookmarks.filter((b) => isWithinLastWeek(b.savedAt));

  // 3. Signals detected in the last 7 days
  const recentSignals = signals.filter((s) => isWithinLastWeek(s.detectedAt));

  return {
    articles: recentArticles,
    bookmarks: recentBookmarks,
    signals: recentSignals,
  };
}

/**
 * Calls Claude to compile weekly data into a beautifully styled HTML email template.
 */
export async function generateWeeklyHtml(data: any, apiKey: string): Promise<string> {
  if (!apiKey) {
    throw new Error("Gemini API Key is not configured.");
  }

  // Create mappings of pioneer colors
  const brandColors = PIONEER_SOURCES.reduce((acc, src) => {
    acc[src.name] = src.color;
    return acc;
  }, {} as Record<string, string>);

  const systemPrompt = `You are a high-end designer and email developer.
Generate a premium, mobile-responsive HTML newsletter email for a weekly AI news digest.
CRITICAL RULES:
1. Return ONLY valid, raw HTML starting with <html> or <!DOCTYPE html> and ending with </html>.
2. Do NOT wrap your output in markdown code blocks (e.g. do NOT use \`\`\`html or \`\`\`).
3. Use inline CSS styles for ALL elements for maximum email client compatibility (no <style> tags).
4. Colors: Use a sleek, clean, modern theme.
   - Body Background: #f1f5f9
   - Container Background: #ffffff
   - Text: #0f172a
   - Accent / Indigo: #4f46e5
   - Borders: #e2e8f0
   - Accent background (Why it Matters): #eef2ff
5. Brand colors for badges are provided in the data. Use them for source badges.
6. The layout must look extremely polished, structured, and easy to read.`;

  const userContent = `Generate a weekly HTML digest email containing:
- Top Articles (up to 10): Include title, link, source, and published date. For pioneer articles, include the summary and the "Why it matters" callout inside a highlighted inline container.
- Trending Signals (if any): Describe the trend, related tags, and the count of supporting stories.
- Weekly Bookmarks (if any): Display titles, source, and custom tags.

Here is the data:
- Date Range: Last 7 days (ending today)
- Brand Colors: ${JSON.stringify(brandColors)}
- Top Articles:
${data.articles.map((a: Article) => `
  * Title: ${a.title}
    URL: ${a.url}
    Source: ${a.source} (isPioneer: ${a.isPioneer})
    Date: ${a.publishedAt}
    Summary: ${a.summary || ""}
    Why It Matters: ${a.whyItMatters || ""}
`).join("\n")}

- Trending Signals:
${data.signals.map((s: Signal) => `
  * Description: ${s.description}
    Timeframe: ${s.timeframe}
    Article Count: ${s.articleCount}
    Tags: ${s.relatedTags.join(", ")}
`).join("\n")}

- Weekly Bookmarks:
${data.bookmarks.map((b: Bookmark) => `
  * Title: ${b.title}
    URL: ${b.url}
    Source: ${b.source}
    Tags: ${b.tags.join(", ")}
`).join("\n")}

Please build a gorgeous, responsive, premium newsletter email.`;

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ parts: [{ text: userContent }] }]
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini digest compiler API returned HTTP ${response.status}: ${errText}`);
  }

  const resData = await response.json();
  let html = resData.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

  // Strip markdown codeblock backticks if Gemini ignored the system prompt constraint
  if (html.includes("```")) {
    html = html
      .replace(/^```html\s*/i, "")
      .replace(/^```\s*/, "")
      .replace(/```$/, "")
      .trim();
  }

  return html;
}

/**
 * Compiles and sends the weekly email digest.
 * @param manual True if triggered manually by user, false if from weekly alarm scheduler.
 */
export async function sendWeeklyDigest(manual: boolean = false): Promise<{ success: boolean; email?: string; error?: string }> {
  try {
    const prefs = await getPreferences();

    if (!manual && !prefs.weeklyDigestEnabled) {
      console.log("Weekly digest is disabled in preferences. Skipping alarm trigger.");
      return { success: false, error: "Digest disabled in settings" };
    }

    // 1. Get OAuth Token
    const token = await getGmailAuthToken(manual); // interactive if manual, non-interactive if alarm
    if (!token) {
      throw new Error("Unable to retrieve Google OAuth access token.");
    }

    // 2. Fetch/update connected email if missing
    let targetEmail = prefs.connectedEmail;
    if (!targetEmail) {
      targetEmail = await fetchUserEmail(token);
      if (targetEmail) {
        prefs.connectedEmail = targetEmail;
        prefs.gmailConnected = true;
        await setPreferences(prefs);
      } else {
        throw new Error("Unable to retrieve account email profile.");
      }
    }

    // 3. Compile data
    const digestData = await compileWeeklyData();
    if (digestData.articles.length === 0 && digestData.bookmarks.length === 0 && digestData.signals.length === 0) {
      console.log("No new articles, bookmarks, or signals in the last 7 days. Sending skipped.");
      return { success: false, error: "No new activity found in the past 7 days." };
    }

    // 4. Generate HTML layout via Gemini
    const htmlBody = await generateWeeklyHtml(digestData, prefs.geminiApiKey);

    // 5. Send email to user themselves
    const subject = `AI Digest: Weekly Briefing (${new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" })})`;
    await sendEmail(token, targetEmail, subject, htmlBody);

    // 6. Success: Clear failed cached logs
    await chrome.storage.local.remove("failedDigestHtml");

    // 7. System notification
    chrome.notifications.create("weekly-digest-success-notification", {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: "AI Digest — Weekly Email Sent",
      message: `Your weekly AI digest has been successfully emailed to ${targetEmail}!`,
      priority: 1,
    });

    return { success: true, email: targetEmail };
  } catch (err: any) {
    console.error("Failed to compile or dispatch weekly email digest:", err);

    // Fallback: If we have generated HTML or can generate it, save to cache
    try {
      const prefs = await getPreferences();
      if (prefs.geminiApiKey) {
        const digestData = await compileWeeklyData();
        const htmlBody = await generateWeeklyHtml(digestData, prefs.geminiApiKey);
        await chrome.storage.local.set({ failedDigestHtml: htmlBody });
      }
    } catch (fallbackErr) {
      console.error("Failed to save fallback HTML layout:", fallbackErr);
    }

    // System warning notification
    chrome.notifications.create("weekly-digest-fail-notification", {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon128.png"),
      title: "AI Digest — Email Delivery Failed",
      message: `Could not send weekly digest: ${err.message || err}. Previews are saved in Options settings.`,
      priority: 2,
    });

    return { success: false, error: err.message || err };
  }
}
