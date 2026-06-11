// shared/constants.ts
import { UserPreferences } from "./types";

export interface PioneerSource {
  name: string;
  url: string;
  tier: 1 | 2;
  color: string; // Tailwind class name or hex code for custom styling
}

export interface GeneralSource {
  name: string;
  url: string;
}

export const PIONEER_SOURCES: PioneerSource[] = [
  { name: "OpenAI", url: "https://openai.com/blog/rss.xml", tier: 1, color: "#000000" },
  { name: "Anthropic", url: "https://raw.githubusercontent.com/0xSMW/rss-feeds/main/feeds/feed_anthropic_news.xml", tier: 1, color: "#cc9966" },
  { name: "Google DeepMind", url: "https://blog.google/technology/ai/rss/", tier: 1, color: "#4285F4" },
  { name: "Meta AI", url: "https://research.facebook.com/feed", tier: 1, color: "#0668E1" },
  { name: "Microsoft AI", url: "https://www.microsoft.com/en-us/research/blog/feed/", tier: 1, color: "#00A4EF" },
  { name: "xAI", url: "https://raw.githubusercontent.com/0xSMW/rss-feeds/main/feeds/feed_xai_news.xml", tier: 1, color: "#1A1A1A" },
  { name: "Mistral", url: "https://raw.githubusercontent.com/0xSMW/rss-feeds/main/feeds/feed_mistral_news.xml", tier: 1, color: "#F15A24" },
  { name: "Cohere", url: "https://cohere.com/blog/rss", tier: 2, color: "#3A2E2B" },
  { name: "HuggingFace", url: "https://huggingface.co/blog/feed.xml", tier: 2, color: "#FFD21E" },
];

export const GENERAL_SOURCES: GeneralSource[] = [
  { name: "TechCrunch AI", url: "https://techcrunch.com/category/artificial-intelligence/feed/" },
  { name: "VentureBeat AI", url: "https://venturebeat.com/category/ai/feed/" },
  { name: "The Verge AI", url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml" },
  { name: "Hacker News", url: "https://hn.algolia.com/api/v1/search_by_date?tags=story&numericFilters=created_at_i%3E86400&query=AI" },
];

export const DEFAULT_PREFERENCES: UserPreferences = {
  geminiApiKey: "",
  newsApiKey: "",
  focusWeights: {
    model: 1.5,
    product: 1.3,
    regulation: 0.8,
    funding: 0.5,
    research: 1.0,
    opinion: 0.3,
  },
  briefingTime: "09:00",
  weeklyDigestEnabled: true,
  weeklyDigestDay: "Monday",
  weeklyDigestTime: "08:00",
  gmailConnected: false,
  connectedEmail: "",
  skipOpinionPieces: true,
  darkMode: "system",
};
