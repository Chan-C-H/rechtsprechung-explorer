// Interface language support: English, Deutsch, 繁體中文 (Traditional Chinese, Taiwan-style legal terms).
// Pure data + functions, safe for client and server. Court names are translated by rules (court type + place),
// so every German court gets a consistent, deterministic name without any translation service.
import type { CourtType, OutcomeLabel, SearchWarning, SortOrder, UiLang } from "./types";

export const UI_LANGS: { value: UiLang; label: string; htmlLang: string; locale: string }[] = [
  { value: "en", label: "English", htmlLang: "en", locale: "en-GB" },
  { value: "de", label: "Deutsch", htmlLang: "de", locale: "de-DE" },
  { value: "zt", label: "繁體中文", htmlLang: "zh-Hant", locale: "zh-TW" },
];

type Entry = Record<UiLang, string>;

const D = {
  subtitle: {
    en: "German court decisions — searched in your language, read in the original.",
    de: "Deutsche Gerichtsentscheidungen — in Ihrer Sprache suchen, im Original lesen.",
    zt: "德國法院裁判 —— 用你的語言搜尋，以原文閱讀。",
  },
  interfaceLanguage: { en: "Language", de: "Sprache", zt: "介面語言" },
  searchLabel: { en: "Search German court decisions", de: "Deutsche Gerichtsentscheidungen durchsuchen", zt: "搜尋德國法院裁判" },
  searchPlaceholder: {
    en: "Search in English, Deutsch or 繁體中文 — e.g. “laid off”, “Schmerzensgeld”, “車禍賠償”",
    de: "Suche auf Deutsch, Englisch oder 繁體中文 — z. B. „Mietminderung Schimmel“, „unfair dismissal“, „車禍賠償“",
    zt: "可用繁體中文、英文或德文搜尋 —— 例如「不當解僱」「車禍賠償」「Schmerzensgeld」",
  },
  search: { en: "Search", de: "Suchen", zt: "搜尋" },
  searching: { en: "Searching…", de: "Suche läuft…", zt: "搜尋中…" },
  try: { en: "Try:", de: "Beispiele:", zt: "試試：" },
  state: { en: "Federal state", de: "Bundesland", zt: "聯邦州（邦）" },
  allStates: { en: "All states", de: "Alle Bundesländer", zt: "所有邦" },
  city: { en: "City", de: "Stadt", zt: "城市" },
  allCities: { en: "All cities", de: "Alle Städte", zt: "所有城市" },
  courtType: { en: "Court type / legal area", de: "Gerichtsbarkeit / Rechtsgebiet", zt: "法院類型／法律領域" },
  allJurisdictions: { en: "All jurisdictions", de: "Alle Gerichtsbarkeiten", zt: "所有審判權" },
  clearFilters: { en: "Clear filters", de: "Filter zurücksetzen", zt: "清除篩選" },
  sort: { en: "Order", de: "Reihenfolge", zt: "排序" },
  years: { en: "Years", de: "Jahre", zt: "年份" },
  from: { en: "from", de: "von", zt: "從" },
  to: { en: "to", de: "bis", zt: "至" },
  mockData: { en: "Mock data", de: "Testdaten", zt: "模擬資料" },
  mockNotice: {
    en: "Mock mode — 3 fictional sample decisions (labour, traffic accident, tax) with pre-computed EN / 繁體中文 texts. No external or local services are called. Switch it off to search Open Legal Data.",
    de: "Testmodus — 3 fiktive Beispielentscheidungen (Arbeitsrecht, Verkehrsunfall, Steuerrecht) mit vorbereiteten EN-/繁體中文-Texten. Es werden keine Dienste aufgerufen. Ausschalten, um Open Legal Data zu durchsuchen.",
    zt: "模擬模式 —— 3 件虛構範例裁判（勞動、交通事故、稅務），附預先準備的英文／繁體中文內容，不會呼叫任何外部或本機服務。關閉後即可搜尋 Open Legal Data。",
  },
  noResults: {
    en: "No decisions found. Try a broader keyword, a German term, other years or fewer filters.",
    de: "Keine Entscheidungen gefunden. Versuchen Sie einen allgemeineren Begriff, andere Jahre oder weniger Filter.",
    zt: "查無裁判。請嘗試更廣泛的關鍵字、德文用語、其他年份或減少篩選條件。",
  },
  loadMore: { en: "Load more", de: "Mehr laden", zt: "載入更多" },
  loading: { en: "Loading…", de: "Lädt…", zt: "載入中…" },
  switchToMock: { en: "Switch to mock mode", de: "Zum Testmodus wechseln", zt: "切換到模擬模式" },
  badgeHint: {
    en: "Outcome badges are rule-based (Tenor + cost decision) — hover for evidence.",
    de: "Ergebnis-Badges sind regelbasiert (Tenor + Kostenentscheidung) — Maus darüber zeigt die Fundstelle.",
    zt: "結果標籤依規則判定（主文＋訴訟費用裁判）—— 滑鼠移上可查看依據。",
  },
  alreadyGerman: { en: "Query detected as German — searched as typed.", de: "Deutsche Suchanfrage — unverändert gesucht.", zt: "已偵測為德文 —— 依原文搜尋。" },
  mockMatched: { en: "Mock mode: matched against 3 sample cases.", de: "Testmodus: mit 3 Beispielfällen abgeglichen.", zt: "模擬模式：比對 3 件範例案件。" },
  searchedFor: { en: "searched for", de: "gesucht nach", zt: "實際搜尋" },
  recognised: { en: "Legal concepts recognised", de: "Erkannte Rechtsbegriffe", zt: "已辨識的法律概念" },
  machineTranslated: { en: "machine-translated", de: "maschinell übersetzt", zt: "經機器翻譯" },
  relaxedSearch: {
    en: "(broadened: any of the terms)",
    de: "(erweitert: einer der Begriffe genügt)",
    zt: "（已放寬：符合任一用語即可）",
  },
  showOriginal: { en: "Show German original", de: "Original anzeigen", zt: "顯示德文原文" },
  showTranslation: { en: "Show translation", de: "Übersetzung anzeigen", zt: "顯示翻譯" },
  translatingSnippets: { en: "Translating excerpts…", de: "Übersetze Auszüge…", zt: "正在翻譯摘錄…" },
  snippetOffline: {
    en: "Excerpt shown in German — the translation service is not reachable or its quota is used up.",
    de: "",
    zt: "摘錄以德文顯示 —— 無法連線至翻譯服務或本月額度已用完。",
  },
  machineTranslationNote: {
    en: "Excerpt machine-translated from German",
    de: "",
    zt: "摘錄由德文機器翻譯",
  },
  originalGerman: { en: "German original", de: "Original", zt: "德文原文" },
  // Drawer
  summaryLanguage: { en: "Summary language:", de: "Zusammenfassung:", zt: "摘要語言：" },
  summaryNone: { en: "None (Original DE only)", de: "Keine (nur Original)", zt: "無（僅德文原文）" },
  noAi: { en: "No AI is used in this view.", de: "In dieser Ansicht wird keine KI verwendet.", zt: "此檢視不使用 AI。" },
  close: { en: "Close", de: "Schließen", zt: "關閉" },
  loadingDecision: { en: "Loading decision…", de: "Entscheidung wird geladen…", zt: "正在載入裁判…" },
  couldNotLoad: { en: "Could not load this decision:", de: "Entscheidung konnte nicht geladen werden:", zt: "無法載入此裁判：" },
  metaCourt: { en: "Court", de: "Gericht", zt: "法院" },
  metaFileNumber: { en: "File number (Az.)", de: "Aktenzeichen", zt: "案號（Az.）" },
  metaDate: { en: "Date", de: "Datum", zt: "日期" },
  metaPlace: { en: "Location", de: "Ort", zt: "地點" },
  metaJurisdiction: { en: "Jurisdiction", de: "Gerichtsbarkeit", zt: "審判權" },
  metaType: { en: "Decision type", de: "Entscheidungsart", zt: "裁判類型" },
  metaSource: { en: "Source", de: "Quelle", zt: "來源" },
  fictional: { en: "Fictional mock case", de: "Fiktiver Testfall", zt: "虛構的模擬案件" },
  citedLaws: { en: "Cited laws", de: "Zitierte Normen", zt: "引用法條" },
  noCitations: { en: "No statutory citations detected.", de: "Keine Normzitate erkannt.", zt: "未偵測到法條引用。" },
  badgeBasedOn: { en: "Badge based on:", de: "Badge beruht auf:", zt: "標籤依據：" },
  originalText: { en: "Original text (German)", de: "Originaltext", zt: "原文（德文）" },
  characters: { en: "characters", de: "Zeichen", zt: "字元" },
  noText: { en: "No text available for this decision.", de: "Für diese Entscheidung ist kein Text verfügbar.", zt: "此裁判無可用全文。" },
  generating: {
    en: "Generating the AI summary…",
    de: "KI-Zusammenfassung wird erstellt…",
    zt: "正在產生 AI 摘要…",
  },
  generatingHint: {
    en: "The first time a case is opened this takes about 10–60 seconds. The summary is then saved and loads instantly for everyone.",
    de: "Beim ersten Öffnen eines Falls dauert das etwa 10–60 Sekunden. Danach ist die Zusammenfassung gespeichert und lädt für alle sofort.",
    zt: "每個案件第一次開啟約需 10–60 秒；之後摘要會被儲存，所有人都能立即載入。",
  },
  summaryUnavailable: { en: "Summary unavailable", de: "Zusammenfassung nicht verfügbar", zt: "無法產生摘要" },
  tryAgain: { en: "Try again", de: "Erneut versuchen", zt: "再試一次" },
  regenerate: { en: "regenerate", de: "neu erstellen", zt: "重新產生" },
  cached: { en: "cached", de: "Cache", zt: "已快取" },
  // Disclaimer & footer
  disclaimerStrong: { en: "For information and research only — not legal advice.", de: "Nur zu Informations- und Recherchezwecken — keine Rechtsberatung.", zt: "僅供資訊與研究用途 —— 並非法律意見。" },
  disclaimerBody: {
    en: "This tool does not provide legal services within the meaning of the Rechtsdienstleistungsgesetz (RDG) and does not replace advice from a licensed lawyer (Rechtsanwalt). Translations and AI summaries can be wrong; the original German text is authoritative.",
    de: "Dieses Werkzeug erbringt keine Rechtsdienstleistungen im Sinne des Rechtsdienstleistungsgesetzes (RDG) und ersetzt keine anwaltliche Beratung. Übersetzungen und KI-Zusammenfassungen können fehlerhaft sein; maßgeblich ist der deutsche Originaltext.",
    zt: "本工具不提供德國《法律服務法》（Rechtsdienstleistungsgesetz, RDG）所稱之法律服務，亦不能取代持照律師（Rechtsanwalt）的諮詢。翻譯與 AI 摘要可能有誤，以德文原文為準。",
  },
  hideNotice: { en: "Hide notice", de: "Hinweis ausblenden", zt: "隱藏提示" },
  footer: {
    en: "Informational and research tool only. No legal advice and no legal services within the meaning of the Rechtsdienstleistungsgesetz (RDG); it does not replace a licensed Rechtsanwalt. Decisions from Open Legal Data. Translation and summaries run on your own machine (LibreTranslate, Ollama).",
    de: "Nur zu Informations- und Recherchezwecken. Keine Rechtsberatung und keine Rechtsdienstleistung i. S. d. RDG; ersetzt keine anwaltliche Beratung. Entscheidungen von Open Legal Data. Übersetzung und Zusammenfassungen laufen auf Ihrem eigenen Rechner (LibreTranslate, Ollama).",
    zt: "僅供資訊與研究用途。非法律意見，亦非德國《法律服務法》（RDG）所稱之法律服務，不能取代持照律師。裁判資料來自 Open Legal Data；翻譯與摘要在你自己的電腦上執行（LibreTranslate、Ollama）。",
  },
  statusOldp: { en: "Open Legal Data", de: "Open Legal Data", zt: "Open Legal Data" },
  statusTokenOn: { en: "API token configured", de: "API-Token gesetzt", zt: "已設定 API 金鑰" },
  statusTokenOff: { en: "Anonymous (lower rate limit)", de: "Anonym (niedrigeres Limit)", zt: "匿名（請求上限較低）" },
  statusLtHint: { en: "Used for EN/ZT queries outside the glossary and translated excerpts", de: "Für EN/ZT-Suchen außerhalb des Glossars und übersetzte Auszüge", zt: "用於詞庫以外的英文／中文搜尋及摘錄翻譯" },
  statusOllamaHint: { en: "Needed only for EN/ZH summaries", de: "Nur für EN/ZH-Zusammenfassungen", zt: "僅英文／中文摘要需要" },
  // Full-text translation
  fullTranslation: { en: "Full text:", de: "Volltext:", zt: "全文：" },
  originalOnly: { en: "German original", de: "Nur Original", zt: "僅德文原文" },
  fullTranslationHint: {
    en: "Paragraph-by-paragraph machine translation next to the original.",
    de: "Maschinelle Übersetzung Absatz für Absatz neben dem Original.",
    zt: "逐段機器翻譯，與原文並列顯示。",
  },
  paragraphsTranslated: { en: "paragraphs translated", de: "Absätze übersetzt", zt: "段已翻譯" },
  pause: { en: "Pause", de: "Pause", zt: "暫停" },
  resume: { en: "Continue", de: "Fortsetzen", zt: "繼續" },
  translateMore: { en: "Translate more", de: "Weiter übersetzen", zt: "繼續翻譯" },
  translateAll: { en: "Translate everything", de: "Alles übersetzen", zt: "全部翻譯" },
  fullTextQuota: {
    en: "This month's free translation budget is used up — the rest of the text stays in German. Already translated paragraphs remain available.",
    de: "Das kostenlose Übersetzungskontingent dieses Monats ist aufgebraucht — der Rest bleibt auf Deutsch.",
    zt: "本月免費翻譯額度已用完 —— 其餘段落維持德文。已翻譯的段落仍可閱讀。",
  },
  fullTextOffline: {
    en: "The translation service is not reachable right now. Please try again later.",
    de: "Der Übersetzungsdienst ist gerade nicht erreichbar. Bitte später erneut versuchen.",
    zt: "目前無法連線至翻譯服務，請稍後再試。",
  },
  rateLimited: {
    en: "You have made many requests in a short time — please wait a few minutes.",
    de: "Sehr viele Anfragen in kurzer Zeit — bitte einige Minuten warten.",
    zt: "短時間內請求次數過多 —— 請稍候幾分鐘。",
  },
  noticeAiFailed: {
    en: "The AI summary could not be created right now — showing a machine translation of the key passages instead.",
    de: "Die KI-Zusammenfassung konnte gerade nicht erstellt werden.",
    zt: "目前無法產生 AI 摘要 —— 改為顯示重點段落的機器翻譯。",
  },
  noticeDailyLimit: {
    en: "Today's limit for new AI summaries is reached (already generated summaries still work). Here is a machine translation of the key passages.",
    de: "Das heutige Limit für neue KI-Zusammenfassungen ist erreicht (bereits erstellte funktionieren weiter).",
    zt: "今日新 AI 摘要的上限已達到（已產生的摘要仍可使用）。以下為重點段落的機器翻譯。",
  },
  statusAiHint: {
    en: "AI summaries (DE / EN; 繁中 is translated from EN)",
    de: "KI-Zusammenfassungen (DE / EN; 繁中 aus EN übersetzt)",
    zt: "AI 摘要（德文／英文；繁中由英文翻譯）",
  },
  todayLabel: { en: "today", de: "heute", zt: "今日" },
  // Online demo
  demoBadge: { en: "Online demo", de: "Online-Demo", zt: "線上展示版" },
  demoHint: {
    en: "Online demo: search, filters, badges and cited laws are live. AI summaries are pre-generated for ★ featured cases; other cases get a machine translation of their key passages.",
    de: "Online-Demo: Suche, Filter, Badges und Normzitate sind live. KI-Zusammenfassungen gibt es für ★ ausgewählte Fälle; andere Fälle erhalten eine maschinelle Übersetzung der Kernpassagen.",
    zt: "線上展示版：搜尋、篩選、結果標籤與引用法條皆為即時資料。★ 精選案件附有預先產生的 AI 摘要；其他案件則提供重點段落的機器翻譯。",
  },
  demoHintAi: {
    en: "Online demo: AI summaries (DE / EN / 繁中) are created the first time a case is opened and then saved for everyone. Use “Full text” in a case for a paragraph-by-paragraph translation.",
    de: "Online-Demo: KI-Zusammenfassungen (DE / EN / 繁中) entstehen beim ersten Öffnen eines Falls und werden für alle gespeichert. Über „Volltext“ gibt es eine Übersetzung Absatz für Absatz.",
    zt: "線上展示版：AI 摘要（德文／英文／繁中）會在案件第一次開啟時產生，並為所有人儲存。在案件中選擇「全文」即可逐段翻譯。",
  },
  featuredCases: { en: "★ Featured cases with AI summary", de: "★ Ausgewählte Fälle mit KI-Zusammenfassung", zt: "★ 附 AI 摘要的精選案件" },
  featuredTag: { en: "★ AI summary", de: "★ KI-Zusammenfassung", zt: "★ AI 摘要" },
  backToSearch: { en: "Back to search", de: "Zurück zur Suche", zt: "返回搜尋" },
  caseId: { en: "Case ID", de: "Fall-ID", zt: "案件編號" },
  translator: { en: "Translation", de: "Übersetzung", zt: "翻譯" },
  usage: { en: "used this month", de: "diesen Monat verbraucht", zt: "本月已用" },
  passagesTitle: { en: "Machine translation of key passages", de: "Maschinelle Übersetzung der Kernpassagen", zt: "重點段落機器翻譯" },
  passagesTenor: { en: "Operative part (Tenor)", de: "Tenor", zt: "主文（Tenor）" },
  passagesFacts: { en: "Facts / reasons (beginning)", de: "Sachverhalt / Gründe (Anfang)", zt: "事實／理由（開頭部分）" },
  passagesDemo: {
    en: "This online demo has no AI model. AI summaries are available for ★ featured cases; here is a machine translation of the verdict and the beginning of the facts instead.",
    de: "Diese Online-Demo hat kein KI-Modell. KI-Zusammenfassungen gibt es für ★ ausgewählte Fälle; hier stattdessen eine maschinelle Übersetzung von Tenor und Sachverhaltsbeginn.",
    zt: "此線上展示版未搭載 AI 模型。★ 精選案件附有 AI 摘要；此處改為提供主文與事實開頭部分的機器翻譯。",
  },
  passagesOllama: {
    en: "The local AI model (Ollama) is not reachable — showing a machine translation of the key passages instead.",
    de: "Das lokale KI-Modell (Ollama) ist nicht erreichbar — stattdessen eine maschinelle Übersetzung der Kernpassagen.",
    zt: "無法連線至本機 AI 模型（Ollama）—— 改為顯示重點段落的機器翻譯。",
  },
  passagesNote: {
    en: "Machine translation — may contain errors. The German original is authoritative.",
    de: "",
    zt: "機器翻譯，可能有誤。以德文原文為準。",
  },
  translatedWith: { en: "Translated with", de: "Übersetzt mit", zt: "翻譯工具：" },
} satisfies Record<string, Entry>;

