// Turn what the user typed into the German query sent to Open Legal Data.
// Shared by the search route and the example-hint checker, so a hint is verified with exactly the query
// a click would run.
import { buildGermanQueries, expandQuery, fixMachineTranslation } from "./legal-glossary";
import { orSupported } from "./oldp";
import { translateQueryToGerman, type TranslationResult } from "./translate";
import type { SearchResponse, SearchWarning } from "./types";

export interface BuiltQuery {
  strict: string;
  relaxed: string | null;
  concepts: SearchResponse["translation"]["concepts"];
  translation: TranslationResult;
  status: SearchResponse["translation"]["status"];
  warnings: SearchWarning[];
  /** True if words outside the glossary needed machine translation. */
  usedTranslation: boolean;
}

export async function buildSearchQuery(query: string): Promise<BuiltQuery> {
  const or = await orSupported();
  const warnings: SearchWarning[] = [];
  const { concepts, remainder } = expandQuery(query);
  // Without recognised concepts, translate the whole query (keeps quotes / AND / OR the user typed).
  const toTranslate = concepts.length ? remainder : query;
  const translation = await translateQueryToGerman(toTranslate);
  let rest = translation.text;
  if (translation.status === "translated" && !/\s/.test(rest.trim())) rest = fixMachineTranslation(rest, or);
  if (translation.status === "offline" && toTranslate.trim()) warnings.push({ code: "translatorOffline" });
  if (translation.status === "quota" && toTranslate.trim()) warnings.push({ code: "translatorQuota" });
  const { strict, relaxed } = buildGermanQueries(concepts, rest, { or });
  const status: SearchResponse["translation"]["status"] = concepts.length
    ? "glossary"
    : translation.status === "quota"
      ? "offline"
      : translation.status;
  return { strict, relaxed, concepts, translation, status, warnings, usedTranslation: translation.status === "translated" };
}
