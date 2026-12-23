// Checks index.html before it is published. Run: node .github/scripts/check.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";

const file = process.argv[2] || "index.html";
const html = readFileSync(file, "utf8");
const problems = [];

if (!/^\s*<!DOCTYPE html>/i.test(html)) problems.push("The page doesn't start with <!DOCTYPE html>.");
if (!html.includes("</html>")) problems.push("The page is cut off: </html> is missing.");
if (!html.includes("https://s3.tradingview.com/tv.js")) problems.push("The TradingView script is missing, so no charts would load.");

// Inline scripts must be valid JavaScript
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
if (!scripts.length) problems.push("The page has no script.");
scripts.forEach((code, i) => {
  try {
    new vm.Script(code);
  } catch (e) {
    problems.push(`Script ${i + 1} has a mistake: ${e.message}`);
  }
});

// Every element the script looks up by a fixed id must exist, exactly once
const ids = [...html.matchAll(/\sid="([^"$]+)"/g)].map(m => m[1]);
const wanted = new Set([...html.matchAll(/getElementById\("([^"]+)"\)/g)].map(m => m[1]));
for (const id of wanted) if (!ids.includes(id)) problems.push(`The script needs id="${id}", but the page doesn't have it.`);
for (const id of new Set(ids)) if (ids.filter(x => x === id).length > 1) problems.push(`id="${id}" is used more than once.`);

if (problems.length) {
  problems.forEach(p => console.log(`::error file=${file}::${p}`));
  process.exit(1);
}
console.log(`OK: ${scripts.length} script, ${wanted.size} element ids checked.`);
