// Open Legal Data (de.openlegaldata.io) client + normalisation.
// Server-only. The API's field names have shifted slightly between versions, so every
// accessor below is defensive (object | id | string).
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { COURT_TYPES, FEDERAL_LABEL, STATIC_STATES, foldName, inferCityFromCourtName, inferCourtType } from "./courts";
import { htmlToText, sanitizeSnippet } from "./html";
import { classifyOutcome, extractCitations, extractTenor, outcomeSource } from "./legal-parser";
import { kvGet, kvSet } from "./store";
import type { CaseDetail, CaseFilters, CaseSummary, CourtInfo, CourtType, FilterOptions, SearchWarning, SortOrder } from "./types";
export type { CaseFilters };

/* eslint-disable @typescript-eslint/no-explicit-any */
type Json = any;

export class OldpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/* ------------------------------------------------------------------------ */
/* HTTP                                                                      */
/* ------------------------------------------------------------------------ */

function headers(): HeadersInit {
  const h: Record<string, string> = { Accept: "application/json" };
  if (config.oldp.token) h.Authorization = `Token ${config.oldp.token}`;
  return h;
}

async function oldpGet(pathOrUrl: string, params?: Record<string, string | number | undefined>): Promise<Json> {
  const url = pathOrUrl.startsWith("http") ? new URL(pathOrUrl) : new URL(config.oldp.apiBase + pathOrUrl);
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  let res: Response;
  try {
    res = await fetch(url, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(25000) });
  } catch (e) {
    throw new OldpError(0, `Open Legal Data API not reachable (${(e as Error).message})`);
  }
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).slice(0, 200);
    const hint = res.status === 429 ? " — rate limit hit; add OLDP_API_TOKEN to .env.local" : "";
    throw new OldpError(res.status, `Open Legal Data API ${res.status}${hint}${body ? `: ${body}` : ""}`);
  }
  return res.json();
}

const resultsOf = (data: Json): Json[] => (Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : []);

async function paginateAll(p: string, pageSize: number, maxPages: number): Promise<Json[]> {
  const out: Json[] = [];
  let next: string | null = null;
  for (let page = 0; page < maxPages; page++) {
    const data: Json = next ? await oldpGet(next) : await oldpGet(p, { limit: pageSize, offset: 0 });
    out.push(...resultsOf(data));
    next = typeof data?.next === "string" ? data.next : null;
    if (!next) break;
  }
  return out;
}

/* ------------------------------------------------------------------------ */
/* Court index (courts + cities + states), cached 24 h in memory and on disk */
/* ------------------------------------------------------------------------ */

interface IndexedCourt {
  id: number | string;
  name: string;
  slug: string | null;
  code: string | null;
  type: CourtType;
  city: string | null;
  state: string | null;
}

interface CourtIndex {
  builtAt: number;
  courts: IndexedCourt[];
}

const INDEX_TTL = 24 * 60 * 60 * 1000;
// v2: includes court codes (e.g. "LGMARBU") so search results that only carry a code can be resolved.
const INDEX_FILE = () => path.resolve(process.cwd(), config.cacheDir, "oldp-court-index-v2.json");

// Survive Next.js dev hot reloads.
const g = globalThis as unknown as {
  __courtIndex?: { index: CourtIndex | null; byId: Map<string, IndexedCourt>; byName: Map<string, IndexedCourt>; failedAt?: number };
  __courtIndexPromise?: Promise<void>;
  __caseCache?: Map<string, { at: number; value: CaseDetail }>;
};

const idOf = (v: Json): string | null =>
  v == null ? null : typeof v === "object" ? (v.id != null ? String(v.id) : null) : /^\d+$/.test(String(v)) ? String(v) : null;

function nameFrom(v: Json, lookup?: Map<string, string>): string | null {
  if (v == null || v === "") return null;
  if (typeof v === "object") return v.name ?? v.title ?? (v.id != null ? lookup?.get(String(v.id)) ?? null : null);
  const s = String(v);
  if (/^\d+$/.test(s)) return lookup?.get(s) ?? null;
  // Hyperlinked serializers return URLs like ".../api/states/3/"
  const urlId = s.match(/\/(\d+)\/?$/)?.[1];
  if (urlId && lookup) return lookup.get(urlId) ?? null;
  return s;
}