export type I18nKey = keyof typeof D;

export function t(lang: UiLang, key: I18nKey): string {
  const e = D[key] as Entry;
  return e[lang] || e.en;
}

export function decisionsShown(lang: UiLang, n: number): string {
  if (lang === "de") return `${n} ${n === 1 ? "Entscheidung" : "Entscheidungen"}`;
  if (lang === "zt") return `顯示 ${n} 件裁判`;
  return `${n} decision${n === 1 ? "" : "s"} shown`;
}

export const SORT_LABELS: Record<SortOrder, Entry> = {
  relevance: { en: "Most relevant", de: "Relevanz", zt: "最相關" },
  newest: { en: "Newest first", de: "Neueste zuerst", zt: "最新優先" },
  oldest: { en: "Oldest first", de: "Älteste zuerst", zt: "最舊優先" },
};

export const EXAMPLES: Record<UiLang, string[]> = {
  en: ["unfair dismissal", "laid off", "car accident damages", "tax evasion", "rent reduction mold", "child custody", "home office deduction"],
  de: ["Kündigungsschutzklage", "Schmerzensgeld", "Mietminderung Schimmel", "Eigenbedarf", "Steuerhinterziehung", "Sorgerecht"],
  zt: ["不當解僱", "裁員 遣散費", "車禍賠償", "逃稅", "租屋 發霉 減租", "離婚 監護權", "居家辦公 扣除"],
};

