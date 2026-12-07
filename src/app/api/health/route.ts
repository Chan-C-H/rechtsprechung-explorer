// GET /api/health → which services are up (status dots in the header), budgets and demo info.
import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { ollamaHealth } from "@/lib/ollama";
import { cloudHealth } from "@/lib/cloud-ai";
import { showcaseIds } from "@/lib/showcase";
import { budgetUsed, kvBackend } from "@/lib/store";
import { aiEngine } from "@/lib/summaries";
import { translatorHealth } from "@/lib/translate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const engine = aiEngine();
  const [tr, ol, oldp, aiToday, cloud] = await Promise.all([
    translatorHealth(),
    engine === "ollama" ? ollamaHealth() : Promise.resolve({ up: false, modelAvailable: false, model: config.ollama.model }),
    fetch(`${config.oldp.apiBase}/states/?limit=1`, { signal: AbortSignal.timeout(4000), cache: "no-store" })
      .then((r) => r.ok)
      .catch(() => false),
    budgetUsed(`ai-${new Date().toISOString().slice(0, 10)}`),
    engine === "mistral" || engine === "groq" ? cloudHealth() : Promise.resolve([]),
  ]);
  const cloudOk = cloud.filter((c) => c.ok);
  return NextResponse.json({
    demo: config.demo,
    // AI summaries
    ai: engine, // "mistral" | "groq" | "ollama" | "none"
    aiFallback: engine === "mistral" && config.groq.key ? "groq" : null,
    aiModel: cloud.length ? cloud.map((c) => c.model ?? `${c.provider}: —`).join(" · ") : config.ollama.model,
    // Green only if a provider really accepts the key and has a usable model
    aiOk: engine === "mistral" || engine === "groq" ? cloudOk.length > 0 : engine === "ollama" ? ol.up && ol.modelAvailable : false,
    aiProviders: cloud, // [{ provider, ok, model?, error? }]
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
