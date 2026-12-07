"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UI_LANGS, decisionsShown, t, warningText } from "@/lib/i18n";
import type { CaseFilters, CaseSummary, FilterOptions, SearchResponse, SortOrder, SummaryLang, UiLang } from "@/lib/types";
import CaseDrawer from "./CaseDrawer";
import Disclaimer from "./Disclaimer";
import ResultsList, { type SnippetState } from "./ResultsList";
import SearchControls, { type DateOptions } from "./SearchControls";

interface Health {
  demo: boolean;
  ai: "mistral" | "groq" | "ollama" | "none";
  aiFallback?: "groq" | null;
  aiModel: string;
  aiOk: boolean;
  aiToday: number;
  aiDailyLimit: number;
  translator: string;
  translatorChain: string[];
  translatorOk: boolean;
  translatorUsage: Record<string, { used: number; limit: number }>;
  showcaseCount: number;
  ollama: boolean;
  ollamaModel: string;
  ollamaModelAvailable: boolean;
  oldp: boolean;
  oldpToken: boolean;
  forceMock: boolean;
}

const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* ignore */
    }
  },
};

function browserLang(): UiLang {
  if (typeof navigator === "undefined") return "en";
  const l = (navigator.languages?.[0] ?? navigator.language ?? "en").toLowerCase();
  if (l.startsWith("de")) return "de";
  if (l.startsWith("zh")) return "zt";
  return "en";
}

const PROVIDER_LABEL: Record<string, string> = { deepl: "DeepL", libretranslate: "LibreTranslate", mistral: "Mistral", groq: "Groq" };

function Dot({ ok, label, title }: { ok: boolean | null; label: string; title: string }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={title}>
      <span className={`h-2 w-2 rounded-full ${ok === null ? "bg-slate-300" : ok ? "bg-emerald-500" : "bg-rose-400"}`} aria-hidden />
      {label}
    </span>
  );
}

type Meta = Pick<SearchResponse, "searchedQuery" | "translation" | "warnings" | "query">;

