// Legal-concept glossary for search queries (EN / 繁體中文 / 简体中文 / everyday German → German legal terms).
//
// Why: LibreTranslate translates words, not legal concepts. "laid off" → „entlassen" finds prison releases and
// judges leaving office; what German courts actually write is „betriebsbedingte Kündigung". The glossary runs
// BEFORE LibreTranslate; only the words it does not recognise are machine-translated.
// Pure TypeScript, no dependencies (also used by scripts/glossary-selftest.ts).

export interface LegalConcept {
  id: string;
  /** German search terms, OR-combined. Multi-word terms are sent as quoted phrases. */
  de: string[];
  /** Phrases that trigger the concept (any language). Matching is case-/umlaut-insensitive. */
  triggers: string[];
}

export const LEGAL_CONCEPTS: LegalConcept[] = [
  /* ------------------------------------------------------------ Labour */
  {
    id: "dismissal",
    de: ["Kündigungsschutzklage", "Kündigung", "sozial ungerechtfertigt"],
    triggers: ["unfair dismissal", "wrongful dismissal", "wrongful termination", "unlawful dismissal", "dismissal", "dismissed from work",
      "fired", "got fired", "being fired", "sacked", "terminated from my job", "termination of employment", "job termination",
      "不當解僱", "不当解雇", "解僱", "解雇", "開除", "开除", "辭退", "辞退", "被炒", "炒魷魚", "炒鱿鱼", "rausgeworfen", "gefeuert", "rauswurf"],
  },
  {
    id: "redundancy",
    de: ["betriebsbedingte Kündigung", "Sozialauswahl", "Massenentlassung"],
    triggers: ["laid off", "lay off", "layoff", "layoffs", "redundancy", "made redundant", "mass layoff", "downsizing", "restructuring",
      "裁員", "裁员", "資遣", "资遣", "大量解僱", "大规模裁员", "組織重整", "stellenabbau", "personalabbau"],
  },
  {
    id: "severance",
    de: ["Abfindung", "Auflösungsantrag", "Aufhebungsvertrag"],
    triggers: ["severance", "severance pay", "redundancy pay", "settlement agreement", "termination agreement",
      "遣散費", "遣散费", "資遣費", "资遣费", "離職協議", "离职协议", "補償金"],
  },
  {
    id: "notice-without-warning",
    de: ["Abmahnung", "verhaltensbedingte Kündigung"],
    triggers: ["warning letter", "written warning", "disciplinary warning", "misconduct", "警告信", "書面警告", "书面警告", "違紀", "违纪"],
  },
  {
    id: "summary-dismissal",
    de: ["fristlose Kündigung", "außerordentliche Kündigung", "wichtiger Grund"],
    triggers: ["summary dismissal", "instant dismissal", "fired without notice", "dismissal without notice", "immediate termination",
      "即時解僱", "立即解雇", "無預警解僱", "无预警解雇"],
  },
  {
    id: "wages",
    de: ["Arbeitsentgelt", "Vergütung", "Lohnzahlung", "Annahmeverzug"],
    triggers: ["unpaid wages", "unpaid salary", "wages", "salary", "back pay", "pay claim", "minimum wage",
      "欠薪", "拖欠工資", "拖欠工资", "工資", "工资", "薪水", "薪資", "最低工資", "最低工资", "mindestlohn", "lohn"],
  },
  {
    id: "overtime",
    de: ["Überstunden", "Überstundenvergütung", "Arbeitszeit"],
    triggers: ["overtime", "extra hours", "working hours", "加班", "加班費", "加班费", "工時", "工时"],
  },
  {
    id: "holiday",
    de: ["Urlaubsanspruch", "Urlaubsabgeltung", "Bundesurlaubsgesetz"],
    triggers: ["holiday entitlement", "vacation days", "annual leave", "paid leave", "unused leave", "特休", "年假", "休假", "未休假"],
  },
  {
    id: "sick-pay",
    de: ["Entgeltfortzahlung", "Arbeitsunfähigkeit"],
    triggers: ["sick pay", "sick leave", "sick note", "病假", "病假工資", "病假工资", "請病假", "krankschreibung"],
  },
  {
    id: "workplace-discrimination",
    de: ["Diskriminierung", "Benachteiligung", "AGG", "Entschädigung"],
    triggers: ["discrimination", "discriminated", "equal treatment", "age discrimination", "gender discrimination", "racial discrimination",
      "歧視", "歧视", "性別歧視", "性别歧视", "年齡歧視", "年龄歧视", "不平等待遇"],
  },
  {
    id: "mobbing",
    de: ["Mobbing", "Persönlichkeitsrechtsverletzung", "sexuelle Belästigung"],
    triggers: ["bullying", "harassment", "workplace harassment", "sexual harassment", "職場霸凌", "职场霸凌", "霸凌", "性騷擾", "性骚扰"],
  },
  {
    id: "fixed-term",
    de: ["Befristung", "befristeter Arbeitsvertrag", "Entfristung"],
    triggers: ["fixed-term contract", "temporary contract", "fixed term", "定期契約", "定期合同", "臨時工", "临时工", "派遣"],
  },
  {
    id: "works-council",
    de: ["Betriebsrat", "Mitbestimmung", "Betriebsvereinbarung"],
    triggers: ["works council", "employee representation", "co-determination", "union", "trade union",
      "工會", "工会", "勞資會議", "劳资会议", "職工代表"],
  },

  /* ----------------------------------------------------- Rent / housing */
  {
    id: "rent-reduction",
    de: ["Mietminderung", "Mangel der Mietsache"],
    triggers: ["rent reduction", "reduce rent", "defect in apartment", "mould", "mold", "damp", "heating failure",
      "減租", "减租", "租金減少", "房屋瑕疵", "發霉", "发霉", "壁癌", "暖氣故障", "schimmel"],
  },
  {
    id: "eviction",
    de: ["Räumungsklage", "Räumung", "Kündigung des Mietverhältnisses"],
    triggers: ["eviction", "evicted", "evict", "notice to vacate", "tenancy termination", "驅逐", "驱逐", "趕出", "赶出", "搬離", "退租", "終止租約", "终止租约"],
  },
  {
    id: "own-use",
    de: ["Eigenbedarf", "Eigenbedarfskündigung"],
    triggers: ["owner occupation", "landlord's own use", "own use", "自住需求", "房東自住", "房东自住"],
  },
  {
    id: "rent-increase",
    de: ["Mieterhöhung", "Mietpreisbremse", "ortsübliche Vergleichsmiete"],
    triggers: ["rent increase", "rent rise", "rent cap", "rent control", "漲租", "涨租", "租金上漲", "租金上涨", "房租上漲"],
  },
  {
    id: "deposit",
    de: ["Mietkaution", "Kautionsrückzahlung"],
    triggers: ["security deposit", "rental deposit", "deposit refund", "deposit", "kaution", "押金", "保證金", "保证金", "退押金"],
  },
  {
    id: "service-charges",
    de: ["Betriebskostenabrechnung", "Nebenkostenabrechnung", "Betriebskosten"],
    triggers: ["service charges", "utility bill", "utilities", "ancillary costs", "管理費", "管理费", "水電費", "水电费", "雜費", "nebenkosten"],
  },
  {
    id: "neighbour",
    de: ["Lärmbelästigung", "Nachbarrecht", "Immissionen"],
    triggers: ["noise", "noisy neighbour", "noisy neighbor", "neighbour dispute", "neighbor dispute", "噪音", "鄰居", "邻居", "相鄰"],
  },
  {
    id: "rent-general",
    de: ["Mietrecht", "Mietvertrag", "Mieter", "Vermieter"],
    triggers: ["tenant", "landlord", "lease", "rental", "renting", "租屋", "租房", "房東", "房东", "房客", "租客", "租約", "租约", "租賃", "租赁"],
  },

  /* --------------------------------------------- Traffic & damages */
  {
    id: "traffic-accident",
    de: ["Verkehrsunfall", "Haftungsquote", "Betriebsgefahr"],
    triggers: ["traffic accident", "car accident", "car crash", "road accident", "collision", "rear-end collision", "crash",
      "交通事故", "車禍", "车祸", "撞車", "撞车", "擦撞", "追撞", "autounfall", "auffahrunfall", "unfall"],
  },
  {
    id: "pain-and-suffering",
    de: ["Schmerzensgeld", "Schadensersatz", "Personenschaden"],
    triggers: ["pain and suffering", "personal injury", "injury compensation", "damages for injury", "whiplash",
      "精神慰撫金", "慰撫金", "精神損害", "精神损害", "精神賠償", "精神赔偿", "撫慰金", "抚慰金", "受傷賠償", "人身傷害"],
  },
  {
    id: "damages",
    de: ["Schadensersatz", "Schadenersatz"],
    triggers: ["damages", "compensation", "claim for damages", "賠償", "赔偿", "損害賠償", "损害赔偿", "索賠", "索赔"],
  },
  {
    id: "drink-driving",
    de: ["Trunkenheit im Verkehr", "Fahrerlaubnis", "Entziehung der Fahrerlaubnis"],
    triggers: ["drunk driving", "drink driving", "dui", "driving licence", "driver's license", "license suspended",
      "酒駕", "酒驾", "酒後駕車", "醉駕", "醉驾", "駕照", "驾照", "吊銷駕照", "吊销驾照", "führerschein"],
  },
  {
    id: "traffic-fine",
    de: ["Bußgeld", "Geschwindigkeitsüberschreitung", "Fahrverbot"],
    triggers: ["speeding", "speeding ticket", "traffic fine", "speed camera", "driving ban", "超速", "罰單", "罚单", "測速", "测速", "禁駕", "blitzer"],
  },
  {
    id: "insurance",
    de: ["Versicherungsleistung", "Deckungszusage", "Leistungsfreiheit"],
    triggers: ["insurance claim", "insurance refused", "insurer refused", "insurance payout", "保險理賠", "保险理赔", "拒賠", "拒赔", "理賠"],
  },
  {
    id: "medical-malpractice",
    de: ["Arzthaftung", "Behandlungsfehler", "Aufklärungsfehler"],
    triggers: ["medical malpractice", "medical negligence", "doctor's error", "surgery error", "醫療糾紛", "医疗纠纷", "醫療過失", "医疗过失", "醫療事故"],
  },

  /* ----------------------------------------- Consumer / contracts */
  {
    id: "warranty",
    de: ["Gewährleistung", "Sachmangel", "Rücktritt vom Kaufvertrag", "Nacherfüllung"],
    triggers: ["defective product", "faulty product", "warranty", "guarantee claim", "refund", "return the car", "lemon",
      "瑕疵", "瑕疵品", "保固", "保修", "退貨", "退货", "退款", "mangel"],
  },
  {
    id: "withdrawal",
    de: ["Widerruf", "Widerrufsrecht", "Fernabsatzvertrag"],
    triggers: ["withdrawal", "cancel online purchase", "cooling-off", "right of withdrawal", "online shopping", "網購", "网购", "七天鑑賞期", "撤銷購買", "撤回"],
  },
  {
    id: "flight",
    de: ["Ausgleichszahlung", "Fluggastrechte", "Flugverspätung", "Reisemangel"],
    triggers: ["flight delay", "flight cancellation", "delayed flight", "cancelled flight", "package holiday", "travel complaint",
      "航班延誤", "航班延误", "航班取消", "班機延誤", "旅遊糾紛", "旅游纠纷"],
  },
  {
    id: "bank",
    de: ["Bankentgelte", "Darlehensvertrag", "Vorfälligkeitsentschädigung"],
    triggers: ["bank fees", "loan", "mortgage", "early repayment", "銀行手續費", "银行手续费", "貸款", "贷款", "房貸", "房贷"],
  },
  {
    id: "debt",
    de: ["Zahlungsklage", "Inkasso", "Mahnverfahren", "Insolvenz"],
    triggers: ["debt", "debt collection", "unpaid invoice", "payment order", "insolvency", "bankruptcy",
      "欠款", "討債", "讨债", "催收", "破產", "破产", "債務", "债务"],
  },

  /* ------------------------------------------------------ Family */
  {
    id: "divorce",
    de: ["Scheidung", "Ehescheidung", "Zugewinnausgleich", "Versorgungsausgleich"],
    triggers: ["divorce", "separation", "marital property", "離婚", "离婚", "分居", "夫妻財產", "夫妻财产"],
  },
  {
    id: "custody",
    de: ["Sorgerecht", "Umgangsrecht", "Kindeswohl"],
    triggers: ["custody", "child custody", "visitation", "contact rights", "監護權", "监护权", "探視權", "探视权", "撫養權", "抚养权"],
  },
  {
    id: "maintenance",
    de: ["Unterhalt", "Kindesunterhalt", "Ehegattenunterhalt"],
    triggers: ["child support", "alimony", "maintenance payments", "spousal support", "撫養費", "抚养费", "扶養費", "赡养费", "贍養費"],
  },
  {
    id: "inheritance",
    de: ["Erbschaft", "Testament", "Pflichtteil", "Erbschein"],
    triggers: ["inheritance", "last will", "testament", "estate", "heir", "heirs", "compulsory share", "forced heirship",
      "繼承", "继承", "遺產", "遗产", "遺囑", "遗嘱", "特留分", "繼承人", "继承人"],
  },

  /* --------------------------------------------------- Criminal */
  {
    id: "fraud",
    de: ["Betrug", "Computerbetrug", "Untreue"],
    triggers: ["fraud", "scam", "embezzlement", "詐騙", "诈骗", "詐欺", "欺詐", "背信", "侵占"],
  },
  {
    id: "theft",
    de: ["Diebstahl", "Raub", "Hehlerei"],
    triggers: ["theft", "stealing", "robbery", "shoplifting", "burglary", "竊盜", "盗窃", "偷竊", "偷窃", "搶劫", "抢劫", "入室盜竊"],
  },
  {
    id: "assault",
    de: ["Körperverletzung", "gefährliche Körperverletzung"],
    triggers: ["assault", "battery", "bodily harm", "beaten up", "傷害罪", "伤害罪", "毆打", "殴打", "打人"],
  },
  {
    id: "defamation",
    de: ["Beleidigung", "üble Nachrede", "Verleumdung", "Persönlichkeitsrecht"],
    triggers: ["defamation", "insult", "libel", "slander", "online hate", "誹謗", "诽谤", "侮辱", "名譽", "名誉", "公然侮辱"],
  },
  {
    id: "drugs",
    de: ["Betäubungsmittel", "Handeltreiben mit Betäubungsmitteln", "BtMG"],
    triggers: ["drugs", "drug trafficking", "cannabis", "narcotics", "毒品", "販毒", "贩毒", "大麻"],
  },
  {
    id: "tax-evasion",
    de: ["Steuerhinterziehung", "leichtfertige Steuerverkürzung"],
    triggers: ["tax evasion", "tax fraud", "evading tax", "逃稅", "逃税", "漏稅", "漏税", "偷稅", "偷税"],
  },

  /* ------------------------------------------------------- Tax */
  {
    id: "home-office",
    de: ["häusliches Arbeitszimmer", "Homeoffice-Pauschale", "Werbungskosten"],
    triggers: ["home office", "home-office", "work from home", "working from home", "study room", "home office deduction",
      "居家辦公", "居家办公", "家庭辦公", "家庭办公", "在家工作", "書房", "书房", "工作室扣除", "homeoffice"],
  },
  {
    id: "income-tax",
    de: ["Einkommensteuer", "Werbungskosten", "Einkommensteuerbescheid"],
    triggers: ["income tax", "tax return", "tax deduction", "deductible", "tax refund",
      "所得稅", "所得税", "綜合所得稅", "個人所得稅", "个人所得税", "報稅", "报税", "退稅", "退税", "扣除額", "扣除额"],
  },
  {
    id: "vat",
    de: ["Umsatzsteuer", "Vorsteuerabzug"],
    triggers: ["vat", "value added tax", "sales tax", "營業稅", "营业税", "增值稅", "增值税", "加值型營業稅"],
  },
  {
    id: "tax-general",
    de: ["Steuerbescheid", "Finanzamt", "Einspruch"],
    triggers: ["tax office", "tax authority", "tax assessment", "tax", "taxes", "稅務局", "税务局", "國稅局", "国税局", "稅務", "税务", "稅"],
  },

  /* ------------------------------------- Administrative / social */
  {
    id: "asylum",
    de: ["Asyl", "Flüchtlingseigenschaft", "subsidiärer Schutz", "Abschiebungsverbot"],
    triggers: ["asylum", "refugee", "refugee status", "庇護", "庇护", "難民", "难民", "政治庇護"],
  },
  {
    id: "residence",
    de: ["Aufenthaltserlaubnis", "Aufenthaltstitel", "Abschiebung", "Ausweisung"],
    triggers: ["residence permit", "visa", "deportation", "deported", "work permit", "blue card", "immigration",
      "居留", "居留證", "居留许可", "居留許可", "簽證", "签证", "遣返", "驅逐出境", "驱逐出境", "移民", "工作許可"],
  },
  {
    id: "citizenship",
    de: ["Einbürgerung", "Staatsangehörigkeit"],
    triggers: ["citizenship", "naturalisation", "naturalization", "入籍", "國籍", "国籍", "歸化", "归化"],
  },
  {
    id: "building",
    de: ["Baugenehmigung", "Bebauungsplan", "Nachbarklage"],
    triggers: ["building permit", "planning permission", "construction permit", "建照", "建築許可", "建筑许可", "違建", "违建"],
  },
  {
    id: "social-benefits",
    de: ["Bürgergeld", "Grundsicherung", "Arbeitslosengeld", "Sozialhilfe"],
    triggers: ["social benefits", "welfare", "unemployment benefit", "jobseeker's allowance", "basic income support",
      "社會福利", "社会福利", "失業救濟", "失业救济", "失業金", "失业金", "低收入補助", "hartz iv", "hartz 4"],
  },
  {
    id: "pension",
    de: ["Rente", "Erwerbsminderungsrente", "Altersrente"],
    triggers: ["pension", "retirement", "disability pension", "退休金", "養老金", "养老金", "年金", "失能年金"],
  },
  {
    id: "health-insurance",
    de: ["Krankenkasse", "Kostenübernahme", "gesetzliche Krankenversicherung"],
    triggers: ["health insurance", "medical costs", "treatment costs", "健保", "医保", "醫保", "健康保險", "健康保险", "醫療費用"],
  },
  {
    id: "disability",
    de: ["Schwerbehinderung", "Grad der Behinderung", "Teilhabe"],
    triggers: ["disability", "disabled", "handicap", "身心障礙", "残疾", "殘疾", "身障"],
  },
  {
    id: "data-protection",
    de: ["Datenschutz", "DSGVO", "Auskunftsanspruch"],
    triggers: ["gdpr", "data protection", "privacy", "personal data", "個資", "个人信息", "個人資料", "隱私", "隐私"],
  },
  {
    id: "copyright",
    de: ["Urheberrecht", "Urheberrechtsverletzung", "Filesharing", "Abmahnung"],
    triggers: ["copyright", "piracy", "filesharing", "file sharing", "著作權", "著作权", "版權", "版权", "盜版", "盗版"],
  },
];

