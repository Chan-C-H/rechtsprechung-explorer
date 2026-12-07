// POST /api/translate  { target: "en" | "zt", texts: string[] }  →  { translations: (string|null)[], status }
// German → English / Traditional Chinese (繁體中文) via DeepL (or LibreTranslate locally), cached permanently.
// Used for result snippets; the original German stays available in the UI.
import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { allowRequest, clientIp } from "@/lib/store";
import { translateBatch } from "@/lib/translate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_TEXTS = 40;
const MAX_CHARS = 1500;

export async function POST(req: NextRequest) {
  let body: { target?: string; texts?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const target = body.target === "en" || body.target === "zt" ? body.target : null;
  if (!target) return NextResponse.json({ error: 'target must be "en" or "zt"' }, { status: 400 });
  if (!Array.isArray(body.texts) || body.texts.length > MAX_TEXTS) {
    return NextResponse.json({ error: `texts must be an array of at most ${MAX_TEXTS} strings` }, { status: 400 });
  }
  if (!(await allowRequest(clientIp(req.headers), "excerpts", config.limits.excerptBatchesPerHour, 3600))) {
    return NextResponse.json({ translations: [], status: "quota", provider: "none", providers: [], error: "rate-limited" }, { status: 429 });
  }
  const texts = body.texts.map((t) => (typeof t === "string" ? t.slice(0, MAX_CHARS) : ""));
  const result = await translateBatch(texts, target);
  return NextResponse.json(result);
}
