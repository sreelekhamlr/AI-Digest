async function debugVB() {
  const url = "https://venturebeat.com/category/ai/feed/";
  try {
    console.log("Fetching VentureBeat raw feed...");
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const text = await res.text();
    console.log("Feed length:", text.length);
    console.log("First 1000 chars:");
    console.log(text.substring(0, 1000));
    
    // Check for item blocks
    const items = text.split("<item>");
    console.log("Number of <item> blocks:", items.length - 1);
    
    if (items.length > 1) {
      console.log("First item block (first 500 chars):");
      console.log(items[1].substring(0, 500));
    }
  } catch (err) {
    console.error("Error:", err);
  }
}

debugVB();
