// Translation: a chain of providers with a monthly budget, results cached permanently.
//
//   Order (TRANSLATION_PROVIDERS, default "auto"):
//     deepl          DeepL API Free, 500K chars/month                (DEEPL_API_KEY)
//     libretranslate self-hosted, unlimited (local only)             (LIBRETRANSLATE_URL)
//   "auto" = every provider that is configured, in the order above (LibreTranslate only outside demo mode).
//   For full texts, Mistral → Groq are the last resort when the DeepL budget is used up (LLM_TRANSLATION_FALLBACK).
//
// Used for (1) search queries → German, (2) excerpts / key passages / summaries / full texts → EN or 繁體中文.
import { createHash } from "node:crypto";
import { config } from "./config";
import { cloudConfigured, cloudTranslate } from "./cloud-ai";
import { budgetAdd, budgetUsed, kvMGet, kvMSet } from "./store";

export type ProviderName = "deepl" | "libretranslate";
export type TranslationProvider = ProviderName | "mistral" | "groq" | "none";
export type Target = "en" | "zt";
/** Source language: "de" for court texts, "en" for English summaries, null = auto-detect (queries). */
export type Source = "de" | "en" | null;

class QuotaError extends Error {}

/* ------------------------------------------------------------------ provider chain */

export function providerChain(): ProviderName[] {
  const raw = (process.env.TRANSLATION_PROVIDERS || config.translation.provider || "auto").toLowerCase();
  const configured: Record<ProviderName, boolean> = {
    deepl: Boolean(config.deepl.key),
    libretranslate: !config.demo,
  };
  if (raw === "none") return [];
  if (raw === "auto") return (["deepl", "libretranslate"] as ProviderName[]).filter((p) => configured[p]);
  return raw
    .split(",")
    .map((p) => p.trim() as ProviderName)
    .filter((p) => p in configured && (p === "libretranslate" || configured[p]));
}

/** Kept for older callers: the first provider of the chain. */
export function activeProvider(): TranslationProvider {
  return providerChain()[0] ?? "none";
}

const BUDGET: Partial<Record<ProviderName, () => number>> = {
  deepl: () => config.budgets.deepl,
};

async function hasBudget(p: ProviderName, chars: number): Promise<boolean> {
  const limit = BUDGET[p]?.();
  if (!limit) return true;
  return (await budgetUsed(p)) + chars <= limit;
}

/* ------------------------------------------------------------------ provider calls */

type Res = { text: string; detected: string | null }[];

const deeplBase = () =>
  config.deepl.url || (config.deepl.key.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com");

async function callDeepl(texts: string[], target: "de" | Target, source: Source): Promise<Res> {
  const tl = target === "de" ? "DE" : target === "en" ? "EN-GB" : "ZH-HANT";
  const res = await fetch(`${deeplBase()}/v2/translate`, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${config.deepl.key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: texts, target_lang: tl, ...(source ? { source_lang: source.toUpperCase() } : {}) }),
    signal: AbortSignal.timeout(30000),
    cache: "no-store",
  });
  if (res.status === 456) throw new QuotaError("DeepL quota exceeded"); // do not retry
  if (!res.ok) throw new Error(`DeepL HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 160)}`);
  const data = (await res.json()) as { translations?: { text: string; detected_source_language?: string }[] };
  return (data.translations ?? []).map((t) => ({ text: t.text, detected: t.detected_source_language?.toLowerCase() ?? null }));
}

