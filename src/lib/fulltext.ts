// Paragraph-by-paragraph translation of a whole decision, in small batches.
// Batches stay small (~6,000 characters) so each request is quick, fits Vercel's time limit, and spends
// quota only on what readers actually open. Every paragraph is cached permanently (translateBatch).
import { translateBatch } from "./translate";
import type { CaseDetail, FullTextResponse } from "./types";

const BATCH_CHARS = 6000;
const BATCH_MAX_PARAGRAPHS = 25;

// Headings and margin numbers need no translation service.
const HEADINGS: Record<string, { en: string; zh: string }> = {
  tenor: { en: "Operative part (Tenor)", zh: "主文" },
  tatbestand: { en: "Facts", zh: "事實" },
  "entscheidungsgründe": { en: "Reasons for the decision", zh: "判決理由" },
  "gründe": { en: "Reasons", zh: "理由" },
  "leitsatz": { en: "Headnote", zh: "要旨" },
  "leitsätze": { en: "Headnotes", zh: "要旨" },
  rechtsmittelbelehrung: { en: "Information on legal remedies", zh: "救濟途徑教示" },
  "rechtsmittelbelehrung:": { en: "Information on legal remedies", zh: "救濟途徑教示" },
};

export function paragraphsOf(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function fixed(p: string, lang: "en" | "zh"): string | null {
  if (/^[\divxlcIVXLC]{1,6}\.?$/.test(p) || /^[A-H]\.$/.test(p)) return p; // "12", "II.", "A."
  const h = HEADINGS[p.toLowerCase()];
  return h ? h[lang] : null;
}

export async function translateFullTextBatch(detail: CaseDetail, lang: "en" | "zh", from: number): Promise<FullTextResponse> {
  const paras = paragraphsOf(detail.text);
  const start = Math.max(0, Math.min(from, paras.length));
  const idx: number[] = [];
  let chars = 0;
  for (let i = start; i < paras.length && idx.length < BATCH_MAX_PARAGRAPHS; i++) {
    if (idx.length && chars + paras[i].length > BATCH_CHARS) break;
    idx.push(i);
    chars += paras[i].length;
  }
  const items: FullTextResponse["items"] = idx.map((i) => ({ i, de: paras[i], tr: fixed(paras[i], lang) }));
  const todo = items.filter((it) => it.tr === null);
  let status: FullTextResponse["status"] = "ok";
  let providers: string[] = [];
  let error: string | undefined;
  if (todo.length) {
    const r = await translateBatch(todo.map((it) => it.de), lang === "zh" ? "zt" : "en", { allowLlm: true });
    todo.forEach((it, k) => (it.tr = r.translations[k]));
    status = r.status;
    providers = r.providers;
    error = r.error;
  }
  const last = idx.length ? idx[idx.length - 1] : start - 1;
  // Stop advancing when nothing in this batch could be translated (quota / offline) so the client can show why.
  const progressed = status === "ok" || status === "partial";
  return {
    lang,
    total: paras.length,
    from: start,
    next: progressed && last + 1 < paras.length ? last + 1 : null,
    items,
    providers,
    status,
    error,
  };
}
