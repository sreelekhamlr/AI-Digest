// shared/types.ts

export type TopicTag = "model" | "product" | "regulation" | "funding" | "research" | "opinion";

export interface Article {
  id: string;                  // SHA256 hash of URL
  url: string;
  title: string;
  source: string;              // e.g. "OpenAI", "TechCrunch"
  isPioneer: boolean;
  publishedAt: string;         // ISO 8601
  fetchedAt: string;           // ISO 8601
  summary?: string;            // Claude-generated (pioneer only)
  whyItMatters?: string;       // Claude-generated one-liner (pioneer only)
  topicTags: TopicTag[];       // e.g. ["model", "product"]
  score: number;               // computed ranking score
  read: boolean;
  bookmarked: boolean;
  relatedSources?: { source: string; url: string; title: string }[];
}

export interface Signal {
  id: string;
  detectedAt: string;
  timeframe: "week" | "month";
  description: string;         // e.g. "Agent announcements from Google up 3× vs last month"
  relatedCompanies: string[];
  relatedTags: TopicTag[];
  articleCount: number;
  supportingArticles?: { id: string; title: string; url: string; source: string; publishedAt: string }[];
}

export interface ReleaseEntry {
  company: string;
  product: string;
  status: "announced" | "expected" | "released";
  expectedDate?: string;       // e.g. "Q3 2025"
  sourceUrl?: string;
  lastUpdated: string;
}

export interface Bookmark {
  articleId: string;
  savedAt: string;
  tags: string[];              // user-defined tags
  note?: string;               // optional user note
  summary: string;             // snapshot of summary at time of bookmarking
  whyItMatters?: string;       // snapshot at time of bookmarking
  title: string;
  url: string;
  source: string;
  publishedAt: string;
  isPioneer: boolean;
}

export interface UserPreferences {
  geminiApiKey: string;
  newsApiKey: string;
  focusWeights: {
    model: number;             // default: 1.5
    product: number;           // default: 1.3
    regulation: number;        // default: 0.8
    funding: number;           // default: 0.5
    research: number;          // default: 1.0
    opinion: number;           // default: 0.3
  };
  briefingTime: string;        // "09:00" — daily notification time
  weeklyDigestEnabled: boolean;
  weeklyDigestDay: string;     // "Monday"
  weeklyDigestTime: string;    // "08:00" — weekly newsletter time
  gmailConnected: boolean;
  connectedEmail: string;      // authorized Gmail account
  skipOpinionPieces: boolean;
  darkMode: "system" | "light" | "dark";
}
