// GET /api/examples?lang=en|de|zt&mock=1 → search hints verified to return decisions (cached 7 days).
import { NextRequest, NextResponse } from "next/server";
import { isMockRequest } from "@/lib/config";
import { verifiedExamples } from "@/lib/examples";
import type { UiLang } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const l = sp.get("lang");
  const lang: UiLang = l === "de" || l === "zt" ? l : "en";
  return NextResponse.json({ lang, examples: await verifiedExamples(lang, isMockRequest(sp)) });
}
