// Structured EN/ZH breakdown of a German ruling via a local Ollama model (zero paid tokens).
import { config } from "./config";
import type { CaseBreakdown } from "./types";

const LANG_NAME = { en: "English", de: "plain German (Deutsch, allgemein verständlich)", zh: "Traditional Chinese (繁體中文, as used in Taiwan and Hong Kong)" } as const;

const TRAD_RULE =
  "Use ONLY Traditional Chinese characters (繁體字), e.g. 判決, 當事人, 訴訟, 勞動, 賠償, 稅務, 這, 們, 說, 為, 會, 國, 關, 讓 — " +
  "never Simplified characters (判决, 当事人, 诉讼, 劳动, 赔偿, 税务, 这, 们, 说, 为, 会, 国, 关, 让). " +
  "Use Taiwan-style legal wording (原告, 被告, 上訴, 駁回, 訴訟費用).";

// Characters that exist only in Simplified Chinese; several hits mean the model drifted.
const SIMPLIFIED_ONLY = /[这们说为时会国个来对发经应关让还进么样动劳诉讼决赔偿车税务驶伤险责费门问间题实现认识过种与从却虽难这]/g;

export function looksSimplified(text: string): boolean {
  return new Set(text.match(SIMPLIFIED_ONLY) ?? []).size >= 3;
}

export const SCHEMA_HINT = `{
  "legalArea": "string – area of law, e.g. Labour law – unfair dismissal",
  "parties": {
    "claimant": "who brought the case / the appeal (role, e.g. Employee)",
    "respondent": "the other side (role, e.g. Employer)",
    "description": "short form, e.g. Employee vs. Employer"
  },
  "plainSummary": "3–4 sentences in plain language: what the dispute was about, how the court decided, and the main reason",
  "keyIssue": "the core legal question the court had to decide",
  "arguments": {
    "claimant": ["main argument 1", "main argument 2"],
    "respondent": ["main argument 1", "main argument 2"]
  },
  "ruling": {
    "winner": "who won (claimant / respondent / partly both)",
    "decision": "what the court ordered, from the Tenor (e.g. appeal rejected, claim granted, who pays the costs)",
    "reasoning": "4–6 sentences: WHY the court reached this result — the decisive facts and legal rules (e.g. § 1 KSchG) from the court's reasons, step by step"
  }
}`;

/**
 * Fit a long ruling into the model's budget, keeping what a summary of the RESULT needs:
 *   1. the opening incl. the Tenor (operative part)       ~20 %
 *   2. the court's reasons (Entscheidungsgründe / II.)    ~80 %  — beginning AND end (the end holds the conclusion)
 * The facts section (Tatbestand) is what gets shortened.
 */
export function fitText(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const findReasons = () => {
    const named = [...text.matchAll(/\n\s*(?:Entscheidungsgründe|Aus den Gründen)\s*:?\s*\n/gi)].pop();
    if (named?.index !== undefined) return named.index;
    // Beschlüsse: "Gründe" → "I." (facts) → "II." (reasons)
    const gr = text.search(/\n\s*Gründe\s*:?\s*\n/i);
    const ii = text.slice(Math.max(0, gr)).search(/\n\s*II\.\s*\n/);
    if (ii >= 0) return Math.max(0, gr) + ii;
    return gr >= 0 ? gr : -1;
  };
  const r = findReasons();
  const headBudget = Math.floor(maxChars * 0.2);
  if (r < 0 || r < headBudget) {
    // No recognisable reasons section: keep beginning (Tenor) and the end (conclusion, costs).
    const head = Math.floor(maxChars * 0.45);
    return `${text.slice(0, head)}\n\n[…]\n\n${text.slice(-(maxChars - head - 20))}`;
  }
  const head = text.slice(0, Math.min(headBudget, r));
  const reasons = text.slice(r);
  const left = maxChars - head.length - 40;
  if (reasons.length <= left) return `${head}\n\n[… Tatbestand gekürzt …]\n\n${reasons}`;
  const start = Math.floor(left * 0.7);
  return `${head}\n\n[… Tatbestand gekürzt …]\n\n${reasons.slice(0, start)}\n\n[…]\n\n${reasons.slice(-(left - start))}`;
}

const str = (v: unknown, fallback = ""): string =>
  typeof v === "string" ? v.trim() : v == null ? fallback : Array.isArray(v) ? v.join("; ") : String(v);
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => str(x)).filter(Boolean).slice(0, 6) : typeof v === "string" && v.trim() ? [v.trim()] : [];

