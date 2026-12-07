// Zero-AI extraction for German court decisions:
//   1. extractCitations()  – statutory citations (§/Art. … BGB, StGB, SGB V, …)
//   2. extractTenor()      – the operative part of the ruling (Tenor)
//   3. classifyOutcome()   – rule-based procedural outcome badge from Tenor + Kostenentscheidung
//
// Everything here is pure TypeScript with no dependencies, so it runs in API routes,
// in the browser, or in `npm run test:parser`.

import type { Citation, OutcomeLabel, OutcomeResult } from "./types";

/* ------------------------------------------------------------------------ */
/* 1. Statutory citations                                                    */
/* ------------------------------------------------------------------------ */

/**
 * Codes we recognise. Order matters only for readability; the regex sorts by length
 * so that e.g. "BGBl" is never read as "BGB" and "StPO" wins over "StP…".
 */
export const LAW_CODES = [
  // Civil / commercial / procedure
  "BGB", "EGBGB", "HGB", "ZPO", "FamFG", "GVG", "InsO", "ZVG", "WEG", "BetrKV", "HeizkostenV",
  "GmbHG", "AktG", "UmwG", "GenG", "PartGG", "VVG", "PflVG", "StVG", "StVO", "StVZO", "FZV",
  "ProdHaftG", "UWG", "UrhG", "MarkenG", "PatG", "GebrMG", "DesignG", "GWB", "TMG", "TTDSG", "TDDDG",
  "DSGVO", "BDSG", "AGG", "RDG", "BRAO", "RVG", "GKG", "FamGKG", "JVEG", "ErbbauRG", "BeurkG", "GBO",
  "KAGB", "WpHG", "WpÜG", "KWG", "ZAG", "VersAusglG", "UnterhVG", "LPartG", "BtOG", "VBVG",
  // Criminal
  "StGB", "StPO", "JGG", "OWiG", "BtMG", "WaffG", "AufenthG", "AsylG", "IfSG", "AO", "BKAG", "BZRG",
  // Labour
  "KSchG", "BetrVG", "TzBfG", "ArbGG", "ArbZG", "BUrlG", "EFZG", "MiLoG", "NachwG", "MuSchG", "BEEG",
  "AÜG", "TVG", "BPersVG", "GewO", "AEntG", "PflegeZG", "FPfZG",
  // Administrative / public
  "GG", "VwGO", "VwVfG", "VwZG", "VwVG", "BauGB", "BauNVO", "BImSchG", "UVPG", "BNatSchG", "WHG",
  "KrWG", "AEG", "PBefG", "LuftVG", "FeV", "BBG", "BeamtStG", "BVerfGG", "PassG", "PAuswG", "StAG",
  "BAföG", "WoGG", "BKGG", "IFG", "UIG", "VersG", "BWahlG", "PartG", "RStV", "MStV", "GastG", "GlüStV",
  // Tax
  "EStG", "EStDV", "UStG", "UStDV", "KStG", "GewStG", "ErbStG", "GrEStG", "GrStG", "BewG", "UmwStG",
  "InvStG", "AStG", "FGO", "SolZG", "KraftStG", "StromStG", "EnergieStG", "LStDV",
  // Social (SGB books handled by a dedicated pattern below)
  "SGG", "SGB", "AsylbLG", "BVG", "OEG", "SVG", "KVLG", "WBVG",
  // EU
  "AEUV", "EUV", "GRCh", "EMRK", "Rom I-VO", "Rom II-VO", "Brüssel Ia-VO", "EuGVVO",
] as const;

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// "SGB V", "SGB XII", "SGB II" … (roman numerals I–XIV); must come before plain "SGB".
const SGB_BOOK = String.raw`SGB\s?(?:XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)(?![A-Za-z])`;
const CODE_ALT = [SGB_BOOK, ...[...LAW_CODES].sort((a, b) => b.length - a.length).map(escapeRe)].join("|");

