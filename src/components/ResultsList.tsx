"use client";

import { useState } from "react";
import { COURT_TYPE_I18N, courtName, decisionType, formatDateI18n, placeName, t } from "@/lib/i18n";
import type { CaseSummary, UiLang } from "@/lib/types";
import OutcomeBadge from "./OutcomeBadge";

/** Render an OLDP snippet safely: only <em> highlights are honoured, everything else is text. */
function GermanSnippet({ text }: { text: string }) {
  const parts = text.split(/(<em>[\s\S]*?<\/em>)/g);
  return (
    <p className="snippet line-clamp-3 font-serif text-[14px] leading-relaxed text-slate-700" lang="de">
      {parts.map((p, i) =>
        p.startsWith("<em>") ? <em key={i}>{p.slice(4, -5)}</em> : <span key={i}>{p.replace(/<\/?em>/g, "")}</span>,
      )}
    </p>
  );
}

export type SnippetState = "loading" | "offline" | undefined;

export default function ResultsList({
  lang,
  results,
  selectedId,
  onSelect,
  translations,
  snippetState,
}: {
  lang: UiLang;
  results: CaseSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Translated snippets for the current UI language, keyed by case id. */
  translations: Record<string, string>;
  snippetState: SnippetState;
}) {
  // Cards where the reader switched to the German original.
  const [showOriginal, setShowOriginal] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setShowOriginal((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <ul className="space-y-3">
      {results.map((c) => {
        const translatedCourt = courtName(c.court.name, lang);
        const place = [c.court.city, c.court.state]
          .filter((x, i, a): x is string => Boolean(x) && a.indexOf(x) === i)
          .map((x) => placeName(x, lang))
          .join(", ");
        const tr = lang === "de" ? undefined : translations[c.id];
        const original = showOriginal.has(c.id) || lang === "de";
        return (
          <li key={c.id}>
            <div
              className={`group rounded-xl border bg-white shadow-sm transition hover:border-slate-400 hover:shadow ${
                selectedId === c.id ? "border-ink ring-2 ring-ink/10" : "border-slate-200"
              }`}
            >
              <button onClick={() => onSelect(c.id)} className="w-full p-4 pb-2 text-left">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h3 className="font-semibold text-ink group-hover:underline">{translatedCourt}</h3>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-slate-600">
                        {COURT_TYPE_I18N[c.court.type].short[lang]}
                      </span>
                      {c.featured && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-800">{t(lang, "featuredTag")}</span>
                      )}
                      {c.isMock && (
                        <span className="rounded bg-violet-100 px-1.5 py-0.5 text-[11px] font-medium text-violet-700">Mock</span>
                      )}
                    </div>
                    {translatedCourt !== c.court.name && (
                      <p className="text-xs text-slate-400" lang="de">
                        {c.court.name}
                      </p>
                    )}
                    <p className="mt-0.5 text-sm text-slate-500">
                      <span className="font-mono text-slate-700">{c.fileNumber}</span>
                      {c.decisionType && <> · {decisionType(c.decisionType, lang)}</>}
                      {c.date && <> · {formatDateI18n(c.date, lang)}</>}
                      {place && <> · {place}</>}
                    </p>
                  </div>
                  <OutcomeBadge outcome={c.outcome} lang={lang} />
                </div>
                {c.snippet && (
                  <div className="mt-2.5">
                    {!original && tr ? (
                      <p className="line-clamp-3 text-[14px] leading-relaxed text-slate-700" lang={lang === "zt" ? "zh-Hant" : "en"}>
                        {tr}
                      </p>
                    ) : (
                      <GermanSnippet text={c.snippet} />
                    )}
                  </div>
                )}
              </button>
              {lang !== "de" && c.snippet && (
                <div className="flex items-center justify-between gap-2 px-4 pb-3 text-[11px] text-slate-400">
                  <span>
                    {tr && !original
                      ? t(lang, "machineTranslationNote")
                      : !tr && snippetState === "loading"
                        ? t(lang, "translatingSnippets")
                        : !tr && snippetState === "offline"
                          ? t(lang, "snippetOffline")
                          : original && tr
                            ? t(lang, "originalGerman")
                            : ""}
                  </span>
                  {tr && (
                    <button onClick={() => toggle(c.id)} className="font-medium text-slate-500 underline-offset-2 hover:text-ink hover:underline">
                      {original ? t(lang, "showTranslation") : t(lang, "showOriginal")}
                    </button>
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
