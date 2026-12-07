// GET /api/filters?mock=1 → Bundesländer with their court cities + court types.
// Built from OLDP /courts/, /states/, /cities/ (cached 24 h); static list when offline or in mock mode.
import { NextRequest, NextResponse } from "next/server";
import { isMockRequest } from "@/lib/config";
import { COURT_TYPES, STATIC_STATES } from "@/lib/courts";
import { getFilterOptions } from "@/lib/oldp";
import type { FilterOptions } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (isMockRequest(req.nextUrl.searchParams)) {
    const body: FilterOptions = { states: STATIC_STATES, courtTypes: COURT_TYPES, source: "static" };
    return NextResponse.json(body);
  }
  return NextResponse.json(await getFilterOptions());
}