/* ------------------------------------------------------------------ outcome & court type labels */

export const OUTCOME_I18N: Record<OutcomeLabel, Entry> = {
  PLAINTIFF_WON: { en: "Plaintiff / Appellant Won", de: "Klägerseite obsiegt", zt: "原告／上訴人勝訴" },
  DEFENDANT_WON: { en: "Defendant / Respondent Won", de: "Beklagtenseite obsiegt", zt: "被告／被上訴人勝訴" },
  PARTIAL: { en: "Partial / Split", de: "Teilweise / geteilt", zt: "部分勝訴" },
  DISMISSED: { en: "Dismissed / Rejected", de: "Abgewiesen / zurückgewiesen", zt: "駁回" },
  UNCLEAR: { en: "Unclear", de: "Unklar", zt: "不明確" },
};

export const COURT_TYPE_I18N: Record<CourtType, { short: Entry; long: Entry }> = {
  ordinary: {
    short: { en: "Civil/Criminal", de: "Zivil/Straf", zt: "民刑事" },
    long: { en: "Civil / Criminal (ordinary courts)", de: "Ordentliche Gerichtsbarkeit (Zivil/Straf)", zt: "民事／刑事（普通法院）" },
  },
  labor: {
    short: { en: "Labour", de: "Arbeit", zt: "勞動" },
    long: { en: "Labour courts", de: "Arbeitsgerichtsbarkeit", zt: "勞動法院" },
  },
  administrative: {
    short: { en: "Administrative", de: "Verwaltung", zt: "行政" },
    long: { en: "Administrative courts", de: "Verwaltungsgerichtsbarkeit", zt: "行政法院" },
  },
  tax: {
    short: { en: "Tax", de: "Finanz", zt: "稅務" },
    long: { en: "Tax / finance courts", de: "Finanzgerichtsbarkeit", zt: "財稅法院" },
  },
  social: {
    short: { en: "Social", de: "Sozial", zt: "社會" },
    long: { en: "Social courts", de: "Sozialgerichtsbarkeit", zt: "社會法院" },
  },
  constitutional: {
    short: { en: "Constitutional", de: "Verfassung", zt: "憲法" },
    long: { en: "Constitutional courts", de: "Verfassungsgerichtsbarkeit", zt: "憲法法院" },
  },
  other: {
    short: { en: "Other", de: "Sonstige", zt: "其他" },
    long: { en: "Other / specialised courts", de: "Sonstige / Fachgerichte", zt: "其他／專業法院" },
  },
};

