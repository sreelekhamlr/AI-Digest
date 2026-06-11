# PRD: AI Digest Chrome Extension

## Overview

A personal Chrome extension that delivers a real-time, AI-powered digest of global AI news. Prioritises announcements from leading AI companies (OpenAI, Anthropic, Google, Meta, Microsoft, Perplexity, xAI, Mistral, Cohere, HuggingFace), with a focus on model releases and product launches. Powered by the Claude API for summarisation, contextual framing, and signal detection.

**Primary user:** Solo/personal use — no multi-user auth required.  
**Primary goal:** Stay ahead of the AI landscape for competitive and professional intelligence.  
**Core focus:** Models and products > funding > opinion.

---

## Technical Stack

- **Extension:** Chrome Manifest V3
- **Frontend:** React + Vite (via `vite-plugin-web-extension`)
- **Styling:** Tailwind CSS
- **AI:** Anthropic Claude API (`claude-sonnet-4-20250514`)
- **Storage:** `chrome.storage.local` (articles, summaries, signals, bookmarks), `chrome.storage.sync` (user preferences)
- **Email:** Gmail API via OAuth2 (no backend server required)
- **RSS parsing:** Native `DOMParser` in service worker
- **News API:** NewsAPI.org (free tier) for general AI news

---

## Project File Structure

```
ai-digest/
├── manifest.json
├── vite.config.ts
├── package.json
├── src/
│   ├── background/
│   │   ├── index.ts              ← service worker entry
│   │   ├── fetcher.ts            ← RSS + API fetching
│   │   ├── ranker.ts             ← scoring and ranking engine
│   │   ├── summariser.ts         ← Claude API calls
│   │   ├── signals.ts            ← trend/signal detection
│   │   └── storage.ts            ← chrome.storage helpers
│   ├── popup/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   └── components/
│   │       ├── ArticleCard.tsx
│   │       ├── PioneerCard.tsx
│   │       ├── SignalsPanel.tsx
│   │       ├── BookmarksList.tsx
│   │       ├── ReleaseTracker.tsx
│   │       └── Header.tsx
│   ├── options/
│   │   ├── index.html
│   │   ├── main.tsx
│   │   └── Options.tsx
│   └── shared/
│       ├── types.ts
│       └── constants.ts
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## Data Models

```typescript
// shared/types.ts

interface Article {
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
}

type TopicTag = "model" | "product" | "regulation" | "funding" | "research" | "opinion";

interface Signal {
  id: string;
  detectedAt: string;
  timeframe: "week" | "month";
  description: string;         // e.g. "Agent announcements from Google up 3× vs last month"
  relatedCompanies: string[];
  relatedTags: TopicTag[];
  articleCount: number;
}

interface ReleaseEntry {
  company: string;
  product: string;
  status: "announced" | "expected" | "released";
  expectedDate?: string;       // e.g. "Q3 2025"
  sourceUrl?: string;
  lastUpdated: string;
}

interface Bookmark {
  articleId: string;
  savedAt: string;
  tags: string[];              // user-defined tags
  note?: string;               // optional user note
  summary: string;             // snapshot of summary at time of bookmarking
  whyItMatters?: string;       // snapshot at time of bookmarking
}

interface UserPreferences {
  claudeApiKey: string;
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
  gmailConnected: boolean;
  skipOpinionPieces: boolean;
  darkMode: "system" | "light" | "dark";
}
```

---

## Ranking Score Formula

```
score = recencyScore + pioneerBoost + topicScore + credibilityScore

recencyScore   = max(0, 100 - hoursOld * 2)        // decays to 0 after 50 hours
pioneerBoost   = isPioneer ? 100 : 0
topicScore     = sum(focusWeights[tag] * 20) for each topicTag
credibilityScore = tierScore[sourceTier]            // Tier 1: 30, Tier 2: 15, Tier 3: 5

// Pioneer sources always appear in a dedicated section above general feed
// General feed sorted by score descending
// Funding articles capped at score 40 regardless of formula
```

---

## Source Registry (`constants.ts`)

### Pioneer Sources (High Priority)

| Company | RSS / URL | Tier |
|---|---|---|
| OpenAI | `https://openai.com/blog/rss.xml` | 1 |
| Anthropic | `https://www.anthropic.com/rss.xml` | 1 |
| Google DeepMind | `https://blog.google/technology/ai/rss/` | 1 |
| Meta AI | `https://ai.meta.com/blog/rss/` | 1 |
| Microsoft AI | `https://blogs.microsoft.com/ai/feed/` | 1 |
| Perplexity | `https://blog.perplexity.ai/rss` | 1 |
| xAI | `https://x.ai/blog/rss.xml` | 1 |
| Mistral | `https://mistral.ai/news/rss` | 1 |
| Cohere | `https://cohere.com/blog/rss` | 2 |
| HuggingFace | `https://huggingface.co/blog/feed.xml` | 2 |