// One section reference: "823", "823 Abs. 1", "626 Abs. 2 S. 1", "1 Abs. 2 Satz 3 Nr. 2 Buchst. a", "823a"
const SECTION = String.raw`\d+\s?[a-z]?(?:\s*(?:Abs\.?|Absatz)\s*\d+[a-z]?)?(?:\s*(?:S\.|Satz)\s*\d+)?(?:\s*(?:Nr\.?|Nummer)\s*\d+[a-z]?)?(?:\s*(?:Buchst\.?|lit\.?)\s*[a-z]{1,2}\)?)?(?:\s*(?:S\.|Satz)\s*\d+)?(?:\s*(?:Alt\.|Var\.|Hs\.|Halbs\.)\s*\d+)?(?:\s*ff?\.)?`;
// Continuation inside a list: ", 281", " und 283", " bis 290", ", Abs. 2" (same §)
const CONT = String.raw`(?:\s*(?:,|;|\bund\b|\bsowie\b|\boder\b|\bbis\b|–|-|\bi\.\s?V\.\s?m\.)\s*(?:(?:§§?|Art\.)\s*)?(?:${SECTION}|(?:Abs\.?|Absatz)\s*\d+[a-z]?(?:\s*(?:S\.|Satz)\s*\d+)?))`;

const CITATION_RE = new RegExp(
  String.raw`(§§?|Art\.|Artt\.|Artikel)\s*(${SECTION}${CONT}*)\s*(?:der|des|dem|im|in)?\s*(${CODE_ALT})(?![A-Za-zÄÖÜäöüß])`,
  "g",
);

function normalizeCode(raw: string): string {
  const s = raw.replace(/\s+/g, " ").trim();
  const sgb = s.match(/^SGB\s?([IVX]+)$/);
  if (sgb) return `SGB ${sgb[1]}`;
  return s;
}

function normalizeRef(prefix: "§" | "Art.", body: string): string {
  return `${prefix} ${body
    .replace(/\s+/g, " ")
    .replace(/\bAbsatz\b/g, "Abs.")
    .replace(/\bAbs(?!\.)\b/g, "Abs.")
    .replace(/\bSatz\b/g, "S.")
    .replace(/\bNummer\b/g, "Nr.")
    .replace(/\bNr(?!\.)\b/g, "Nr.")
    .replace(/(\d)\s([a-z])\b/g, "$1$2")
    .trim()}`;
}

/** Split "280 Abs. 1, 281 und 283" into ["280 Abs. 1", "281", "283"]; "823 Abs. 1, Abs. 2" → ["823 Abs. 1", "823 Abs. 2"]. */
function splitSectionList(list: string): string[] {
  const parts = list
    .split(/\s*(?:,|;|\bund\b|\bsowie\b|\boder\b|\bi\.\s?V\.\s?m\.)\s*/)
    .map((p) => p.replace(/^(?:§§?|Art\.)\s*/, "").trim())
    .filter(Boolean);
  const out: string[] = [];
  let lastBase = "";
  let lastHadAbs = false;
  for (const part of parts) {
    // "§ 17 Abs. 1, 2 StVG" → the bare "2" is a second Absatz of § 17, not § 2.
    if (lastHadAbs && lastBase && /^\d$/.test(part)) {
      out.push(`${lastBase} Abs. ${part}`);
      continue;
    }
    // Ranges "1 bis 5" / "1–5" are kept as one reference.
    if (/^(?:Abs\.?|Absatz)\s*\d/.test(part) && lastBase) {
      out.push(`${lastBase} ${part}`);
      continue;
    }
    const base = part.match(/^\d+\s?[a-z]?/)?.[0]?.replace(/\s/g, "");
    if (base) lastBase = base;
    lastHadAbs = /Abs\.?|Absatz/.test(part);
    out.push(part);
  }
  return out;
}

export function extractCitations(text: string): Citation[] {
  if (!text) return [];
  const byCode = new Map<string, Set<string>>();
  for (const m of text.matchAll(CITATION_RE)) {
    const prefix: "§" | "Art." = m[1].startsWith("§") ? "§" : "Art.";
    const code = normalizeCode(m[3]);
    const refs = splitSectionList(m[2]).map((r) => normalizeRef(prefix, r));
    if (!byCode.has(code)) byCode.set(code, new Set());
    const set = byCode.get(code)!;
    refs.forEach((r) => set.add(r));
  }
  const sortKey = (r: string) => {
    const n = r.match(/\d+/);
    return n ? Number(n[0]) : 0;
  };
  return [...byCode.entries()]
    .map(([code, refs]) => ({ code, refs: [...refs].sort((a, b) => sortKey(a) - sortKey(b) || a.localeCompare(b, "de")) }))
    .sort((a, b) => b.refs.length - a.refs.length || a.code.localeCompare(b.code, "de"));
}