async function callLibre(texts: string[], target: "de" | Target, source: Source): Promise<Res> {
  const code = target === "de" ? "de" : target === "en" ? config.libreTranslate.codeEn : config.libreTranslate.codeZt;
  const one = async (q: string | string[]) => {
    const body: Record<string, unknown> = { q, source: source ?? "auto", target: code, format: "text" };
    if (config.libreTranslate.apiKey) body.api_key = config.libreTranslate.apiKey;
    const res = await fetch(`${config.libreTranslate.url}/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(source ? 60000 : config.libreTranslate.timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`LibreTranslate HTTP ${res.status}`);
    return (await res.json()) as {
      translatedText?: string | string[];
      detectedLanguage?: { language?: string; confidence?: number } | { language?: string }[];
    };
  };
  const data = await one(texts.length === 1 ? texts[0] : texts);
  const det = Array.isArray(data.detectedLanguage) ? data.detectedLanguage[0]?.language : data.detectedLanguage?.language;
  if (Array.isArray(data.translatedText) && data.translatedText.length === texts.length) {
    return data.translatedText.map((t) => ({ text: t, detected: det ?? null }));
  }
  if (texts.length === 1 && typeof data.translatedText === "string") return [{ text: data.translatedText, detected: det ?? null }];
  // Older LibreTranslate without array support → one by one
  const out: Res = [];
  for (const t of texts) {
    const d = await one(t);
    out.push({ text: Array.isArray(d.translatedText) ? d.translatedText[0] : d.translatedText ?? "", detected: null });
  }
  return out;
}

const CALL: Record<ProviderName, (t: string[], target: "de" | Target, source: Source) => Promise<Res>> = {
  deepl: callDeepl,
  libretranslate: callLibre,
};

// Request size per provider call (DeepL: ≤ 50 texts per request).
const MAX_ITEMS: Record<ProviderName, number> = { deepl: 50, libretranslate: 40 };
const MAX_CHARS = 30000;

function chunk(indices: number[], texts: string[], p: ProviderName): number[][] {
  const out: number[][] = [];
  let cur: number[] = [];
  let chars = 0;
  for (const i of indices) {
    const len = texts[i].length;
    if (cur.length && (cur.length >= MAX_ITEMS[p] || chars + len > MAX_CHARS)) {
      out.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(i);
    chars += len;
  }
  if (cur.length) out.push(cur);
  return out;
}

/* ------------------------------------------------------------------ 1. search query → German */

export interface TranslationResult {
  text: string;
  status: "translated" | "already-german" | "offline" | "quota" | "skipped";
  detectedLanguage: string | null;
  provider: TranslationProvider;
}

const CJK = /[぀-ヿ㐀-䶿一-鿿豈-﫿]/;
const GERMAN_HINT =
  /[äöüßÄÖÜ]|\b(?:der|die|das|und|nicht|gegen|wegen|bei|mit|oder|recht|klage|gericht|urteil|beschluss|vertrag|kündigung|abmahnung|abfindung|arbeitgeber|arbeitnehmer|schmerzensgeld|schadensersatz|unfall|verkehrsunfall|versicherung|miete|mieter|vermieter|mietminderung|räumung|kaution|steuer|finanzamt|werbungskosten|erbe|erbschaft|testament|scheidung|unterhalt|sorgerecht|betrug|diebstahl|körperverletzung|strafe|bußgeld|behörde|bescheid|widerspruch|baugenehmigung|aufenthalt|asyl|rente|krankenkasse|bürgergeld|eigenbedarf|wohngeld|steuerhinterziehung|kündigungsschutzklage|arbeit)\b/i;

/** Cheap local check so obvious German queries never cost translation quota. */
export function looksGerman(q: string): boolean {
  return !CJK.test(q) && GERMAN_HINT.test(q);
}

export async function translateQueryToGerman(query: string): Promise<TranslationResult> {
  const q = query.trim();
  const chain = providerChain();
  if (!q) return { text: q, status: "skipped", detectedLanguage: null, provider: chain[0] ?? "none" };
  if (/^[\s§\d.,()/\-a-zA-Z]{0,25}$/.test(q) && /§|\d/.test(q)) return { text: q, status: "skipped", detectedLanguage: null, provider: chain[0] ?? "none" };
  if (looksGerman(q)) return { text: q, status: "already-german", detectedLanguage: "de", provider: chain[0] ?? "none" };

  let sawQuota = false;
  for (const p of chain) {
    if (!(await hasBudget(p, q.length))) {
      sawQuota = true;
      continue;
    }
    try {
      const [r] = await CALL[p]([q], "de", null);
      await budgetAdd(p, q.length);
      if (!r || r.detected === "de" || !r.text.trim()) return { text: q, status: "already-german", detectedLanguage: "de", provider: p };
      return { text: r.text.trim(), status: "translated", detectedLanguage: r.detected, provider: p };
    } catch (e) {
      if (e instanceof QuotaError) sawQuota = true;
      console.warn(`[translate:${p}] query failed: ${(e as Error).message}`);
    }
  }
  return { text: q, status: sawQuota ? "quota" : "offline", detectedLanguage: CJK.test(q) ? "zh" : null, provider: "none" };
}

/* ------------------------------------------------------------------ 2. German → EN / 繁中 (cached) */

const cacheKey = (target: Target, text: string, source: "de" | "en") =>
  `tr:v1:${source}-${target}:${createHash("sha1").update(text).digest("hex")}`;

export interface BatchResult {
  translations: (string | null)[];
  status: "ok" | "partial" | "offline" | "quota";
  provider: TranslationProvider; // provider of the newly translated part (or "none" if all came from cache)
  providers: TranslationProvider[];
  error?: string;
}

/**
 * Translate German texts. Cached texts cost nothing; the rest goes through the provider chain,
 * skipping providers whose monthly budget would be exceeded. `allowLlm` adds Mistral as the last step.
 */
export async function translateBatch(
  texts: string[],
  target: Target,
  opts: { allowLlm?: boolean; source?: "de" | "en"; prefer?: ProviderName } = {},
): Promise<BatchResult> {
  const source = opts.source ?? "de";
  const keys = texts.map((t) => cacheKey(target, t, source));
  const out: (string | null)[] = await kvMGet<string>(keys);
  let missing = out.map((v, i) => (v === null && texts[i].trim() ? i : -1)).filter((i) => i >= 0);
  const used: TranslationProvider[] = [];
  let sawQuota = false;
  let lastError: string | undefined;

  // `prefer` moves one provider to the front (DeepL for 繁中 summaries); the others stay as fallbacks.
  const base = providerChain();
  const chain = opts.prefer && base.includes(opts.prefer) ? [opts.prefer, ...base.filter((p) => p !== opts.prefer)] : base;
  for (const p of chain) {
    if (missing.length === 0) break;
    for (const part of chunk(missing, texts, p)) {
      const chars = part.reduce((n, i) => n + texts[i].length, 0);
      if (!(await hasBudget(p, chars))) {
        sawQuota = true;
        break; // try the next provider for everything that is still missing
      }
      try {
        const res = await CALL[p](part.map((i) => texts[i]), target, source);
        await budgetAdd(p, chars);
        const fresh: [string, unknown][] = [];
        part.forEach((i, k) => {
          const v = res[k]?.text;
          if (v) {
            out[i] = v;
            fresh.push([keys[i], v]);
          }
        });
        await kvMSet(fresh);
        if (!used.includes(p)) used.push(p);
      } catch (e) {
        if (e instanceof QuotaError) sawQuota = true;
        lastError = (e as Error).message;
        console.warn(`[translate:${p}] ${lastError}`);
        break;
      }
    }
    missing = missing.filter((i) => out[i] === null);
  }

  // Last resort for long texts: Mistral → Groq (free tiers), in small groups.
  if (missing.length && opts.allowLlm && source === "de" && config.ai.llmTranslationFallback && cloudConfigured()) {
    for (let s = 0; s < missing.length; s += 6) {
      const part = missing.slice(s, s + 6);
      try {
        const res = await cloudTranslate(part.map((i) => texts[i]), target);
        const fresh: [string, unknown][] = [];
        part.forEach((i, k) => {
          const v = res.translations[k];
          if (v) {
            out[i] = v;
            fresh.push([keys[i], v]);
          }
        });
        await kvMSet(fresh);
        if (res.provider && !used.includes(res.provider)) used.push(res.provider);
      } catch (e) {
        lastError = (e as Error).message;
        break;
      }
    }
    missing = missing.filter((i) => out[i] === null);
  }

  const status: BatchResult["status"] =
    missing.length === 0 ? "ok" : out.some((v) => v !== null) ? "partial" : sawQuota ? "quota" : "offline";
  return { translations: out, status, provider: used[0] ?? (missing.length ? "none" : "none"), providers: used, error: lastError };
}

/* ------------------------------------------------------------------ health */

export async function translatorHealth(): Promise<{
  provider: TranslationProvider;
  chain: ProviderName[];
  ok: boolean;
  usage: Partial<Record<ProviderName, { used: number; limit: number }>>;
}> {
  const chain = providerChain();
  const usage: Partial<Record<ProviderName, { used: number; limit: number }>> = {};
  for (const p of chain) {
    const limit = BUDGET[p]?.();
    if (limit) usage[p] = { used: await budgetUsed(p), limit };
  }
  let ok = false;
  for (const p of chain) {
    if (p === "libretranslate") {
      try {
        const r = await fetch(`${config.libreTranslate.url}/languages`, { signal: AbortSignal.timeout(2500), cache: "no-store" });
        if (r.ok) ok = true;
      } catch {
        /* offline */
      }
    } else if (!usage[p] || usage[p]!.used < usage[p]!.limit) {
      ok = true; // configured and budget left
    }
    if (ok) break;
  }
  return { provider: chain[0] ?? "none", chain, ok, usage };
}
