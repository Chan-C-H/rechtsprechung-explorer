// Showcase cases for the online demo: pre-generated EN / 繁體中文 breakdowns bundled with the site.
// Generated locally by `npm run showcase` (uses your Ollama), stored in data/showcase.json and committed.
// Being a static import, the file ships inside the server bundle — no file system access needed on Vercel.
import showcaseFile from "../../data/showcase.json";
import type { CaseBreakdown } from "./types";

export interface ShowcaseEntry {
  model: string;
  createdAt: string;
  breakdown: CaseBreakdown;
}

interface ShowcaseFile {
  cases: { id: string; note?: string }[];
  summaries: Record<string, Partial<Record<"de" | "en" | "zh", ShowcaseEntry>>>;
}

const data = showcaseFile as unknown as ShowcaseFile;

export const showcaseIds: string[] = (data.cases ?? []).map((c) => String(c.id)).filter((id) => /^\d+$/.test(id));

export function showcaseSummary(caseId: string, lang: "de" | "en" | "zh"): ShowcaseEntry | null {
  return data.summaries?.[caseId]?.[lang] ?? null;
}

export function isShowcase(caseId: string): boolean {
  const s = data.summaries?.[caseId];
  return Boolean(s && (s.en || s.zh || s.de));
}