export default function CaseExplorer({ defaultMock }: { defaultMock: boolean }) {
  const [ui, setUi] = useState<UiLang>("en");
  const [mock, setMock] = useState(defaultMock);
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<CaseFilters>({});
  const [dates, setDates] = useState<DateOptions>({ sort: "relevance" });
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [results, setResults] = useState<CaseSummary[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [nextOffset, setNextOffset] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lang, setLang] = useState<SummaryLang>("none");
  const [health, setHealth] = useState<Health | null>(null);
  const [snippetTr, setSnippetTr] = useState<Record<string, string>>({});
  const [snippetState, setSnippetState] = useState<SnippetState>(undefined);
  const searchCtrl = useRef<AbortController | null>(null);
  const attempted = useRef<Set<string>>(new Set());

  // Restore preferences once on mount.
  useEffect(() => {
    const u = store.get("ui-lang");
    setUi(u === "en" || u === "de" || u === "zt" ? u : browserLang());
    const m = store.get("mock-mode");
    if (m !== null) setMock(m === "1");
    const l = store.get("summary-lang");
    if (l === "en" || l === "zh" || l === "none") setLang(l);
    const s = store.get("sort-order");
    if (s === "relevance" || s === "newest" || s === "oldest") setDates({ sort: s as SortOrder });
    setReady(true);
    fetch("/api/health")
      .then((r) => r.json())
      .then((h: Health) => {
        setHealth(h);
        if (h.forceMock) setMock(true);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.lang = UI_LANGS.find((l) => l.value === ui)?.htmlLang ?? "en";
  }, [ui]);

  useEffect(() => {
    if (!ready) return;
    setOptions(null);
    fetch(`/api/filters${mock ? "?mock=1" : ""}`)
      .then((r) => r.json())
      .then(setOptions)
      .catch(() => setOptions(null));
  }, [mock, ready]);

  const [showcaseView, setShowcaseView] = useState(false);
  const [examples, setExamples] = useState<string[]>([]);

  // Search hints that are verified to return decisions (server checks them against Open Legal Data).
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setExamples([]);
    fetch(`/api/examples?lang=${ui}${mock ? "&mock=1" : ""}`)
      .then((r) => r.json())
      .then((d: { examples?: string[] }) => !cancelled && setExamples(d.examples ?? []))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ui, mock, ready]);

  const runSearch = useCallback(
    async (q: string, f: CaseFilters, d: DateOptions, offset = 0, variant?: "strict" | "relaxed", showcase = false) => {
      searchCtrl.current?.abort();
      const ctrl = new AbortController();
      searchCtrl.current = ctrl;
      setLoading(true);
      setError(null);
      const params = new URLSearchParams({ q, offset: String(offset), sort: d.sort });
      if (f.state) params.set("state", f.state);
      if (f.city) params.set("city", f.city);
      if (f.courtType) params.set("courtType", f.courtType);
      if (d.yearFrom) params.set("yearFrom", String(d.yearFrom));
      if (d.yearTo) params.set("yearTo", String(d.yearTo));
      if (variant) params.set("variant", variant);
      if (mock) params.set("mock", "1");
      if (showcase) params.set("showcase", "1");
      setShowcaseView(showcase);
      try {
        const r = await fetch(`/api/search?${params}`, { signal: ctrl.signal });
        const data = await r.json();
        if (!r.ok) throw new Error([data.error, data.hint].filter(Boolean).join(" — "));
        const res = data as SearchResponse;
        // Never keep two cards with the same case id: React cannot update a list with duplicate keys
        // (that froze the results on the next search).
        const unique = res.results.filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
        setResults((prev) => (offset > 0 ? [...prev, ...unique.filter((x) => !prev.some((p) => p.id === x.id))] : unique));
        setNextOffset(res.nextOffset);
        setMeta({ query: res.query, searchedQuery: res.searchedQuery, translation: res.translation, warnings: res.warnings });
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
        setError((e as Error).message);
        if (offset === 0) setResults([]);
        setNextOffset(null);
      } finally {
        if (searchCtrl.current === ctrl) setLoading(false);
      }
    },
    [mock],
  );

  // Initial load + re-run when mock mode, filters, order or years change.
  useEffect(() => {
    if (ready) runSearch(query, filters, dates);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mock, filters, dates, ready]);

  // Translate result excerpts into the interface language (cached server-side; mock cases ship their own).
  useEffect(() => {
    if (ui === "de" || results.length === 0) {
      setSnippetState(undefined);
      return;
    }
    const target = ui; // "en" | "zt"
    const direct: Record<string, string> = {};
    const todo: CaseSummary[] = [];
    for (const r of results) {
      const key = `${target}:${r.id}`;
      const pre = r.snippetI18n?.[target];
      if (pre) direct[key] = pre;
      else if (!mock && r.snippet && !snippetTr[key] && !attempted.current.has(key)) todo.push(r);
    }
    if (Object.keys(direct).some((k) => !snippetTr[k])) setSnippetTr((s) => ({ ...s, ...direct }));
    if (todo.length === 0) return;
    todo.forEach((r) => attempted.current.add(`${target}:${r.id}`));
    setSnippetState("loading");
    const chunks: CaseSummary[][] = [];
    for (let i = 0; i < todo.length; i += 20) chunks.push(todo.slice(i, i + 20));
    let cancelled = false;
    Promise.all(
      chunks.map((chunk) =>
        fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ target, texts: chunk.map((r) => r.snippet.replace(/<\/?em>/g, "")) }),
        })
          .then((r) => r.json())
          .then((data: { translations?: (string | null)[]; status?: string }) => {
            const got: Record<string, string> = {};
            chunk.forEach((r, i) => {
              const v = data.translations?.[i];
              if (v) got[`${target}:${r.id}`] = v;
            });
            if (!cancelled) setSnippetTr((s) => ({ ...s, ...got }));
            return data.status === "offline" && Object.keys(got).length === 0;
          })
          .catch(() => true),
      ),
    ).then((offline) => {
      if (!cancelled) setSnippetState(offline.every(Boolean) ? "offline" : undefined);
    });
    return () => {
      cancelled = true;
    };
    // snippetTr is read only to skip existing keys; including it would re-run after every chunk.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, ui, mock]);

  const toggleMock = () => {
    const next = !mock;
    setMock(next);
    store.set("mock-mode", next ? "1" : "0");
    setSelectedId(null);
    setFilters({});
  };

  const changeUi = (l: UiLang) => {
    setUi(l);
    store.set("ui-lang", l);
  };

  const changeDates = (d: DateOptions) => {
    setDates(d);
    store.set("sort-order", d.sort);
  };

  const closeDrawer = useCallback(() => setSelectedId(null), []);

  const changeLang = (l: SummaryLang) => {
    setLang(l);
    store.set("summary-lang", l);
  };

  const translationNote = (() => {
    if (!meta?.query.trim()) return null;
    const tr = meta.translation;
    if (tr.status === "mock") return <>{t(ui, "mockMatched")}</>;
    if (tr.status === "already-german") return <>{t(ui, "alreadyGerman")}</>;
    if (tr.status === "glossary" || tr.status === "translated") {
      return (
        <>
          {tr.concepts.length > 0 && (
            <>
              {t(ui, "recognised")}:{" "}
              {tr.concepts.map((c) => (
                <span key={c.id} lang="de" className="mr-1 inline-block rounded bg-indigo-50 px-1.5 py-0.5 text-[12px] font-medium text-indigo-800">
                  {c.de[0]}
                </span>
              ))}
            </>
          )}
          {tr.status === "translated" && <>{t(ui, "machineTranslated")}; </>}
          {t(ui, "searchedFor")}{" "}
          <code lang="de" className="rounded bg-slate-100 px-1 text-[12px] text-ink">
            {meta.searchedQuery}
          </code>
          {tr.variant === "relaxed" && <span className="ml-1 text-amber-700">{t(ui, "relaxedSearch")}</span>}
        </>
      );
    }
    return null;
  })();

  const translationsForUi: Record<string, string> = {};
  if (ui !== "de") for (const r of results) {
    const v = snippetTr[`${ui}:${r.id}`];
    if (v) translationsForUi[r.id] = v;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Disclaimer lang={ui} />

      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">
              Rechtsprechung <span className="text-slate-400">Explorer</span>
            </h1>
            <p className="text-sm text-slate-500">{t(ui, "subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            {!mock && health?.demo && (
              <span className="rounded-full bg-sky-100 px-2.5 py-1 font-semibold text-sky-800">{t(ui, "demoBadge")}</span>
            )}
            {!mock && (
              <>
                <Dot ok={health ? health.oldp : null} label={t(ui, "statusOldp")} title={health?.oldpToken ? t(ui, "statusTokenOn") : t(ui, "statusTokenOff")} />
                {health && health.translatorChain.length > 0 && (
                  <Dot
                    ok={health.translatorOk}
                    label={health.translatorChain.map((p) => PROVIDER_LABEL[p] ?? p).join(" · ")}
                    title={[
                      t(ui, "statusLtHint"),
                      ...Object.entries(health.translatorUsage ?? {}).map(
                        ([p, u]) => `${PROVIDER_LABEL[p] ?? p}: ${Math.round((100 * u.used) / u.limit)} % ${t(ui, "usage")}`,
                      ),
                    ].join("\n")}
                  />
                )}
                {health && health.ai !== "none" && (
                  <Dot
                    ok={health.aiOk}
                    label={
                      health.ai === "mistral"
                        ? `Mistral${health.aiFallback ? " · Groq" : ""}`
                        : health.ai === "groq"
                          ? "Groq"
                          : `Ollama · ${health.aiModel}`
                    }
                    title={`${t(ui, "statusAiHint")}\n${health.aiModel} — ${health.aiToday}/${health.aiDailyLimit} ${t(ui, "todayLabel")}${
                      health.ai === "ollama" && !health.aiOk ? `\nollama pull ${health.aiModel}` : ""
                    }`}
                  />
                )}
              </>
            )}
            <div className="inline-flex rounded-full border border-slate-200 p-0.5" role="radiogroup" aria-label={t(ui, "interfaceLanguage")}>
              {UI_LANGS.map((l) => (
                <button
                  key={l.value}
                  role="radio"
                  aria-checked={ui === l.value}
                  onClick={() => changeUi(l.value)}
                  lang={l.htmlLang}
                  className={`rounded-full px-3 py-1 font-medium transition ${ui === l.value ? "bg-ink text-white" : "text-slate-600 hover:text-ink"}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3 py-1.5 font-medium">
              <span id="mock-label">{t(ui, "mockData")}</span>
              <button
                role="switch"
                aria-checked={mock}
                aria-labelledby="mock-label"
                onClick={toggleMock}
                disabled={health?.forceMock}
                className={`relative h-5 w-9 rounded-full transition ${mock ? "bg-violet-600" : "bg-slate-300"} disabled:opacity-60`}
              >
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${mock ? "left-[18px]" : "left-0.5"}`} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6 sm:px-6">
        <SearchControls
          lang={ui}
          examples={examples}
          query={query}
          onQueryChange={setQuery}
          onSubmit={(q) => runSearch(q ?? query, filters, dates)}
          filters={filters}
          onFiltersChange={setFilters}
          dates={dates}
          onDatesChange={changeDates}
          options={options}
          loading={loading}
        />

        {mock && (
          <p className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-sm text-violet-900">{t(ui, "mockNotice")}</p>
        )}
        {!mock && health?.demo && (
          <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
            {t(ui, health.ai === "none" ? "demoHint" : "demoHintAi")}
          </p>
        )}
        {!mock && (health?.showcaseCount ?? 0) > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => (showcaseView ? runSearch(query, filters, dates) : runSearch("", {}, dates, 0, undefined, true))}
              className={`rounded-full border px-3 py-1 text-sm font-medium transition ${
                showcaseView ? "border-amber-400 bg-amber-100 text-amber-900" : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              }`}
            >
              {showcaseView ? `← ${t(ui, "backToSearch")}` : `${t(ui, "featuredCases")} (${health?.showcaseCount})`}
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
          <span>
            {loading && results.length === 0 ? t(ui, "searching") : decisionsShown(ui, results.length)}
            {translationNote && <span className="ml-2 text-slate-500">· {translationNote}</span>}
          </span>
          <span className="text-xs text-slate-400">{t(ui, "badgeHint")}</span>
        </div>

        {meta?.warnings.map((w) => (
          <p key={`${w.code}-${w.n ?? ""}`} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {warningText(w, ui)}
          </p>
        ))}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
            <p>{error}</p>
            {!mock && (
              <button onClick={toggleMock} className="mt-2 font-medium underline">
                {t(ui, "switchToMock")}
              </button>
            )}
          </div>
        )}

        {results.length > 0 ? (
          <ResultsList
            lang={ui}
            results={results}
            selectedId={selectedId}
            onSelect={setSelectedId}
            translations={translationsForUi}
            snippetState={snippetState}
          />
        ) : (
          !loading &&
          !error && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center text-sm text-slate-500">
              {t(ui, "noResults")}
            </div>
          )
        )}

        {nextOffset !== null && results.length > 0 && (
          <div className="flex justify-center">
            <button
              onClick={() => runSearch(meta?.query ?? query, filters, dates, nextOffset, meta?.translation.variant)}
              disabled={loading}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2 text-sm font-medium hover:border-ink disabled:opacity-60"
            >
              {loading ? t(ui, "loading") : t(ui, "loadMore")}
            </button>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 text-xs leading-relaxed text-slate-500 sm:px-6">
          {t(ui, "footer")}{" "}
          <a href="https://de.openlegaldata.io" target="_blank" rel="noopener noreferrer" className="underline">
            de.openlegaldata.io
          </a>
        </div>
      </footer>

      {selectedId && (
        <CaseDrawer caseId={selectedId} mock={mock} demo={Boolean(health?.demo)} aiOff={health?.ai === "none"} ui={ui} lang={lang} onLangChange={changeLang} onClose={closeDrawer} />
      )}
    </div>
  );
}
