"use client";

import { COURT_TYPE_I18N, SORT_LABELS, placeName, t } from "@/lib/i18n";
import type { CaseFilters, CourtType, FilterOptions, SortOrder, UiLang } from "@/lib/types";

export interface DateOptions {
  sort: SortOrder;
  yearFrom?: number;
  yearTo?: number;
}

interface Props {
  lang: UiLang;
  /** Search hints verified to find decisions (see /api/examples); empty while loading. */
  examples: string[];
  query: string;
  onQueryChange: (q: string) => void;
  onSubmit: (q?: string) => void;
  filters: CaseFilters;
  onFiltersChange: (f: CaseFilters) => void;
  dates: DateOptions;
  onDatesChange: (d: DateOptions) => void;
  options: FilterOptions | null;
  loading: boolean;
}

const selectCls =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-ink shadow-sm focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/15 disabled:bg-slate-50 disabled:text-slate-400";
const labelCls = "mb-1 block text-xs font-medium text-slate-600";

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR - 1949 }, (_, i) => THIS_YEAR - i);

export default function SearchControls({
  lang,
  examples,
  query,
  onQueryChange,
  onSubmit,
  filters,
  onFiltersChange,
  dates,
  onDatesChange,
  options,
  loading,
}: Props) {
  const cities = filters.state
    ? options?.states.find((s) => s.name === filters.state)?.cities ?? []
    : [...new Set(options?.states.flatMap((s) => s.cities) ?? [])].sort((a, b) => a.localeCompare(b, "de"));
  const active = Boolean(filters.state || filters.city || filters.courtType || dates.yearFrom || dates.yearTo);
  const sub = (de: string) => (lang === "de" ? null : <span className="font-normal text-slate-400"> ({de})</span>);
  const label = (name: string) => {
    const tr = placeName(name, lang);
    return tr === name ? name : `${tr} · ${name}`;
  };

  return (
    <section className="space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex gap-2"
        role="search"
      >
        <label htmlFor="q" className="sr-only">
          {t(lang, "searchLabel")}
        </label>
        <input
          id="q"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={t(lang, "searchPlaceholder")}
          className="h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 text-[15px] shadow-sm placeholder:text-slate-400 focus:border-ink focus:outline-none focus:ring-2 focus:ring-ink/15"
          autoComplete="off"
        />
        <button
          type="submit"
          disabled={loading}
          className="h-12 rounded-xl bg-ink px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-ink/90 disabled:opacity-60"
        >
          {loading ? t(lang, "searching") : t(lang, "search")}
        </button>
      </form>

      {examples.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        <span>{t(lang, "try")}</span>
        {examples.map((ex) => (
          <button
            key={ex}
            type="button"
            onClick={() => {
              onQueryChange(ex);
              onSubmit(ex);
            }}
            className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-slate-600 hover:border-slate-400 hover:text-ink"
          >
            {ex}
          </button>
        ))}
      </div>
      )}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_0.9fr_auto_auto]">
        <div>
          <label className={labelCls} htmlFor="f-state">
            {t(lang, "state")}
            {sub("Bundesland")}
          </label>
          <select
            id="f-state"
            className={selectCls}
            value={filters.state ?? ""}
            onChange={(e) => onFiltersChange({ ...filters, state: e.target.value || undefined, city: undefined })}
          >
            <option value="">{t(lang, "allStates")}</option>
            {options?.states.map((s) => (
              <option key={s.name} value={s.name}>
                {label(s.name)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="f-city">
            {t(lang, "city")}
            {sub("Stadt")}
          </label>
          <select
            id="f-city"
            className={selectCls}
            value={filters.city ?? ""}
            onChange={(e) => onFiltersChange({ ...filters, city: e.target.value || undefined })}
            disabled={cities.length === 0}
          >
            <option value="">{t(lang, "allCities")}</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="f-type">
            {t(lang, "courtType")}
          </label>
          <select
            id="f-type"
            className={selectCls}
            value={filters.courtType ?? ""}
            onChange={(e) => onFiltersChange({ ...filters, courtType: (e.target.value || "") as CourtType | "" })}
          >
            <option value="">{t(lang, "allJurisdictions")}</option>
            {options?.courtTypes.map((ct) => (
              <option key={ct.value} value={ct.value} title={ct.examples}>
                {COURT_TYPE_I18N[ct.value].long[lang]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls} htmlFor="f-sort">
            {t(lang, "sort")}
          </label>
          <select
            id="f-sort"
            className={selectCls}
            value={dates.sort}
            onChange={(e) => onDatesChange({ ...dates, sort: e.target.value as SortOrder })}
          >
            {(Object.keys(SORT_LABELS) as SortOrder[]).map((s) => (
              <option key={s} value={s}>
                {SORT_LABELS[s][lang]}
              </option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className={labelCls}>{t(lang, "years")}</legend>
          <div className="flex items-center gap-1">
            <select
              aria-label={`${t(lang, "years")} ${t(lang, "from")}`}
              className={`${selectCls} w-[5.5rem] px-2`}
              value={dates.yearFrom ?? ""}
              onChange={(e) => onDatesChange({ ...dates, yearFrom: e.target.value ? Number(e.target.value) : undefined })}
            >
              <option value="">{t(lang, "from")}</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <span className="text-slate-400">–</span>
            <select
              aria-label={`${t(lang, "years")} ${t(lang, "to")}`}
              className={`${selectCls} w-[5.5rem] px-2`}
              value={dates.yearTo ?? ""}
              onChange={(e) => onDatesChange({ ...dates, yearTo: e.target.value ? Number(e.target.value) : undefined })}
            >
              <option value="">{t(lang, "to")}</option>
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
        <div className="flex items-end">
          <button
            type="button"
            disabled={!active}
            onClick={() => {
              onFiltersChange({});
              onDatesChange({ sort: dates.sort });
            }}
            className="h-10 w-full rounded-lg px-3 text-sm text-slate-600 hover:bg-slate-100 disabled:invisible sm:w-auto"
          >
            {t(lang, "clearFilters")}
          </button>
        </div>
      </div>
    </section>
  );
}
