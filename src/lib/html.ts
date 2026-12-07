// Minimal, dependency-free HTML → readable text conversion for German court documents.

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
  auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß",
  sect: "§", para: "¶", euro: "€", ndash: "–", mdash: "—", hellip: "…",
  laquo: "«", raquo: "»", bdquo: "„", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’", sbquo: "‚",
  shy: "", middot: "·", deg: "°", copy: "©", reg: "®", times: "×", frac12: "½",
  eacute: "é", egrave: "è", agrave: "à", aacute: "á", ccedil: "ç",
};

export function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (match, ent: string) => {
    if (ent[0] === "#") {
      const code = ent[1].toLowerCase() === "x" ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[ent] ?? NAMED_ENTITIES[ent.toLowerCase()] ?? match;
  });
}

/** Strip all HTML, keep paragraph structure as blank lines. */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return "";
  let s = String(html);
  s = s.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, "");
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<li[^>]*>/gi, "\n• ");
  s = s.replace(/<\/(p|div|h[1-6]|li|tr|table|blockquote|section|dt|dd)>/gi, "\n\n");
  s = s.replace(/<(p|div|h[1-6]|tr|table|blockquote|section)[^>]*>/gi, "\n");
  s = s.replace(/<\/t[dh]>/gi, "\t");
  s = s.replace(/<[^>]+>/g, "");
  s = decodeEntities(s);
  s = s.replace(/ /g, " ");
  s = s.replace(/[ \t]+\n/g, "\n").replace(/\n[ \t]+/g, "\n");
  s = s.replace(/[ \t]{2,}/g, " ");
  s = s.replace(/\n{3,}/g, "\n\n");
  return s.trim();
}

/** Keep only <em> highlight tags (used by OLDP search snippets); strip everything else. */
export function sanitizeSnippet(html: string | null | undefined): string {
  if (!html) return "";
  const marked = String(html)
    .replace(/<em>/gi, "\u0001")
    .replace(/<\/em>/gi, "\u0002");
  return htmlToText(marked)
    .replace(/\n+/g, " ")
    .replace(/\u0001/g, "<em>")
    .replace(/\u0002/g, "</em>")
    .trim();
}
