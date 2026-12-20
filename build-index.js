#!/usr/bin/env node
/* Builds content/index.json from the front matter of every file in content/topics/.
   Run this after adding, editing or removing a topic:  node build-index.js
   Front matter fields: title, summary, category, date (YYYY-MM-DD). The file name is the URL slug. */
const fs = require("fs");
const path = require("path");
const { parseFrontMatter } = require("./markdown.js");

const dir = path.join(__dirname, "content", "topics");
const topics = fs.readdirSync(dir)
  .filter((f) => f.endsWith(".md"))
  .map((f) => {
    const { data } = parseFrontMatter(fs.readFileSync(path.join(dir, f), "utf8"));
    if (!data.title) console.warn("Warning: " + f + " has no title");
    return {
      slug: f.replace(/\.md$/, ""),
      title: data.title || f,
      summary: data.summary || "",
      category: data.category || "",
      date: data.date || "",
    };
  })
  .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

fs.writeFileSync(path.join(__dirname, "content", "index.json"), JSON.stringify(topics, null, 2) + "\n");
console.log("Wrote content/index.json with " + topics.length + " topics.");

// Warn about FAQ questions that point to topics that don't exist (they will show a "not found" page).
const faqFile = path.join(__dirname, "content", "faq.json");
if (fs.existsSync(faqFile)) {
  const slugs = new Set(topics.map((t) => t.slug));
  JSON.parse(fs.readFileSync(faqFile, "utf8")).forEach((g) =>
    (g.questions || []).forEach((item) => {
      if (!slugs.has(item.topic)) console.warn('Warning: FAQ question "' + item.q + '" points to missing topic "' + item.topic + '"');
    })
  );
}
