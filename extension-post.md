# 🚀 Building AI Digest: A Personal, Serverless Chrome Extension for Real-Time AI Intel

Keeping up with the relentless pace of AI model releases and product launches is almost a full-time job. Between OpenAI, Anthropic, Google, and the open-source community, there’s an overwhelming amount of noise. 

I wanted a tool that could instantly separate the signal from the noise—focusing strictly on what matters (models and products) rather than endless funding rounds and opinion pieces. That’s why I built **AI Digest**, a fully serverless, AI-powered Chrome Extension built with Manifest V3, React, Vite, and Tailwind CSS. 

The best part? It runs entirely in the browser using the Claude API, requiring zero backend infrastructure!

### 💡 What It Does

AI Digest is a real-time intel dashboard living right in your Chrome toolbar. It pulls from top-tier "pioneer" sources (OpenAI, Anthropic, DeepMind, etc.) and general news feeds, ranks them based on customizable weights, deduplicates overlapping stories, and uses Anthropic's Claude to summarize *why* a release actually matters to you.

### 🛠️ Key Features Developed

Here are the core features and layers that bring the extension to life:

#### 1. 🧠 Advanced Ranking & Scoring Engine
Instead of a standard chronological feed, AI Digest runs a local ranking algorithm. It scores articles based on recency (decaying over 50 hours), topic relevance (e.g., heavily weighting 'models' and 'products' over 'funding'), and source credibility. Pioneer companies always get a dedicated spotlight at the top.

#### 2. 🤖 AI-Powered Context & Summarization 
For high-priority pioneer news, the extension makes non-blocking calls to the Claude API (`claude-haiku`) to generate:
*   A concise 2-3 sentence factual summary.
*   A crucial **"Why it matters"** one-liner that explicitly frames the competitive or technical significance of the announcement.

#### 3. 📉 Intelligent Noise Reduction & Deduplication
Nothing is worse than reading the same announcement 5 times. The extension clusters articles within a 6-hour window that share significant keywords, picking the highest-scoring source. We also built cross-source deduping and an "Opinion Filter" to strip away editorial noise if you just want the facts.

#### 4. 📈 Trend Signals & Implicit Learning
This is where it gets really smart. 
*   **Signals Panel:** The extension maintains a lightweight, 90-day history of metadata. By bucketing articles by company and topic, Claude detects macro trends (e.g., "Agent announcements from Google are up 3x vs last month") and surfaces them in a dedicated Signals Panel.
*   **Implicit Learning:** As you click on or bookmark specific topics, the extension silently adjusts your preference weights, tailoring the feed to your specific interests over time.

#### 5. 📅 Automated Release Tracking
Whenever Claude detects a mention of an upcoming release (like a Q3 target for a new foundational model), it automatically extracts the product name, company, and expected date, pinning it to an "Upcoming Releases" tracker at the top of your feed.

#### 6. 📬 Automated Daily Briefings & Weekly Email Digests
*   **Daily 9 AM Briefing:** A `chrome.alarms` trigger wakes up a service worker to analyze the top 3 stories of the last 24 hours. Claude writes a punchy, text-message style summary delivered directly via a Chrome Notification.
*   **Weekly HTML Digest:** Without needing a backend, the extension uses the Gmail API (via OAuth2) to compose and send a fully formatted HTML weekly recap of top stories, bookmarks, and detected signals directly to your own inbox.

### 🏗️ The Tech Stack
*   **Extension:** Chrome Manifest V3 (Service Workers for RSS parsing and background tasks)
*   **Frontend:** React + Vite (via `vite-plugin-web-extension`)
*   **Styling:** Tailwind CSS
*   **Intelligence:** Anthropic Claude API (`claude-haiku` / `claude-sonnet`)
*   **Storage:** Native `chrome.storage.local` and `chrome.storage.sync`
*   **Integrations:** NewsAPI for general aggregation, Gmail API for digest delivery

### 💭 The Takeaway
Building this reinforced how powerful Manifest V3 service workers can be when combined with modern LLM APIs. You don't always need a heavy cloud backend, databases, or chron jobs to build a highly personalized, intelligent agent. Sometimes, the browser is all you need.