/* ------------------------------------------------------------------------ */

const CJK = /[㐀-鿿豈-﫿]/;
const lower = (s: string) => s.toLowerCase().replace(/[’]/g, "'");
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Trigger → regex source that accepts both "ü" and "ue" spellings (umlauts are kept in the remainder). */
const umlautTolerant = (t: string) =>
  escapeRe(t).replace(/ä|ae/g, "(?:ä|ae)").replace(/ö|oe/g, "(?:ö|oe)").replace(/ü|ue/g, "(?:ü|ue)").replace(/ß|ss/g, "(?:ß|ss)");

// Words that carry no meaning for the search once the legal concept is known.
const FILLER = new Set(
  ("a an the of for in on at to and or my our his her their about case cases court ruling rulings judgment judgments decision decisions " +
    "law legal germany german claim lawsuit sue suing because due with without by from is was were get got be been " +
    "what will happen how can could should would i me we you do does did if when after before still not no any some get my can't " +
    "der die das den dem des ein eine einen und oder wegen bei mit für urteil urteile fall fälle gericht recht")
    .split(" "),
);
const CJK_FILLER =
  /公司|老闆|老板|扣除|如何|怎麼|怎么|可以|能否|是否|請求|请求|要求|案件|案例|判決|判决|法院|德國|德国|關於|关于|有關|有关|問題|问题|[的了嗎吗呢被我你他她在和與与或]/g;

