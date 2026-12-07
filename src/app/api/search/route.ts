// GET /api/search?q=laid%20off&state=…&city=…&courtType=labor&sort=newest&yearFrom=2015&yearTo=2024&offset=0&variant=strict&mock=1
//
// Flow: query → legal glossary (EN/繁體/简体/everyday German → German legal terms)
//       → DeepL or LibreTranslate only for the words the glossary did not cover (skipped if German/offline)
//       → Open Legal Data /cases/search/ (strict query; relaxed fallback if nothing found)
//       → regex outcome badges → post-filter by state/city/court type → fill gaps from the detail endpoint.
import { NextRequest, NextResponse } from "next/server";
import { isMockRequest } from "@/lib/config";
import { buildGermanQueries, expandQuery, fixMachineTranslation } from "@/lib/legal-glossary";
import { mockSearch } from "@/lib/mock-data";
import { OldpError, getCase, searchCases } from "@/lib/oldp";
import { isShowcase, showcaseIds } from "@/lib/showcase";
import { translateQueryToGerman } from "@/lib/translate";
import type { CaseFilters, CaseSummary, CourtType, SearchResponse, SearchWarning, SortOrder } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const COURT_TYPES: CourtType[] = ["ordinary", "labor", "administrative", "tax", "social", "constitutional", "other"];
const SORTS: SortOrder[] = ["relevance", "newest", "oldest"];

const markFeatured = (list: CaseSummary[]) => list.map((r) => (isShowcase(r.id) ? { ...r, featured: true } : r));

const year = (v: string | null) => {
  const n = Number.parseInt(v ?? "", 10);
  return n >= 1800 && n <= 2100 ? n : undefined;
};

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const query = (sp.get("q") ?? "").slice(0, 300);
  const courtType = sp.get("courtType") as CourtType | null;
  const filters: CaseFilters = {
    state: sp.get("state")?.trim() || undefined,
    city: sp.get("city")?.trim() || undefined,
    courtType: courtType && COURT_TYPES.includes(courtType) ? courtType : "",
  };
  const sortParam = sp.get("sort") as SortOrder | null;
  let yearFrom = year(sp.get("yearFrom"));
  let yearTo = year(sp.get("yearTo"));
  if (yearFrom && yearTo && yearFrom > yearTo) [yearFrom, yearTo] = [yearTo, yearFrom];
  const opts = { sort: sortParam && SORTS.includes(sortParam) ? sortParam : ("relevance" as SortOrder), yearFrom, yearTo };
  const offset = Math.max(0, Number.parseInt(sp.get("offset") ?? "0", 10) || 0);
  const requestedVariant = sp.get("variant") === "relaxed" ? "relaxed" : "strict";

  /* ------------------------------------------------------------ mock */
  if (isMockRequest(sp)) {
    const body: SearchResponse = {
      query,
      searchedQuery: query,
      translation: { status: "mock", detectedLanguage: null, concepts: [], variant: "strict" },
      results: offset > 0 ? [] : mockSearch(query, filters, opts),
      nextOffset: null,
      mock: true,
      warnings: [],
    };
    return NextResponse.json(body);
  }

  /* -------------------------------------------- featured showcase list */
  if (sp.get("showcase") === "1") {
    const settled = await Promise.allSettled(showcaseIds.slice(0, 40).map((id) => getCase(id)));
    const results = settled
      .flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .map(({ text, tenor, citations, ...summary }) => summary as CaseSummary);
    const body: SearchResponse = {
      query: "",
      searchedQuery: "",
      translation: { status: "skipped", detectedLanguage: null, concepts: [], variant: "strict" },
      results: markFeatured(results),
      nextOffset: null,
      mock: false,
      warnings: [],
    };
    return NextResponse.json(body);
  }

  /* ------------------------------------- glossary + machine translation */
  const warnings: SearchWarning[] = [];
  const { concepts, remainder } = expandQuery(query);
  // Without recognised concepts, translate the whole query (keeps quotes / AND / OR the user typed).
  const toTranslate = concepts.length ? remainder : query;
  const translation = await translateQueryToGerman(toTranslate);
  let translatedRest = translation.text;
  if (translation.status === "translated" && !/\s/.test(translatedRest.trim())) translatedRest = fixMachineTranslation(translatedRest);
  if (translation.status === "offline" && toTranslate.trim()) warnings.push({ code: "translatorOffline" });
  if (translation.status === "quota" && toTranslate.trim()) warnings.push({ code: "translatorQuota" });
  const { strict, relaxed } = buildGermanQueries(concepts, translatedRest);
  const status: SearchResponse["translation"]["status"] = concepts.length
    ? "glossary"
    : translation.status === "quota"
      ? "offline"
      : translation.status;

  try {
    let variant: "strict" | "relaxed" = requestedVariant === "relaxed" && relaxed ? "relaxed" : "strict";
    let searched = variant === "relaxed" ? relaxed! : strict;
    let res = await searchCases(searched, filters, offset, opts);
    if (variant === "strict" && offset === 0 && res.results.length === 0 && res.nextOffset === null && relaxed) {
      variant = "relaxed";
      searched = relaxed;
      res = await searchCases(searched, filters, offset, opts);
      if (res.results.length) warnings.push({ code: "relaxed" });
    }
    const body: SearchResponse = {
      query,
      searchedQuery: searched,
      translation: { status, detectedLanguage: translation.detectedLanguage, concepts, variant },
      results: markFeatured(res.results),
      nextOffset: res.nextOffset,
      mock: false,
      warnings: [...warnings, ...res.warnings],
    };
    return NextResponse.json(body);
  } catch (e) {
    const code = e instanceof OldpError && e.status >= 400 ? e.status : 502;
    return NextResponse.json(
      {
        error: (e as Error).message,
        hint: "Open Legal Data could not be reached or rejected the request. Turn on Mock mode to test offline.",
        searchedQuery: strict,
      },
      { status: code },
    );
  }
}
