// background/ranker.ts
import { Article, TopicTag, UserPreferences } from "../shared/types";
import { PIONEER_SOURCES } from "../shared/constants";

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", 
  "with", "of", "is", "are", "was", "were", "that", "this", "these", 
  "those", "it", "its", "as", "by", "from", "about", "which", "who", 
  "whom", "how", "why", "where", "when", "to", "be", "has", "have", "had"
]);

// Helper to classify tags based on text analysis
export function detectTopicTags(title: string, description: string): TopicTag[] {
  const text = `${title} ${description}`.toLowerCase();
  const tags: TopicTag[] = [];

  const keywords: Record<TopicTag, RegExp[]> = {
    model: [/model/, /gpt/, /claude/, /gemini/, /llama/, /weights/, /parameters/, /benchmark/, /release/, /launch/],
    product: [/app/, /product/, /feature/, /update/, /api/, /plugin/, /integration/, /launched/, /available/],
    funding: [/raises/, /funding/, /valuation/, /series/, /seed/, /investment/, /\$/],
    regulation: [/regulation/, /law/, /policy/, /eu ai act/, /congress/, /ban/, /compliance/],
    opinion: [/opinion/, /essay/, /why i think/, /my take/, /editorial/],
    research: [/research/, /paper/, /arxiv/, /study/, /training/, /dataset/, /alignment/], // Added research tag keyword fallback
  };

  Object.entries(keywords).forEach(([tag, regexes]) => {
    if (regexes.some((rx) => rx.test(text))) {
      tags.push(tag as TopicTag);
    }
  });

  // Default to research if no tags found, just to categorize it
  if (tags.length === 0) {
    tags.push("research");
  }

  return tags;
}

// Compute rank score
export function calculateScore(article: Article, prefs: UserPreferences): number {
  // 1. Recency Score (decays 2 pts/hour, max 100, min 0)
  const publishedTime = new Date(article.publishedAt).getTime();
  const now = new Date().getTime();
  const hoursOld = Math.max(0, (now - publishedTime) / (1000 * 60 * 60));
  const recencyScore = Math.max(0, 100 - hoursOld * 2);

  // 2. Pioneer Boost (+100 if pioneer source)
  const pioneerBoost = article.isPioneer ? 100 : 0;

  // 3. Topic Score (sum of focusWeights[tag] * 20)
  let topicScore = 0;
  if (article.topicTags && Array.isArray(article.topicTags)) {
    article.topicTags.forEach((tag) => {
      const weight = prefs.focusWeights[tag] !== undefined ? prefs.focusWeights[tag] : 1.0;
      topicScore += weight * 20;
    });
  }

  // 4. Credibility Score (Tier 1: 30, Tier 2: 15, Tier 3: 5)
  let credibilityScore = 5; // default Tier 3
  if (article.isPioneer) {
    const pioneerMeta = PIONEER_SOURCES.find((p) => p.name.toLowerCase() === article.source.toLowerCase());
    if (pioneerMeta) {
      credibilityScore = pioneerMeta.tier === 1 ? 30 : 15;
    }
  } else {
    // Curated general sources get Tier 2 credibility (15)
    const curatedGeneral = ["TechCrunch AI", "VentureBeat AI", "The Verge AI", "Hacker News"];
    if (curatedGeneral.includes(article.source)) {
      credibilityScore = 15;
    }
  }

  let finalScore = recencyScore + pioneerBoost + topicScore + credibilityScore;

  // 5. Capping rule: Funding articles capped at score 40
  if (article.topicTags && Array.isArray(article.topicTags) && article.topicTags.includes("funding")) {
    finalScore = Math.min(finalScore, 40);
  }

  return finalScore;
}

// Tokenize title to extract significant lowercase words
function getSignificantWords(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^\w\s]/g, "") // remove punctuation
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

// Deduplication: Cluster articles within 6 hours that share >=3 significant words in the title.
// Keep only the highest scoring, discard the rest.
export function deduplicateArticles(articles: Article[]): Article[] {
  // Sort by score descending so the highest scoring is always evaluated first
  const sorted = [...articles].sort((a, b) => b.score - a.score);
  const result: Article[] = [];
  const duplicates = new Set<string>();

  for (let i = 0; i < sorted.length; i++) {
    const current = sorted[i];
    if (duplicates.has(current.id)) continue;

    // Reset relatedSources on each calculation
    current.relatedSources = [];

    const currentWords = getSignificantWords(current.title);
    const currentTime = new Date(current.publishedAt).getTime();

    // Compare with subsequent articles to find overlaps
    for (let j = i + 1; j < sorted.length; j++) {
      const compare = sorted[j];
      if (duplicates.has(compare.id)) continue;

      const compareTime = new Date(compare.publishedAt).getTime();
      const timeDiffHours = Math.abs(currentTime - compareTime) / (1000 * 60 * 60);

      // 1. Cross-Source Merging: within 12 hours, different sources, >= 4 significant words
      if (timeDiffHours <= 12 && current.source.toLowerCase() !== compare.source.toLowerCase()) {
        const compareWords = getSignificantWords(compare.title);
        const intersection = currentWords.filter((word) => compareWords.includes(word));
        
        if (intersection.length >= 4) {
          if (!current.relatedSources) {
            current.relatedSources = [];
          }
          current.relatedSources.push({
            source: compare.source,
            url: compare.url,
            title: compare.title
          });
          duplicates.add(compare.id);
          continue; // Merged, skip simple check
        }
      }

      // 2. Simple Deduplication: within 6 hours, >= 3 significant words
      if (timeDiffHours <= 6) {
        const compareWords = getSignificantWords(compare.title);
        const intersection = currentWords.filter((word) => compareWords.includes(word));
        
        if (intersection.length >= 3) {
          duplicates.add(compare.id);
        }
      }
    }

    result.push(current);
  }

  return result;
}
