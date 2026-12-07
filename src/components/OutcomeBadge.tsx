import { OUTCOME_I18N } from "@/lib/i18n";
import type { OutcomeResult, UiLang } from "@/lib/types";

const STYLES: Record<OutcomeResult["label"], string> = {
  PLAINTIFF_WON: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  DEFENDANT_WON: "bg-sky-50 text-sky-800 ring-sky-200",
  PARTIAL: "bg-amber-50 text-amber-900 ring-amber-200",
  DISMISSED: "bg-rose-50 text-rose-800 ring-rose-200",
  UNCLEAR: "bg-slate-100 text-slate-600 ring-slate-200",
};

const DOT: Record<OutcomeResult["label"], string> = {
  PLAINTIFF_WON: "bg-emerald-500",
  DEFENDANT_WON: "bg-sky-500",
  PARTIAL: "bg-amber-500",
  DISMISSED: "bg-rose-500",
  UNCLEAR: "bg-slate-400",
};

const TOOLTIP: Record<UiLang, [string, string]> = {
  en: ["Rule-based tag from the Tenor (German):", "No clear outcome phrase found in the Tenor"],
  de: ["Regelbasiert aus dem Tenor:", "Keine eindeutige Formulierung im Tenor gefunden"],
  zt: ["依主文（德文）規則判定：", "主文中未找到明確的結果用語"],
};

export default function OutcomeBadge({
  outcome,
  lang,
  size = "sm",
}: {
  outcome: OutcomeResult;
  lang: UiLang;
  size?: "sm" | "md";
}) {
  const [withEvidence, without] = TOOLTIP[lang];
  const title = outcome.evidence.length ? `${withEvidence}\n• ${outcome.evidence.join("\n• ")}` : without;
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium ring-1 ring-inset ${STYLES[outcome.label]} ${
        size === "md" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT[outcome.label]}`} aria-hidden />
      {OUTCOME_I18N[outcome.label][lang]}
    </span>
  );
}
