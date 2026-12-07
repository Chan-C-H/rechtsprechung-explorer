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

const SETTINGS: Record<CloudProvider, () => { base: string; key: string; model: string; maxChars: number; preferred: string[] }> = {
  mistral: () => ({
    base: "https://api.mistral.ai/v1",
    key: config.mistral.key,
    model: config.mistral.model,
    maxChars: config.mistral.maxChars,
    preferred: ["mistral-small-latest", "mistral-medium-latest", "mistral-large-latest", "open-mistral-nemo", "ministral-8b-latest"],
  }),
  groq: () => ({
    base: "https://api.groq.com/openai/v1",
    key: config.groq.key,
    model: config.groq.model,
    maxChars: config.groq.maxChars,
    // Groq retires models regularly — the first one this account actually has is used.
    preferred: [
      "llama-3.3-70b-versatile",
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "meta-llama/llama-4-scout-17b-16e-instruct",
      "qwen/qwen3-32b",
      "llama-3.1-8b-instant",
    ],
  }),
};

/* ------------------------------------------------------------------ model discovery */

const NOT_CHAT = /whisper|tts|guard|embed|moderation|ocr|vision-only|audio|transcribe|compound|playai|prompt-guard|codestral-embed/i;
const modelCache = ((globalThis as unknown as { __aiModels?: Map<CloudProvider, { at: number; model: string | null; error?: string }> })
  .__aiModels ??= new Map());

/**
 * Which model to use for this account: the configured one if the account has it, else the first available of a
 * preference list. Also validates the API key (401 → clear error). Cached for 30 minutes.
 */
