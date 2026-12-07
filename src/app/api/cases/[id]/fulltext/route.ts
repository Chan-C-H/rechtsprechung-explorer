// GET /api/cases/:id/fulltext?lang=en|zh&from=0  → one batch of the paragraph-by-paragraph translation.
// The client requests batch after batch (from = previous `next`) until `next` is null.
import { NextRequest, NextResponse } from "next/server";
import { config } from "@/lib/config";
import { translateFullTextBatch } from "@/lib/fulltext";
import { mockCase } from "@/lib/mock-data";
import { OldpError, getCase } from "@/lib/oldp";
import { allowRequest, clientIp } from "@/lib/store";
import type { CaseDetail, FullTextResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const sp = req.nextUrl.searchParams;
  const lang = sp.get("lang") === "zh" ? "zh" : "en";
  const from = Math.max(0, Number.parseInt(sp.get("from") ?? "0", 10) || 0);

  let detail: CaseDetail;
  if (id.startsWith("mock-")) {
    const m = mockCase(id);
    if (!m) return NextResponse.json({ error: "Mock case not found" }, { status: 404 });
    detail = m.detail;
  } else {
    try {
      detail = await getCase(id);
    } catch (e) {
      const status = e instanceof OldpError && e.status >= 400 ? e.status : 502;
      return NextResponse.json({ error: (e as Error).message }, { status });
    }
  }

  if (!(await allowRequest(clientIp(req.headers), "fulltext", config.limits.fullTextBatchesPerHour, 3600))) {
    const body: FullTextResponse = { lang, total: 0, from, next: null, items: [], providers: [], status: "rate-limited" };
    return NextResponse.json(body, { status: 429 });
  }
  return NextResponse.json(await translateFullTextBatch(detail, lang, from));
}
