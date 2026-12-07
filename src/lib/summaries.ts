// AI summaries in Deutsch / English / 繁體中文, generated once per case and stored permanently.
//
//   1. showcase file (data/showcase.json, pre-generated locally)
//   2. permanent store (Upstash Redis online, files locally)
//   3. generate:
//        DE + EN  → one Mistral call (fallback: Groq, one language per call; locally: Ollama)
//        繁中      → the English summary translated by DeepL — reliable Traditional characters;
//                   without a translator: Ollama (local) writes it directly
import { config } from "./config";
import { cloudChain, cloudSummary, groqConfigured, mistralConfigured, mistralSummaries } from "./cloud-ai";
import { generateBreakdown } from "./ollama";
import { showcaseSummary } from "./showcase";
import { budgetAdd, budgetUsed, kvGet, kvSet } from "./store";
import { providerChain, translateBatch } from "./translate";
import type { CaseBreakdown, CaseDetail } from "./types";

export type SumLang = "de" | "en" | "zh";

export interface StoredSummary {
  model: string;
  createdAt: string;
  breakdown: CaseBreakdown;
}

export class SummaryError extends Error {
  constructor(public code: "no-engine" | "daily-limit" | "translation" | "too-short" | "failed", message: string) {
    super(message);
  }
}

const key = (id: string, lang: SumLang) => `sum:v2:${id}:${lang}`;

export function aiEngine(): "mistral" | "groq" | "ollama" | "none" {
  const p = config.ai.provider;
  if (p === "none") return "none";
  if (p === "mistral") return mistralConfigured() ? "mistral" : "none";
  if (p === "groq") return groqConfigured() ? "groq" : "none";
  if (p === "ollama") return config.demo ? "none" : "ollama";
  if (mistralConfigured()) return "mistral";
  if (groqConfigured()) return "groq";
  return config.demo ? "none" : "ollama";
}

/** Already available without generating anything? */
export async function findSummary(id: string, lang: SumLang): Promise<{ entry: StoredSummary; source: "showcase" | "store" } | null> {
  const show = showcaseSummary(id, lang as "en" | "zh");
  if (show) return { entry: show, source: "showcase" };
  const stored = await kvGet<StoredSummary>(key(id, lang));
  return stored ? { entry: stored, source: "store" } : null;
}

/* ------------------------------------------------------------------ translation of a summary */

function flatten(b: CaseBreakdown): string[] {
  return [
    b.legalArea, b.parties.claimant, b.parties.respondent, b.parties.description, b.plainSummary, b.keyIssue,
    b.ruling.winner, b.ruling.decision, b.ruling.reasoning, ...b.arguments.claimant, ...b.arguments.respondent,
  ];
}

function rebuild(b: CaseBreakdown, t: string[]): CaseBreakdown {
  const nc = b.arguments.claimant.length;
  return {
    legalArea: t[0], parties: { claimant: t[1], respondent: t[2], description: t[3] }, plainSummary: t[4], keyIssue: t[5],
    ruling: { winner: t[6], decision: t[7], reasoning: t[8] },
    arguments: { claimant: t.slice(9, 9 + nc), respondent: t.slice(9 + nc) },
  };
}

async function translateSummary(en: CaseBreakdown): Promise<{ breakdown: CaseBreakdown; via: string }> {
  const texts = flatten(en);
  // DeepL first (most reliable Traditional characters), LibreTranslate (local) as fallback.
  const r = await translateBatch(texts.map((x) => x || " "), "zt", { source: "en", prefer: config.ai.zhSummaryTranslator });
  if (r.status !== "ok") {
    throw new SummaryError("translation", r.status === "quota" ? "Monthly translation budget used up." : r.error ?? "Translation service not reachable.");
  }
  return { breakdown: rebuild(en, r.translations.map((v, i) => (texts[i] ? v ?? texts[i] : ""))), via: r.providers.join("+") || "cache" };
}

/* ------------------------------------------------------------------ generation */