async function buildIndex(): Promise<CourtIndex> {
  const [statesRaw, citiesRaw, courtsRaw] = await Promise.all([
    paginateAll("/states/", 100, 3).catch(() => [] as Json[]),
    paginateAll("/cities/", 1000, 10).catch(() => [] as Json[]),
    paginateAll("/courts/", 1000, 10),
  ]);
  const stateNames = new Map<string, string>(statesRaw.map((s: Json) => [String(s.id), String(s.name)]));
  const cityNames = new Map<string, string>();
  const cityState = new Map<string, string>();
  for (const c of citiesRaw) {
    cityNames.set(String(c.id), String(c.name));
    const st = nameFrom(c.state ?? c.state_id, stateNames);
    if (st) cityState.set(String(c.id), st);
  }
  const courts: IndexedCourt[] = courtsRaw
    .filter((c: Json) => c && c.name)
    .map((c: Json) => {
      const cityId = idOf(c.city ?? c.city_id);
      const city = nameFrom(c.city ?? c.city_id, cityNames) ?? inferCityFromCourtName(c.name);
      let state = nameFrom(c.state ?? c.state_id, stateNames) ?? (cityId ? cityState.get(cityId) ?? null : null);
      if (!state && /^Bundes|^BVerfG|^BGH|^BAG|^BFH|^BSG|^BVerwG|^BPatG/.test(c.name)) state = FEDERAL_LABEL;
      if (!state && city) state = STATIC_STATES.find((s) => s.cities.some((x) => foldName(x) === foldName(city)))?.name ?? null;
      return {
        id: c.id,
        name: String(c.name),
        slug: c.slug ?? null,
        code: c.code ? String(c.code) : null,
        type: inferCourtType(String(c.name), c.jurisdiction ?? c.court_type ?? null),
        city,
        state,
      };
    });
  if (courts.length === 0) throw new Error("empty court list");
  return { builtAt: Date.now(), courts };
}

function installIndex(index: CourtIndex | null) {
  const byId = new Map<string, IndexedCourt>();
  const byName = new Map<string, IndexedCourt>();
  for (const c of index?.courts ?? []) {
    byId.set(String(c.id), c);
    byName.set(foldName(c.name), c);
    if (c.slug) byName.set(foldName(c.slug), c);
    if (c.code) byName.set(foldName(c.code), c);
  }
  g.__courtIndex = { index, byId, byName, failedAt: index ? undefined : Date.now() };
}

/** Load (or build) the court index. Never throws; returns null when OLDP is unreachable. */
export async function getCourtIndex() {
  const cur = g.__courtIndex;
  if (cur?.index && Date.now() - cur.index.builtAt < INDEX_TTL) return cur;
  if (cur && !cur.index && cur.failedAt && Date.now() - cur.failedAt < 5 * 60 * 1000) return cur; // back off 5 min

  if (!g.__courtIndexPromise) {
    g.__courtIndexPromise = (async () => {
      try {
        const disk = JSON.parse(await fs.readFile(INDEX_FILE(), "utf8")) as CourtIndex;
        if (Date.now() - disk.builtAt < INDEX_TTL && disk.courts?.length) return installIndex(disk);
      } catch {
        /* no disk cache yet */
      }
      let fresh: CourtIndex;
      try {
        fresh = await buildIndex();
      } catch (e) {
        console.warn("[oldp] court index unavailable:", (e as Error).message);
        installIndex(null);
        return;
      }
      installIndex(fresh); // usable immediately, even if the disk cache below fails (read-only hosts)
      try {
        await fs.mkdir(path.dirname(INDEX_FILE()), { recursive: true });
        await fs.writeFile(INDEX_FILE(), JSON.stringify(fresh));
      } catch (e) {
        console.warn("[oldp] could not write court index cache (kept in memory):", (e as Error).message);
      }
    })().finally(() => {
      g.__courtIndexPromise = undefined;
    });
  }
  await g.__courtIndexPromise;
  return g.__courtIndex!;
}

/* ------------------------------------------------------------------------ */
/* Normalisation                                                             */
/* ------------------------------------------------------------------------ */