### General AI News Sources

| Source | Feed / API |
|---|---|
| TechCrunch AI | `https://techcrunch.com/category/artificial-intelligence/feed/` |
| VentureBeat AI | `https://venturebeat.com/ai/feed/` |
| The Verge AI | `https://www.theverge.com/ai-artificial-intelligence/rss/index.xml` |
| Hacker News | HN Algolia API filtered to `AI` tag |
| NewsAPI | `q=artificial+intelligence&sortBy=publishedAt` (general catch-all) |

---

---

# Phase 1: Core Extension

**Goal:** A working popup that fetches, ranks, and displays AI news on click.  
**Deliverable:** Installable extension with a live feed.

---

## manifest.json

```json
{
  "manifest_version": 3,
  "name": "AI Digest",
  "version": "1.0.0",
  "description": "Real-time AI news digest, prioritising model and product announcements.",
  "permissions": [
    "storage",
    "alarms",
    "notifications",
    "identity"
  ],
  "host_permissions": [
    "https://*/*"
  ],
  "background": {
    "service_worker": "src/background/index.ts",
    "type": "module"
  },
  "action": {
    "default_popup": "src/popup/index.html",
    "default_icon": {
      "16": "icons/icon16.png",
      "48": "icons/icon48.png",
      "128": "icons/icon128.png"
    },
    "default_badge_text": ""
  },
  "options_page": "src/options/index.html"
}
```

---

## Phase 1 — Feature: RSS Fetcher (`fetcher.ts`)

**Behaviour:**
- On popup open, the popup sends a `FETCH_NEWS` message to the service worker via `chrome.runtime.sendMessage`.
- The service worker fetches all pioneer RSS feeds in parallel using `Promise.allSettled`.
- Each feed is parsed with `DOMParser` (available in MV3 service workers via `new self.DOMParser()`).
- Extracts per item: `title`, `link`, `pubDate`, `description` (used as fallback summary).
- Fetches general news from NewsAPI with query: `q="artificial intelligence" OR "AI model" OR "large language model"&sortBy=publishedAt&pageSize=20`.
- Each article is assigned an `id` = `SHA256(url)` (use `crypto.subtle.digest`).
- New articles (not already in storage) are passed to the ranker.
- Results are stored in `chrome.storage.local` under key `articles`, keeping a maximum of 500 articles. Oldest by `fetchedAt` are pruned first.
- Returns articles to popup via `sendResponse`.

**Caching rule:** If the same article `id` already exists in storage, skip fetching/summarising it again. Summaries are immutable once generated.

**Error handling:** If a feed fails, log the error and continue. Never block the popup render on a single failed source. Show a small "X sources unavailable" notice in the popup footer.

---

## Phase 1 — Feature: Ranking Engine (`ranker.ts`)

Implement the score formula from the Data Models section above.

**Topic tag detection** (simple keyword matching on title + description):
- `model`: keywords — "model", "GPT", "Claude", "Gemini", "Llama", "weights", "parameters", "benchmark", "release", "launch"
- `product`: keywords — "app", "product", "feature", "update", "API", "plugin", "integration", "launched", "available"
- `funding`: keywords — "raises", "funding", "valuation", "Series", "seed", "investment", "$"
- `regulation`: keywords — "regulation", "law", "policy", "EU AI Act", "Congress", "ban", "compliance"
- `opinion`: keywords — "opinion", "essay", "why I think", "my take", "editorial"

**Deduplication:** After scoring, cluster articles within 6 hours that share ≥3 significant words in the title. Keep only the highest-scoring article from each cluster; discard the rest.

---

## Phase 1 — Feature: Popup UI

**Layout (380px wide, max 600px tall, scrollable):**

