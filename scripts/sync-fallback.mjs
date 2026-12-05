// Copies the themes from content.json into the fallback block of index.html
// (between the "fallback:start" and "fallback:end" markers), so the two never drift apart.
//
// Usage:  node scripts/sync-fallback.mjs           (rewrites index.html)
//         node scripts/sync-fallback.mjs --check   (exits 1 if index.html is out of date)
import fs from "node:fs";

const CONTENT = process.env.CONTENT_PATH || "content.json";
const HTML = process.env.HTML_PATH || "index.html";
const check = process.argv.includes("--check");

const doc = JSON.parse(fs.readFileSync(CONTENT, "utf8"));
const html = fs.readFileSync(HTML, "utf8");

const q = s => JSON.stringify(s);
const arr = list => "[" + list.map(q).join(",") + "]";
const theme = (t, last) =>
  `  {id:${q(t.id)}, name:${q(t.name)}, tag:${q(t.tag)},\n` +
  `   pairs:[${t.pairs.map(arr).join(",")}],\n` +
  `   deep:${arr(t.deep)},\n` +
  `   hot:${arr(t.hot)}}${last ? "" : ","}`;
const block = "let THEMES = [   /* fallback copy. The live content is loaded from content.json */\n" +
  doc.themes.map((t, i) => theme(t, i === doc.themes.length - 1)).join("\n") + "\n];\n";

const re = /(\/\* fallback:start[^\n]*\*\/\n)[\s\S]*?(\/\* fallback:end \*\/)/;
if (!re.test(html)) throw new Error("fallback:start / fallback:end markers not found in " + HTML);
const next = html.replace(re, (_, open, close) => open + block + close);

if (next === html){ console.log("Fallback already in sync."); process.exit(0); }
if (check){ console.error("The fallback in index.html is out of date. Run: node scripts/sync-fallback.mjs"); process.exit(1); }
fs.writeFileSync(HTML, next);
console.log("Fallback updated from " + CONTENT + ".");