type Index = Awaited<ReturnType<typeof getCourtIndex>>;

// OLDP court codes: <type prefix><city abbreviation>, e.g. LGMARBU = Landgericht Marburg, LAGHAM = LAG Hamm.
const COURT_CODE_PREFIXES: [string, string][] = [
  ["BVERFG", "Bundesverfassungsgericht"], ["BVERWG", "Bundesverwaltungsgericht"], ["BPATG", "Bundespatentgericht"],
  ["BAYOBLG", "Bayerisches Oberstes Landesgericht"], ["VERFGH", "Verfassungsgerichtshof"], ["BGH", "Bundesgerichtshof"],
  ["BAG", "Bundesarbeitsgericht"], ["BFH", "Bundesfinanzhof"], ["BSG", "Bundessozialgericht"], ["OLG", "Oberlandesgericht"],
  ["OVG", "Oberverwaltungsgericht"], ["VGH", "Verwaltungsgerichtshof"], ["LAG", "Landesarbeitsgericht"],
  ["LSG", "Landessozialgericht"], ["ARBG", "Arbeitsgericht"], ["KG", "Kammergericht"], ["LG", "Landgericht"],
  ["AG", "Amtsgericht"], ["VG", "Verwaltungsgericht"], ["FG", "Finanzgericht"], ["SG", "Sozialgericht"],
];
const looksLikeCode = (s: string) => /^[A-ZÄÖÜ]{2,}[A-ZÄÖÜ0-9-]*$/.test(s) && s.length >= 3 && !/\s/.test(s);

/** Resolve a bare court code via the index (type prefix + city prefix), else spell out the court type. */
function decodeCourtCode(code: string, idx: Index | null): { name: string; hit?: IndexedCourt } {
  const up = code.toUpperCase();
  const pre = COURT_CODE_PREFIXES.find(([p]) => up.startsWith(p));
  if (!pre) return { name: code };
  const [prefix, typeName] = pre;
  const cityPart = foldName(up.slice(prefix.length)).replace(/\s/g, "");
  if (!cityPart) return { name: typeName };
  const candidates = (idx?.index?.courts ?? []).filter(
    (c) => c.name.startsWith(`${typeName} `) && foldName(c.name.slice(typeName.length)).replace(/\s/g, "").startsWith(cityPart),
  );
  if (candidates.length >= 1) return { name: candidates[0].name, hit: candidates[0] };
  const city = STATIC_STATES.flatMap((s) => s.cities).find((c) => foldName(c).replace(/\s/g, "").startsWith(cityPart));
  return { name: city ? `${typeName} ${city}` : `${typeName} (${code})` };
}

export function normalizeCourt(raw: Json, idx: Index | null, fallbackName?: string | null): CourtInfo {
  let hit: IndexedCourt | undefined;
  const rawId = idOf(raw);
  if (rawId) hit = idx?.byId.get(rawId);
  let rawName: string | null =
    typeof raw === "object" && raw ? raw.name ?? raw.code ?? null : typeof raw === "string" && !/^\d+$/.test(raw) ? raw : fallbackName ?? null;
  if (!hit && rawName) hit = idx?.byName.get(foldName(rawName));
  if (!hit && rawName && looksLikeCode(rawName)) {
    const decoded = decodeCourtCode(rawName, idx);
    hit = decoded.hit;
    rawName = decoded.name;
  }

  const name = hit?.name ?? rawName ?? "Unbekanntes Gericht";
  const city =
    hit?.city ??
    (typeof raw === "object" && raw ? nameFrom(raw.city) : null) ??
    inferCityFromCourtName(name);
  const rawState: string | null = typeof raw === "object" && raw ? nameFrom(raw.state) : null;
  const staticState = city ? STATIC_STATES.find((s) => s.cities.some((x) => foldName(x) === foldName(city)))?.name : undefined;
  const state = hit?.state || rawState || staticState || (/^Bundes/.test(name) ? FEDERAL_LABEL : null);
  return {
    id: hit?.id ?? rawId,
    name,
    type: hit?.type ?? inferCourtType(name, typeof raw === "object" && raw ? raw.jurisdiction : null),
    city,
    state,
  };
}