/* ------------------------------------------------------------------------ */
/* 2. Tenor extraction                                                       */
/* ------------------------------------------------------------------------ */

const TENOR_START = /(?:^|\n)\s*(?:Tenor|Urteilsformel|Entscheidungsformel|Beschlussformel)\s*:?\s*\n?/i;
const TENOR_END =
  /\n\s*(?:Tatbestand|Gründe|Entscheidungsgründe|Sachverhalt|Rechtsmittelbelehrung|Begründung|I\.\s|A\.\s|Leitsatz|Leitsätze|Orientierungssatz)\b/i;
// Phrases that only appear in a Tenor — used when there is no "Tenor" heading.
const TENOR_HINT =
  /(wird|werden)\s+(?:kostenpflichtig\s+)?(verurteilt|abgewiesen|zurückgewiesen|verworfen|aufgehoben|freigesprochen)|Kosten des (?:Rechtsstreits|Verfahrens)/i;

export function extractTenor(text: string): string | null {
  if (!text) return null;
  const start = text.match(TENOR_START);
  if (start && start.index !== undefined) {
    const rest = text.slice(start.index + start[0].length);
    const end = rest.search(TENOR_END);
    const tenor = (end > 0 ? rest.slice(0, end) : rest.slice(0, 2500)).trim();
    if (tenor.length > 10) return tenor.slice(0, 4000);
  }
  // Fallback: the Tenor is almost always in the first part of the decision.
  const head = text.slice(0, 3500);
  const end = head.search(TENOR_END);
  const candidate = (end > 0 ? head.slice(0, end) : head).trim();
  return TENOR_HINT.test(candidate) ? candidate : null;
}

/* ------------------------------------------------------------------------ */
/* 3. Outcome classification                                                 */
/* ------------------------------------------------------------------------ */

type Rule = { re: RegExp; weight: number };

// Words for the party that started the proceedings (or the appeal).
const CLAIMANT = String.raw`(?:Kläger(?:in|s|innen)?|Klägerseite|Antragsteller(?:in|s|innen)?|Berufungskläger(?:in|s)?|Revisionskläger(?:in|s)?|Beschwerdeführer(?:in|s)?|Rechtsbeschwerdeführer(?:in|s)?|Staatsanwaltschaft|Nebenkläger(?:in|s)?|Gläubiger(?:in|s)?)`;
// Words for the other side.
const RESPONDENT = String.raw`(?:Beklagte[nr]?|Beklagtenseite|Antragsgegner(?:in|s)?|Berufungsbeklagte[nr]?|Revisionsbeklagte[nr]?|Beschwerdegegner(?:in|s)?|Angeklagte[nr]?|Betroffene[nr]?|Schuldner(?:in|s)?|Finanzamt(?:es|s)?|Behörde|Beigeladene[nr]?)`;

const PARTIAL_RULES: Rule[] = [
  { re: /im Übrigen (?:wird|werden) (?:die )?(?:Klage|Berufung|Revision|Beschwerde|Anträge?|Antrag)[^.]{0,60}?(?:abgewiesen|zurückgewiesen|verworfen)/i, weight: 4 },
  { re: /im Übrigen (?:wird|werden)[^.]{0,80}?(?:abgewiesen|zurückgewiesen)/i, weight: 3 },
  { re: /(?:Klage|Berufung|Revision)[^.]{0,40}?(?:teilweise|zum Teil) (?:begründet|stattgegeben|abgeändert)/i, weight: 3 },
  { re: /teilweise (?:abgeändert|aufgehoben|stattgegeben)/i, weight: 3 },
  { re: /Kosten[^.]{0,80}?gegeneinander aufgehoben/i, weight: 3 },
  { re: /Kosten[^.]{0,160}?(?:zu|von)\s*\d{1,2}(?:[.,]\d+)?\s*%[^.]{0,120}?(?:zu|von)\s*\d{1,2}(?:[.,]\d+)?\s*%/i, weight: 3 },
  { re: /Kosten[^.]{0,160}?(?:zu\s*)?\d+\/\d+[^.]{0,120}?\d+\/\d+/i, weight: 3 },
  { re: /Von den Kosten[^.]{0,200}?tragen/i, weight: 2 },
];

