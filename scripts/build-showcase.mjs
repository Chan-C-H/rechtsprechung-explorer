#!/usr/bin/env node
// Pre-generate DE + EN + 繁體中文 AI breakdowns for featured cases and store them in data/showcase.json.
// Uses whatever the local server uses: Ollama (e.g. qwen2.5) or Mistral (if MISTRAL_API_KEY is in .env.local);
// 繁中 is the English summary translated by DeepL when a translator is configured.
// Commit data/showcase.json: featured summaries then load instantly online without using any quota.
//
// 1. Start the app locally (with Ollama running if you use it):   npm run dev
// 2. In a second terminal:
//      npm run showcase -- 123456 234567     add these Open Legal Data case ids and generate their summaries
//      npm run showcase                      fill in anything missing for the ids already listed
//      npm run showcase -- --force           regenerate everything
//      npm run showcase -- --remove 123456   remove a case
//    (The case id is shown in the case view under "Case ID".)
//
// Env: BASE_URL (default http://localhost:3000)

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "data", "showcase.json");
const BASE = (process.env.BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
const LANGS = ["de", "en", "zh"];

const args = process.argv.slice(2);
const force = args.includes("--force");
const removeIdx = args.indexOf("--remove");
const toRemove = removeIdx >= 0 ? args.slice(removeIdx + 1).filter((a) => /^\d+$/.test(a)) : [];
const toAdd = removeIdx >= 0 ? args.slice(0, removeIdx).filter((a) => /^\d+$/.test(a)) : args.filter((a) => /^\d+$/.test(a));

const data = JSON.parse(await fs.readFile(FILE, "utf8"));
data.cases ??= [];
data.summaries ??= {};

for (const id of toRemove) {
  data.cases = data.cases.filter((c) => String(c.id) !== id);
  delete data.summaries[id];
  console.log(`– removed ${id}`);
}
for (const id of toAdd) if (!data.cases.some((c) => String(c.id) === id)) data.cases.push({ id });

const save = () => fs.writeFile(FILE, `${JSON.stringify(data, null, 2)}\n`, "utf8");

try {
  const h = await fetch(`${BASE}/api/health`).then((r) => r.json());
  if (h.ai === "none") {
    console.error("✗ No AI engine: start Ollama (ollama serve) or add MISTRAL_API_KEY / GROQ_API_KEY to .env.local, and run with DEMO_MODE=false.");
    process.exit(1);
  }
  if (h.ai === "ollama" && (!h.ollama || !h.ollamaModelAvailable)) {
    console.error(`✗ Ollama or the model "${h.ollamaModel}" is not available. Run: ollama serve  /  ollama pull ${h.ollamaModel}`);
    process.exit(1);
  }
  console.log(`AI engine: ${h.ai} (${h.aiModel}) · 繁中 via: ${h.translatorChain?.join(" → ") || "direct generation"}`);
} catch {
  console.error(`✗ Cannot reach ${BASE}. Start the app first: DEMO_MODE=false npm run dev`);
  process.exit(1);
}

let failures = 0;
for (const { id } of data.cases) {
  for (const lang of LANGS) {
    if (!force && data.summaries[id]?.[lang]) {
      console.log(`  ${id} ${lang}: already there`);
      continue;
    }
    process.stdout.write(`  ${id} ${lang}: generating… `);
    const t0 = Date.now();
    try {
      const res = await fetch(`${BASE}/api/cases/${id}?lang=${lang}&refresh=1`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`);
      if (!body.summary || !["generated", "cached", "precomputed"].includes(body.summaryStatus)) {
        throw new Error(body.summaryError || `no AI summary (${body.summaryStatus})`);
      }
      data.summaries[id] ??= {};
      data.summaries[id][lang] = {
        model: body.summaryMeta?.model ?? "ollama",
        createdAt: body.summaryMeta?.createdAt ?? new Date().toISOString(),
        breakdown: body.summary,
      };
      await save(); // save after every summary, so an interruption loses nothing
      console.log(`✓ ${((Date.now() - t0) / 1000).toFixed(0)} s — ${body.case.court.name}, ${body.case.fileNumber}`);
    } catch (e) {
      failures++;
      console.log(`✗ ${e.message}`);
    }
  }
}
await save();
const done = Object.values(data.summaries).filter((s) => s.de && s.en && s.zh).length;
console.log(`\n${done}/${data.cases.length} cases have DE + EN + 繁中 summaries${failures ? `, ${failures} failed` : ""}. Commit data/showcase.json to publish them.`);
