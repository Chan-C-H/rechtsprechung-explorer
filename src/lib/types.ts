// Shared types between API routes and UI.

export type CourtType =
  | "ordinary" // Amtsgericht, Landgericht, OLG/KG, BGH (civil + criminal + family)
  | "labor" // ArbG, LAG, BAG
  | "administrative" // VG, OVG/VGH, BVerwG
  | "tax" // FG, BFH
  | "social" // SG, LSG, BSG
  | "constitutional" // BVerfG, Landesverfassungsgerichte
  | "other"; // BPatG, Anwalts-/Disziplinargerichte, unknown

export type OutcomeLabel =
  | "PLAINTIFF_WON"
  | "DEFENDANT_WON"
  | "PARTIAL"
  | "DISMISSED"
  | "UNCLEAR";

export interface OutcomeResult {
  label: OutcomeLabel;
  /** Short German phrases from the Tenor that triggered the label (for transparency). */
  evidence: string[];
}

export interface Citation {
  /** Normalised code, e.g. "BGB", "SGB V", "GG" */
  code: string;
  /** Unique references within that code, e.g. ["§ 823 Abs. 1", "§ 253 Abs. 2"] */
  refs: string[];
}

export interface CourtInfo {
  id: number | string | null;
  name: string;
  type: CourtType;
  city: string | null;
  state: string | null;
}

export type SortOrder = "relevance" | "newest" | "oldest";

/** Search notices as codes, so the UI can show them in EN / DE / 繁中. */
export type SearchWarningCode =
  | "courtIndexUnavailable"
  | "oldestUnsupported"
  | "oldestTooMany"
  | "noFilterMatchesYet"
  | "noCourtMatches"
  | "someCourtsFailed"
  | "tipKeyword"
  | "translatorOffline"
  | "translatorQuota"
  | "relaxed";
export interface SearchWarning {
  code: SearchWarningCode;
  n?: number;
}

/** Interface language. "zt" = Traditional Chinese (繁體中文). */
export type UiLang = "en" | "de" | "zt";

export interface CaseFilters {
  state?: string;
  city?: string;
  courtType?: CourtType | "";
}

export interface CaseSummary {
  id: string;
  court: CourtInfo;
  fileNumber: string; // Aktenzeichen
  date: string | null; // ISO yyyy-mm-dd
  decisionType: string | null; // Urteil, Beschluss, ...
  ecli: string | null;
  /** Snippet; may contain <em>…</em> highlight markers only (everything else stripped). */
  snippet: string;
  outcome: OutcomeResult;
  sourceUrl: string;
  isMock: boolean;
  /** Has a pre-generated AI summary in data/showcase.json (shown with a ★ in the list). */
  featured?: boolean;
  /** Pre-translated snippets (mock mode only; live snippets are translated on demand via /api/translate). */
  snippetI18n?: Partial<Record<"en" | "zt", string>>;
}

export interface CaseDetail extends CaseSummary {
  /** Full German ruling text, HTML stripped, paragraphs kept as \n\n. */
  text: string;
  tenor: string | null;
  citations: Citation[];
}

export type SummaryLang = "none" | "de" | "en" | "zh";

export interface CaseBreakdown {
  legalArea: string;
  parties: {
    claimant: string; // plaintiff / appellant / prosecution
    respondent: string; // defendant / respondent / authority
    description: string; // e.g. "Employee vs. Employer"
  };
  plainSummary: string;
  keyIssue: string;
  arguments: {
    claimant: string[];
    respondent: string[];
  };
  ruling: {
    winner: string;
    decision: string;
    reasoning: string;
  };
}

export type SummaryStatus = "skipped" | "cached" | "generated" | "precomputed" | "passages" | "error";

/** Machine translation of the key passages — used when no AI summary is available (e.g. online demo). */
export interface KeyPassages {
  tenor: string | null; // operative part
  facts: string | null; // beginning of the facts / reasons
  provider: string; // "deepl" | "libretranslate"
}

export interface CaseDetailResponse {
  case: CaseDetail;
  lang: SummaryLang;
  summary: CaseBreakdown | null;
  summaryStatus: SummaryStatus;
  summaryMeta?: { model: string; createdAt: string };
  summaryError?: string;
  /** Why there is no AI summary. */
  summaryNotice?: "demo-no-ai" | "ollama-unavailable" | "ai-failed" | "daily-limit" | "rate-limited";
  passages?: KeyPassages;
}

export interface SearchResponse {
  query: string;
  searchedQuery: string;
  translation: {
    status: "translated" | "already-german" | "offline" | "skipped" | "mock" | "glossary";
    detectedLanguage: string | null;
    /** Legal concepts recognised by the glossary, with the German terms searched for. */
    concepts: { id: string; matched: string; de: string[] }[];
    /** "strict" = all concepts required; "relaxed" = any term (automatic fallback when strict found nothing). */
    variant: "strict" | "relaxed";
  };
  results: CaseSummary[];
  nextOffset: number | null;
  mock: boolean;
  warnings: SearchWarning[];
}

export interface FilterOptions {
  states: { name: string; cities: string[] }[];
  courtTypes: { value: CourtType; label: string; examples: string }[];
  source: "oldp" | "static";
}

/** One batch of the paragraph-by-paragraph full-text translation. */
export interface FullTextResponse {
  lang: "en" | "zh";
  total: number; // number of paragraphs in the decision
  from: number;
  next: number | null; // index of the next untranslated batch, null when done
  items: { i: number; de: string; tr: string | null }[];
  providers: string[];
  status: "ok" | "partial" | "quota" | "offline" | "rate-limited";
  error?: string;
}
