// GET /api/health → which services are up (status dots in the header), budgets and demo info.
import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { ollamaHealth } from "@/lib/ollama";
import { showcaseIds } from "@/lib/showcase";
import { budgetUsed, kvBackend } from "@/lib/store";
import { aiEngine } from "@/lib/summaries";
import { translatorHealth } from "@/lib/translate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const engine = aiEngine();
  const [tr, ol, oldp, aiToday] = await Promise.all([
    translatorHealth(),
    engine === "ollama" ? ollamaHealth() : Promise.resolve({ up: false, modelAvailable: false, model: config.ollama.model }),
    fetch(`${config.oldp.apiBase}/states/?limit=1`, { signal: AbortSignal.timeout(4000), cache: "no-store" })
      .then((r) => r.ok)
      .catch(() => false),
    budgetUsed(`ai-${new Date().toISOString().slice(0, 10)}`),
  ]);
  return NextResponse.json({
    demo: config.demo,
    // AI summaries
    ai: engine, // "mistral" | "groq" | "ollama" | "none"
    aiFallback: engine === "mistral" && config.groq.key ? "groq" : null,
    aiModel: engine === "mistral" ? config.mistral.model : engine === "groq" ? config.groq.model : config.ollama.model,
    aiOk: engine === "mistral" || engine === "groq" ? true : engine === "ollama" ? ol.up && ol.modelAvailable : false,
    aiToday,
    aiDailyLimit: config.ai.dailyLimit,
    // translation
    translator: tr.provider,
    translatorChain: tr.chain,
    translatorOk: tr.ok,
    translatorUsage: tr.usage,
    // legacy fields used by the showcase script
    ollama: ol.up,
    ollamaModel: config.ollama.model,
    ollamaModelAvailable: ol.modelAvailable,
    oldp,
    oldpToken: Boolean(config.oldp.token),
    storage: kvBackend(),
    forceMock: config.forceMock,
    showcaseCount: showcaseIds.length,
  });
}
