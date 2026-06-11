# Tasks: AI Digest Chrome Extension

This file tracks the atomic implementation tasks for the AI Digest Chrome Extension. It is organized into 4 logical phases, with explicit dependencies mapped at the task and phase levels.

---

## Phase 1: Core Extension
**Goal**: A functional, unpacked Chrome extension that fetches, scores, ranks, and displays AI news from Pioneer and general RSS sources in a popup window with basic settings.
**Prerequisite**: None

### 1.1 Project Setup & Scaffolding
- [x] Initialize project package.json with dependencies (`react`, `react-dom`, `vite`, `vite-plugin-web-extension`, `typescript`, `tailwindcss`, `postcss`, `autoprefixer`).
- [x] Configure `tsconfig.json` for React/TypeScript extension environment.
- [x] Configure `vite.config.ts` using `vite-plugin-web-extension` to target Manifest V3 and package background, popup, and options scripts.
- [x] Create folder structure:
  - `src/background/`
  - `src/popup/`
  - `src/options/`
  - `src/shared/`
  - `icons/`
- [x] Add manifest.json (Manifest V3) with required settings:
  - Permissions: `storage`, `alarms`, `notifications`, `identity`
  - Host Permissions: `https://*/*`
  - Background Service Worker: `src/background/index.ts`
  - Popup Action: `src/popup/index.html`
  - Options Page: `src/options/index.html`
- [x] Place placeholder icon files in `icons/` (`icon16.png`, `icon48.png`, `icon128.png`).

### 1.2 Data Models & Source Registry
- [x] Create `src/shared/types.ts` containing the core data models (`Article`, `TopicTag`, `Signal`, `ReleaseEntry`, `Bookmark`, `UserPreferences`).
- [x] Create `src/shared/constants.ts` with:
  - Pioneer sources registry (OpenAI, Anthropic, DeepMind, Meta, Microsoft, Perplexity, xAI, Mistral, Cohere, HuggingFace) including RSS feeds, tiers, and brand colors.
  - General AI sources registry (TechCrunch, VentureBeat, The Verge, Hacker News API, NewsAPI parameters).
  - Default user preferences (weights, dark mode, time defaults).

### 1.3 Storage Helpers (`storage.ts`)
- [x] Create `src/background/storage.ts` with helper functions for `chrome.storage.local` (articles, signals, bookmarks, releases) and `chrome.storage.sync` (user preferences).
- [x] Implement typed getters and setters for all data models.
- [x] Implement extension installation logic (`chrome.runtime.onInstalled`) to populate initial default user preferences in storage.

### 1.4 News & RSS Fetcher (`fetcher.ts`)
- [x] Create `src/background/fetcher.ts` to manage parallel fetches of RSS feeds.
- [x] Implement `FETCH_NEWS` service worker message listener.
- [x] Implement XML parsing of feeds using `self.DOMParser()` to extract `title`, `link`, `pubDate`, and description.
- [x] Implement NewsAPI fetch utility targeting general AI keywords.
- [x] Implement URL-to-ID SHA-256 hash generator using Web Cryptography API (`crypto.subtle.digest`).
- [x] Implement storage caching checks: Skip processing if article ID already exists.
- [x] Implement local storage pruning: Keep maximum 500 articles, removing oldest by `fetchedAt` first.
- [x] Implement graceful error recovery: Catch fetch failures per source, log them, and keep a count of failed sources for display.

### 1.5 Scoring & Ranking Engine (`ranker.ts`)
*Depends on: 1.2, 1.4*
- [x] Create `src/background/ranker.ts` to score fetched articles.
- [x] Implement Topic Tag detection: Keyword regex search on titles and descriptions for tags (`model`, `product`, `funding`, `regulation`, `opinion`).
- [x] Implement the core ranking formula:
  - `recencyScore` (decays by 2 points/hour, caps at 0 after 50 hours).
  - `pioneerBoost` (adds 100 points if `isPioneer` is true).
  - `topicScore` (sum of `focusWeight * 20` for each detected tag).
  - `credibilityScore` (Tier 1 = 30, Tier 2 = 15, Tier 3 = 5).
- [x] Implement the funding score cap: Cap final score of any article tagged `funding` at 40.
- [x] Implement within-source deduplication: Cluster articles within 6 hours that share $\ge$3 significant words in the title, keeping only the highest-scoring article.