function sourceUrl(raw: Json): string {
  if (raw?.slug) return `${config.oldp.webBase}/case/${raw.slug}`;
  return `${config.oldp.apiBase}/cases/${raw?.id}/`;
}

const SNIPPET_KEYS = ["text", "snippet", "fragment", "fragments", "highlight", "highlights", "content", "value", "html"];

/** Collect readable text pieces from whatever shape the snippets have (string | string[] | object | object[]). */
function collectSnippetStrings(v: Json, out: string[], depth = 0): void {
  if (v == null || depth > 4 || out.length >= 6) return;
  if (typeof v === "string") {
    // Skip ids, field names and other non-prose values.
    if (v.trim().length >= 12 && /\s/.test(v.trim())) out.push(v);
    return;
  }
  if (Array.isArray(v)) {
    for (const x of v) collectSnippetStrings(x, out, depth + 1);
    return;
  }
  if (typeof v === "object") {
    const keys = Object.keys(v);
    const preferred = keys.filter((k) => SNIPPET_KEYS.includes(k.toLowerCase()));
    for (const k of preferred.length ? preferred : keys) collectSnippetStrings(v[k], out, depth + 1);
  }
}

function snippetOf(raw: Json, text: string): string {
  const pieces: string[] = [];
  collectSnippetStrings(raw?.snippets ?? raw?.highlight ?? raw?.highlights, pieces);
  const unique = [...new Set(pieces.map((p) => p.trim()))].slice(0, 3);
  if (unique.length) return sanitizeSnippet(unique.join(" … "));
  // No highlight available: show the first lines after the Tenor.
  const body = text.replace(/\s+/g, " ").trim();
  return body.slice(0, 280) + (body.length > 280 ? " …" : "");
}

