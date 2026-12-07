// Glossary self-test:  npm run test:glossary
// Shows how everyday / English / Chinese queries become German legal search terms.
import assert from "node:assert/strict";
import { buildGermanQueries, expandQuery } from "../src/lib/legal-glossary.ts";

const cases: [query: string, expectedConcepts: string[]][] = [
  ["laid off", ["redundancy"]],
  ["unfair dismissal", ["dismissal"]],
  ["I got fired without warning", ["dismissal"]],
  ["被公司裁員 遣散費", ["severance", "redundancy"]],
  ["車禍賠償", ["traffic-accident", "damages"]],
  ["tax evasion", ["tax-evasion"]],
  ["居家辦公 扣除", ["home-office"]],
  ["what will happen to my deposit", ["deposit"]],
  ["離婚 監護權", ["custody", "divorce"]],
  ["Schmerzensgeld", []],
];

let failed = 0;
for (const [q, expected] of cases) {
  const e = expandQuery(q);
  const { strict } = buildGermanQueries(e.concepts, e.remainder);
  try {
    assert.deepEqual(e.concepts.map((c) => c.id).sort(), [...expected].sort());
    console.log(`  ✓ ${q.padEnd(32)} → ${strict}`);
  } catch {
    failed++;
    console.error(`  ✗ ${q}: got ${e.concepts.map((c) => c.id).join(", ") || "—"}`);
  }
}
if (failed) process.exitCode = 1;
console.log(`\n${cases.length - failed}/${cases.length} glossary checks passed.`);
