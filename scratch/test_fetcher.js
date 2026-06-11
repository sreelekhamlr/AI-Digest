import { parseFeedXml } from '../src/background/fetcher.ts';
import { PIONEER_SOURCES, GENERAL_SOURCES } from '../src/shared/constants.ts';

async function testFeeds() {
  console.log("=== Testing Pioneer RSS Feeds ===");
  for (const src of PIONEER_SOURCES) {
    try {
      console.log(`Fetching ${src.name}...`);
      const res = await fetch(src.url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) {
        console.error(`  [FAIL] HTTP status ${res.status}`);
        continue;
      }
      const xml = await res.text();
      const parsed = parseFeedXml(xml, src.name);
      console.log(`  [SUCCESS] Parsed ${parsed.length} articles`);
      if (parsed.length > 0) {
        console.log(`  Latest Article: "${parsed[0].title}"`);
        console.log(`  Latest Date: ${parsed[0].publishedAt}`);
      }
    } catch (err) {
      console.error(`  [FAIL] Fetch/Parse Error:`, err.message || err);
    }
  }

  console.log("\n=== Testing General RSS Feeds ===");
  for (const src of GENERAL_SOURCES) {
    if (src.name === "Hacker News") continue;
    try {
      console.log(`Fetching ${src.name}...`);
      const res = await fetch(src.url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!res.ok) {
        console.error(`  [FAIL] HTTP status ${res.status}`);
        continue;
      }
      const xml = await res.text();
      const parsed = parseFeedXml(xml, src.name);
      console.log(`  [SUCCESS] Parsed ${parsed.length} articles`);
      if (parsed.length > 0) {
        console.log(`  Latest Article: "${parsed[0].title}"`);
        console.log(`  Latest Date: ${parsed[0].publishedAt}`);
      }
    } catch (err) {
      console.error(`  [FAIL] Fetch/Parse Error:`, err.message || err);
    }
  }
}

testFeeds();
