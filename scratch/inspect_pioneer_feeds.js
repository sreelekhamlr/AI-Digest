async function inspectFeeds() {
  const feeds = {
    Anthropic: "https://raw.githubusercontent.com/0xSMW/rss-feeds/main/feeds/feed_anthropic_news.xml",
    Mistral: "https://raw.githubusercontent.com/0xSMW/rss-feeds/main/feeds/feed_mistral_news.xml",
    xAI: "https://raw.githubusercontent.com/0xSMW/rss-feeds/main/feeds/feed_xai_news.xml"
  };

  for (const [name, url] of Object.entries(feeds)) {
    try {
      console.log(`\n=== Raw XML: ${name} ===`);
      const res = await fetch(url);
      const xml = await res.text();
      console.log(`Length: ${xml.length}`);
      console.log("First 1200 characters:");
      console.log(xml.substring(0, 1200));
      
      // Let's see how many <item> or <entry> blocks exist
      const isAtom = xml.includes("<entry") || xml.includes("<feed");
      const blockCount = isAtom ? xml.split("<entry").length - 1 : xml.split("<item").length - 1;
      console.log(`Is Atom: ${isAtom}, Block count: ${blockCount}`);
    } catch (err) {
      console.error(`Failed to fetch ${name}:`, err);
    }
  }
}

inspectFeeds();
