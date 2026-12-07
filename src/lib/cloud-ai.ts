// Free cloud AI (no credit card needed): Mistral (main) and Groq (fallback). Both speak the
// OpenAI-style chat-completions API with JSON mode.
//
//   MISTRAL_API_KEY  → Mistral "Experiment" (free) plan. Generous monthly volume, ~1 request/second.
//                      Note: requests on the free plan may be used by Mistral to train its models.
//   GROQ_API_KEY     → Groq free plan. Fast, but small per-minute token limits — so Groq gets shorter
//                      input and one language per request.
//
// Only public court decisions are sent — never visitor data.
import { config } from "./config";
import { fitText, looksSimplified, normalizeBreakdown, SCHEMA_HINT } from "./ollama";
import type { CaseBreakdown } from "./types";

export type CloudProvider = "mistral" | "groq";

export const mistralConfigured = () => Boolean(config.mistral.key);
export const groqConfigured = () => Boolean(config.groq.key);
export const cloudConfigured = () => mistralConfigured() || groqConfigured();

/** Configured providers in order of preference. */
export function cloudChain(): CloudProvider[] {
  return (["mistral", "groq"] as CloudProvider[]).filter((p) => (p === "mistral" ? mistralConfigured() : groqConfigured()));
}

const SETTINGS: Record<CloudProvider, () => { url: string; key: string; model: string; maxChars: number }> = {
  mistral: () => ({
    url: "https://api.mistral.ai/v1/chat/completions",
    key: config.mistral.key,
    model: config.mistral.model,
    maxChars: config.mistral.maxChars,
  }),
  groq: () => ({
    url: "https://api.groq.com/openai/v1/chat/completions",
    key: config.groq.key,
    model: config.groq.model,
    maxChars: config.groq.maxChars,
  }),
};

export class CloudAiError extends Error {
  constructor(public provider: CloudProvider, public status: number, message: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function chat(provider: CloudProvider, system: string, user: string, maxTokens: number): Promise<string> {
  const s = SETTINGS[provider]();
  // Free plans are rate-limited: retry 429 with a short backoff.
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(s.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${s.key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        model: s.model,
        temperature: 0.2,
        max_tokens: maxTokens,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(120000),
      cache: "no-store",
    });
    if (res.status === 429 && attempt < 3) {
      const retryAfter = Number(res.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 && retryAfter < 30 ? retryAfter * 1000 : 2000 * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      const body = (await res.text().catch(() => "")).slice(0, 200);
      const hint = res.status === 401 ? ` (check ${provider.toUpperCase()}_API_KEY)` : res.status === 413 ? " (text too long for this plan)" : "";
      throw new CloudAiError(provider, res.status, `${provider} API ${res.status}${hint}: ${body}`);
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content ?? "";
  }
  throw new CloudAiError(provider, 429, `${provider} rate limit — please try again in a moment.`);
}

function parseJson(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    const a = s.indexOf("{");
    const b = s.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error("The AI did not return valid JSON");
  }
}

const RULES =
  `Use party roles, never personal names. Do not invent facts that are not in the text. No markdown.`;

/** Mistral: ONE call → German AND English breakdown (halves the number of requests). */
export async function mistralSummaries(germanText: string): Promise<{ de: CaseBreakdown; en: CaseBreakdown; model: string }> {
  const system =
    `You are an expert in German law who explains court decisions to non-lawyers. Read the German ruling and answer ONLY ` +
    `with a JSON object {"de": <breakdown in German>, "en": <breakdown in English>}, where each breakdown has exactly this shape:\n` +
    `${SCHEMA_HINT}\n` +
    `Rules: "de" is written in clear, plain German (keine Fachsprache ohne Erklärung); "en" in plain English, keeping key German ` +
    `legal terms and statute references (e.g. "Kündigungsschutzklage", "§ 626 BGB") in parentheses where helpful. ${RULES}`;
  const user = `German court decision:\n"""\n${fitText(germanText, config.mistral.maxChars)}\n"""\n\nReturn the JSON with "de" and "en".`;
  const out = parseJson(await chat("mistral", system, user, 3500));
  const de = out.de as Record<string, unknown> | undefined;
  const en = out.en as Record<string, unknown> | undefined;
  if (!de || !en) throw new Error("Mistral response is missing the de/en breakdown");
  return { de: normalizeBreakdown(de), en: normalizeBreakdown(en), model: config.mistral.model };
}

/**
 * One language per call, trying the given providers in order (used for Groq, and as a fallback).
 * Groq gets a shorter excerpt of the ruling because of its per-minute token limit.
 */
export async function cloudSummary(
  germanText: string,
  lang: "de" | "en",
  providers: CloudProvider[] = cloudChain(),
): Promise<{ breakdown: CaseBreakdown; model: string }> {
  const language = lang === "de" ? "clear, plain German (allgemein verständlich)" : "plain English, keeping key German legal terms in parentheses";
  const system =
    `You are an expert in German law who explains court decisions to non-lawyers. Read the German ruling and answer ONLY ` +
    `with a JSON object of exactly this shape:\n${SCHEMA_HINT}\nWrite every value in ${language}. ${RULES}`;
  let lastError: Error | null = null;
  for (const p of providers) {
    const s = SETTINGS[p]();
    try {
      const user = `German court decision:\n"""\n${fitText(germanText, s.maxChars)}\n"""\n\nReturn the JSON breakdown.`;
      const out = parseJson(await chat(p, system, user, 1800));
      return { breakdown: normalizeBreakdown(out), model: s.model };
    } catch (e) {
      lastError = e as Error;
      console.warn(`[cloud-ai:${p}] summary failed: ${lastError.message}`);
    }
  }
  throw lastError ?? new Error("No cloud AI is configured.");
}

/**
 * Translate German paragraphs (last-resort translator for full texts). Returns null for any paragraph it
 * could not translate. Traditional Chinese results that drift into Simplified characters are rejected.
 */
export async function cloudTranslate(texts: string[], target: "en" | "zt"): Promise<{ translations: (string | null)[]; provider: CloudProvider | null }> {
  const lang = target === "en" ? "English" : "Traditional Chinese (繁體中文, Taiwan legal terminology; never Simplified characters)";
  const system =
    `You translate German court decisions into ${lang}. Translate faithfully and completely, keep paragraph numbering, ` +
    `statute references (§ …, Art. …) and file numbers unchanged. Answer ONLY with JSON {"translations": [..]} containing ` +
    `exactly one string per input paragraph, in the same order.`;
  const user = JSON.stringify({ paragraphs: texts });
  const chars = texts.join("").length;
  let lastError: Error | null = null;
  for (const p of cloudChain()) {
    if (p === "groq" && chars > config.groq.maxChars) continue; // too big for Groq's per-minute limit
    try {
      const out = parseJson(await chat(p, system, user, Math.min(8000, 400 + Math.ceil(chars * (target === "zt" ? 0.8 : 0.6)))));
      const arr = Array.isArray(out.translations) ? (out.translations as unknown[]) : [];
      const translations = texts.map((_, i) => {
        const v = typeof arr[i] === "string" ? (arr[i] as string) : null;
        return v && target === "zt" && looksSimplified(v) ? null : v;
      });
      if (translations.some(Boolean)) return { translations, provider: p };
    } catch (e) {
      lastError = e as Error;
      console.warn(`[cloud-ai:${p}] translation failed: ${lastError.message}`);
    }
  }
  if (lastError) throw lastError;
  return { translations: texts.map(() => null), provider: null };
}