/* ------------------------------------------------------------------ places */

export const FEDERAL_STATE_LABEL = "Bund (federal courts)"; // keep in sync with courts.ts FEDERAL_LABEL

const STATES: Record<string, [en: string, zt: string]> = {
  "Baden-Württemberg": ["Baden-Württemberg", "巴登-符騰堡邦"],
  Bayern: ["Bavaria", "巴伐利亞邦"],
  Berlin: ["Berlin", "柏林"],
  Brandenburg: ["Brandenburg", "布蘭登堡邦"],
  Bremen: ["Bremen", "不來梅"],
  Hamburg: ["Hamburg", "漢堡"],
  Hessen: ["Hesse", "黑森邦"],
  "Mecklenburg-Vorpommern": ["Mecklenburg-Western Pomerania", "梅克倫堡-前波美拉尼亞邦"],
  Niedersachsen: ["Lower Saxony", "下薩克森邦"],
  "Nordrhein-Westfalen": ["North Rhine-Westphalia", "北萊茵-西發利亞邦"],
  "Rheinland-Pfalz": ["Rhineland-Palatinate", "萊茵蘭-普法爾茲邦"],
  Saarland: ["Saarland", "薩爾邦"],
  Sachsen: ["Saxony", "薩克森邦"],
  "Sachsen-Anhalt": ["Saxony-Anhalt", "薩克森-安哈特邦"],
  "Schleswig-Holstein": ["Schleswig-Holstein", "什勒斯維希-霍爾斯坦邦"],
  "Thüringen": ["Thuringia", "圖林根邦"],
  [FEDERAL_STATE_LABEL]: ["Federal courts", "聯邦法院"],
  "Bundesrepublik Deutschland": ["Federal Republic of Germany", "德意志聯邦共和國"],
};

