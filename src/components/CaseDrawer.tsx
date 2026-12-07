"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { COURT_TYPE_I18N, courtName, decisionType, formatDateI18n, placeName, t } from "@/lib/i18n";
import type { CaseBreakdown, CaseDetail, CaseDetailResponse, KeyPassages, SummaryLang, UiLang } from "@/lib/types";
import FullTextView, { type FullLang } from "./FullTextView";
import OutcomeBadge from "./OutcomeBadge";

type SL = "de" | "en" | "zh";
const PROVIDER_NAMES: Record<string, string> = { deepl: "DeepL", libretranslate: "LibreTranslate", mistral: "Mistral", groq: "Groq", cache: "cache" };

/** Section labels follow the SUMMARY language (the summary text itself is in that language). */
const T = {
  en: {
    area: "Legal area & parties", summary: "Plain-language summary", issue: "Key legal issue", args: "Arguments from both sides",
    claimant: "Claimant / appellant", respondent: "Respondent / defendant", ruling: "Final ruling & reasoning", winner: "Outcome",
    decision: "Decision", reasoning: "Why", ai: "AI-generated — may contain errors. The German original is authoritative.",
  },
  de: {
    area: "Rechtsgebiet & Parteien", summary: "Zusammenfassung in einfacher Sprache", issue: "Zentrale Rechtsfrage", args: "Argumente beider Seiten",
    claimant: "Kläger / Rechtsmittelführer", respondent: "Beklagter / Gegner", ruling: "Entscheidung & Begründung", winner: "Ergebnis",
    decision: "Entscheidung", reasoning: "Warum", ai: "KI-generiert — kann Fehler enthalten. Maßgeblich ist der Originaltext.",
  },
  zh: {
    area: "法律領域與當事人", summary: "白話摘要", issue: "核心法律爭點", args: "雙方主要論點",
    claimant: "原告 / 上訴人", respondent: "被告 / 被上訴人", ruling: "最終判決與理由", winner: "結果",
    decision: "判決內容", reasoning: "理由", ai: "由 AI 產生，可能有誤。以德文原文為準。",
  },
};

interface SummaryState {
  data: CaseBreakdown | null;
  status: CaseDetailResponse["summaryStatus"] | "loading";
  error?: string;
  meta?: CaseDetailResponse["summaryMeta"];
  notice?: CaseDetailResponse["summaryNotice"];
  passages?: KeyPassages;
}

function noticeText(ui: UiLang, notice: CaseDetailResponse["summaryNotice"]): string | null {
  switch (notice) {
    case "demo-no-ai":
      return t(ui, "passagesDemo");
    case "ollama-unavailable":
      return t(ui, "passagesOllama");
    case "ai-failed":
      return t(ui, "noticeAiFailed");
    case "daily-limit":
      return t(ui, "noticeDailyLimit");
    case "rate-limited":
      return t(ui, "rateLimited");
    default:
      return null;
  }
}

/** Shown when no AI summary exists: machine translation of the Tenor and the beginning of the facts. */
/** Technical details of a failed AI call, folded away (useful for the site owner, noise for visitors). */
function ErrorDetails({ ui, error }: { ui: UiLang; error?: string }) {
  if (!error) return null;
  return (
    <details className="mt-2 text-xs text-slate-500">
      <summary className="cursor-pointer select-none">{t(ui, "technicalDetails")}</summary>
      <p className="mt-1 break-words font-mono">{error}</p>
    </details>
  );
}

function PassagesPanel({ lang, ui, state, onRetry }: { lang: SL; ui: UiLang; state: SummaryState; onRetry: () => void }) {
  const p = state.passages!;
  return (
    <div lang={lang === "zh" ? "zh-Hant" : "en"} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed">
      <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900" lang={ui === "zt" ? "zh-Hant" : ui}>
        <p className="font-semibold">{t(ui, "passagesTitle")}</p>
        <p className="mt-0.5">{noticeText(ui, state.notice) ?? t(ui, "passagesDemo")}</p>
        {state.notice !== "demo-no-ai" && (
          <button onClick={onRetry} className="mt-2 rounded-md bg-white px-2.5 py-1 font-medium ring-1 ring-amber-200 hover:bg-amber-100">
            {t(ui, "tryAgain")}
          </button>
        )}
        <ErrorDetails ui={ui} error={state.error} />
      </div>
      {p.tenor && (
        <section>
          <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t(ui, "passagesTenor")}</h4>
          <p className="whitespace-pre-wrap rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-slate-800">{p.tenor}</p>
        </section>
      )}
      {p.facts && (
        <section className="border-t border-slate-100 pt-4">
          <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t(ui, "passagesFacts")}</h4>
          <p className="whitespace-pre-wrap text-slate-800">{p.facts}</p>
        </section>
      )}
      <p className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>{t(ui, "passagesNote")}</span>
        <span>
          {t(ui, "translatedWith")} {PROVIDER_NAMES[p.provider] ?? p.provider}
        </span>
      </p>
    </div>
  );
}