### 1.6 Popup UI Core Layout & Navigation
*Depends on: 1.1, 1.2*
- [x] Create popup boilerplate files: `src/popup/index.html`, `src/popup/main.tsx`, and `src/popup/App.tsx`.
- [x] Set up tailwind/postcss configurations for styling popup/options elements.
- [x] Design main popup layout container (380px wide, max 600px tall, custom scrollbar).
- [x] Build Header component: Title with pulsating red dot, options gear icon (launches settings page), manual refresh button (spinning state during trigger).
- [x] Implement loading skeleton templates (pulsing grey panels).
- [x] Implement empty state and footer display (showing "Updated X mins ago" and "X sources unavailable" warning if applicable).

### 1.7 Popup Feed Components
*Depends on: 1.5, 1.6*
- [x] Build PioneerCard component:
  - Large styled badge with company name and brand color (e.g. green for Anthropic, black for OpenAI).
  - Title (clickable link opening in new tab).
  - Temporary description fallback (in place of summaries).
  - Small pill components for topic tags.
  - Muted "time ago" string.
  - Bookmark toggle icon.
- [x] Build ArticleCard component:
  - Compact single-line list item containing `• [Title] — [Source] · [time ago]  BookmarkIcon`.
- [x] Implement UI state rendering: Split articles into a dedicated Pioneer section and general AI News feed (sorted by score descending).

### 1.8 Extension Options Page (`Options.tsx`)
*Depends on: 1.1, 1.3*
- [x] Create options page boilerplate: `src/options/index.html`, `src/options/main.tsx`, and `src/options/Options.tsx`.
- [x] Design options interface using tailwind form controls.
- [x] Add input fields for:
  - Claude API Key (password input).
  - NewsAPI Key (text input).
  - Skip opinion pieces (toggle switch).
  - Dark mode preference selector (System, Light, Dark).
- [x] Implement "Test key" button: Triggers a minimal test completion call to Anthropic API to verify key validity.
- [x] Implement save logic to `chrome.storage.sync` with success toast.

---

## Phase 2: Intel Layer
**Goal**: Integrate Claude API for summarizing pioneer announcements, construct daily briefings, and refine noise reduction.
**Prerequisite**: Phase 1 fully complete, verified, and configured with a Claude API key.

### 2.1 Claude API Integration & Summarizer (`summariser.ts`)
*Depends on: Phase 1*
- [x] Create `src/background/summariser.ts` to manage calls to the Anthropic Claude API.
- [x] Implement HTTP client request logic to Anthropic's messages endpoint (using `claude-haiku-4-5-20251001` or equivalent fast model, max 200 tokens).
- [x] Define prompt template demanding JSON output with keys: `summary` (2-3 sentences) and `whyItMatters` (max 15 words) focusing on capabilities/launches.
- [x] Implement summarizer pipeline hook in fetch cycle: Send new Pioneer articles for summarization.
- [x] Add caching check: Ensure summaries are never requested twice for the same article ID.

### 2.2 Daily Briefing Notification System
*Depends on: 2.1, Phase 1 Storage*
- [x] Register a `chrome.alarms` alarm named `daily-briefing` on installation, scheduled to run daily at the user-configured `briefingTime` (default 09:00).
- [x] Implement alarm listener in background service worker.
- [x] Add logic to retrieve all articles from the last 24 hours, sorting them to select the top 3 by score.
- [x] Implement Claude API prompt for briefing generation (plain text, no bullets, max 60 words).
- [x] Add Chrome system notification dispatcher with title "AI Digest — Morning Briefing" and text body.
- [x] Implement notification click handler: Open the extension popup upon click.
- [x] Implement fallback logic: If API fails, format notification body using the top 3 headlines separated by bullet points.

### 2.3 Advanced Noise Reduction
*Depends on: Phase 1 Ranking & Options*
- [x] Add opinion filtering to ranker: If `skipOpinionPieces` is checked, remove all articles tagged `opinion` from feed.
- [x] Implement cross-source article merging: If articles from different sources share $\ge$4 significant title words within 12 hours, group them.
- [x] Update PioneerCard and ArticleCard to display merged article references ("As reported by X sources" with dropdown list of links).
- [x] Implement source credibility checks: Assign Tier 3 ranking score to articles from unlisted or brand-new domains.

---

## Phase 3: Memory Layer
**Goal**: Persist history index, implement smart bookmarks, build a signals panel and release tracker, and incorporate implicit preference learning.
**Prerequisite**: Phase 2 fully complete and verified.