const DEFENDANT_RULES: Rule[] = [
  { re: /(?:Angeklagte[nr]?|Betroffene[nr]?) wird freigesprochen/i, weight: 5 },
  { re: new RegExp(String.raw`Auf die (?:Berufung|Revision|Beschwerde|Rechtsbeschwerde|Nichtzulassungsbeschwerde) d(?:es|er) ${RESPONDENT}[^.]{0,200}?(?:abgeändert|aufgehoben)[^.]{0,200}?(?:Klage|Antrag)[^.]{0,40}?abgewiesen`, "i"), weight: 6 },
  { re: new RegExp(String.raw`Auf die (?:Berufung|Revision|Beschwerde|Rechtsbeschwerde) d(?:es|er) ${RESPONDENT}[^.]{0,200}?(?:abgeändert|aufgehoben)`, "i"), weight: 4 },
  { re: /(?:Klage|Antrag)[^.]{0,30}?wird[^.]{0,30}?als unzulässig abgewiesen/i, weight: 1 },
  // Criminal / enforcement orders that favour the accused or convicted person
  { re: /(?:Vollstreckung|Strafrest|Reststrafe|Unterbringung)[^.]{0,160}?zur Bewährung ausgesetzt/i, weight: 4 },
  { re: /Unterbringung[^.]{0,160}?für erledigt erklärt/i, weight: 4 },
  { re: /Das (?:Straf)?[Vv]erfahren wird[^.]{0,60}?eingestellt/i, weight: 3 },
  { re: /Haftbefehl[^.]{0,120}?(?:wird|werden)[^.]{0,30}?aufgehoben/i, weight: 3 },
];

const PLAINTIFF_RULES: Rule[] = [
  { re: new RegExp(String.raw`(?:Die|Der|Das) ${RESPONDENT} (?:wird|werden)[^.]{0,40}?verurteilt`, "i"), weight: 4 },
  { re: /(?:Angeklagte[nr]?)[^.]{0,80}?(?:wird|ist)[^.]{0,60}?(?:schuldig|verurteilt)/i, weight: 4 },
  { re: /Es wird festgestellt, dass/i, weight: 3 },
  { re: /(?:Bescheid|Verwaltungsakt|Widerspruchsbescheid|Einspruchsentscheidung|Verfügung|Steuerbescheid)[^.]{0,200}?(?:wird|werden)[^.]{0,40}?aufgehoben/i, weight: 4 },
  { re: /(?:wird|werden) verpflichtet/i, weight: 3 },
  { re: new RegExp(String.raw`Auf die (?:Berufung|Revision|Beschwerde|Rechtsbeschwerde|Verfassungsbeschwerde|Nichtzulassungsbeschwerde) d(?:es|er) ${CLAIMANT}[^.]{0,250}?(?:abgeändert|aufgehoben)`, "i"), weight: 4 },
  { re: /(?:Kündigung|Arbeitsverhältnis)[^.]{0,200}?nicht aufgelöst/i, weight: 4 },
  { re: /(?:Klage|Antrag|Verfassungsbeschwerde)[^.]{0,40}?(?:ist|wird)[^.]{0,20}?(?:(?<!un)begründet|stattgegeben)/i, weight: 3 },
  { re: /zur (?:erneuten )?(?:Verhandlung und )?Entscheidung[^.]{0,80}?zurückverwiesen/i, weight: 2 },
  { re: /verletzt (?:den|die) Beschwerdeführer(?:in)? in (?:seinem|ihrem) Grundrecht/i, weight: 5 },
  // Beschlüsse: interim relief, legal aid, injunctions, enforcement
  { re: /aufschiebende Wirkung[^.]{0,120}?(?:wird|werden)[^.]{0,30}?(?:angeordnet|wiederhergestellt)/i, weight: 4 },
  { re: /Prozesskostenhilfe[^.]{0,160}?(?:wird|werden)?[^.]{0,20}?bewilligt/i, weight: 3 },
  { re: /(?:wird|werden)[^.]{0,120}?(?:bei Meidung|unter Androhung)[^.]{0,120}?untersagt|(?:wird|werden) (?:es )?untersagt/i, weight: 3 },
  { re: /Zwangsvollstreckung[^.]{0,160}?(?:wird|werden)[^.]{0,30}?für unzulässig erklärt/i, weight: 3 },
  { re: /(?:Antrag|Anträgen|Beschwerde)[^.]{0,80}?(?:wird|werden) stattgegeben/i, weight: 4 },
];