function SummaryPanel({
  lang,
  ui,
  state,
  demo,
  aiOff,
  onRetry,
}: {
  lang: SL;
  ui: UiLang;
  state: SummaryState;
  demo: boolean;
  aiOff: boolean;
  onRetry: () => void;
}) {
  const s0 = T[lang];
  if (state.status === "passages" && state.passages) return <PassagesPanel lang={lang} ui={ui} state={state} onRetry={onRetry} />;
  if (state.status === "loading") {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-ink" aria-hidden />
          {aiOff ? `${t(ui, "passagesTitle")} …` : t(ui, "generating")}
        </div>
        {!aiOff && <p className="mt-2 text-xs text-slate-500">{t(ui, "generatingHint")}</p>}
        <div className="mt-4 space-y-2" aria-hidden>
          {[80, 95, 70, 88].map((w, i) => (
            <div key={i} className="h-3 animate-pulse rounded bg-slate-100" style={{ width: `${w}%` }} />
          ))}
        </div>
      </div>
    );
  }
  if (state.status === "error" || !state.data) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
        <p className="font-semibold">{t(ui, "summaryUnavailable")}</p>
        <p className="mt-1">{noticeText(ui, state.notice) ?? t(ui, "noticeAiFailed")}</p>
        <ErrorDetails ui={ui} error={state.error} />
        <button onClick={onRetry} className="mt-3 rounded-lg bg-white px-3 py-1.5 text-xs font-medium ring-1 ring-rose-200 hover:bg-rose-100">
          {t(ui, "tryAgain")}
        </button>
      </div>
    );
  }
  const s = state.data;
  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section className="border-t border-slate-100 pt-4 first:border-0 first:pt-0">
      <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</h4>
      {children}
    </section>
  );
  return (
    <div lang={lang === "zh" ? "zh-Hant" : lang} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 text-[15px] leading-relaxed">
      <Section title={s0.area}>
        <p className="font-semibold text-ink">{s.legalArea}</p>
        <p className="mt-1 text-slate-700">
          {s.parties.description && <span className="font-medium">{s.parties.description}: </span>}
          {s.parties.claimant} ↔ {s.parties.respondent}
        </p>
      </Section>
      <Section title={s0.summary}>
        <p className="text-slate-800">{s.plainSummary}</p>
      </Section>
      <Section title={s0.issue}>
        <p className="text-slate-800">{s.keyIssue}</p>
      </Section>
      <Section title={s0.args}>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              [s0.claimant, s.arguments.claimant, "border-emerald-300"],
              [s0.respondent, s.arguments.respondent, "border-sky-300"],
            ] as const
          ).map(([label, items, border]) => (
            <div key={label} className={`border-l-2 pl-3 ${border}`}>
              <p className="text-xs font-semibold text-slate-600">{label}</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-slate-800">
                {items.length ? items.map((a, i) => <li key={i}>{a}</li>) : <li className="list-none text-slate-400">—</li>}
              </ul>
            </div>
          ))}
        </div>
      </Section>
      <Section title={s0.ruling}>
        <dl className="space-y-1.5 text-sm">
          <div><dt className="inline font-semibold">{s0.winner}: </dt><dd className="inline">{s.ruling.winner}</dd></div>
          <div><dt className="inline font-semibold">{s0.decision}: </dt><dd className="inline">{s.ruling.decision}</dd></div>
          <div><dt className="inline font-semibold">{s0.reasoning}: </dt><dd className="inline">{s.ruling.reasoning}</dd></div>
        </dl>
      </Section>
      <p className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>{s0.ai}</span>
        <span className="flex items-center gap-2">
          {state.status === "cached" && <span className="rounded bg-slate-100 px-1.5 py-0.5">{t(ui, "cached")}</span>}
          {state.meta?.model && <span className="font-mono">{state.meta.model}</span>}
          {!demo && (state.status === "cached" || state.status === "generated") && (
            <button onClick={onRetry} className="underline hover:text-ink">{t(ui, "regenerate")}</button>
          )}
        </span>
      </p>
    </div>
  );
}

