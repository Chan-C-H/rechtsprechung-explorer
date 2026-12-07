"use client";

import { useEffect, useState } from "react";
import { t } from "@/lib/i18n";
import type { UiLang } from "@/lib/types";

/** Slim, dismissible RDG notice. A compact version stays in the footer permanently. */
export default function Disclaimer({ lang }: { lang: UiLang }) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("rdg-notice-collapsed") === "1");
    } catch {
      /* storage unavailable */
    }
  }, []);

  const collapse = () => {
    setCollapsed(true);
    try {
      localStorage.setItem("rdg-notice-collapsed", "1");
    } catch {
      /* ignore */
    }
  };

  if (collapsed) return null;

  return (
    <div role="note" className="border-b border-amber-200 bg-amber-50 text-amber-950">
      <div className="mx-auto flex max-w-7xl items-start gap-3 px-4 py-2 text-[13px] leading-snug sm:px-6">
        <span aria-hidden className="mt-0.5 font-semibold">§</span>
        <p className="flex-1">
          <strong>{t(lang, "disclaimerStrong")}</strong> {t(lang, "disclaimerBody")}
        </p>
        <button onClick={collapse} className="rounded px-1.5 text-amber-800 hover:bg-amber-100" aria-label={t(lang, "hideNotice")}>
          ✕
        </button>
      </div>
    </div>
  );
}