const DISMISSED_RULES: Rule[] = [
  { re: /(?:Die )?Klage(?:n)? (?:wird|werden)[^.]{0,30}?abgewiesen/i, weight: 4 },
  { re: /(?:Der|Die) Antrag[^.]{0,120}?(?:wird|werden)[^.]{0,40}?(?:abgelehnt|zurückgewiesen|verworfen)/i, weight: 4 },
  { re: /Verfassungsbeschwerde wird nicht zur Entscheidung angenommen/i, weight: 5 },
  { re: /Die Anträge[^.]{0,80}?werden[^.]{0,30}?(?:abgelehnt|zurückgewiesen)/i, weight: 4 },
  { re: /(?:Die |Der )(?:zulässige )?(?:Klage|Klagen|Antrag|Anträge)[^.]{0,60}?(?:ist|sind|hat|haben|bleibt|bleiben)\s+(?:[^.]{0,30}?\s)?(?:unbegründet|unzulässig|keinen Erfolg|ohne Erfolg)/i, weight: 3 },
];

// Appeals / complaints: WHO appealed decides what a rejection means.
// "Die Berufung der Beklagten wird zurückgewiesen" → the defendant lost the appeal → the original claimant prevails.
const APPEAL = String.raw`(?:Berufung|Revision|Anschlussberufung|Anschlussrevision|(?:sofortige |weitere )?Beschwerde|Rechtsbeschwerde|Nichtzulassungsbeschwerde|Erinnerung|Anhörungsrüge|Gegenvorstellung)(?:en)?`;
const REJECTED = String.raw`(?:[^.]{0,220}?(?:wird|werden)[^.]{0,50}?(?:zurückgewiesen|verworfen|nicht zur Entscheidung angenommen)|[^.]{0,160}?(?:hat|haben|bleibt|bleiben)\s+(?:auch\s+)?(?:in der Sache\s+)?(?:keinen Erfolg|ohne Erfolg)|[^.]{0,160}?(?:ist|sind)\s+(?:zwar zulässig,?\s+aber\s+|zulässig,?\s+aber\s+|jedoch\s+)?(?:unbegründet|unzulässig)|[^.]{0,160}?(?:ist|sind|war|waren) zurückzuweisen)`;
// Successful appeal wording in the reasons ("Die zulässige Berufung der Beklagten ist begründet").
const SUCCEEDED = String.raw`[^.]{0,160}?(?:ist|sind|hat|haben)\s+(?:auch\s+)?(?:in der Sache\s+)?(?:begründet|Erfolg)\b`;
const RESPONDENT_APPEAL_REJECTED = new RegExp(String.raw`${APPEAL}\s+(?:d(?:es|er|ie)\s+)?(?:beiden\s+)?${RESPONDENT}${REJECTED}`, "i");
const CLAIMANT_APPEAL_REJECTED = new RegExp(String.raw`${APPEAL}\s+(?:d(?:es|er|ie)\s+)?(?:beiden\s+)?${CLAIMANT}${REJECTED}`, "i");
const RESPONDENT_APPEAL_SUCCEEDED = new RegExp(String.raw`${APPEAL}\s+(?:d(?:es|er|ie)\s+)?${RESPONDENT}${SUCCEEDED}`, "i");
const CLAIMANT_APPEAL_SUCCEEDED = new RegExp(String.raw`${APPEAL}\s+(?:d(?:es|er|ie)\s+)?${CLAIMANT}${SUCCEEDED}`, "i");
const BOTH_APPEALS_REJECTED = /(?:Berufungen|Revisionen|Beschwerden|Rechtsbeschwerden) (?:beider Parteien|der Parteien|beider Beteiligter)[^.]{0,200}?(?:zurückgewiesen|verworfen)/i;
const GENERIC_APPEAL_REJECTED = new RegExp(String.raw`(?:Die |Das )?${APPEAL}${REJECTED}`, "i");