/**
 * Lucene query_string treats these characters as operators.
 * Glossary terms never contain them; quotes around phrases are added by us.
 */
const quote = (t: string) => (/\s|-/.test(t) ? `"${t}"` : t);

export interface ExpansionResult {
  /** Concepts recognised in the query. */
  concepts: { id: string; matched: string; de: string[] }[];
  /** Part of the query the glossary did not cover (to be machine-translated), trimmed of filler words. */
  remainder: string;
}

/** Find glossary concepts in a query (longest trigger first) and return what is left over. */
export function expandQuery(query: string): ExpansionResult {
  let rest = ` ${lower(query)} `;
  const found: ExpansionResult["concepts"] = [];
  const all = LEGAL_CONCEPTS.flatMap((c) => c.triggers.map((t) => ({ c, t: lower(t) }))).sort((a, b) => b.t.length - a.t.length);

  for (const { c, t } of all) {
    let hit = false;
    if (CJK.test(t)) {
      if (rest.includes(t)) {
        rest = rest.split(t).join(" ");
        hit = true;
      }
    } else {
      const re = new RegExp(`(^|[^a-z0-9äöüß])${umlautTolerant(t)}(?=$|[^a-z0-9äöüß])`, "g");
      if (re.test(rest)) {
        rest = rest.replace(re, "$1 ");
        hit = true;
      }
    }
    if (hit && !found.some((f) => f.id === c.id)) found.push({ id: c.id, matched: t, de: c.de });
  }

  const remainder = rest
    .replace(CJK_FILLER, " ")
    .split(/[\s,;.!?/()"„“]+/)
    .filter((w) => w && !FILLER.has(w))
    .join(" ")
    .trim();
  return { concepts: found, remainder };
}

/**
 * Build Lucene queries for OLDP from the recognised concepts + the machine-translated remainder.
 * - strict:  every concept group AND the remainder must match → precise
 *            "laid off pregnant" → ("betriebsbedingte Kündigung" OR Sozialauswahl OR Massenentlassung) AND (schwanger)
 * - relaxed: any concept term OR the remainder → used automatically when strict finds nothing
 */
export function buildGermanQueries(
  concepts: ExpansionResult["concepts"],
  translatedRemainder: string,
  opts: { or?: boolean } = { or: true },
): { strict: string; relaxed: string | null } {
  const rem = translatedRemainder.trim();
  if (concepts.length === 0) return { strict: rem, relaxed: null };
  if (opts.or === false) {
    // Search server without OR support: plain words, all required (default AND).
    // strict = the main German term of every concept (+ remainder); relaxed = the main term of the first concept.
    const primary = concepts.map((c) => c.de[0]);
    const strict = [...primary, rem].filter(Boolean).join(" ");
    const relaxed = primary.length + (rem ? 1 : 0) > 1 ? primary[0] : null;
    return { strict, relaxed };
  }
  const groups = concepts.map((c) => `(${c.de.map(quote).join(" OR ")})`);
  const strictParts = rem ? [...groups, `(${rem})`] : groups;
  const strict = strictParts.join(" AND ");
  const relaxedTerms = [...new Set(concepts.flatMap((c) => c.de))].map(quote);
  const relaxed = strictParts.length > 1 ? [...relaxedTerms, ...(rem ? [`(${rem})`] : [])].join(" OR ") : null;
  return { strict, relaxed };
}

/**
 * Literal machine translations that are wrong in a legal context, fixed after LibreTranslate.
 * e.g. "fired" → „gefeuert", "laid off" → „entlassen" (also: released from prison / removed from office).
 */
const GERMAN_OUTPUT_FIXES: [RegExp, string][] = [
  [/^entlassen$|^entlassung$/i, '"betriebsbedingte Kündigung" OR Kündigungsschutzklage'],
  [/^gefeuert$|^rausgeschmissen$/i, "Kündigung OR Kündigungsschutzklage"],
  [/^steuerflucht$/i, "Steuerhinterziehung"],
  [/^verkehrsunfall$/i, "Verkehrsunfall"],
  [/^vermieter$|^mieter$/i, "Mietrecht"],
];

export function fixMachineTranslation(german: string, or = true): string {
  const t = german.trim().replace(/[.!?]$/, "");
  for (const [re, replacement] of GERMAN_OUTPUT_FIXES) {
    if (re.test(t)) return or ? replacement : replacement.split(" OR ")[0].replace(/"/g, "");
  }
  return t;
}
