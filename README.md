# AI Digest Chrome Extension

A real-time, personal Chrome Extension that aggregates, scores, ranks, and highlights major AI model releases and product launches.

## Key Features

- **Chrome Manifest V3**: Completely serverless extension running locally in the browser.
- **Pioneer & General Sources**: Parallel RSS/Atom fetching with high priority given to pioneer companies (OpenAI, Anthropic, Google, Meta, Microsoft, Perplexity, xAI, Mistral, Cohere, HuggingFace).
- **Intelligent Scoring & Deduplication**: Re-scores articles based on weight parameters, decays recency scores over 50 hours, and aggregates overlapping articles within a 6-hour window.
- **Implicit Learning**: Adjusts topic preference weights dynamically based on click history and bookmarks.
- **Options Management**: Provides full key testing validation tools, dark/light interface themes, and explicit focus weight sliders.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (version 18+)
- [npm](https://www.npmjs.com/)

### Installation

1. Clone or copy the project files to a local directory.
2. In the workspace directory, install the project dependencies:
   ```bash
   npm install
   ```

### Running Development Server

To build the extension in watch mode for developer feedback:
```bash
npm run dev
```

### Production Build

To compile a production-ready package:
```bash
npm run build
```
This compiles the extension files into the `./dist` directory.

### Loading the Extension in Google Chrome

1. Open Google Chrome.
2. Navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top right corner.
4. Click **Load unpacked** in the top left corner.
5. Select the `dist/` directory generated in the project root.
6. Click the extension icon in your toolbar to start staying ahead of the AI landscape!

## Configuration

1. After loading, click the **Settings Gear** in the extension popup header to open the Preferences page.
2. Enter your **NewsAPI Key** (obtain free from [newsapi.org](https://newsapi.org/)) to activate general AI news feeds.
3. Enter your **Claude API Key** (obtain from [console.anthropic.com](https://console.anthropic.com/)) to enable AI Summarization and Daily Briefings (introduced in Phase 2).
4. Save preferences and start using the extension.