// Kostenentscheidung: whoever pays the costs usually lost.
const COSTS_ON_CLAIMANT = new RegExp(
  String.raw`(?:(?:Die|Der) ${CLAIMANT} (?:hat|haben|trägt|tragen)[^.]{0,60}?Kosten|Kosten[^.]{0,100}?(?:hat|haben|trägt|tragen|fallen)[^.]{0,20}?(?:die|der|dem)\s+${CLAIMANT})`,
  "i",
);
const COSTS_ON_RESPONDENT = new RegExp(
  String.raw`(?:(?:Die|Der|Das) ${RESPONDENT} (?:hat|haben|trägt|tragen)[^.]{0,60}?Kosten|Kosten[^.]{0,100}?(?:hat|haben|trägt|tragen|fallen)[^.]{0,20}?(?:die|der|dem|das)\s+${RESPONDENT}|Kosten[^.]{0,60}?(?:werden|sind)[^.]{0,30}?(?:der Staatskasse|der Landeskasse|der Bundeskasse)|(?:Auslagen|Kosten)[^.]{0,80}?zu erstatten)`,
  "i",
);

function score(text: string, rules: Rule[], evidence: string[]): number {
  let total = 0;
  for (const { re, weight } of rules) {
    const m = text.match(re);
    if (m) {
      total += weight;
      evidence.push(m[0].replace(/\s+/g, " ").trim().slice(0, 140));
    }
  }
  return total;
}

/**
 * Classify the procedural outcome from the Tenor (preferred) or the opening of the full text.
 * Returns a label + the matched phrases so the UI can show *why* a badge was assigned.
 */