/** Aktenzeichen from known field names, else from an explicit "Aktenzeichen:" label in the document header. */
function fileNumberOf(raw: Json, text: string): string | null {
  const fields = [raw?.file_number, raw?.fileNumber, raw?.aktenzeichen, raw?.file_numbers, raw?.case_number, raw?.az];
  for (const f of fields) {
    const v = Array.isArray(f) ? f.filter(Boolean).join(", ") : f;
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  const labelled = text.slice(0, 2500).match(/(?:Aktenzeichen|Az\.)\s*:?\s*([0-9IVXL][^\n,;]{2,40}?\/\d{2,4}(?:\s?[A-Z]{1,3}\b)?)/);
  return labelled ? labelled[1].trim() : null;
}

function rawText(raw: Json): string {
  return htmlToText(raw?.content ?? raw?.text ?? "");
}

export function toSummary(raw: Json, idx: Index | null): CaseSummary {
  const text = rawText(raw);
  const tenor = extractTenor(text);
  return {
    id: String(raw.id),
    court: normalizeCourt(raw.court ?? raw.court_id, idx, raw.court_name ?? raw.court_title ?? null),
    fileNumber: fileNumberOf(raw, text) ?? "—",
    date: raw.date ? String(raw.date).slice(0, 10) : null,
    decisionType: raw.type ?? raw.decision_type ?? null,
    ecli: raw.ecli || null,
    snippet: snippetOf(raw, text),
    // Without text (e.g. search without return_text) we cannot judge; the detail view re-classifies.
    outcome: text ? classifyOutcome(outcomeSource(text, tenor)) : { label: "UNCLEAR", evidence: [] },
    sourceUrl: sourceUrl(raw),
    isMock: false,
  };
}

/* ------------------------------------------------------------------------ */
/* Filters                                                                   */
/* ------------------------------------------------------------------------ */

const hasFilters = (f: CaseFilters) => Boolean(f.state || f.city || f.courtType);

export interface SearchOptions {
  sort: SortOrder;
  yearFrom?: number;
  yearTo?: number;
}

function inYearRange(c: CaseSummary, o: SearchOptions): boolean {
  if (!c.date || (!o.yearFrom && !o.yearTo)) return true;
  const y = Number(c.date.slice(0, 4));
  return (!o.yearFrom || y >= o.yearFrom) && (!o.yearTo || y <= o.yearTo);
}

export function sortByDate<T extends { date: string | null }>(list: T[], sort: SortOrder): T[] {
  if (sort === "relevance") return list;
  const dir = sort === "oldest" ? 1 : -1;
  return [...list].sort((a, b) => dir * (a.date ?? (dir > 0 ? "9999" : "0000")).localeCompare(b.date ?? (dir > 0 ? "9999" : "0000")));
}

/* ------------------------------------------------------------------------ */
/* Enrichment: search hits sometimes lack the file number, a resolvable court or enough text for the badge.     */
/* Those (and only those) are completed from the case detail endpoint, max 6 in parallel, cached 30 min.       */
/* ------------------------------------------------------------------------ */

const needsEnrichment = (c: CaseSummary) =>
  c.fileNumber === "—" || c.outcome.label === "UNCLEAR" || /^Unbekanntes Gericht$|\(|^[A-ZÄÖÜ0-9]{4,}$/.test(c.court.name);

async function enrich(results: CaseSummary[]): Promise<CaseSummary[]> {
  if (!config.oldp.enrichResults) return results;
  const todo = results.map((r, i) => [r, i] as const).filter(([r]) => needsEnrichment(r)).slice(0, 20);
  const out = [...results];
  const deadline = Date.now() + 15000;
  let next = 0;
  const worker = async () => {
    while (next < todo.length && Date.now() < deadline) {
      const [r, i] = todo[next++];
      try {
        const d = await getCase(r.id);
        out[i] = {
          ...r,
          court: d.court,
          fileNumber: d.fileNumber !== "—" ? d.fileNumber : r.fileNumber,
          date: r.date ?? d.date,
          decisionType: r.decisionType ?? d.decisionType,
          ecli: r.ecli ?? d.ecli,
          outcome: d.outcome.label !== "UNCLEAR" ? d.outcome : r.outcome,
        };
      } catch {
        /* keep the search hit as is */
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return out;
}

export function matchesFilters(c: CaseSummary, f: CaseFilters): boolean {
  if (f.courtType && c.court.type !== f.courtType) return false;
  if (f.state && foldName(c.court.state) !== foldName(f.state)) return false;
  if (f.city) {
    const want = foldName(f.city);
    const have = foldName(c.court.city) || foldName(c.court.name);
    if (!(have === want || have.startsWith(`${want} `) || have.endsWith(` ${want}`) || have.includes(` ${want} `))) return false;
  }
  return true;
}

export async function getFilterOptions(): Promise<FilterOptions> {
  const idx = await getCourtIndex();
  if (!idx.index) return { states: STATIC_STATES, courtTypes: COURT_TYPES, source: "static" };
  const map = new Map<string, Set<string>>();
  for (const c of idx.index.courts) {
    if (!c.state) continue;
    if (!map.has(c.state)) map.set(c.state, new Set());
    if (c.city) map.get(c.state)!.add(c.city);
  }
  const states = [...map.entries()]
    .map(([name, cities]) => ({ name, cities: [...cities].sort((a, b) => a.localeCompare(b, "de")) }))
    .sort((a, b) => (a.name === FEDERAL_LABEL ? 1 : b.name === FEDERAL_LABEL ? -1 : a.name.localeCompare(b.name, "de")));
  return { states: states.length ? states : STATIC_STATES, courtTypes: COURT_TYPES, source: states.length ? "oldp" : "static" };
}

/* ------------------------------------------------------------------------ */
/* Search                                                                    */
/* ------------------------------------------------------------------------ */

// Scan limits for post-filtering (state / city / court type are not REST filters on Open Legal Data).
const MAX_RAW_SCAN = 80; // with filters, scan at most this many raw hits per request
const TARGET_RESULTS = 20;

/* ------------------------------------------------------------------------ */
/* Paging                                                                    */
/*                                                                           */
/* The live API ignores `limit`/`offset` (it always returned the same first */
/* 10 hits), so pages are requested the way the API's own `next` link does */
/* it: ?page=N, ?offset=N, or an opaque cursor that is followed link by     */
/* link. A page cursor in this app = a page index (0, 1, 2 …).               */
/* ------------------------------------------------------------------------ */

type PageStyle = "page" | "offset" | "cursor" | "single";
interface PagerMeta {
  at: number;
  size: number; // items per page, as returned by the API
  style: PageStyle;
  nextUrl: string | null;
  count: number | null;
  chain: string[]; // cursor style: chain[k] = URL of page k+1
}

const pagers = ((globalThis as unknown as { __oldpPagers?: Map<string, PagerMeta> }).__oldpPagers ??= new Map());

function styleOf(next: string | null): PageStyle {
  if (!next) return "single";
  try {
    const u = new URL(next, config.oldp.apiBase);
    if (u.searchParams.has("page")) return "page";
    if (u.searchParams.has("offset")) return "offset";
  } catch {
    /* fall through */
  }
  return "cursor";
}

const pagerKey = (path: string, params: Record<string, string | number | undefined>) =>
  `${path}?${Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join("&")}`;

async function getOrEmpty(url: string): Promise<Json | null> {
  try {
    return await oldpGet(url);
  } catch (e) {
    if (e instanceof OldpError && e.status === 404) return null; // page beyond the end
    throw e;
  }
}

/** Fetch page `index` (0-based) of a list/search endpoint, in whatever paging style the API uses. */
export async function oldpPage(
  path: string,
  params: Record<string, string | number | undefined>,
  index: number,
): Promise<{ items: Json[]; hasMore: boolean; count: number | null; size: number }> {
  const key = pagerKey(path, params);
  let meta = pagers.get(key);
  if (!meta || index === 0 || Date.now() - meta.at > 10 * 60 * 1000) {
    const first = await oldpGet(path, params);
    const items = resultsOf(first);
    const next = typeof first?.next === "string" ? first.next : null;
    meta = {
      at: Date.now(),
      size: Math.max(1, items.length),
      style: styleOf(next),
      nextUrl: next,
      count: typeof first?.count === "number" ? first.count : null,
      chain: next ? [next] : [],
    };
    pagers.set(key, meta);
    if (pagers.size > 300) pagers.delete(pagers.keys().next().value!);
    if (index === 0) return { items, hasMore: Boolean(next), count: meta.count, size: meta.size };
  }
  const m = meta;
  if (m.style === "single" || !m.nextUrl) return { items: [], hasMore: false, count: m.count, size: m.size };

  let data: Json | null;
  if (m.style === "page" || m.style === "offset") {
    const u = new URL(m.nextUrl, config.oldp.apiBase);
    if (m.style === "page") u.searchParams.set("page", String(index + 1));
    else u.searchParams.set("offset", String(index * m.size));
    data = await getOrEmpty(u.toString());
  } else {
    // Opaque cursor: walk the chain of `next` links up to the requested page (remembered for later pages).
    while (m.chain.length < index) {
      const d = await getOrEmpty(m.chain[m.chain.length - 1]);
      if (!d?.next) return { items: [], hasMore: false, count: m.count, size: m.size };
      m.chain.push(d.next);
    }
    data = await getOrEmpty(m.chain[index - 1]);
    if (data?.next && m.chain.length === index) m.chain.push(data.next);
  }
  return { items: resultsOf(data), hasMore: Boolean(data?.next), count: m.count, size: m.size };
}

/** Keep the first occurrence of every case id (a repeated id breaks the results list in the browser). */
export function uniqueById<T extends { id: string }>(list: T[]): T[] {
  const seen = new Set<string>();
  return list.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
}

// Direction of OLDP's order_by=date (not documented) — detected once from real results and remembered.
type DateDir = "desc" | "asc";
const gs = globalThis as unknown as { __oldpDateDir?: DateDir };

function dirOf(page: Json[]): DateDir | null {
  const dates = page.map((r) => String(r?.date ?? "")).filter(Boolean);
  if (dates.length < 2 || dates[0] === dates[dates.length - 1]) return null;
  return dates[0] > dates[dates.length - 1] ? "desc" : "asc";
}

const ES_WINDOW = 10000; // Elasticsearch cannot page beyond 10,000 hits

/**
 * Keyword search. `page` is a page cursor (0, 1, 2 …); the response's `nextOffset` is the cursor for "Load more".
 */
export async function searchCases(
  query: string,
  filters: CaseFilters,
  page = 0,
  opts: SearchOptions = { sort: "relevance" },
): Promise<{ results: CaseSummary[]; nextOffset: number | null; warnings: SearchWarning[] }> {
  const idx = await getCourtIndex();
  const warnings: SearchWarning[] = [];
  if (!idx.index && hasFilters(filters)) {
    warnings.push({ code: "courtIndexUnavailable" });
  }

  // No keyword: the search endpoint requires `text`, so list cases (per matching court) instead.
  if (!query.trim()) return listByFilters(filters, page, idx, warnings, opts);

  const params: Record<string, string | number | undefined> = {
    text: query,
    return_text: 1,
    order_by: opts.sort === "relevance" ? "relevance" : "date",
    start_date: opts.yearFrom ? `${opts.yearFrom}-01-01` : undefined,
    end_date: opts.yearTo ? `${opts.yearTo}-12-31` : undefined,
  };

  // Date order: OLDP has one direction for order_by=date; the other one is read from the last page backwards.
  const first = await oldpPage("/cases/search/", params, 0);
  let reverse = false;
  let totalPages = 1;
  if (opts.sort !== "relevance") {
    gs.__oldpDateDir ??= dirOf(first.items) ?? undefined;
    const dir = gs.__oldpDateDir ?? "desc";
    reverse = (opts.sort === "oldest" && dir === "desc") || (opts.sort === "newest" && dir === "asc");
    if (reverse) {
      if (first.count === null || first.count > ES_WINDOW) {
        warnings.push(first.count === null ? { code: "oldestUnsupported" } : { code: "oldestTooMany", n: first.count });
        reverse = false;
      } else {
        totalPages = Math.max(1, Math.ceil(first.count / first.size));
      }
    }
  }

  const fetchLogical = async (p: number) => {
    if (!reverse) return p === 0 ? first : oldpPage("/cases/search/", params, p);
    const raw = totalPages - 1 - p;
    if (raw < 0) return { items: [] as Json[], hasMore: false, count: first.count, size: first.size };
    const r = raw === 0 ? first : await oldpPage("/cases/search/", params, raw);
    return { ...r, items: [...r.items].reverse(), hasMore: raw > 0 };
  };

  const filtering = hasFilters(filters);
  const results: CaseSummary[] = [];
  let cursor = page;
  let exhausted = false;
  let scanned = 0;
  // Without filters: one API page per request. With filters: scan several pages until enough matches.
  do {
    const { items, hasMore } = await fetchLogical(cursor);
    cursor++;
    scanned += items.length;
    for (const raw of items) {
      const s = toSummary(raw, idx);
      if ((!filtering || matchesFilters(s, filters)) && inYearRange(s, opts)) results.push(s);
    }
    if (items.length === 0 || !hasMore) {
      exhausted = true;
      break;
    }
  } while (filtering && results.length < TARGET_RESULTS && scanned < MAX_RAW_SCAN);

  if (filtering && results.length === 0 && !exhausted) {
    warnings.push({ code: "noFilterMatchesYet", n: scanned });
  }
  return { results: await enrich(uniqueById(results)), nextOffset: exhausted ? null : cursor, warnings };
}

async function listByFilters(filters: CaseFilters, offset: number, idx: Index, warnings: SearchWarning[], opts: SearchOptions) {
  const sort: SortOrder = opts.sort === "relevance" ? "newest" : opts.sort;
  const ordering = sort === "oldest" ? "date" : "-date";
  const dateParams = {
    date_after: opts.yearFrom ? `${opts.yearFrom}-01-01` : undefined,
    date_before: opts.yearTo ? `${opts.yearTo}-12-31` : undefined,
  };
  const courts = (idx.index?.courts ?? []).filter((c) =>
    matchesFilters(
      { court: { id: c.id, name: c.name, type: c.type, city: c.city, state: c.state } } as CaseSummary,
      filters,
    ),
  );

  // No filters or no index: all cases in date order, post-filtered.
  if (!hasFilters(filters) || !idx.index) {
    const { items, hasMore } = await oldpPage("/cases/", { ordering, ...dateParams }, offset);
    const page = items
      .map((r) => toSummary(r, idx))
      .filter((s) => matchesFilters(s, filters) && inYearRange(s, opts));
    return { results: await enrich(uniqueById(sortByDate(page, sort))), nextOffset: hasMore ? offset + 1 : null, warnings };
  }
  if (courts.length === 0) {
    warnings.push({ code: "noCourtMatches" });
    return { results: [], nextOffset: null, warnings };
  }
  // Page through courts: each "page" queries up to 6 courts in parallel.
  const COURTS_PER_PAGE = 6;
  const slice = courts.slice(offset, offset + COURTS_PER_PAGE);
  const settled = await Promise.allSettled(
    slice.map((c) => oldpGet("/cases/", { court_id: c.id, limit: 8, ordering, ...dateParams })),
  );
  const results = sortByDate(
    settled
      .flatMap((r) => (r.status === "fulfilled" ? resultsOf(r.value) : []))
      .map((r) => toSummary(r, idx))
      .filter((s) => inYearRange(s, opts)),
    sort,
  );
  if (settled.some((r) => r.status === "rejected")) warnings.push({ code: "someCourtsFailed" });
  warnings.push({ code: "tipKeyword" });
  const next = offset + COURTS_PER_PAGE;
  return { results: await enrich(uniqueById(results)), nextOffset: next < courts.length ? next : null, warnings };
}

/* ------------------------------------------------------------------------ */
/* Case detail                                                               */
/* ------------------------------------------------------------------------ */

const CASE_TTL = 30 * 60 * 1000;

export async function getCase(id: string): Promise<CaseDetail> {
  if (!/^\d+$/.test(id)) throw new OldpError(400, "Invalid case id");
  g.__caseCache ??= new Map();
  const hit = g.__caseCache.get(id);
  if (hit && Date.now() - hit.at < CASE_TTL) return hit.value;

  const [raw, idx] = await Promise.all([oldpGet(`/cases/${id}/`), getCourtIndex()]);
  const text = rawText(raw);
  const tenor = extractTenor(text);
  const detail: CaseDetail = {
    ...toSummary(raw, idx),
    text,
    tenor,
    citations: extractCitations(text),
    outcome: classifyOutcome(outcomeSource(text, tenor)),
  };
  g.__caseCache.set(id, { at: Date.now(), value: detail });
  if (g.__caseCache.size > 100) g.__caseCache.delete(g.__caseCache.keys().next().value!);
  return detail;
}

/* ------------------------------------------------------------------------ */
/* Query capabilities                                                        */
/* ------------------------------------------------------------------------ */

/** Number of hits for a search text (null if the API is unreachable). */
export async function searchCount(text: string, extra: Record<string, string | number | undefined> = {}): Promise<number | null> {
  try {
    const data = await oldpGet("/cases/search/", { text, limit: 1, offset: 0, return_text: 0, ...extra });
    return typeof data?.count === "number" ? data.count : resultsOf(data).length;
  } catch {
    return null;
  }
}

const gq = globalThis as unknown as { __orSupport?: { at: number; value: boolean } };

/**
 * Does the live search treat OR as an operator? Measured once (two cheap requests) and remembered for 7 days:
 * with OR, "A OR B" finds MORE than "A"; if OR is read as a plain word (all words required), it finds fewer.
 */
export async function orSupported(): Promise<boolean> {
  if (gq.__orSupport && Date.now() - gq.__orSupport.at < 24 * 3600 * 1000) return gq.__orSupport.value;
  const stored = await kvGet<{ value: boolean; at: number }>("oldp:or-support:v1");
  if (stored && Date.now() - stored.at < 7 * 24 * 3600 * 1000) {
    gq.__orSupport = stored;
    return stored.value;
  }
  const [single, either] = await Promise.all([searchCount("Verkehrsunfall"), searchCount("Verkehrsunfall OR Mietminderung")]);
  if (single === null || either === null) return false; // unknown → safe plain-AND queries (not remembered)
  const value = either > single;
  gq.__orSupport = { at: Date.now(), value };
  await kvSet("oldp:or-support:v1", gq.__orSupport);
  console.log(`[oldp] OR operator ${value ? "supported" : "NOT supported"} (single=${single}, either=${either})`);
  return value;
}