export async function resolveModel(p: CloudProvider): Promise<string> {
  const hit = modelCache.get(p);
  if (hit && Date.now() - hit.at < 30 * 60 * 1000) {
    if (hit.model) return hit.model;
    throw new CloudAiError(p, 0, hit.error ?? `${p}: no usable model`);
  }
  const s = SETTINGS[p]();
  let ids: string[] = [];
  try {
    const res = await fetch(`${s.base}/models`, {
      headers: { Authorization: `Bearer ${s.key}`, Accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) {
      const error = `${p === "mistral" ? "Mistral" : "Groq"} rejected the API key (${res.status}) — check ${p.toUpperCase()}_API_KEY${
        p === "mistral" ? " and that the free “Experiment” plan is activated" : ""
      }.`;
      modelCache.set(p, { at: Date.now(), model: null, error });
      throw new CloudAiError(p, res.status, error);
    }
    if (res.ok) {
      const data = (await res.json()) as { data?: { id: string; active?: boolean; capabilities?: { completion_chat?: boolean } }[] };
      ids = (data.data ?? [])
        .filter((m) => m.active !== false && m.capabilities?.completion_chat !== false && !NOT_CHAT.test(m.id))
        .map((m) => m.id);
    }
  } catch (e) {
    if (e instanceof CloudAiError) throw e;
    // Model list unreachable: fall back to the configured name and let the chat call report problems.
    return s.model;
  }
  const pick = [s.model, ...s.preferred].find((m) => ids.includes(m)) ?? ids[0] ?? null;
  if (!pick) {
    const error = `${p}: no chat model available for this account`;
    modelCache.set(p, { at: Date.now(), model: null, error });
    throw new CloudAiError(p, 404, error);
  }
  if (pick !== s.model) console.warn(`[cloud-ai:${p}] model "${s.model}" not available — using "${pick}"`);
  modelCache.set(p, { at: Date.now(), model: pick });
  return pick;
}

/** For the status dots: does each configured provider accept the key and have a model? */
export async function cloudHealth(): Promise<{ provider: CloudProvider; ok: boolean; model?: string; error?: string }[]> {
  return Promise.all(
    cloudChain().map(async (p) => {
      try {
        return { provider: p, ok: true, model: await resolveModel(p) };
      } catch (e) {
        return { provider: p, ok: false, error: (e as Error).message };
      }
    }),
  );
}

export class CloudAiError extends Error {
  constructor(public provider: CloudProvider, public status: number, message: string) {
    super(message);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function chat(provider: CloudProvider, system: string, user: string, maxTokens: number): Promise<{ content: string; model: string }> {
  const s = SETTINGS[provider]();
  const model = await resolveModel(provider);
  // Free plans are rate-limited: retry 429 with a short backoff.
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(`${s.base}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${s.key}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: maxTokens,
        response_format: { type: "json_object" },
        // Reasoning models (gpt-oss on Groq): keep the hidden reasoning short so the answer fits the limits.
        ...(/gpt-oss/.test(model) ? { reasoning_effort: "low" } : {}),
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
    const data = (await res.json()) as { choices?: { message?: { content?: string }; finish_reason?: string }[] };
    const choice = data.choices?.[0];
    if (choice?.finish_reason === "length") {
      throw new CloudAiError(provider, 200, `${provider}: answer was cut off (max_tokens ${maxTokens})`);
    }
    return { content: choice?.message?.content ?? "", model };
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
  `What readers need most is THE RESULT AND WHY: base "plainSummary" and "ruling" on the operative part (Tenor) and the ` +
  `court's own reasons (Entscheidungsgründe / Gründe / II.), not on the facts section or the parties' submissions. ` +
  `State clearly who won and what the court ordered, then explain step by step which facts and which legal rules ` +
  `(§§, with the statute) were decisive. If an appeal was rejected, say what that means for the original claimant. ` +
  `Use party roles, never personal names. Do not invent anything that is not in the text. No markdown.`;

/** Mistral: ONE call → German AND English breakdown (halves the number of requests). */
export async function mistralSummaries(germanText: string): Promise<{ de: CaseBreakdown; en: CaseBreakdown; model: string }> {
  const system =
    `You are an expert in German law who explains court decisions to non-lawyers. Read the German ruling and answer ONLY ` +
    `with a JSON object {"de": <breakdown in German>, "en": <breakdown in English>}, where each breakdown has exactly this shape:\n` +
    `${SCHEMA_HINT}\n` +
    `"de" is written in clear, plain German (keine Fachsprache ohne Erklärung); "en" in plain English, keeping key German ` +
    `legal terms and statute references (e.g. "Kündigungsschutzklage", "§ 626 BGB") in parentheses where helpful. ${RULES}`;
  const user = `German court decision:\n"""\n${fitText(germanText, config.mistral.maxChars)}\n"""\n\nReturn the JSON with "de" and "en".`;
  const { content, model } = await chat("mistral", system, user, 6000);
  const out = parseJson(content);
  const de = out.de as Record<string, unknown> | undefined;
  const en = out.en as Record<string, unknown> | undefined;
  if (!de || !en) throw new Error("Mistral response is missing the de/en breakdown");
  return { de: normalizeBreakdown(de), en: normalizeBreakdown(en), model };
}

/**
 * One language per call, trying the given providers in order (fallback when the combined call fails, and for Groq).
 * Groq gets a shorter excerpt (Tenor + reasons first) because of its per-minute token limit.
 * If every provider fails, the error lists each provider's reason.
 */
export async function cloudSummary(
  germanText: string,
  lang: "de" | "en",
  providers: CloudProvider[] = cloudChain(),
): Promise<{ breakdown: CaseBreakdown; model: string }> {
  const language =
    lang === "de" ? "clear, plain German (allgemein verständlich)" : "plain English, keeping key German legal terms in parentheses";
  const system =
    `You are an expert in German law who explains court decisions to non-lawyers. Read the German ruling and answer ONLY ` +
    `with a JSON object of exactly this shape:\n${SCHEMA_HINT}\nWrite every value in ${language}. ${RULES}`;
  const errors: string[] = [];
  for (const p of providers) {
    const s = SETTINGS[p]();
    try {
      const user = `German court decision:\n"""\n${fitText(germanText, s.maxChars)}\n"""\n\nReturn the JSON breakdown.`;
      const { content, model } = await chat(p, system, user, p === "groq" ? 2500 : 3500);
      return { breakdown: normalizeBreakdown(parseJson(content)), model };
    } catch (e) {
      errors.push(`${p === "mistral" ? "Mistral" : "Groq"}: ${(e as Error).message}`);
      console.warn(`[cloud-ai:${p}] summary failed: ${(e as Error).message}`);
    }
  }
  throw new Error(errors.join(" · ") || "No cloud AI is configured.");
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
      const out = parseJson((await chat(p, system, user, Math.min(8000, 400 + Math.ceil(chars * (target === "zt" ? 0.8 : 0.6))))).content);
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