const CITIES: Record<string, [en: string, zt: string]> = {
  Aachen: ["Aachen", "亞琛"], Augsburg: ["Augsburg", "奧格斯堡"], Bamberg: ["Bamberg", "班貝格"], Berlin: ["Berlin", "柏林"],
  Bielefeld: ["Bielefeld", "比勒費爾德"], Bochum: ["Bochum", "波鴻"], Bonn: ["Bonn", "波昂"], Braunschweig: ["Brunswick", "布倫瑞克"],
  Bremen: ["Bremen", "不來梅"], Celle: ["Celle", "策勒"], Chemnitz: ["Chemnitz", "開姆尼茨"], Cottbus: ["Cottbus", "科特布斯"],
  Darmstadt: ["Darmstadt", "達姆施塔特"], Dessau: ["Dessau", "德紹"], Dortmund: ["Dortmund", "多特蒙德"], Dresden: ["Dresden", "德勒斯登"],
  Duisburg: ["Duisburg", "杜伊斯堡"], "Düsseldorf": ["Düsseldorf", "杜塞道夫"], Erfurt: ["Erfurt", "艾福特"], Essen: ["Essen", "埃森"],
  "Frankfurt am Main": ["Frankfurt am Main", "法蘭克福"], "Frankfurt (Oder)": ["Frankfurt (Oder)", "奧得河畔法蘭克福"],
  "Freiburg im Breisgau": ["Freiburg im Breisgau", "弗萊堡"], Freiburg: ["Freiburg", "弗萊堡"], Gera: ["Gera", "格拉"],
  "Gießen": ["Giessen", "吉森"], "Göttingen": ["Göttingen", "哥廷根"], Greifswald: ["Greifswald", "格來斯瓦德"],
  Halle: ["Halle", "哈勒"], "Halle (Saale)": ["Halle (Saale)", "哈勒"], Hamburg: ["Hamburg", "漢堡"], Hamm: ["Hamm", "哈姆"],
  Hannover: ["Hanover", "漢諾威"], Heidelberg: ["Heidelberg", "海德堡"], Jena: ["Jena", "耶拿"], Karlsruhe: ["Karlsruhe", "卡爾斯魯厄"],
  Kassel: ["Kassel", "卡塞爾"], Kiel: ["Kiel", "基爾"], Koblenz: ["Koblenz", "科布倫茨"], "Köln": ["Cologne", "科隆"],
  Leipzig: ["Leipzig", "萊比錫"], "Lübeck": ["Lübeck", "呂貝克"], Magdeburg: ["Magdeburg", "馬德堡"], Mainz: ["Mainz", "美因茲"],
  Mannheim: ["Mannheim", "曼海姆"], Marburg: ["Marburg", "馬堡"], Meiningen: ["Meiningen", "邁寧根"],
  "München": ["Munich", "慕尼黑"], "Münster": ["Münster", "明斯特"], Naumburg: ["Naumburg", "瑙姆堡"],
  "Nürnberg": ["Nuremberg", "紐倫堡"], Oldenburg: ["Oldenburg", "奧登堡"], "Osnabrück": ["Osnabrück", "奧斯納布呂克"],
  Potsdam: ["Potsdam", "波茨坦"], Regensburg: ["Regensburg", "雷根斯堡"], Rostock: ["Rostock", "羅斯托克"],
  "Saarbrücken": ["Saarbrücken", "薩爾布呂肯"], Schleswig: ["Schleswig", "什勒斯維希"], Schwerin: ["Schwerin", "什未林"],
  Stuttgart: ["Stuttgart", "斯圖加特"], Trier: ["Trier", "特里爾"], "Tübingen": ["Tübingen", "杜賓根"], Ulm: ["Ulm", "烏爾姆"],
  Weimar: ["Weimar", "威瑪"], Wiesbaden: ["Wiesbaden", "威斯巴登"], "Würzburg": ["Würzburg", "維爾茨堡"],
  "Zweibrücken": ["Zweibrücken", "茨魏布呂肯"], "Bremerhaven": ["Bremerhaven", "不來梅港"],
};