export function classifyOutcome(tenorOrText: string | null | undefined): OutcomeResult {
  // The rules use [^.]{0,n} to stay inside one sentence, so remove dots that do not end a
  // sentence: dates ("1.2.2023", "12. März"), amounts ("4.500"), and abbreviations ("Az.", "Abs. 2", "v. 3.").
  const text = (tenorOrText ?? "")
    .replace(/\s+/g, " ")
    .replace(/(\d)\.(?=\s?\d)/g, "$1")
    .replace(/(\d)\.(?= (?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\b)/g, "$1")
    .replace(/\b([A-Za-zÄÖÜäöü]{1,5})\.(?=\s*[a-zäöü0-9§(])/g, "$1")
    .slice(0, 5000);
  if (text.length < 15) return { label: "UNCLEAR", evidence: [] };

  const ev = { partial: [] as string[], def: [] as string[], pl: [] as string[], dis: [] as string[], costs: [] as string[] };
  let partial = score(text, PARTIAL_RULES, ev.partial);
  let defendantBonus = 0;
  const defendantBase = score(text, DEFENDANT_RULES, ev.def);
  let plaintiff = score(text, PLAINTIFF_RULES, ev.pl);
  let dismissed = score(text, DISMISSED_RULES, ev.dis);

  const costClaimant = text.match(COSTS_ON_CLAIMANT);
  const costRespondent = text.match(COSTS_ON_RESPONDENT);
  if (costClaimant) ev.costs.push(costClaimant[0].trim().slice(0, 140));
  if (costRespondent) ev.costs.push(costRespondent[0].trim().slice(0, 140));

  // Rejected appeals, attributed to the party that appealed.
  const clip = (m: RegExpMatchArray) => m[0].replace(/\s+/g, " ").trim().slice(0, 140);
  const bothRej = text.match(BOTH_APPEALS_REJECTED);
  const respOk = text.match(RESPONDENT_APPEAL_SUCCEEDED);
  const claimOk = text.match(CLAIMANT_APPEAL_SUCCEEDED);
  const respRej = text.match(RESPONDENT_APPEAL_REJECTED);
  const claimRej = text.match(CLAIMANT_APPEAL_REJECTED);
  if (respOk && !respRej) {
    defendantBonus += 5;
    ev.def.push(clip(respOk));
  }
  if (claimOk && !claimRej) {
    plaintiff += 5;
    ev.pl.push(clip(claimOk));
  }
  if (bothRej || (respRej && claimRej)) {
    partial += 4;
    ev.partial.push(clip((bothRej ?? respRej)!));
  } else if (respRej) {
    plaintiff += 5;
    ev.pl.push(`${clip(respRej)} → appeal by the other side failed`);
  } else if (claimRej) {
    dismissed += 5;
    ev.dis.push(clip(claimRej));
  } else {
    const gen = text.match(GENERIC_APPEAL_REJECTED);
    if (gen) {
      // Appellant not named: the cost decision tells us who appealed and lost.
      if (costRespondent && !costClaimant) {
        plaintiff += 4;
        ev.pl.push(`${clip(gen)} (costs on the respondent side)`);
      } else {
        dismissed += 4;
        ev.dis.push(clip(gen));
      }
    }
  }

  const pick = (label: OutcomeLabel, ...lists: string[][]): OutcomeResult => ({
    label,
    evidence: [...new Set(lists.flat())].slice(0, 4),
  });

  const defendant = defendantBase + defendantBonus;
  // 1. Explicit partial wording, or both sides "won" something.
  if (partial >= 3 || (plaintiff >= 3 && dismissed >= 3)) return pick("PARTIAL", ev.partial, ev.pl, ev.dis, ev.costs);
  // 2. The respondent's appeal succeeded / acquittal.
  if (defendant >= 4 && defendant >= plaintiff) return pick("DEFENDANT_WON", ev.def, ev.costs);
  // 3. Claimant got (at least the main part of) what they asked for.
  if (plaintiff > dismissed) return pick("PLAINTIFF_WON", ev.pl, ev.costs);
  // 4. Claim / appeal rejected.
  if (dismissed > 0) return pick("DISMISSED", ev.dis, ev.costs);
  // 5. Only the cost decision is informative.
  if (costRespondent && !costClaimant) return pick("PLAINTIFF_WON", ev.costs);
  if (costClaimant && !costRespondent) return pick("DISMISSED", ev.costs);
  if (partial > 0) return pick("PARTIAL", ev.partial, ev.costs);
  return { label: "UNCLEAR", evidence: [] };
}

/**
 * Text to classify: the Tenor if there is one; otherwise the opening plus the start of the legal reasoning
 * (many Beschlüsse begin with "Gründe – I. facts – II. Die Berufung … hat keinen Erfolg").
 */
export function outcomeSource(text: string, tenor: string | null): string {
  if (tenor) return tenor;
  const head = text.slice(0, 2500);
  const m = text.slice(400).search(/\n\s*(?:II\.|B\.|Entscheidungsgründe|Aus den Gründen)\s*:?\s*\n/);
  const reasons = m >= 0 ? text.slice(400 + m, 400 + m + 2000) : "";
  return reasons ? `${head}\n\n${reasons}` : text.slice(0, 3500);
}

export const OUTCOME_LABELS: Record<OutcomeLabel, string> = {
  PLAINTIFF_WON: "Plaintiff / Appellant Won",
  DEFENDANT_WON: "Defendant / Respondent Won",
  PARTIAL: "Partial / Split",
  DISMISSED: "Dismissed / Rejected",
  UNCLEAR: "Unclear",
};

/* ------------------------------------------------------------------------ */
/* 4. Key passages for translation (used when no AI summary is available)     */
/* ------------------------------------------------------------------------ */

function cutAtParagraph(s: string, max: number): string {
  if (s.length <= max) return s.trim();
  const cut = s.slice(0, max);
  const para = cut.lastIndexOf("\n\n");
  const sentence = cut.lastIndexOf(". ");
  const end = para > max * 0.5 ? para : sentence > max * 0.5 ? sentence + 1 : max;
  return `${cut.slice(0, end).trim()} …`;
}

/**
 * The two passages a reader needs first: the operative part (Tenor) and the beginning of the facts.
 * Kept short on purpose (≈ 2–3k characters in total) to stay inside free translation quotas.
 */
export function extractKeyPassages(text: string, tenor: string | null, maxChars = 1600): { tenor: string | null; facts: string | null } {
  if (!text) return { tenor: null, facts: null };
  const factsStart = text.search(/\n\s*(?:Tatbestand|Sachverhalt|Gründe|Entscheidungsgründe)\s*:?\s*\n/i);
  let facts = "";
  if (factsStart >= 0) {
    facts = text.slice(factsStart).replace(/^\s*(?:Tatbestand|Sachverhalt|Gründe|Entscheidungsgründe)\s*:?\s*/i, "");
    facts = facts.replace(/^\s*(?:I\.|A\.|1\.?)\s*\n/, "").replace(/^\s*\d{1,3}\s*\n/, ""); // drop "I." / margin numbers
  } else if (tenor) {
    const after = text.indexOf(tenor);
    facts = after >= 0 ? text.slice(after + tenor.length) : text;
  } else {
    facts = text;
  }
  facts = facts.replace(/\n\s*\d{1,3}\s*\n/g, "\n"); // margin numbers (Randnummern) between paragraphs
  return {
    tenor: tenor ? cutAtParagraph(tenor, Math.min(1200, maxChars)) : null,
    facts: facts.trim() ? cutAtParagraph(facts, maxChars) : null,
  };
}