export default function CaseDrawer({
  caseId,
  mock,
  demo,
  aiOff,
  ui,
  lang,
  onLangChange,
  onClose,
}: {
  caseId: string;
  mock: boolean;
  demo: boolean;
  /** No AI engine online → EN/繁中 show translated key passages instead of a summary. */
  aiOff: boolean;
  /** Interface language (labels). */
  ui: UiLang;
  /** Summary language (AI breakdown). */
  lang: SummaryLang;
  onLangChange: (l: SummaryLang) => void;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<CaseDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Partial<Record<SL, SummaryState>>>({});
  const [fullLang, setFullLang] = useState<FullLang>("off");
  const panelRef = useRef<HTMLDivElement>(null);

  const langOptions: { value: SummaryLang; label: string }[] = [
    { value: "none", label: t(ui, "summaryNone") },
    { value: "de", label: "Deutsch (DE)" },
    { value: "en", label: "English (EN)" },
    { value: "zh", label: "繁體中文 (ZH)" },
  ];

  const url = useCallback(
    (l: SummaryLang, refresh = false) =>
      `/api/cases/${encodeURIComponent(caseId)}?lang=${l}${mock ? "&mock=1" : ""}${refresh ? "&refresh=1" : ""}`,
    [caseId, mock],
  );

  // Stage 1: original German text + metadata (never calls Ollama).
  useEffect(() => {
    const ctrl = new AbortController();
    setDetail(null);
    setError(null);
    setSummaries({});
    setFullLang("off");
    fetch(url("none"), { signal: ctrl.signal })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? `HTTP ${r.status}`);
        setDetail((data as CaseDetailResponse).case);
      })
      .catch((e) => e.name !== "AbortError" && setError(e.message));
    panelRef.current?.focus();
    return () => ctrl.abort();
  }, [url]);

  const loadSummary = useCallback(
    (l: SL, refresh = false) => {
      setSummaries((s) => ({ ...s, [l]: { data: null, status: "loading" } }));
      fetch(url(l, refresh))
        .then(async (r) => {
          const data = (await r.json()) as CaseDetailResponse & { error?: string };
          if (!r.ok) throw new Error(data.error ?? `HTTP ${r.status}`);
          setSummaries((s) => ({
            ...s,
            [l]: {
              data: data.summary,
              status: data.summaryStatus,
              error: data.summaryError,
              meta: data.summaryMeta,
              notice: data.summaryNotice,
              passages: data.passages,
            },
          }));
        })
        .catch((e) => setSummaries((s) => ({ ...s, [l]: { data: null, status: "error", error: e.message } })));
    },
    [url],
  );

  // Stage 2: only when EN or ZH is selected, and only once per language per open drawer.
  useEffect(() => {
    if (lang !== "none" && detail && !summaries[lang]) loadSummary(lang);
  }, [lang, detail, summaries, loadSummary]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const showSummary = lang !== "none";
  const translatedCourt = detail ? courtName(detail.court.name, ui) : "";
  const place = detail
    ? [detail.court.city, detail.court.state]
        .filter((x, i, a): x is string => Boolean(x) && a.indexOf(x) === i)
        .map((x) => (placeName(x, ui) === x ? x : `${placeName(x, ui)} (${x})`))
        .join(", ")
    : "";

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={translatedCourt || "Case"}>
      <div className="absolute inset-0 bg-ink/30 backdrop-blur-[1px]" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`animate-drawer relative flex h-full w-full flex-col bg-paper shadow-2xl outline-none ${
          showSummary || fullLang !== "off" ? "max-w-6xl" : "max-w-3xl"
        }`}
      >
        <header className="border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              {detail ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-ink">{translatedCourt}</h2>
                    <OutcomeBadge outcome={detail.outcome} lang={ui} size="md" />
                  </div>
                  {translatedCourt !== detail.court.name && (
                    <p className="text-xs text-slate-400" lang="de">{detail.court.name}</p>
                  )}
                  <p className="mt-0.5 text-sm text-slate-500">
                    Az. <span className="font-mono text-slate-800">{detail.fileNumber}</span>
                    {detail.decisionType && <> · {decisionType(detail.decisionType, ui)}</>} · {formatDateI18n(detail.date, ui)}
                  </p>
                </>
              ) : (
                <div className="h-6 w-64 animate-pulse rounded bg-slate-100" />
              )}
            </div>
            <button onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-ink" aria-label={t(ui, "close")}>
              ✕
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600">{t(ui, "summaryLanguage")}</span>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="radiogroup" aria-label={t(ui, "summaryLanguage")}>
              {langOptions.map((o) => (
                <button
                  key={o.value}
                  role="radio"
                  aria-checked={lang === o.value}
                  onClick={() => onLangChange(o.value)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    lang === o.value ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            {lang === "none" && <span className="text-xs text-slate-400">{t(ui, "noAi")}</span>}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600">{t(ui, "fullTranslation")}</span>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="radiogroup" aria-label={t(ui, "fullTranslation")}>
              {(
                [
                  ["off", t(ui, "originalOnly")],
                  ["en", "English"],
                  ["zh", "繁體中文"],
                ] as [FullLang, string][]
              ).map(([v, label]) => (
                <button
                  key={v}
                  role="radio"
                  aria-checked={fullLang === v}
                  onClick={() => setFullLang(v)}
                  className={`rounded-md px-3 py-1 text-xs font-medium transition ${
                    fullLang === v ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {fullLang !== "off" && <span className="text-xs text-slate-400">{t(ui, "fullTranslationHint")}</span>}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
              {t(ui, "couldNotLoad")} {error}
            </div>
          )}
          {!detail && !error && <p className="text-sm text-slate-500">{t(ui, "loadingDecision")}</p>}

          {detail && (
            <div className="space-y-5">
              <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-[1fr_1.4fr]">
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                  <dt className="text-slate-500">{t(ui, "metaCourt")}</dt>
                  <dd className="font-medium">
                    {translatedCourt}
                    {translatedCourt !== detail.court.name && <span className="block text-xs font-normal text-slate-400" lang="de">{detail.court.name}</span>}
                  </dd>
                  <dt className="text-slate-500">{t(ui, "metaFileNumber")}</dt>
                  <dd className="font-mono">{detail.fileNumber}</dd>
                  <dt className="text-slate-500">{t(ui, "metaDate")}</dt>
                  <dd>{formatDateI18n(detail.date, ui)}</dd>
                  {detail.decisionType && (
                    <>
                      <dt className="text-slate-500">{t(ui, "metaType")}</dt>
                      <dd>{decisionType(detail.decisionType, ui)}</dd>
                    </>
                  )}
                  <dt className="text-slate-500">{t(ui, "metaPlace")}</dt>
                  <dd>{place || "—"}</dd>
                  <dt className="text-slate-500">{t(ui, "metaJurisdiction")}</dt>
                  <dd>{COURT_TYPE_I18N[detail.court.type].long[ui]}</dd>
                  {detail.ecli && (
                    <>
                      <dt className="text-slate-500">ECLI</dt>
                      <dd className="break-all font-mono text-xs">{detail.ecli}</dd>
                    </>
                  )}
                  {!detail.isMock && (
                    <>
                      <dt className="text-slate-500">{t(ui, "caseId")}</dt>
                      <dd className="font-mono text-xs leading-5 text-slate-600">{detail.id}</dd>
                    </>
                  )}
                  <dt className="text-slate-500">{t(ui, "metaSource")}</dt>
                  <dd>
                    {detail.isMock ? (
                      <span className="text-violet-700">{t(ui, "fictional")}</span>
                    ) : (
                      <a href={detail.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-ink underline decoration-slate-300 underline-offset-2 hover:decoration-ink">
                        Open Legal Data ↗
                      </a>
                    )}
                  </dd>
                </dl>
                <div>
                  <h4 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {t(ui, "citedLaws")} ({detail.citations.reduce((n, c) => n + c.refs.length, 0)})
                  </h4>
                  {detail.citations.length ? (
                    <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                      {detail.citations.map((c) => (
                        <div key={c.code} className="flex flex-wrap items-baseline gap-1.5">
                          <span className="w-14 shrink-0 text-xs font-bold text-ink">{c.code}</span>
                          {c.refs.map((r) => (
                            <span key={r} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11.5px] text-slate-700">
                              {r}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">{t(ui, "noCitations")}</p>
                  )}
                  {detail.outcome.evidence.length > 0 && (
                    <p className="mt-3 text-xs text-slate-500">
                      <span className="font-medium">{t(ui, "badgeBasedOn")}</span>{" "}
                      <span lang="de">„{detail.outcome.evidence.join("“, „")}“</span>
                    </p>
                  )}
                </div>
              </section>

              <div className={showSummary && fullLang === "off" ? "grid items-start gap-5 lg:grid-cols-2" : "space-y-5"}>
                {showSummary && (
                  <div className={fullLang === "off" ? "lg:sticky lg:top-0" : ""}>
                    <SummaryPanel
                      lang={lang}
                      ui={ui}
                      state={summaries[lang] ?? { data: null, status: "loading" }}
                      demo={demo}
                      aiOff={aiOff}
                      onRetry={() => loadSummary(lang, true)}
                    />
                  </div>
                )}
                <FullTextView detail={detail} ui={ui} lang={fullLang} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