```
┌─────────────────────────────────┐
│  🔴 AI Digest          ⚙ ↻     │  ← Header: name, settings icon, refresh icon
├─────────────────────────────────┤
│  PIONEER NEWS                   │  ← Section label
│  ┌─────────────────────────┐    │
│  │ [Anthropic]  2h ago     │    │  ← PioneerCard
│  │ Claude 4 now available  │    │
│  │ Summary: ...            │    │
│  │ Why it matters: ...     │    │
│  │ 🏷 model  product  [🔖] │    │
│  └─────────────────────────┘    │
│  ... more pioneer cards ...     │
├─────────────────────────────────┤
│  AI NEWS                        │  ← Section label
│  • Title — Source · 3h ago  [🔖]│  ← ArticleCard (compact)
│  • Title — Source · 5h ago  [🔖]│
│  ...                            │
└─────────────────────────────────┘
```

**PioneerCard component:**
- Company logo/name badge (coloured by company — e.g. green for Anthropic, black for OpenAI)
- Title (clickable — opens article URL in new tab)
- Claude summary (2-3 sentences)
- "Why it matters:" line in italics, muted colour
- Topic tags as small pills
- Bookmark icon (toggle)
- Time ago (e.g. "2h ago")

**ArticleCard component (general news):**
- Single line: `• [Title] — [Source] · [time ago]  🔖`
- Click title opens URL
- Bookmark icon on right

**Header:**
- Extension name + pulsing red dot (indicates live)
- Settings gear icon → opens options page
- Refresh icon → triggers manual fetch, shows spinner

**Loading state:** Show skeleton cards (grey placeholder rectangles, pulsing animation) while fetching. Never show a blank popup.

**Empty state:** If no articles loaded yet, show "Fetching your AI digest..." with a spinner.

**Footer:** Small muted text — "Updated just now" or "Updated 3m ago". If any sources failed: "2 sources unavailable".

---

## Phase 1 — Feature: Settings Page (`Options.tsx`)

Fields:
- **Claude API Key** — password input, saved to `chrome.storage.sync`. Show a "Test key" button that makes a minimal API call to verify.
- **NewsAPI Key** — text input (free at newsapi.org).
- **Skip opinion pieces** — toggle (default: on).
- **Dark mode** — select: System / Light / Dark.

Save button at bottom. Show success toast on save.

---

---

# Phase 2: Intel Layer

**Goal:** Add Claude-powered summaries, "why it matters" context, and the daily 9am briefing notification.  
**Prerequisite:** Phase 1 complete and Claude API key configured.

---

## Phase 2 — Feature: Claude Summariser (`summariser.ts`)

**When:** Called once per new pioneer article, during the fetch cycle. Never called twice for the same article (check storage first).

**Prompt template:**

```
You are an AI industry analyst. Given the following article from {company}, write:
1. A 2-3 sentence factual summary of what was announced.
2. A single sentence (max 15 words) explaining why this matters specifically for AI model and product development.

Focus: the user cares most about model capabilities, product launches, and competitive positioning. De-emphasise funding amounts and company valuations.

Article title: {title}
Article excerpt: {excerpt}

Respond in JSON only:
{
  "summary": "...",
  "whyItMatters": "..."
}
```

**Model:** `claude-haiku-4-5-20251001` (fast, cheap — ideal for high-volume summarisation).  
**Max tokens:** 200.  
**Error handling:** If Claude call fails, fall back to using the RSS `<description>` field as the summary, and omit `whyItMatters`. Do not block article display.

**Cost note:** At ~$0.001 per pioneer article summary, personal use (~20 new pioneer articles/day) costs approximately $0.60/month.

---

## Phase 2 — Feature: Daily 9am Briefing Notification

**Setup:** On extension install, register a `chrome.alarms` alarm named `daily-briefing` that fires daily at the user's configured `briefingTime` (default: 09:00 local time).

**On alarm fire:**
1. Retrieve articles from the last 24 hours from storage.
2. Select top 3 by score.
3. Call Claude with the following prompt:

```
You are a sharp AI analyst. Write a 2-3 sentence morning briefing based on these top AI stories from the last 24 hours. 
Write it like a knowledgeable colleague texted you — direct, insightful, no fluff. 
Highlight the most strategically significant development and any notable pattern.

Stories:
{story1_title} — {story1_source}
{story2_title} — {story2_source}
{story3_title} — {story3_source}

Respond with plain text only. No bullet points. Max 60 words.
```

4. Show a Chrome notification:
   - Title: "AI Digest — Morning Briefing"
   - Body: Claude's composed text
   - Click → opens extension popup

**Fallback:** If Claude call fails, show a notification with just the top 3 headlines separated by " · ".

---

## Phase 2 — Feature: Noise Reduction

