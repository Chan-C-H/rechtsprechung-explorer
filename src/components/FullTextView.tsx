"use client";

import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import type { CaseDetail, FullTextResponse, UiLang } from "@/lib/types";

export type FullLang = "off" | "en" | "zh";

const HEADING = /^(Tenor|Tatbestand|Entscheidungsgründe|Gründe|Leitsatz|Leitsätze|Rechtsmittelbelehrung:?)$/i;

function paragraphsOf(text: string): string[] {
  // Must match src/lib/fulltext.ts so paragraph numbers line up with the server.
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

interface Progress {
  tr: Record<number, string | null>;
  batches: number; // batches loaded so far
  allowed: number; // batches the reader has asked for (saves quota: no auto-translation of unread parts)
  next: number | null;
  total: number;
  status: FullTextResponse["status"] | "idle";
  providers: string[];
  error?: string;
}

const FIRST_BATCHES = 2; // ≈ the first 10–20 paragraphs; the rest only on request
const MORE_BATCHES = 3;
const EMPTY: Progress = { tr: {}, batches: 0, allowed: FIRST_BATCHES, next: 0, total: 0, status: "idle", providers: [] };

/**
 * Original German text, optionally with a paragraph-by-paragraph translation next to it.
 * The first batches load automatically; further ones only when the reader asks ("Translate more" / "Translate everything"),
 * so free translation quota is not spent on parts nobody reads.
 */
export default function FullTextView({ detail, ui, lang }: { detail: CaseDetail; ui: UiLang; lang: FullLang }) {
  const paras = paragraphsOf(detail.text);
  const [progress, setProgress] = useState<Record<"en" | "zh", Progress>>({ en: EMPTY, zh: EMPTY });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setProgress({ en: EMPTY, zh: EMPTY });
    setPaused(false);
  }, [detail.id]);

  const cur = lang === "off" ? null : progress[lang];

  // Fetch the next batch whenever the previous one finished. Changing language / pausing cancels the
  // request in flight (effect cleanup); it is simply requested again later.
  useEffect(() => {
    if (lang === "off" || paused) return;
    const p = progress[lang];
    if (p.next === null || p.batches >= p.allowed || (p.status !== "idle" && p.status !== "ok" && p.status !== "partial")) return;
    const ctrl = new AbortController();
    const delay = p.status === "idle" ? 0 : 700; // keep the translation service's per-minute limits happy
    const timer = setTimeout(() => {
      fetch(`/api/cases/${encodeURIComponent(detail.id)}/fulltext?lang=${lang}&from=${p.next}`, { signal: ctrl.signal })
        .then(async (r) => (await r.json()) as FullTextResponse & { error?: string })
        .then((data) =>
          setProgress((all) => {
            const prev = all[lang];
            const tr = { ...prev.tr };
            for (const it of data.items ?? []) tr[it.i] = it.tr;
            return {
              ...all,
              [lang]: {
                tr,
                batches: prev.batches + 1,
                allowed: prev.allowed,
                next: data.next ?? null,
                total: data.total || prev.total,
                status: data.status,
                providers: [...new Set([...prev.providers, ...(data.providers ?? [])])],
                error: data.error,
              },
            };
          }),
        )
        .catch((e) => {
          if (e.name !== "AbortError") setProgress((all) => ({ ...all, [lang]: { ...all[lang], status: "offline", error: e.message } }));
        });
    }, delay);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [lang, paused, progress, detail.id]);

  const done = cur ? Object.values(cur.tr).filter((v) => v !== null && v !== undefined).length : 0;
  const total = cur?.total || paras.length;
  const stopped = cur && (cur.status === "quota" || cur.status === "offline" || cur.status === "rate-limited");
  const waiting = Boolean(cur && cur.next !== null && !stopped && cur.batches >= cur.allowed);
  const allow = (more: number) =>
    lang !== "off" && setProgress((all) => ({ ...all, [lang]: { ...all[lang], allowed: all[lang].batches + more } }));

  return (
    <article lang="de" className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {lang === "off" ? t(ui, "originalText") : `${t(ui, "originalText")} · ${lang === "en" ? "English" : "繁體中文"}`}
        </h4>
        <span className="text-xs text-slate-400">
          {detail.text.length.toLocaleString("de-DE")} {t(ui, "characters")}
        </span>
      </div>

      {cur && (
        <div className="sticky top-0 z-10 -mx-5 mb-4 border-b border-slate-100 bg-white/95 px-5 py-2 text-xs text-slate-600 backdrop-blur">
          <div className="flex flex-wrap items-center gap-3">
            <div className="h-1.5 w-40 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-ink transition-all" style={{ width: `${total ? Math.round((100 * done) / total) : 0}%` }} />
            </div>
            <span>
              {done}/{total} {t(ui, "paragraphsTranslated")}
            </span>
            {cur.next !== null && !stopped && !waiting && (
              <button onClick={() => setPaused((p) => !p)} className="rounded border border-slate-200 px-2 py-0.5 hover:border-ink">
                {paused ? t(ui, "resume") : t(ui, "pause")}
              </button>
            )}
            {waiting && (
              <>
                <button onClick={() => allow(MORE_BATCHES)} className="rounded border border-ink bg-ink px-2 py-0.5 font-medium text-white hover:bg-ink/90">
                  {t(ui, "translateMore")}
                </button>
                <button onClick={() => allow(10_000)} className="rounded border border-slate-300 px-2 py-0.5 hover:border-ink">
                  {t(ui, "translateAll")}
                </button>
              </>
            )}
            {cur.providers.length > 0 && (
              <span className="text-slate-400">
                {t(ui, "translatedWith")} {cur.providers.map((p) => ({ deepl: "DeepL", libretranslate: "LibreTranslate", mistral: "Mistral", groq: "Groq" } as Record<string, string>)[p] ?? p).join(" + ")}
              </span>
            )}
          </div>
          {stopped && (
            <p className="mt-1 text-amber-800">
              {cur.status === "quota" ? t(ui, "fullTextQuota") : cur.status === "rate-limited" ? t(ui, "rateLimited") : t(ui, "fullTextOffline")}
            </p>
          )}
          <p className="mt-1 text-slate-400">{t(ui, "passagesNote")}</p>
        </div>
      )}

      {detail.tenor && lang === "off" && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50/60 p-3">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-amber-800">Tenor</p>
          <p className="whitespace-pre-wrap font-serif text-[14.5px] leading-relaxed text-ink">{detail.tenor}</p>
        </div>
      )}

      {paras.length === 0 ? (
        <p className="text-slate-400">{t(ui, "noText")}</p>
      ) : lang === "off" ? (
        <div className="space-y-3 font-serif text-[15px] leading-[1.7] text-slate-800">
          {paras.map((p, i) =>
            HEADING.test(p) ? (
              <h5 key={i} className="pt-2 font-sans text-sm font-bold uppercase tracking-wide text-ink">{p}</h5>
            ) : (
              <p key={i} className="whitespace-pre-wrap">{p}</p>
            ),
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {paras.map((p, i) => {
            const tr = cur?.tr[i];
            const heading = HEADING.test(p);
            return (
              <div key={i} className="grid gap-x-6 gap-y-1 py-2.5 md:grid-cols-2">
                <p className={heading ? "font-sans text-sm font-bold uppercase tracking-wide text-ink" : "whitespace-pre-wrap font-serif text-[14.5px] leading-[1.65] text-slate-700"}>
                  {p}
                </p>
                <p
                  lang={lang === "zh" ? "zh-Hant" : "en"}
                  className={
                    heading
                      ? "text-sm font-bold uppercase tracking-wide text-ink"
                      : tr
                        ? "whitespace-pre-wrap text-[14.5px] leading-[1.65] text-slate-900"
                        : "text-slate-300"
                  }
                >
                  {tr ?? (tr === null ? "—" : "…")}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