// Adjective forms used in court names ("Hessisches Landesarbeitsgericht", "Bayerischer Verwaltungsgerichtshof").
const STATE_ADJECTIVES: [RegExp, string][] = [
  [/^Bayerische[rs]?$/, "Bayern"], [/^Hessische[rs]?$/, "Hessen"], [/^Sächsische[rs]?$/, "Sachsen"],
  [/^Niedersächsische[rs]?$/, "Niedersachsen"], [/^Thüringer$/, "Thüringen"], [/^Brandenburgische[rs]?$/, "Brandenburg"],
  [/^Saarländische[rs]?$/, "Saarland"], [/^Schleswig-Holsteinische[rs]?$/, "Schleswig-Holstein"],
  [/^Hamburgische[rs]?$/, "Hamburg"], [/^Bremische[rs]?$/, "Bremen"], [/^Berliner$/, "Berlin"],
];

export function placeName(name: string | null | undefined, lang: UiLang): string {
  if (!name) return "";
  if (lang === "de") return name;
  const hit = STATES[name] ?? CITIES[name];
  if (hit) return lang === "en" ? hit[0] : hit[1];
  return name;
}

/* ------------------------------------------------------------------ courts */

// [German court word, EN, ZT, ZT takes a place prefix?] — longest first so compound words win.
const COURTS: [string, string, string, boolean][] = [
  ["Bundesverfassungsgericht", "Federal Constitutional Court", "聯邦憲法法院", false],
  ["Bundesverwaltungsgericht", "Federal Administrative Court", "聯邦行政法院", false],
  ["Bundespatentgericht", "Federal Patent Court", "聯邦專利法院", false],
  ["Bundesarbeitsgericht", "Federal Labour Court", "聯邦勞動法院", false],
  ["Bundessozialgericht", "Federal Social Court", "聯邦社會法院", false],
  ["Bundesgerichtshof", "Federal Court of Justice", "聯邦最高法院", false],
  ["Bundesfinanzhof", "Federal Fiscal Court", "聯邦財稅法院", false],
  ["Oberstes Landesgericht", "Supreme Regional Court", "邦最高法院", true],
  ["Landesverfassungsgericht", "State Constitutional Court", "邦憲法法院", true],
  ["Verfassungsgerichtshof", "State Constitutional Court", "邦憲法法院", true],
  ["Staatsgerichtshof", "State Constitutional Court", "邦憲法法院", true],
  ["Oberverwaltungsgericht", "Higher Administrative Court", "高等行政法院", true],
  ["Verwaltungsgerichtshof", "Higher Administrative Court", "高等行政法院", true],
  ["Landesarbeitsgericht", "Regional Labour Court", "邦勞動法院", true],
  ["Landessozialgericht", "Regional Social Court", "邦社會法院", true],
  ["Oberlandesgericht", "Higher Regional Court", "高等法院", true],
  ["Anwaltsgerichtshof", "Bar Court of Appeal", "律師懲戒上訴法院", true],
  ["Verwaltungsgericht", "Administrative Court", "行政法院", true],
  ["Kammergericht", "Higher Regional Court of Berlin (Kammergericht)", "柏林高等法院（Kammergericht）", false],
  ["Arbeitsgericht", "Labour Court", "勞動法院", true],
  ["Finanzgericht", "Finance Court", "財稅法院", true],
  ["Sozialgericht", "Social Court", "社會法院", true],
  ["Anwaltsgericht", "Bar Court", "律師懲戒法院", true],
  ["Landgericht", "Regional Court", "地方法院", true],
  ["Amtsgericht", "Local Court", "區法院", true],
];