Additions to the ranking/filtering pipeline:

1. **Opinion filter:** If `skipOpinionPieces` is enabled in preferences, exclude any article tagged `opinion` from the feed entirely.
2. **Dedup by story:** Already implemented in Phase 1. In Phase 2, add cross-source dedup: if two articles from different sources share 4+ significant title words within 12 hours, merge them into one card showing "As reported by 3 sources" with links to all versions.
3. **Source credibility floor:** Articles from domains with no established track record (new domains < 1 year old, or not in the curated source list) are assigned Tier 3 score and shown below all Tier 1/2 content.

---

---

# Phase 3: Memory Layer

**Goal:** Persistent article history for signal detection, smart bookmarks with tagging, and focus preference weighting.  
**Prerequisite:** Phase 2 complete.

---

## Phase 3 — Feature: Story Persistence

**Storage schema in `chrome.storage.local`:**

```
articles           → Article[]          (max 500, FIFO pruning)
signals            → Signal[]           (max 100)
releaseTracker     → ReleaseEntry[]
bookmarks          → Bookmark[]
articleHistory     → ArticleHistoryEntry[]   (lightweight — id, source, tags, date only — max 5000)
```

`articleHistory` is a separate lightweight index kept for signal trend calculations. It retains 90 days of metadata without storing full content, keeping storage usage under 2MB.

---

## Phase 3 — Feature: Smart Bookmarks

**Bookmark action (in PioneerCard and ArticleCard):**
- Clicking the bookmark icon saves the article to `bookmarks` in storage.
- For pioneer articles, the bookmark includes a snapshot of `summary` and `whyItMatters` as they existed at save time.
- For general articles, bookmark saves title + URL + source + date.

**Bookmark tag UI:**
- After bookmarking, show a small inline tag input: "Add tag (e.g. agents, regulation)".
- Suggested tags based on the article's `topicTags`.
- Tags saved to `bookmark.tags[]`.

**Bookmarks view:**
- Accessible via a tab/icon in the popup header.
- Shows bookmarks grouped by tag.
- Each bookmark shows: title, source, date saved, summary snapshot (if pioneer), tags.
- Delete bookmark option.
- Search bar to filter bookmarks by keyword.

---

## Phase 3 — Feature: Signals Panel (`signals.ts` + `SignalsPanel.tsx`)

**Detection logic (runs after each fetch cycle):**

1. Pull `articleHistory` for the past 60 days.
2. Group by `(company, topicTag)` pairs, bucketed into 30-day windows (current month vs previous month).
3. For each pair where the current month count ≥ 3 AND differs from previous month by ≥ 50%, generate a signal description using Claude:

```
Given this data, write a single sentence (max 20 words) describing the trend for an AI analyst.
Company: {company}
Topic: {topicTag}
Last month: {prevCount} articles
This month: {currCount} articles
```

4. Deduplicate signals — don't regenerate the same `(company, topicTag)` signal within 7 days.
5. Store new signals to `chrome.storage.local`.

**Signals UI panel:**
- Collapsible section in popup, below pioneer news, above general news.
- Label: "SIGNALS — THIS MONTH"
- Each signal shown as a single line with a trend arrow (↑ ↓ →) and company badge.
- Tap a signal to see the underlying articles.

---

## Phase 3 — Feature: Release Tracker (`ReleaseTracker.tsx`)

A pinned collapsible section at the top of the popup (above pioneer news).

**Label:** "UPCOMING RELEASES"

**Content:** A short list of known upcoming model/product releases. Example entries:
- `GPT-5 — OpenAI — Expected Q3 2025`
- `Gemini Ultra 2 — Google — Announced, no date`

**Population:** Seeded with known releases at extension install. Updated automatically when Claude detects a release-related announcement in a pioneer article (added to summariser prompt: "If this article mentions an upcoming release with a date or timeline, extract: company, product name, expected date. Return null if not applicable.").

**Display:** Compact horizontal scroll or vertical list. Each entry shows company badge, product name, status pill (announced / expected / released). Click opens source article if available.

---

## Phase 3 — Feature: Focus Preferences & Implicit Learning

**In settings page — add section "Your Focus":**
- Sliders for each `TopicTag` weight (model, product, research, regulation, funding, opinion).
- Default values as specified in `UserPreferences`.
- Reset to defaults button.

**Implicit learning:**
- Each time the user clicks an article (opens URL) or bookmarks it, increment that article's `topicTags` weights by +0.05 each (capped at 2.0).
- Weights are persisted in `chrome.storage.sync` under `focusWeights`.
- This happens silently — no UI indication needed.