### 3.1 Long-term Story Persistence
*Depends on: Phase 1 Storage*
- [x] Create `articleHistory` structure in `chrome.storage.local` to store lightweight metadata (id, source, tags, date) for up to 90 days (max 5000 entries).
- [x] Set up background cleanup alarm/logic to prune `articleHistory` and keep storage footprint under 3MB.

### 3.2 Smart Bookmarks & Tagger UI
*Depends on: Phase 1 UI & Storage*
- [x] Implement bookmark toggle action in PioneerCard and ArticleCard components.
- [x] Implement snapshot saving: Save article, including its generated `summary` and `whyItMatters` values at save time, to `bookmarks` storage.
- [x] Add bookmark detail popup: Show an inline input to add tags (with autocompletion suggestions matching `topicTags`).
- [x] Create Bookmarks Panel/Tab in the popup:
  - [x] Group bookmarks by tag.
  - [x] Provide a search bar to filter bookmarked items by keyword.
  - [x] Add single-click delete actions.

### 3.3 Trend & Signals Detection Engine (`signals.ts`)
*Depends on: 3.1, 2.1*
- [x] Create `src/background/signals.ts` for trend analysis.
- [x] Implement detection logic running after each fetch cycle:
  - [x] Aggregate 60-day `articleHistory` into two 30-day windows (current vs previous).
  - [x] Group articles by `(company, topicTag)`.
  - [x] Identify groups where the current month has $\ge$3 articles and has changed by $\ge$50% vs the previous month.
- [x] Implement Claude API trend summarizer: Ask Claude to summarize the identified trend in one sentence (max 20 words).
- [x] Implement signal deduplication: Do not regenerate signals for the same `(company, topicTag)` within 7 days.
- [x] Store active signals in `chrome.storage.local` (max 100).

### 3.4 Signals Panel UI (`SignalsPanel.tsx`)
*Depends on: 3.3*
- [x] Build a collapsible `SignalsPanel.tsx` component inside the popup feed (below Pioneer news, above general news).
- [x] Display active signals with trend indicators (↑ ↓ →) and color-coded company badges.
- [x] Add interaction: Clicking a signal expands a list showing the underlying articles that triggered it.

### 3.5 Release Tracker (`ReleaseTracker.tsx`)
*Depends on: 2.1*
- [x] Set up default upcoming release entries in storage on install.
- [x] Update upcoming release entries dynamically by extracting company, product, and expected date when Claude detects a release in a pioneer article.
- [x] Build `ReleaseTracker.tsx` collapsible UI section at the top of the popup, showing release cards with status pills (announced/expected/released).

### 3.6 Implicit Learning & Weights Editor
*Depends on: Phase 1 Options, Phase 1 Ranking*
- [x] Update Options page to include a "Your Focus" section with slider controls for each `TopicTag` weight.
- [x] Implement implicit feedback hooks: Increment tag weights by +0.05 (capped at 2.0) on article click or bookmark.
- [x] Update background ranker to query the updated `focusWeights` from storage.

---

## Phase 4: Delivery Layer
**Goal**: Implement email-based delivery using Gmail OAuth API and weekly digests.
**Prerequisite**: Phase 3 fully complete and verified.

### 4.1 Gmail API OAuth Setup
*Depends on: Phase 1 manifest.json*
- [ ] Update `manifest.json` to include OAuth2 credentials configurations:
  - Scope: `https://www.googleapis.com/auth/gmail.send`
  - Client ID placeholder
- [ ] Implement background utility to retrieve OAuth token using `chrome.identity.getAuthToken`.
- [ ] Create developer documentation (`README.md` / credentials setup guide) detailing how to set up the Google Cloud Console project.

### 4.2 Weekly Email Digest Generator
*Depends on: 4.1, 2.1*
- [ ] Register `chrome.alarms` alarm named `weekly-digest` scheduled weekly (default Monday 08:00).
- [ ] Implement digest aggregator: Gather top 10 articles, bookmarks, and signals from the past week.
- [ ] Create Claude API weekly digest generator prompt: Generate clean, responsive HTML email body (inline styles only).
- [ ] Implement Gmail API sender utilizing `users.messages.send` endpoint to send the digest to the user's own email.
- [ ] Implement fallback option: If delivery fails, save generated digest HTML to `chrome.storage.local` and trigger a warning banner in popup.

### 4.3 Digest Preview Page & Action Controls
*Depends on: 4.2*
- [ ] Update Options page with "Preview this week's digest" and "Send digest now" trigger controls.
- [ ] Implement digest preview router: Clicking preview renders saved weekly digest HTML inside a new browser tab.
