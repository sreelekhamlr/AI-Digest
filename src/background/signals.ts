// background/signals.ts
import { getArticleHistory, getSignals, setSignals, getPreferences, getArticles } from "./storage";
import { Signal, TopicTag, Article } from "../shared/types";

// Standard Gemini query for trend description
async function generateGeminiTrendDescription(
  company: string,
  tag: TopicTag,
  articleTitles: string[],
  apiKey: string
): Promise<string | null> {
  if (!apiKey || articleTitles.length === 0) return null;

  const systemPrompt = `You are a tech industry analyst. Given the following recent article titles concerning ${company} under the theme of ${tag}, write a single descriptive sentence (max 20 words) explaining the focus of these announcements. Do not mention specific article titles or numbers, just summarize the collective development direction. Example: "OpenAI has surged model announcements, focusing heavily on GPT-4 updates and multimodal releases." Plain text only.`;

  const userContent = articleTitles.map((title) => `- ${title}`).join("\n");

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

    if (!response.ok) {
      throw new Error(`Gemini API returned HTTP ${response.status}`);
    }

    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch (err) {
    console.error(`Failed to generate trend description for ${company}:${tag}`, err);
    return null;
  }
}

export async function detectTrends(): Promise<void> {
  const prefs = await getPreferences();
  if (!prefs.geminiApiKey) {
    console.warn("Gemini API Key not configured. Skipping trend detection.");
    return;
  }

  try {
    const history = await getArticleHistory();
    const articles = await getArticles(); // to map history items back to full articles
    const existingSignals = await getSignals();

    // Map articles by ID for easy lookup
    const articlesMap = new Map<string, Article>();
    articles.forEach((a) => articlesMap.set(a.id, a));

    const now = Date.now();
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    const sixtyDays = 60 * 24 * 60 * 60 * 1000;

    const current30Days = history.filter(
      (h) => now - Date.parse(h.publishedAt) <= thirtyDays
    );
    const previous30Days = history.filter((h) => {
      const diff = now - Date.parse(h.publishedAt);
      return diff > thirtyDays && diff <= sixtyDays;
    });

    // Count (company, tag) in current and previous 30 days
    const currentCounts = new Map<string, { count: number; ids: string[] }>();
    const previousCounts = new Map<string, number>();

    current30Days.forEach((h) => {
      const company = h.source;
      const tags = h.topicTags || [];
      tags.forEach((tag: string) => {
        const key = `${company}:${tag}`;
        const entry = currentCounts.get(key) || { count: 0, ids: [] };
        entry.count++;
        entry.ids.push(h.id);
        currentCounts.set(key, entry);
      });
    });

    previous30Days.forEach((h) => {
      const company = h.source;
      const tags = h.topicTags || [];
      tags.forEach((tag: string) => {
        const key = `${company}:${tag}`;
        previousCounts.set(key, (previousCounts.get(key) || 0) + 1);
      });
    });

    const newSignals: Signal[] = [];

    // Evaluate surges
    for (const [key, entry] of currentCounts.entries()) {
      const [company, tag] = key.split(":");
      const currCount = entry.count;
      const prevCount = previousCounts.get(key) || 0;

      // surge condition: currCount >= 3 and volume growth >= 50%
      const isSurge =
        currCount >= 3 &&
        (prevCount === 0 || (currCount - prevCount) / prevCount >= 0.5);

      if (isSurge) {
        // Cooldown protection: check if a signal was generated for this company:tag in the last 7 days
        const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
        const recentDuplicate = existingSignals.find(
          (s) =>
            s.relatedCompanies.includes(company) &&
            s.relatedTags.includes(tag as TopicTag) &&
            Date.parse(s.detectedAt) >= sevenDaysAgo
        );

        if (recentDuplicate) {
          console.log(`Cooldown active for trend ${company}:${tag}. Skipping.`);
          continue;
        }

        // Gather titles of supporting articles that exist in our database
        const supportingArticles: any[] = [];
        const titles: string[] = [];

        entry.ids.forEach((id) => {
          const art = articlesMap.get(id);
          if (art) {
            titles.push(art.title);
            supportingArticles.push({
              id: art.id,
              title: art.title,
              url: art.url,
              source: art.source,
              publishedAt: art.publishedAt,
            });
          }
        });

        // Skip if we don't have enough resolved article titles to summarize
        if (titles.length < 3) continue;

        console.log(`Surge detected for ${company}:${tag}. Fetching description from Gemini...`);
        const description = await generateGeminiTrendDescription(
          company,
          tag as TopicTag,
          titles,
          prefs.geminiApiKey
        );

        if (description) {
          newSignals.push({
            id: `${company}-${tag}-${now}`,
            detectedAt: new Date().toISOString(),
            timeframe: "month",
            description,
            relatedCompanies: [company],
            relatedTags: [tag as TopicTag],
            articleCount: currCount,
            supportingArticles,
          });
        }
      }
    }

    if (newSignals.length > 0) {
      let combinedSignals = [...newSignals, ...existingSignals];
      // Cap at 100 signals
      if (combinedSignals.length > 100) {
        combinedSignals = combinedSignals.slice(0, 100);
      }
      await setSignals(combinedSignals);
      console.log(`Added ${newSignals.length} new signals.`);
    }
  } catch (err) {
    console.error("Error during trend detection:", err);
  }
}
