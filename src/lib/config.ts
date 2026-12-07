// Server-side configuration (read from .env.local). Never import this in client components.

const bool = (v: string | undefined, fallback = false) =>
  v === undefined || v === "" ? fallback : ["1", "true", "yes", "on"].includes(v.toLowerCase());

const int = (v: string | undefined, fallback: number) => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const trimSlash = (s: string) => s.replace(/\/+$/, "");

export const config = {
  oldp: {
    apiBase: trimSlash(process.env.OLDP_API_BASE || "https://de.openlegaldata.io/api"),
    webBase: trimSlash(process.env.OLDP_WEB_BASE || "https://de.openlegaldata.io"),
    token: process.env.OLDP_API_TOKEN?.trim() || "",
    // Complete search hits that lack file number / court name / Tenor from the detail endpoint (≤ 20 extra calls).
    enrichResults: bool(process.env.OLDP_ENRICH_RESULTS, true),
  },
  libreTranslate: {
    url: trimSlash(process.env.LIBRETRANSLATE_URL || "http://localhost:5000"),
    apiKey: process.env.LIBRETRANSLATE_API_KEY?.trim() || "",
    timeoutMs: 8000,
    // Language codes on your LibreTranslate instance (newer versions may use zh-Hant)
    codeEn: process.env.LIBRETRANSLATE_EN_CODE?.trim() || "en",
    codeZt: process.env.LIBRETRANSLATE_ZT_CODE?.trim() || "zt",
  },
  ollama: {
    url: trimSlash(process.env.OLLAMA_URL || "http://localhost:11434"),
    model: process.env.OLLAMA_MODEL?.trim() || "qwen2.5:7b",
    maxChars: int(process.env.OLLAMA_MAX_CHARS, 14000),
    numCtx: int(process.env.OLLAMA_NUM_CTX, 8192),
    timeoutMs: int(process.env.OLLAMA_TIMEOUT_MS, 240000),
  },
  translation: {
    // auto = DeepL if DEEPL_API_KEY is set, else LibreTranslate
    provider: (process.env.TRANSLATION_PROVIDER?.trim().toLowerCase() || "auto") as "auto" | "deepl" | "libretranslate" | "none",
  },
  deepl: {
    key: process.env.DEEPL_API_KEY?.trim() || "",
    // Optional override; by default keys ending in ":fx" use api-free.deepl.com, others api.deepl.com
    url: (process.env.DEEPL_API_URL?.trim() || "").replace(/\/+$/, ""),
  },
  budgets: {
    // Monthly DeepL character budget, kept below the free 500,000 so the app stops before DeepL refuses.
    deepl: int(process.env.DEEPL_MONTHLY_CHAR_LIMIT, 480_000),
  },
  ai: {
    // auto = Mistral if MISTRAL_API_KEY is set, else Groq if GROQ_API_KEY is set, else local Ollama (not in demo mode)
    provider: (process.env.SUMMARY_PROVIDER?.trim().toLowerCase() || "auto") as "auto" | "mistral" | "groq" | "ollama" | "none",
    // Max new AI summaries per day for the whole site (protects the free tier from abuse)
    dailyLimit: int(process.env.AI_DAILY_LIMIT, 150),
    // Use Mistral / Groq for full-text translation when the DeepL budget is used up
    llmTranslationFallback: process.env.LLM_TRANSLATION_FALLBACK ? bool(process.env.LLM_TRANSLATION_FALLBACK) : true,
    // Translator used first for 繁中 summaries (English summary → Traditional Chinese). Others are fallbacks.
    zhSummaryTranslator: (process.env.ZH_SUMMARY_TRANSLATOR?.trim().toLowerCase() || "deepl") as "deepl" | "libretranslate",
  },
  mistral: {
    key: process.env.MISTRAL_API_KEY?.trim() || "",
    model: process.env.MISTRAL_MODEL?.trim() || "mistral-small-latest",
    maxChars: int(process.env.MISTRAL_MAX_CHARS, 60000),
  },
  groq: {
    // Groq free plan (no credit card). Fallback after Mistral; small per-minute token limits.
    key: process.env.GROQ_API_KEY?.trim() || "",
    model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
    maxChars: int(process.env.GROQ_MAX_CHARS, 14000),
  },
  kv: {
    url: (process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "").trim().replace(/\/+$/, ""),
    token: (process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "").trim(),
  },
  limits: {
    // Per visitor (IP) per hour
    summariesPerHour: int(process.env.LIMIT_SUMMARIES_PER_HOUR, 20),
    fullTextBatchesPerHour: int(process.env.LIMIT_FULLTEXT_BATCHES_PER_HOUR, 120),
    excerptBatchesPerHour: int(process.env.LIMIT_EXCERPT_BATCHES_PER_HOUR, 120),
  },
  /**
   * Online demo (e.g. Vercel): no local Ollama/LibreTranslate. AI summaries come from the showcase file or the
   * cloud AI (Mistral / Groq) if configured; otherwise key passages are translated. Default: on when running on Vercel.
   */
  demo: process.env.DEMO_MODE ? bool(process.env.DEMO_MODE) : Boolean(process.env.VERCEL),
  cacheDir: process.env.CACHE_DIR?.trim() || (process.env.VERCEL ? "/tmp/rechtsprechung-cache" : ".cache"),
  forceMock: bool(process.env.FORCE_MOCK_MODE, false),
};

/** Mock mode is on if forced by env, or requested by the client (?mock=1). */
export function isMockRequest(searchParams: URLSearchParams): boolean {
  return config.forceMock || bool(searchParams.get("mock") ?? undefined, false);
}