---

---

# Phase 4: Delivery Layer

**Goal:** Weekly email digest via Gmail API and a weekly signal report embedded in the digest.  
**Prerequisite:** Phase 3 complete.

---

## Phase 4 — Feature: Weekly Email Digest

**OAuth setup:**
- Add `https://www.googleapis.com/auth/gmail.send` to `oauth2.scopes` in manifest.
- Add Gmail client ID to manifest `oauth2` block (user must create a Google Cloud project and add credentials — document this in README).
- Use `chrome.identity.getAuthToken` to retrieve OAuth token.

**Trigger:**
- `chrome.alarms` alarm named `weekly-digest` fires on the configured day (default: Monday) at 08:00.
- Can also be manually triggered from settings page via "Send digest now" button.

**Digest composition (Claude prompt):**

```
You are an AI industry analyst writing a weekly digest email for a professional who tracks AI for competitive intelligence.
Their focus: model releases and product launches.

This week's top stories (by score):
{top_10_articles_with_summaries}

Their bookmarks this week:
{bookmarked_articles_with_tags}

Signals detected this month:
{signals_list}

Write a well-structured weekly digest email with:
1. A 2-3 sentence executive summary of the week
2. Top 5 stories (title, 1-sentence summary, why it matters)
3. "This week's signals" section referencing the detected trends
4. "Your bookmarks this week" — brief note on what they saved and any pattern
5. A closing one-liner on what to watch next week

Format as clean HTML email (inline styles only, no external CSS). Keep it scannable.
```

**Sending:**
- Compose email via Gmail API `users.messages.send`.
- To: authenticated user's own Gmail address (retrieved via `oauth2.getProfileInfo`).
- Subject: `AI Digest — Week of {Monday's date}`
- Body: Claude's HTML output.

**Error handling:** If send fails, store the digest HTML in `chrome.storage.local` and surface a "Your digest is ready — view it" button in the popup footer.

---

## Phase 4 — Feature: Digest Preview in Popup

- In settings page, add a "Preview this week's digest" button.
- Opens a new tab with the full digest rendered as HTML (stored in `chrome.storage.local`).
- Allows review before emailing.

---

---

# Non-Functional Requirements

## Performance
- Popup must display cached content within 200ms of opening (no network wait on render).
- Background fetch completes within 10 seconds for all sources combined.
- Claude API calls are non-blocking — pioneer cards render immediately with available data, summaries populate as they arrive.

## Privacy
- The Claude API key and Gmail OAuth token are stored only in `chrome.storage.sync` (encrypted by Chrome, synced across user's own devices).
- No analytics, no telemetry, no data sent anywhere except Anthropic API and Gmail API.
- Article data never leaves the user's browser except for the text sent to Claude for summarisation.

## Storage limits
- `chrome.storage.local` limit: 10MB. Target usage < 3MB.
- Prune `articles` to 500 max. Prune `articleHistory` to 5000 max (90 days).
- `chrome.storage.sync` limit: 100KB. Store only `UserPreferences` here.

## Resilience
- Extension must remain functional if Claude API key is missing or invalid — show articles without summaries, show a settings prompt banner.
- Extension must remain functional if any news source is unreachable.
- All `chrome.storage` reads wrapped in try/catch with sensible defaults.

---

# Build Order Recommendation

| Phase | Est. effort | Unlocks |
|---|---|---|
| Phase 1 | 1-2 days | Working extension with live ranked feed |
| Phase 2 | 2-3 days | AI summaries, morning briefing, noise reduction |
| Phase 3 | 3-4 days | Signals, bookmarks, release tracker, learning |
| Phase 4 | 1-2 days | Weekly email digest |

**Start with Phase 1 entirely before touching Phase 2.** Each phase is independently deployable. Test by loading the unpacked extension in `chrome://extensions` with Developer Mode enabled.

---

# README Notes for Developer

- Run `npm run dev` to build in watch mode. Load `dist/` as unpacked extension.
- Claude API key: obtain at `console.anthropic.com`.
- NewsAPI key: obtain at `newsapi.org` (free tier: 100 requests/day — sufficient for personal use).
- Gmail OAuth: create a project at `console.cloud.google.com`, enable Gmail API, create OAuth2 credentials (Chrome Extension type), add the client ID to `manifest.json`.
- The extension never requires a backend server. All logic runs in the browser.
