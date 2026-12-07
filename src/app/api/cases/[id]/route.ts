// GET /api/cases/:id?lang=none|de|en|zh&mock=1&refresh=1
//
// Stage 1 (always, zero AI): original German text, metadata, cited laws, outcome badge.
// Stage 2 (only if lang=de|en|zh): AI summary — showcase file → permanent store → generate
//   (DE+EN with Mistral → Groq, or local Ollama; 繁中 = English summary translated by DeepL).
//   If no AI is available, EN/繁中 readers get a machine translation of the key passages instead.
import { NextRequest, NextResponse } from "next/server";
import { config, isMockRequest } from "@/lib/config";
import { extractKeyPassages } from "@/lib/legal-parser";
import { mockCase } from "@/lib/mock-data";
import { OldpError, getCase } from "@/lib/oldp";
import { allowRequest, clientIp } from "@/lib/store";
import { SummaryError, aiEngine, findSummary, getOrCreate } from "@/lib/summaries";
import { providerChain, translateBatch } from "@/lib/translate";
import type { CaseDetail, CaseDetailResponse, SummaryLang } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300; // first-time generation can take a while (long rulings, local Ollama)

async function keyPassagesResponse(
  detail: CaseDetail,
  lang: "de" | "en" | "zh",
  notice: CaseDetailResponse["summaryNotice"],
  error?: string,
): Promise<CaseDetailResponse> {
  // German readers have the original — passages only make sense as a translation.
  if (lang === "de" || providerChain().length === 0) {
    return { case: detail, lang, summary: null, summaryStatus: "error", summaryNotice: notice, summaryError: error ?? "No AI model is available." };
  }
  // Only the verdict (Tenor): it states the result reliably. Arbitrary text passages are no substitute for a summary.
  const p = extractKeyPassages(detail.text, detail.tenor);
  if (!p.tenor) {
    return { case: detail, lang, summary: null, summaryStatus: "error", summaryNotice: notice, summaryError: error ?? "No AI model is available." };
  }
  const r = await translateBatch([p.tenor], lang === "zh" ? "zt" : "en");
  if (r.translations.some(Boolean)) {
    return {
      case: detail,
      lang,
      summary: null,
      summaryStatus: "passages",
      summaryNotice: notice,
      summaryError: error,
      passages: { tenor: r.translations[0] || null, facts: null, provider: r.providers[0] ?? "cache" },
    };
  }
  return {
    case: detail,
    lang,
    summary: null,
    summaryStatus: "error",
    summaryNotice: notice,
    summaryError: r.status === "quota" ? "Monthly translation budget used up." : r.error ?? error ?? "Translation service not reachable.",
  };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sp = req.nextUrl.searchParams;
  const langParam = (sp.get("lang") ?? "none").toLowerCase();
  const lang: SummaryLang = langParam === "de" || langParam === "en" || langParam === "zh" ? langParam : "none";
  const refresh = sp.get("refresh") === "1" && !config.demo;

  /* ----------------------------------------------------------- mock mode */
  if (isMockRequest(sp) || id.startsWith("mock-")) {
    const m = mockCase(id);
    if (!m) return NextResponse.json({ error: "Mock case not found" }, { status: 404 });
    const body: CaseDetailResponse = {
      case: m.detail,
      lang,
      summary: lang === "none" ? null : m.breakdowns[lang],
      summaryStatus: lang === "none" ? "skipped" : "precomputed",
      summaryMeta: lang === "none" ? undefined : { model: "pre-computed mock", createdAt: "2024-12-01T00:00:00.000Z" },
    };
    return NextResponse.json(body);
  }

  /* ------------------------------------------ stage 1: zero-AI extraction */
  let detail: CaseDetail;
  try {
    detail = await getCase(id);
  } catch (e) {
    const status = e instanceof OldpError && e.status >= 400 ? e.status : 502;
    return NextResponse.json({ error: (e as Error).message }, { status });
  }
  if (lang === "none") {
    const body: CaseDetailResponse = { case: detail, lang, summary: null, summaryStatus: "skipped" };
    return NextResponse.json(body);
  }

  /* ------------------------------------------- stage 2a: stored summary */
  if (!refresh) {
    const found = await findSummary(id, lang);
    if (found) {
      const body: CaseDetailResponse = {
        case: detail,
        lang,
        summary: found.entry.breakdown,
        summaryStatus: found.source === "showcase" ? "precomputed" : "cached",
        summaryMeta: { model: found.entry.model, createdAt: found.entry.createdAt },
      };
      return NextResponse.json(body);
    }
  }

  /* ------------------------------------------- stage 2b: generate (limited) */
  if (aiEngine() === "none") return NextResponse.json(await keyPassagesResponse(detail, lang, "demo-no-ai"));
  if (!(await allowRequest(clientIp(req.headers), "summary", config.limits.summariesPerHour, 3600))) {
    return NextResponse.json(await keyPassagesResponse(detail, lang, "rate-limited", "Too many new summaries from your connection — please wait a little."));
  }
  try {
    const { entry } = await getOrCreate(detail, lang, refresh);
    const body: CaseDetailResponse = {
      case: detail,
      lang,
      summary: entry.breakdown,
      summaryStatus: "generated",
      summaryMeta: { model: entry.model, createdAt: entry.createdAt },
    };
    return NextResponse.json(body);
  } catch (e) {
    const code = e instanceof SummaryError ? e.code : "failed";
    const notice: CaseDetailResponse["summaryNotice"] =
      code === "daily-limit" ? "daily-limit" : aiEngine() === "ollama" ? "ollama-unavailable" : "ai-failed";
    return NextResponse.json(await keyPassagesResponse(detail, lang, notice, (e as Error).message));
  }
}