/** Coerce whatever the model returned into a complete CaseBreakdown. */
export function normalizeBreakdown(obj: Record<string, unknown>): CaseBreakdown {
  const o = obj as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const parties = o.parties ?? {};
  const args = o.arguments ?? o.args ?? {};
  const ruling = o.ruling ?? o.finalRuling ?? {};
  return {
    legalArea: str(o.legalArea ?? o.legal_area, "—"),
    parties: {
      claimant: str(parties.claimant ?? parties.plaintiff ?? parties.appellant, "—"),
      respondent: str(parties.respondent ?? parties.defendant, "—"),
      description: str(parties.description ?? o.partiesDescription, ""),
    },
    plainSummary: str(o.plainSummary ?? o.summary, "—"),
    keyIssue: str(o.keyIssue ?? o.key_issue, "—"),
    arguments: {
      claimant: list(args.claimant ?? args.plaintiff),
      respondent: list(args.respondent ?? args.defendant),
    },
    ruling: {
      winner: str(ruling.winner, "—"),
      decision: str(ruling.decision ?? ruling.outcome, "—"),
      reasoning: str(ruling.reasoning, "—"),
    },
  };
}

function parseJsonLoose(s: string): Record<string, unknown> {
  try {
    return JSON.parse(s);
  } catch {
    const start = s.indexOf("{");
    const end = s.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(s.slice(start, end + 1));
    throw new Error("Model did not return valid JSON");
  }
}

export async function generateBreakdown(germanText: string, lang: "en" | "de" | "zh"): Promise<CaseBreakdown> {
  const language = LANG_NAME[lang];
  const system =
    `You are an expert in German law who explains court decisions to non-lawyers. ` +
    `You read the original German ruling and answer ONLY with a JSON object of exactly this shape:\n${SCHEMA_HINT}\n` +
    `Rules: write every value in ${language}. Keep German legal terms and statute references (e.g. "Kündigungsschutzklage", "§ 626 BGB") ` +
    `in parentheses where helpful. Use party roles, never personal names. Do not invent facts that are not in the text; ` +
    `if something is not stated, say so briefly. No markdown, no text outside the JSON.` +
    (lang === "zh" ? `\n${TRAD_RULE}` : "");
  const user = `German court decision (HTML removed):\n"""\n${fitText(germanText, config.ollama.maxChars)}\n"""\n\nReturn the JSON breakdown in ${language}.`;

  const first = await chat(system, user);
  if (lang === "zh" && looksSimplified(JSON.stringify(first))) {
    // Smaller models sometimes fall back to Simplified Chinese — ask once more, firmly.
    const retry = await chat(
      system,
      `${user}\n\nIMPORTANT: Your previous answer used Simplified Chinese. ${TRAD_RULE}`,
    );
    return retry;
  }
  return first;
}

async function chat(system: string, user: string): Promise<CaseBreakdown> {
  let res: Response;
  try {
    res = await fetch(`${config.ollama.url}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.ollama.model,
        stream: false,
        format: "json",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        options: { temperature: 0.2, num_ctx: config.ollama.numCtx },
        keep_alive: "10m",
      }),
      signal: AbortSignal.timeout(config.ollama.timeoutMs),
      cache: "no-store",
    });
  } catch (e) {
    const msg = (e as Error).name === "TimeoutError" ? "Ollama timed out" : `Ollama not reachable at ${config.ollama.url}`;
    throw new Error(`${msg}. Is \`ollama serve\` running?`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    if (res.status === 404 && /model/i.test(body)) {
      throw new Error(`Model "${config.ollama.model}" is not pulled. Run: ollama pull ${config.ollama.model}`);
    }
    throw new Error(`Ollama error ${res.status}: ${body.slice(0, 200)}`);
  }
  const data = (await res.json()) as { message?: { content?: string } };
  const content = data.message?.content ?? "";
  return normalizeBreakdown(parseJsonLoose(content));
}

export async function ollamaHealth(): Promise<{ up: boolean; modelAvailable: boolean; model: string }> {
  try {
    const res = await fetch(`${config.ollama.url}/api/tags`, { signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!res.ok) return { up: false, modelAvailable: false, model: config.ollama.model };
    const data = (await res.json()) as { models?: { name: string }[] };
    const want = config.ollama.model.includes(":") ? config.ollama.model : `${config.ollama.model}:latest`;
    return { up: true, modelAvailable: (data.models ?? []).some((m) => m.name === want), model: config.ollama.model };
  } catch {
    return { up: false, modelAvailable: false, model: config.ollama.model };
  }
}
