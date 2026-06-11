// background/summariser.ts
import { Article } from "../shared/types";

interface SummarizeResult {
  summary: string;
  whyItMatters: string;
  detectedRelease?: {
    company: string;
    product: string;
    status: "announced" | "expected";
    expectedDate?: string;
  };
}

export async function summarizePioneerArticle(
  article: Article,
  apiKey: string
): Promise<SummarizeResult | null> {
  if (!apiKey) {
    console.warn("Gemini API key not configured. Skipping summarisation.");
    return null;
  }

  const systemPrompt = `You are an AI industry analyst. Given the following article from ${article.source}, write:
1. A 2-3 sentence factual summary of what was announced.
2. A single sentence (max 15 words) explaining why this matters specifically for AI model and product development.
3. An optional "detectedRelease" key containing a JSON object if the article announces a future product, model, or feature release timeline. If no future release is announced, omit this key.
   The object must contain:
   - "company": The company releasing the product (e.g. "Google", "OpenAI").
   - "product": The name of the product/model (e.g. "GPT-5", "Claude 4").
   - "status": Either "announced" (officially announced) or "expected" (rumored or expected timeline).
   - "expectedDate": A string describing the release timeframe (e.g. "Q3 2025", "Late 2026", or "June 15, 2026").

Focus: the user cares most about model capabilities, product launches, and competitive positioning. De-emphasise funding amounts and company valuations.

Respond in JSON only with keys "summary", "whyItMatters", and optionally "detectedRelease". Do not return any other text, markdown formatting, or explanations.`;

  const userContent = `Article title: ${article.title}
Article excerpt: ${article.summary || article.title}`;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ parts: [{ text: userContent }] }],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: 200,
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Gemini API returned HTTP ${response.status}`);
    }

    const data = await response.json();
    const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!content) {
      throw new Error("Empty content in Gemini API response");
    }

    // Parse the JSON output from Gemini
    const parsed = JSON.parse(content) as SummarizeResult;
    
    if (parsed.summary && parsed.whyItMatters) {
      return {
        summary: parsed.summary.trim(),
        whyItMatters: parsed.whyItMatters.trim()
      };
    }

    throw new Error("Parsed JSON missing required keys");
  } catch (err) {
    console.error(`Failed to summarize article: ${article.title}`, err);
    return null;
  }
}
