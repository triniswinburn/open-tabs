// Checks that content.es.json lines up item by item with content.json.
// The game shows item N in Spanish to players who picked Spanish, and item N in English to the rest,
// so both files need the same themes (same ids, same order) and the same number of items.
//
// Usage:  node scripts/check-translation.mjs
import fs from "node:fs";

const en = JSON.parse(fs.readFileSync(process.env.CONTENT_PATH || "content.json", "utf8"));
const es = JSON.parse(fs.readFileSync(process.env.CONTENT_ES_PATH || "content.es.json", "utf8"));
const problems = [];

if (en.themes.map(t => t.id).join() !== es.themes.map(t => t.id).join()) problems.push("Theme ids or order differ.");
else for (const [i, t] of en.themes.entries()){
  const e = es.themes[i];
  for (const k of ["pairs", "deep", "hot"]) if (e[k].length !== t[k].length) problems.push(`${t.id}.${k}: ${e[k].length} items in Spanish, ${t[k].length} in English.`);
  e.pairs.forEach((p, n) => { if (!Array.isArray(p) || p.length !== 2 || !p[0] || !p[1]) problems.push(`${t.id}.pairs[${n}] is not a pair.`); });
  e.deep.forEach((x, n) => { if (!x.startsWith("¿") || !x.endsWith("?")) problems.push(`${t.id}.deep[${n}] should start with ¿ and end with ?`); });
  e.hot.forEach((x, n) => { if (!x.endsWith(".")) problems.push(`${t.id}.hot[${n}] should end with a period.`); });
}
if (problems.length){ console.error(problems.join("\n")); process.exit(1); }
console.log("content.es.json is aligned with content.json.");
