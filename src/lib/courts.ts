// Court-type inference + static fallback geography (used when the OLDP court index is unavailable).
import type { CourtType, FilterOptions } from "./types";

export const COURT_TYPES: FilterOptions["courtTypes"] = [
  { value: "ordinary", label: "Civil / Criminal (ordinary courts)", examples: "Amtsgericht, Landgericht, OLG/KG, BGH" },
  { value: "labor", label: "Labour (Arbeitsgerichtsbarkeit)", examples: "Arbeitsgericht, LAG, BAG" },
  { value: "administrative", label: "Administrative (Verwaltungsgerichtsbarkeit)", examples: "VG, OVG/VGH, BVerwG" },
  { value: "tax", label: "Tax (Finanzgerichtsbarkeit)", examples: "Finanzgericht, BFH" },
  { value: "social", label: "Social (Sozialgerichtsbarkeit)", examples: "Sozialgericht, LSG, BSG" },
  { value: "constitutional", label: "Constitutional", examples: "BVerfG, Landesverfassungsgerichte" },
  { value: "other", label: "Other / specialised", examples: "BPatG, Anwaltsgerichte, …" },
];

const TYPE_PATTERNS: [CourtType, RegExp][] = [
  ["labor", /arbeitsgericht|\bLAG\b|\bBAG\b|\bArbG\b/i],
  ["tax", /finanzgericht|finanzhof|\bBFH\b|\bFG\b/i],
  ["social", /sozialgericht|\bLSG\b|\bBSG\b|\bSG\b/i],
  ["administrative", /verwaltungsgericht|verwaltungsgerichtshof|\bOVG\b|\bVGH\b|\bVG\b|BVerwG/i],
  ["constitutional", /verfassungsgericht|verfassungsgerichtshof|staatsgerichtshof|BVerfG|\bVerfGH\b/i],
  ["other", /patentgericht|BPatG|anwaltsgericht|anwaltsgerichtshof|dienstgericht|disziplinar|truppendienst|berufsgericht/i],
  ["ordinary", /amtsgericht|landgericht|oberlandesgericht|kammergericht|bundesgerichtshof|bayerisches oberstes landesgericht|\bAG\b|\bLG\b|\bOLG\b|\bKG\b|\bBGH\b|BayObLG/i],
];

/** Infer the branch of jurisdiction from the court name and (optionally) OLDP's jurisdiction field. */
export function inferCourtType(name: string, jurisdiction?: string | null): CourtType {
  const j = (jurisdiction || "").toLowerCase();
  if (j) {
    if (j.includes("arbeit")) return "labor";
    if (j.includes("finanz")) return "tax";
    if (j.includes("sozial")) return "social";
    if (j.includes("verwaltung")) return "administrative";
    if (j.includes("verfassung")) return "constitutional";
    if (j.includes("ordentlich")) return "ordinary";
  }
  for (const [type, re] of TYPE_PATTERNS) if (re.test(name)) return type;
  return "other";
}

/** "Amtsgericht München" → "München"; "LG Frankfurt am Main" → "Frankfurt am Main". Best-effort. */
export function inferCityFromCourtName(name: string): string | null {
  const m = name.match(
    /^(?:Amtsgericht|Landgericht|Oberlandesgericht|Arbeitsgericht|Landesarbeitsgericht|Verwaltungsgericht|Oberverwaltungsgericht|Sozialgericht|Landessozialgericht|Finanzgericht|AG|LG|OLG|ArbG|LAG|VG|OVG|SG|LSG|FG)\s+(.+)$/,
  );
  if (!m) return null;
  const rest = m[1].trim();
  // Skip state-level names ("Landessozialgericht Nordrhein-Westfalen", "Finanzgericht Baden-Württemberg").
  if (STATIC_STATES.some((s) => s.name === rest || rest.startsWith(`${s.name} `))) return null;
  return rest;
}

export function foldName(s: string | null | undefined): string {
  return (s || "")
    .toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** All 16 Bundesländer with major court seats — fallback when OLDP is unreachable. */
export const STATIC_STATES: FilterOptions["states"] = [
  { name: "Baden-Württemberg", cities: ["Freiburg im Breisgau", "Heidelberg", "Karlsruhe", "Mannheim", "Stuttgart", "Tübingen", "Ulm"] },
  { name: "Bayern", cities: ["Augsburg", "Bamberg", "München", "Nürnberg", "Regensburg", "Würzburg"] },
  { name: "Berlin", cities: ["Berlin"] },
  { name: "Brandenburg", cities: ["Cottbus", "Frankfurt (Oder)", "Potsdam"] },
  { name: "Bremen", cities: ["Bremen", "Bremerhaven"] },
  { name: "Hamburg", cities: ["Hamburg"] },
  { name: "Hessen", cities: ["Darmstadt", "Frankfurt am Main", "Gießen", "Kassel", "Wiesbaden"] },
  { name: "Mecklenburg-Vorpommern", cities: ["Greifswald", "Rostock", "Schwerin"] },
  { name: "Niedersachsen", cities: ["Braunschweig", "Celle", "Göttingen", "Hannover", "Oldenburg", "Osnabrück"] },
  { name: "Nordrhein-Westfalen", cities: ["Aachen", "Bielefeld", "Bonn", "Dortmund", "Düsseldorf", "Essen", "Hamm", "Köln", "Münster"] },
  { name: "Rheinland-Pfalz", cities: ["Koblenz", "Mainz", "Trier", "Zweibrücken"] },
  { name: "Saarland", cities: ["Saarbrücken"] },
  { name: "Sachsen", cities: ["Chemnitz", "Dresden", "Leipzig"] },
  { name: "Sachsen-Anhalt", cities: ["Dessau-Roßlau", "Halle (Saale)", "Magdeburg", "Naumburg"] },
  { name: "Schleswig-Holstein", cities: ["Kiel", "Lübeck", "Schleswig"] },
  { name: "Thüringen", cities: ["Erfurt", "Gera", "Jena", "Meiningen", "Weimar"] },
];

/** Federal courts have no Bundesland; OLDP files them under a pseudo-state. */
export const FEDERAL_LABEL = "Bund (federal courts)";