const inflight = ((globalThis as unknown as { __sumInflight?: Map<string, Promise<StoredSummary>> }).__sumInflight ??= new Map());
const combinedFailedAt = ((globalThis as unknown as { __combinedFail?: { t: number } }).__combinedFail ??= { t: 0 });
const dayKey = () => `ai-${new Date().toISOString().slice(0, 10)}`;

async function guardDaily() {
  if ((await budgetUsed(dayKey())) >= config.ai.dailyLimit) {
    throw new SummaryError("daily-limit", "The daily limit for new AI summaries is reached — try again tomorrow.");
  }
}

async function generateDeEn(detail: CaseDetail, lang: "de" | "en"): Promise<StoredSummary> {
  const engine = aiEngine();
  if (engine === "none") throw new SummaryError("no-engine", "No AI model is configured for this site.");
  await guardDaily();
  const createdAt = new Date().toISOString();
  if (engine === "mistral" && Date.now() - combinedFailedAt.t > 3600 * 1000) {
    try {
      const { de, en, model } = await mistralSummaries(detail.text);
      await budgetAdd(dayKey(), 1);
      const both: Record<"de" | "en", StoredSummary> = { de: { model, createdAt, breakdown: de }, en: { model, createdAt, breakdown: en } };
      await Promise.all([kvSet(key(detail.id, "de"), both.de), kvSet(key(detail.id, "en"), both.en)]);
      return both[lang];
    } catch (e) {
      // The combined DE+EN answer is long; one language per call is the robust fallback (Mistral, then Groq).
      // Don't retry the long combined call for an hour — go straight to one language per call.
      combinedFailedAt.t = Date.now();
      console.warn(`[summaries] combined Mistral call failed (${(e as Error).message}) — trying one language at a time`);
    }
  }
  if (engine === "mistral" || engine === "groq") {
    const { breakdown, model } = await cloudSummary(detail.text, lang, cloudChain());
    await budgetAdd(dayKey(), 1);
    const entry = { model, createdAt, breakdown };
    await kvSet(key(detail.id, lang), entry);
    return entry;
  }
  const breakdown = await generateBreakdown(detail.text, lang);
  await budgetAdd(dayKey(), 1);
  const entry = { model: config.ollama.model, createdAt, breakdown };
  await kvSet(key(detail.id, lang), entry);
  return entry;
}

async function generateZh(detail: CaseDetail): Promise<StoredSummary> {
  if (providerChain().length > 0) {
    const en = (await findSummary(detail.id, "en"))?.entry ?? (await getOrCreate(detail, "en", false)).entry;
    const { breakdown, via } = await translateSummary(en.breakdown);
    const entry = { model: `${en.model} → ${via}`, createdAt: new Date().toISOString(), breakdown };
    await kvSet(key(detail.id, "zh"), entry);
    return entry;
  }
  // No translator (local, LibreTranslate off): let Ollama write Traditional Chinese directly.
  if (aiEngine() !== "ollama") throw new SummaryError("translation", "No translation service is configured for 繁體中文.");
  await guardDaily();
  const breakdown = await generateBreakdown(detail.text, "zh");
  await budgetAdd(dayKey(), 1);
  const entry = { model: config.ollama.model, createdAt: new Date().toISOString(), breakdown };
  await kvSet(key(detail.id, "zh"), entry);
  return entry;
}

/**
 * Return the summary for a case + language, generating (and storing) it if needed.
 * `refresh` skips stored copies (not the showcase file) — used by the local showcase script.
 */
export async function getOrCreate(
  detail: CaseDetail,
  lang: SumLang,
  refresh: boolean,
): Promise<{ entry: StoredSummary; source: "showcase" | "store" | "generated" }> {
  if (!refresh) {
    const found = await findSummary(detail.id, lang);
    if (found) return found;
  }
  if (detail.text.length < 200) throw new SummaryError("too-short", "This decision has too little text for a meaningful summary.");
  const k = `${detail.id}:${lang}`;
  let job = inflight.get(k);
  if (!job) {
    job = (lang === "zh" ? generateZh(detail) : generateDeEn(detail, lang)).finally(() => inflight.delete(k));
    inflight.set(k, job);
  }
  return { entry: await job, source: "generated" };
}
