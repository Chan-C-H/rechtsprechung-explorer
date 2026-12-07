// Example search hints ("Try: …") that are VERIFIED to find decisions.
// Each candidate is run through the same query pipeline as a real search (glossary → German query) and kept only
// if Open Legal Data returns at least MIN_HITS decisions for the strict query (no "broadened" fallback needed).
// Results are stored for 7 days, so this costs a handful of API calls per week. Candidates are chosen so that
// no machine translation is needed (fully covered by the legal glossary, or already German).
import { expandQuery } from "./legal-glossary";
import { mockSearch } from "./mock-data";
import { searchCount } from "./oldp";
import { buildSearchQuery } from "./query";
import { kvGet, kvSet } from "./store";
import type { UiLang } from "./types";

const MIN_HITS = 5;
const MAX_EXAMPLES = 7;

// Ordered for variety: labour, traffic, rent, family, criminal, tax, public law …
export const EXAMPLE_CANDIDATES: Record<UiLang, string[]> = {
  en: [
    "unfair dismissal", "pain and suffering", "eviction", "child custody", "fraud", "tax evasion", "asylum",
    "laid off", "car accident", "security deposit", "inheritance", "defamation", "income tax", "building permit",
    "severance pay", "drunk driving", "divorce", "child support", "pension", "residence permit", "data protection",
  ],
  de: [
    "Kündigungsschutzklage", "Schmerzensgeld", "Eigenbedarf", "Sorgerecht", "Betrug", "Steuerhinterziehung", "Asyl",
    "Abfindung", "Verkehrsunfall", "Mietminderung", "Pflichtteil", "Beleidigung", "Werbungskosten", "Baugenehmigung",
    "Räumungsklage", "Unterhalt", "Bürgergeld", "Urheberrecht", "Datenschutz",
  ],
  zt: [
    "不當解僱", "車禍", "驅逐", "監護權", "詐欺", "逃稅", "庇護",
    "裁員", "精神慰撫金", "押金", "繼承", "誹謗", "所得稅", "建築許可",
    "資遣費", "酒駕", "離婚", "扶養費", "退休金", "居留許可", "個資",
  ],
};

const mem = ((globalThis as unknown as { __examples?: Map<string, { at: number; list: string[] }> }).__examples ??= new Map());

export async function verifiedExamples(lang: UiLang, mock: boolean): Promise<string[]> {
  const candidates = EXAMPLE_CANDIDATES[lang];
  if (mock) return candidates.filter((q) => mockSearch(q, {}).length > 0).slice(0, MAX_EXAMPLES);

  const key = `examples:v1:${lang}`;
  const hit = mem.get(key);
  if (hit && Date.now() - hit.at < 24 * 3600 * 1000) return hit.list;
  const stored = await kvGet<{ at: number; list: string[] }>(key);
  if (stored && Date.now() - stored.at < 7 * 24 * 3600 * 1000) {
    mem.set(key, stored);
    return stored.list;
  }

  const found: string[] = [];
  let answered = 0;
  // Check in small parallel groups, in order, until enough examples are verified.
  for (let i = 0; i < candidates.length && found.length < MAX_EXAMPLES; i += 4) {
    const group = candidates.slice(i, i + 4);
    const counts = await Promise.all(
      group.map(async (q) => {
        // Only hints that need no machine translation (glossary-covered or German).
        const { concepts, remainder } = expandQuery(q);
        if (lang !== "de" && (concepts.length === 0 || remainder)) return null;
        const built = await buildSearchQuery(q);
        if (built.usedTranslation) return null;
        return searchCount(built.strict);
      }),
    );
    counts.forEach((n, k) => {
      if (n !== null) answered++;
      if (n !== null && n >= MIN_HITS && found.length < MAX_EXAMPLES) found.push(group[k]);
    });
  }
  if (answered === 0) return []; // search API unreachable: show no hints rather than unverified ones
  const entry = { at: Date.now(), list: found };
  mem.set(key, entry);
  await kvSet(key, entry);
  return found;
}