/**
 * Translate a German court name by rule: court type + place.
 * "Landesarbeitsgericht Hamm" → "Regional Labour Court Hamm" / "哈姆邦勞動法院";
 * "Hessischer Verwaltungsgerichtshof" → "Higher Administrative Court (Hesse)" / "黑森邦高等行政法院".
 * Unknown patterns are returned unchanged.
 */
export function courtName(name: string, lang: UiLang): string {
  if (lang === "de" || !name) return name;
  for (const [word, en, zt, zhPlace] of COURTS) {
    const i = name.indexOf(word);
    if (i < 0) continue;
    const before = name.slice(0, i).trim();
    const after = name.slice(i + word.length).trim();
    const adjState = before ? STATE_ADJECTIVES.find(([re]) => re.test(before))?.[1] : undefined;
    const rawPlace = after || adjState || (before && !adjState ? before : "");
    const place = placeName(rawPlace, lang);
    if (lang === "en") {
      if (!rawPlace) return en;
      return after ? `${en} ${place}` : `${en} (${place})`;
    }
    if (!zhPlace || !rawPlace) return rawPlace && !zhPlace ? `${zt}（${place}）` : zt;
    // Unknown German place names stay in Latin script, separated by a space for readability.
    // "北萊茵-西發利亞邦" + "邦社會法院" → avoid "邦邦"
    const z = place.endsWith("邦") && zt.startsWith("邦") ? zt.slice(1) : zt;
    return /[㐀-鿿]/.test(place) ? `${place}${z}` : `${place} ${z}`;
  }
  return name;
}

/* ------------------------------------------------------------------ decision types */

const DECISION_TYPES: [RegExp, string, string][] = [
  [/^versäumnisurteil/i, "Default judgment", "一造辯論判決"],
  [/^anerkenntnisurteil/i, "Judgment upon acknowledgement", "認諾判決"],
  [/^teilurteil/i, "Partial judgment", "一部判決"],
  [/^schlussurteil/i, "Final judgment", "終局判決"],
  [/^endurteil/i, "Final judgment", "終局判決"],
  [/^zwischenurteil/i, "Interlocutory judgment", "中間判決"],
  [/^urteil/i, "Judgment", "判決"],
  [/^gerichtsbescheid/i, "Summary judgment (Gerichtsbescheid)", "法院裁示（Gerichtsbescheid）"],
  [/^vorlagebeschluss/i, "Order for reference", "提請裁定"],
  [/^nichtannahmebeschluss/i, "Order of non-acceptance", "不受理裁定"],
  [/^kammerbeschluss/i, "Chamber order", "庭裁定"],
  [/^hinweisbeschluss/i, "Advisory order", "提示裁定"],
  [/^beschluss/i, "Order (Beschluss)", "裁定"],
  [/^verfügung/i, "Ruling (Verfügung)", "處分"],
  [/^entscheidung/i, "Decision", "裁判"],
];

export function decisionType(type: string | null, lang: UiLang): string | null {
  if (!type || lang === "de") return type;
  const hit = DECISION_TYPES.find(([re]) => re.test(type.trim()));
  return hit ? (lang === "en" ? hit[1] : hit[2]) : type;
}

export function formatDateI18n(iso: string | null, lang: UiLang): string {
  if (!iso) return "—";
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  const locale = UI_LANGS.find((l) => l.value === lang)?.locale ?? "en-GB";
  return d.toLocaleDateString(locale, { year: "numeric", month: lang === "zt" ? "long" : "2-digit", day: "2-digit" });
}

/* ------------------------------------------------------------------ search notices */


export function warningText(w: SearchWarning, lang: UiLang): string {
  const n = (w.n ?? 0).toLocaleString(UI_LANGS.find((l) => l.value === lang)?.locale ?? "en-GB");
  const T: Record<SearchWarning["code"], Entry> = {
    courtIndexUnavailable: {
      en: "Court list unavailable — state/city filters use court-name heuristics and may miss some cases.",
      de: "Gerichtsliste nicht verfügbar — Bundesland-/Stadtfilter arbeiten mit Namensheuristik und können Fälle übersehen.",
      zt: "無法取得法院清單 —— 邦／城市篩選改以法院名稱推斷，可能遺漏部分案件。",
    },
    oldestUnsupported: {
      en: "Oldest-first is not available for this search — showing newest first. Use the year filter to go back in time.",
      de: "„Älteste zuerst“ ist hier nicht möglich — neueste zuerst. Mit dem Jahresfilter weiter zurückgehen.",
      zt: "此搜尋無法依最舊排序 —— 改為最新優先。可使用年份篩選查看較早的裁判。",
    },
    oldestTooMany: {
      en: `Oldest-first needs ≤ 10,000 matches (found ${n}) — showing newest first. Narrow it down with the year filter.`,
      de: `„Älteste zuerst“ geht nur bis 10.000 Treffer (gefunden: ${n}) — neueste zuerst. Mit dem Jahresfilter eingrenzen.`,
      zt: `最舊優先排序僅適用於 10,000 筆以內（目前 ${n} 筆）—— 改為最新優先。請以年份篩選縮小範圍。`,
    },
    noFilterMatchesYet: {
      en: `No matches for your filters in the first ${n} hits — click "Load more" to keep scanning.`,
      de: `In den ersten ${n} Treffern passt nichts zu Ihren Filtern — „Mehr laden“ sucht weiter.`,
      zt: `前 ${n} 筆結果中沒有符合篩選條件者 —— 點選「載入更多」繼續搜尋。`,
    },
    noCourtMatches: { en: "No court matches these filters.", de: "Kein Gericht passt zu diesen Filtern.", zt: "沒有符合這些篩選條件的法院。" },
    someCourtsFailed: {
      en: "Some courts could not be queried (rate limit?).",
      de: "Einige Gerichte konnten nicht abgefragt werden (Anfragelimit?).",
      zt: "部分法院無法查詢（可能達到請求上限）。",
    },
    tipKeyword: {
      en: "Tip: add a keyword for relevance-ranked full-text search.",
      de: "Tipp: Mit einem Suchbegriff wird nach Relevanz sortiert.",
      zt: "提示：加入關鍵字即可依相關性進行全文搜尋。",
    },
    translatorOffline: {
      en: "Translation service not reachable — words outside the legal glossary were searched as typed. German queries work fine.",
      de: "Übersetzungsdienst nicht erreichbar — Wörter außerhalb des Glossars wurden unverändert gesucht. Deutsche Suchen funktionieren normal.",
      zt: "無法連線至翻譯服務 —— 詞庫以外的字詞依原文搜尋。德文搜尋不受影響。",
    },
    translatorQuota: {
      en: "Monthly translation quota used up — words outside the legal glossary were searched as typed.",
      de: "Monatliches Übersetzungskontingent aufgebraucht — Wörter außerhalb des Glossars wurden unverändert gesucht.",
      zt: "本月翻譯額度已用完 —— 詞庫以外的字詞依原文搜尋。",
    },
    relaxed: {
      en: "No decision matched all recognised concepts together — showing decisions that match any of them.",
      de: "Keine Entscheidung enthält alle erkannten Begriffe zugleich — angezeigt werden Treffer zu einzelnen Begriffen.",
      zt: "沒有裁判同時符合所有辨識出的概念 —— 改為顯示符合其中任一概念的裁判。",
    },
  };
  return T[w.code][lang];
}
