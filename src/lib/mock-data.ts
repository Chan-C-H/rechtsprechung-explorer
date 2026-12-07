// Mock mode: three FICTIONAL German decisions from different legal areas, each with the
// original German text and pre-computed EN + ZH (Traditional Chinese, 繁體中文) breakdowns. Lets you test the whole UI
// (DE-only view, EN/ZH summaries, outcome badges, citations) without OLDP, LibreTranslate or Ollama.
// Names, file numbers and facts are invented for testing; they are not real decisions.
import { foldName } from "./courts";
import { classifyOutcome, extractCitations, extractTenor } from "./legal-parser";
import type { CaseBreakdown, CaseDetail, CaseFilters, CaseSummary, SortOrder } from "./types";

interface MockCase {
  id: string;
  court: CaseSummary["court"];
  fileNumber: string;
  date: string;
  decisionType: string;
  keywords: string[];
  /** Card snippet in DE + pre-translated EN / 繁體中文, so mock mode needs no LibreTranslate. */
  snippet: { de: string; en: string; zt: string };
  text: string;
  breakdowns: { de: CaseBreakdown; en: CaseBreakdown; zh: CaseBreakdown };
}

const MOCK_CASES: MockCase[] = [
  /* ---------------------------------------------------------------- Labour */
  {
    id: "mock-1",
    snippet: {
      de: "Die Parteien streiten über die Wirksamkeit einer ordentlichen, verhaltensbedingten Kündigung. Am 4. März 2024 verließ die Klägerin ihren Arbeitsplatz rund 40 Minuten vor Schichtende, ohne sich abzumelden. Die Beklagte erteilte deswegen keine Abmahnung …",
      en: "The parties dispute the validity of an ordinary, conduct-based dismissal. On 4 March 2024 the claimant left her workplace about 40 minutes before the end of her shift without signing out. The defendant did not issue a warning for this …",
      zt: "雙方爭執一項基於行為之普通解僱是否有效。2024年3月4日，原告在班次結束前約40分鐘未報備即離開工作崗位。被告並未因此發出警告……",
    },
    court: { id: "mock-arbg-berlin", name: "Arbeitsgericht Berlin", type: "labor", city: "Berlin", state: "Berlin" },
    fileNumber: "28 Ca 4711/24 (fiktiv)",
    date: "2024-09-18",
    decisionType: "Urteil",
    keywords: [
      // DE
      "kündigung", "kündigungsschutz", "kündigungsschutzklage", "fristlose kündigung", "ordentliche kündigung", "verhaltensbedingt",
      "entlassung", "abmahnung", "arbeitsrecht", "arbeitsgericht", "arbeitsvertrag", "arbeitsverhältnis", "arbeitnehmer", "arbeitgeber",
      "betriebsrat", "weiterbeschäftigung", "abfindung", "sozial ungerechtfertigt", "kschg", "arbeitsplatz",
      // EN
      "dismissal", "dismiss", "unfair dismissal", "wrongful dismissal", "wrongful termination", "termination", "terminate", "fired",
      "firing", "sacked", "laid off", "layoff", "let go", "employment", "employee", "employer", "job", "workplace", "labour", "labor",
      "employment law", "labour law", "labor law", "warning letter", "works council", "reinstatement", "severance", "notice period",
      // ZH (繁體 + 简体)
      "解僱", "解雇", "不當解僱", "不当解雇", "開除", "开除", "辭退", "辞退", "資遣", "资遣", "裁員", "裁员", "炒魷魚", "炒鱿鱼",
      "勞動", "劳动", "勞動法", "劳动法", "勞工", "劳工", "勞資", "劳资", "勞動契約", "勞動合同", "劳动合同", "僱員", "雇员", "員工", "员工",
      "受僱人", "僱主", "雇主", "僱用人", "工作", "上班", "警告", "遣散費", "遣散费", "資遣費", "工會", "工会", "復職", "复职",
    ],
    text: `Arbeitsgericht Berlin
Urteil
Im Namen des Volkes
In dem Rechtsstreit
der Frau K. – Klägerin –
gegen
die X-Logistik GmbH – Beklagte –

(Fiktiver Beispielfall für den Mock-Modus)

Tenor

1. Es wird festgestellt, dass das Arbeitsverhältnis der Parteien durch die Kündigung der Beklagten vom 27. März 2024 nicht aufgelöst worden ist.
2. Die Beklagte wird verurteilt, die Klägerin bis zum rechtskräftigen Abschluss des Kündigungsschutzverfahrens zu unveränderten Arbeitsbedingungen als Disponentin weiterzubeschäftigen.
3. Die Beklagte hat die Kosten des Rechtsstreits zu tragen.
4. Der Wert des Streitgegenstandes wird auf 13.500,00 € festgesetzt.

Tatbestand

Die Parteien streiten über die Wirksamkeit einer ordentlichen, verhaltensbedingten Kündigung.

Die Klägerin ist seit dem 1. Februar 2016 bei der Beklagten, die regelmäßig mehr als 10 Arbeitnehmer beschäftigt, als Disponentin zu einem Bruttomonatsentgelt von 3.375,00 € beschäftigt. Ein Betriebsrat besteht.

Am 4. März 2024 verließ die Klägerin ihren Arbeitsplatz rund 40 Minuten vor Schichtende, ohne sich abzumelden. Die Beklagte erteilte deswegen keine Abmahnung, sondern hörte den Betriebsrat am 20. März 2024 zu einer ordentlichen Kündigung an und kündigte das Arbeitsverhältnis mit Schreiben vom 27. März 2024 zum 31. Juli 2024.

Die Klägerin hat am 10. April 2024 Kündigungsschutzklage erhoben. Sie ist der Ansicht, die Kündigung sei sozial ungerechtfertigt. Sie habe wegen eines akuten Notfalls ihres Kindes die Kita erreichen müssen und dies dem Schichtleiter telefonisch mitzuteilen versucht. Jedenfalls hätte eine Abmahnung ausgereicht.

Die Klägerin beantragt,
1. festzustellen, dass das Arbeitsverhältnis durch die Kündigung vom 27. März 2024 nicht aufgelöst worden ist,
2. die Beklagte zu verurteilen, sie bis zum rechtskräftigen Abschluss des Verfahrens weiterzubeschäftigen.

Die Beklagte beantragt, die Klage abzuweisen.

Sie meint, das unentschuldigte Verlassen des Arbeitsplatzes stelle eine schwerwiegende Pflichtverletzung dar. Das Vertrauensverhältnis sei nachhaltig gestört; eine Abmahnung sei entbehrlich gewesen, weil die Klägerin die Pflichtwidrigkeit ihres Verhaltens habe erkennen können.

Entscheidungsgründe

Die zulässige Klage ist begründet.

I. Die Kündigung ist sozial ungerechtfertigt im Sinne des § 1 Abs. 2 Satz 1 KSchG. Das Kündigungsschutzgesetz findet Anwendung (§§ 1 Abs. 1, 23 Abs. 1 KSchG); die Klägerin hat die Klagefrist des § 4 Satz 1 KSchG gewahrt.

1. Eine verhaltensbedingte Kündigung setzt eine schuldhafte Verletzung arbeitsvertraglicher Pflichten voraus. Zudem gilt das Prognoseprinzip: Die Kündigung ist keine Sanktion für vergangenes Verhalten, sondern soll künftige Vertragsstörungen vermeiden. Nach dem Grundsatz der Verhältnismäßigkeit bedarf es deshalb regelmäßig einer vorherigen Abmahnung (vgl. § 314 Abs. 2 BGB).

2. Eine Abmahnung war hier nicht entbehrlich. Die Klägerin war über acht Jahre beanstandungsfrei beschäftigt. Es handelt sich um einen einmaligen Vorfall von kurzer Dauer, der jedenfalls nicht von vornherein ausschließt, dass sich die Klägerin nach einer Abmahnung künftig vertragstreu verhält. Ob die Klägerin wegen des behaupteten Notfalls entschuldigt war, kann daher dahinstehen.

3. Auch die Interessenabwägung fällt zugunsten der Klägerin aus. Ein wichtiger Grund für eine außerordentliche Kündigung nach § 626 Abs. 1 BGB läge erst recht nicht vor.

II. Der Weiterbeschäftigungsanspruch folgt aus §§ 611a, 613 BGB i.V.m. § 242 BGB in Verbindung mit Art. 1 und Art. 2 GG. Überwiegende schutzwürdige Interessen der Beklagten an der Nichtbeschäftigung sind nicht ersichtlich.

III. Die Kostenentscheidung beruht auf § 46 Abs. 2 ArbGG i.V.m. § 91 Abs. 1 ZPO. Den Streitwert hat das Gericht gemäß § 61 Abs. 1 ArbGG, § 42 Abs. 2 GKG auf vier Bruttomonatsentgelte festgesetzt.`,
    breakdowns: {
      de: {
        legalArea: "Arbeitsrecht – Kündigungsschutz",
        parties: { claimant: "Arbeitnehmerin (Disponentin, 8 Jahre beschäftigt)", respondent: "Arbeitgeberin (Logistikunternehmen)", description: "Arbeitnehmerin gegen Arbeitgeberin" },
        plainSummary:
          "Eine Arbeitnehmerin verließ nach acht Jahren ohne Beanstandung einmal ihren Arbeitsplatz rund 40 Minuten vor Schichtende, ohne sich abzumelden. Die Arbeitgeberin kündigte ihr ohne vorherige Abmahnung. Das Arbeitsgericht hielt die Kündigung für unwirksam und verurteilte die Arbeitgeberin zur Weiterbeschäftigung.",
        keyIssue: "Darf eine Arbeitgeberin wegen eines einmaligen, kurzen Pflichtverstoßes ohne vorherige Abmahnung ordentlich kündigen?",
        arguments: {
          claimant: ["Sie musste wegen eines Notfalls ihres Kindes gehen und versuchte, den Schichtleiter zu informieren.", "Jedenfalls hätte eine Abmahnung genügt; die Kündigung ist sozial ungerechtfertigt (§ 1 Abs. 2 KSchG)."],
          respondent: ["Das unentschuldigte Verlassen des Arbeitsplatzes ist eine schwere Pflichtverletzung.", "Das Vertrauen ist zerstört, eine Abmahnung war entbehrlich."],
        },
        ruling: {
          winner: "Arbeitnehmerin (Klägerin)",
          decision: "Die Kündigung vom 27. März 2024 hat das Arbeitsverhältnis nicht beendet; die Arbeitgeberin muss weiterbeschäftigen und trägt die Kosten.",
          reasoning:
            "Eine verhaltensbedingte Kündigung soll künftige Störungen verhindern und setzt deshalb in der Regel eine Abmahnung voraus (vgl. § 314 Abs. 2 BGB). Nach acht Jahren ohne Beanstandung und einem einmaligen kurzen Vorfall hätte eine Abmahnung ausgereicht; die Kündigung ist nach § 1 Abs. 2 KSchG sozial ungerechtfertigt.",
        },
      },
      en: {
        legalArea: "Labour law – protection against unfair dismissal (Kündigungsschutz)",
        parties: { claimant: "Employee (dispatcher, 8 years' service)", respondent: "Employer (logistics company)", description: "Employee vs. Employer" },
        plainSummary:
          "An employee left work about 40 minutes early without signing off, once, after eight years without problems. The employer fired her without a prior warning. She sued, and the labour court ruled the dismissal invalid and ordered that she keep working.",
        keyIssue: "Can an employer dismiss for a single, minor breach of duty without first issuing a formal warning (Abmahnung)?",
        arguments: {
          claimant: [
            "She had to leave because of an emergency involving her child and tried to inform the shift leader.",
            "In any case, a warning would have been the proportionate reaction; the dismissal is socially unjustified (§ 1 Abs. 2 KSchG).",
          ],
          respondent: [
            "Leaving the workplace without permission is a serious breach of duty.",
            "Trust was destroyed, so a warning was unnecessary.",
          ],
        },
        ruling: {
          winner: "Employee (claimant)",
          decision: "Dismissal of 27 March 2024 did not end the employment; employer must continue to employ her and pays the costs.",
          reasoning:
            "A conduct-based dismissal looks to the future and is generally only proportionate after a warning (§ 314 Abs. 2 BGB analogously). After eight clean years and a single short incident, a warning could have been enough, so the dismissal is socially unjustified under § 1 Abs. 2 KSchG. The court did not need to decide whether the emergency excused her.",
        },
      },
      zh: {
        legalArea: "勞動法 —— 解僱保護（Kündigungsschutz）",
        parties: { claimant: "受僱人（調度員，年資8年）", respondent: "僱用人（物流公司）", description: "受僱人 訴 僱用人" },
        plainSummary:
          "一名受僱人在任職8年、從無不良紀錄的情況下，僅有一次於下班前約40分鐘未經報備離開工作崗位。僱用人未先行警告即將其解僱。受僱人提起訴訟，勞動法院認定解僱無效，並判命僱用人繼續僱用她。",
        keyIssue: "僱用人能否因一次輕微違反義務的行為，在未事先發出正式警告（Abmahnung）的情況下解僱受僱人？",
        arguments: {
          claimant: ["她因孩子突發緊急狀況不得不離開，並曾嘗試以電話通知班長。", "無論如何，發出警告才是合乎比例的措施；該解僱欠缺社會正當性（《解僱保護法》第1條第2項）。"],
          respondent: ["擅離職守屬於嚴重違反勞動義務。", "信賴關係已遭破壞，因此無須事先警告。"],
        },
        ruling: {
          winner: "受僱人（原告）勝訴",
          decision: "2024年3月27日之解僱未終止勞動關係；僱用人應繼續僱用原告，並負擔訴訟費用。",
          reasoning:
            "基於行為之解僱著眼於未來，原則上須先發出警告始符合比例原則（參照《德國民法》第314條第2項）。原告8年表現良好且僅有一次短暫違規，警告可能已足，故依《解僱保護法》第1條第2項，該解僱欠缺社會正當性。法院無須判斷緊急狀況是否構成免責事由。",
        },
      },
    },
  },

  /* ------------------------------------------------- Civil / traffic accident */
  {
    id: "mock-2",
    snippet: {
      de: "Der Kläger macht Ansprüche aus einem Verkehrsunfall vom 2. Juni 2023 in München geltend. Die Beklagte zu 1) fuhr mit ihrem Pkw rückwärts aus einer Grundstückseinfahrt auf die Fahrbahn. Es kam zur Kollision; der Kläger erlitt eine HWS-Distorsion …",
      en: "The claimant asserts claims arising from a traffic accident in Munich on 2 June 2023. The first defendant reversed her car out of a driveway onto the road. A collision occurred; the claimant suffered a whiplash injury …",
      zt: "原告就2023年6月2日在慕尼黑發生的交通事故提出請求。第一被告駕車從私人車道倒車駛入車道，雙方發生碰撞；原告頸部扭傷……",
    },
    court: { id: "mock-ag-muenchen", name: "Amtsgericht München", type: "ordinary", city: "München", state: "Bayern" },
    fileNumber: "343 C 9876/23 (fiktiv)",
    date: "2024-05-07",
    decisionType: "Urteil",
    keywords: [
      // DE
      "verkehrsunfall", "unfall", "autounfall", "auffahrunfall", "schmerzensgeld", "schadensersatz", "schadenersatz", "kfz", "pkw", "auto",
      "fahrzeug", "haftpflicht", "kfz-haftpflicht", "haftpflichtversicherung", "versicherung", "rückwärtsfahren", "geschwindigkeit",
      "geschwindigkeitsüberschreitung", "mitverschulden", "haftungsquote", "hws", "schleudertrauma", "reparaturkosten", "wertminderung",
      "straßenverkehr", "stvg", "stvo", "körperverletzung",
      // EN
      "traffic", "traffic accident", "road accident", "accident", "car accident", "car crash", "crash", "collision", "vehicle", "car",
      "driver", "driving", "road", "reversing", "speeding", "speed limit", "damages", "compensation", "pain and suffering",
      "personal injury", "injury", "injured", "whiplash", "insurance", "insurer", "liability", "contributory negligence", "repair costs",
      // ZH (繁體 + 简体)
      "交通事故", "車禍", "车祸", "事故", "撞車", "撞车", "擦撞", "追撞", "汽車", "汽车", "車輛", "车辆", "駕駛", "驾驶", "倒車", "倒车",
      "超速", "賠償", "赔偿", "損害賠償", "损害赔偿", "精神損害", "精神损害", "慰撫金", "撫慰金", "抚慰金", "精神慰撫金", "受傷", "受伤",
      "傷害", "伤害", "頸部", "颈部", "保險", "保险", "強制險", "責任", "责任", "過失", "过失", "與有過失", "修車", "修车", "道路",
    ],
    text: `Amtsgericht München
Endurteil
Im Namen des Volkes
In dem Rechtsstreit
des Herrn M. – Kläger –
gegen
1. Frau S. – Beklagte zu 1) –
2. Y-Versicherung AG – Beklagte zu 2) –
wegen Schadensersatzes und Schmerzensgeldes aus einem Verkehrsunfall

(Fiktiver Beispielfall für den Mock-Modus)

Tenor

1. Die Beklagten werden gesamtschuldnerisch verurteilt, an den Kläger 3.120,40 € nebst Zinsen in Höhe von 5 Prozentpunkten über dem Basiszinssatz seit dem 14. Juli 2023 zu zahlen.
2. Im Übrigen wird die Klage abgewiesen.
3. Von den Kosten des Rechtsstreits tragen der Kläger 35 % und die Beklagten als Gesamtschuldner 65 %.
4. Das Urteil ist vorläufig vollstreckbar, für den Kläger jedoch nur gegen Sicherheitsleistung in Höhe von 110 % des jeweils zu vollstreckenden Betrages.

Tatbestand

Der Kläger macht Ansprüche aus einem Verkehrsunfall vom 2. Juni 2023 in München geltend.

Der Kläger befuhr mit seinem Pkw die Landsberger Straße stadtauswärts. Die Beklagte zu 1) fuhr mit ihrem bei der Beklagten zu 2) haftpflichtversicherten Pkw rückwärts aus einer Grundstückseinfahrt auf die Fahrbahn. Es kam zur Kollision. Der Kläger erlitt eine HWS-Distorsion und war zwei Wochen arbeitsunfähig.

Der Kläger begehrt Ersatz der Reparaturkosten (2.480,40 €), einer Wertminderung (400,00 €), einer Unkostenpauschale (25,00 €) sowie ein Schmerzensgeld von mindestens 2.000,00 €, insgesamt 4.905,40 €. Er behauptet, er sei mit angepasster Geschwindigkeit gefahren; der Unfall sei für ihn unvermeidbar gewesen.

Die Beklagten beantragen Klageabweisung. Sie behaupten, der Kläger sei mit mindestens 70 km/h gefahren und habe zu spät reagiert. Die Verletzung sei nicht unfallbedingt; jedenfalls sei ein Schmerzensgeld von 2.000,00 € überhöht.

Das Gericht hat Beweis erhoben durch Einholung eines unfallanalytischen Sachverständigengutachtens und Vernehmung des Zeugen Z.

Entscheidungsgründe

Die zulässige Klage ist nur teilweise begründet.

I. Die Beklagten haften dem Grunde nach gemäß §§ 7 Abs. 1, 18 Abs. 1 StVG, § 115 Abs. 1 Satz 1 Nr. 1 VVG, § 1 PflVG als Gesamtschuldner. Der Unfall ereignete sich beim Betrieb beider Fahrzeuge; höhere Gewalt (§ 7 Abs. 2 StVG) liegt nicht vor.

II. Im Rahmen der Abwägung nach § 17 Abs. 1, 2 StVG trifft die Beklagte zu 1) ein erheblicher Verstoß gegen § 9 Abs. 5 StVO und § 10 Satz 1 StVO, da sie beim Rückwärtsfahren aus einem Grundstück eine Gefährdung anderer ausschließen musste. Nach dem überzeugenden Gutachten fuhr der Kläger jedoch mit etwa 62 km/h und damit deutlich schneller als die zulässigen 50 km/h (§ 3 Abs. 3 Nr. 1 StVO). Bei Einhaltung der Höchstgeschwindigkeit wäre die Kollision wahrscheinlich vermieden worden. Das Gericht hält eine Haftungsquote von 70 % zu 30 % zulasten der Beklagten für angemessen.

III. Zur Höhe: Von dem ersatzfähigen Sachschaden in Höhe von 2.905,40 € (§ 249 Abs. 2 Satz 1 BGB) stehen dem Kläger 70 %, also 2.033,78 €, zu. Ein Schmerzensgeld gemäß § 253 Abs. 2 BGB hält das Gericht unter Berücksichtigung der Verletzung, der zweiwöchigen Arbeitsunfähigkeit und des Mitverschuldens in Höhe von 1.086,62 € für angemessen. Insgesamt ergibt sich ein Betrag von 3.120,40 €. Die weitergehende Klage war abzuweisen.

IV. Der Zinsanspruch folgt aus §§ 286, 288 Abs. 1 BGB. Die Kostenentscheidung beruht auf § 92 Abs. 1 ZPO, die Entscheidung über die vorläufige Vollstreckbarkeit auf §§ 708 Nr. 11, 709, 711 ZPO.`,
    breakdowns: {
      de: {
        legalArea: "Zivilrecht – Verkehrsunfall, Schadensersatz und Schmerzensgeld",
        parties: { claimant: "Fahrer des angefahrenen Pkw", respondent: "Rückwärts ausfahrende Fahrerin und ihre Haftpflichtversicherung", description: "Geschädigter gegen Unfallgegnerin + Versicherung" },
        plainSummary:
          "Eine Fahrerin setzte aus einer Grundstückseinfahrt rückwärts auf die Straße und stieß mit dem Kläger zusammen, der ein Schleudertrauma erlitt. Er verlangte Reparaturkosten, Wertminderung und Schmerzensgeld. Weil er zu schnell gefahren war, bekam er nur einen Teil zugesprochen.",
        keyIssue: "Wie ist die Haftung zu verteilen, wenn eine Seite unvorsichtig rückwärts auf die Straße fährt und die andere die Höchstgeschwindigkeit überschreitet?",
        arguments: {
          claimant: ["Er fuhr angepasst; der Unfall war für ihn unvermeidbar.", "Ihm stehen alle Reparaturkosten, Wertminderung, eine Unkostenpauschale und mindestens 2.000 € Schmerzensgeld zu."],
          respondent: ["Der Kläger fuhr mindestens 70 km/h und reagierte zu spät.", "Die Verletzung ist nicht unfallbedingt; 2.000 € sind jedenfalls überhöht."],
        },
        ruling: {
          winner: "Teilweise beide – der Kläger erhält rund zwei Drittel",
          decision: "Die Beklagten zahlen gesamtschuldnerisch 3.120,40 € nebst Zinsen; im Übrigen wird die Klage abgewiesen; Kosten 35 % Kläger / 65 % Beklagte.",
          reasoning:
            "Die Fahrerin verstieß erheblich gegen § 9 Abs. 5 und § 10 StVO, der Kläger fuhr laut Gutachten aber etwa 62 statt 50 km/h. Bei der Abwägung nach § 17 StVG haften die Beklagten zu 70 %, entsprechend gekürzt werden Schadensersatz (§ 249 BGB) und Schmerzensgeld (§ 253 Abs. 2 BGB).",
        },
      },
      en: {
        legalArea: "Civil law – road traffic accident, damages and compensation for pain and suffering (Schmerzensgeld)",
        parties: { claimant: "Driver whose car was hit", respondent: "Reversing driver and her liability insurer", description: "Injured driver vs. other driver + insurer" },
        plainSummary:
          "A driver reversed out of a driveway onto a main road and collided with the claimant, who suffered a whiplash injury. He sued the other driver and her insurer for repair costs, loss of value and pain-and-suffering money. The court awarded part of the claim because he had been speeding.",
        keyIssue: "How should liability be split when one driver reverses carelessly onto the road and the other is driving above the speed limit?",
        arguments: {
          claimant: ["He drove at an appropriate speed; the accident was unavoidable for him.", "He is owed full repair costs, loss in value, a flat expense fee and at least €2,000 pain-and-suffering money."],
          respondent: ["He was driving at least 70 km/h and reacted too late.", "The neck injury was not caused by the accident; €2,000 is excessive in any case."],
        },
        ruling: {
          winner: "Partly both – claimant wins about two-thirds",
          decision: "Defendants must jointly pay €3,120.40 plus interest; the rest of the claim is dismissed; costs split 35 % (claimant) / 65 % (defendants).",
          reasoning:
            "The reversing driver seriously breached § 9 Abs. 5 and § 10 StVO, but an expert found the claimant drove about 62 km/h in a 50 zone, which contributed to the crash. Weighing both under § 17 StVG, the court set liability at 70:30 against the defendants and reduced damages (§ 249 BGB) and pain-and-suffering money (§ 253 Abs. 2 BGB) accordingly.",
        },
      },
      zh: {
        legalArea: "民法 —— 道路交通事故，財產損害賠償與精神慰撫金（Schmerzensgeld）",
        parties: { claimant: "遭撞車輛之駕駛人", respondent: "倒車駕駛人及其責任保險公司", description: "受害駕駛人 訴 對方駕駛人＋保險公司" },
        plainSummary:
          "一名駕駛人從私人車道倒車駛入主要道路，與原告車輛相撞，原告頸部扭傷。原告起訴對方駕駛人及其保險公司，請求賠償修車費、車輛貶值及精神慰撫金。由於原告當時超速，法院僅准許部分請求。",
        keyIssue: "一方倒車駛入道路時疏於注意、另一方超速行駛時，事故責任應如何分配？",
        arguments: {
          claimant: ["他以適當車速行駛，事故對他而言無法避免。", "他有權請求全部修車費、車輛貶值、費用定額補償，以及至少2,000歐元的精神慰撫金。"],
          respondent: ["原告車速至少每小時70公里，且反應過慢。", "頸部傷害並非事故所致；無論如何2,000歐元過高。"],
        },
        ruling: {
          winner: "雙方各有勝敗 —— 原告獲得約三分之二的請求",
          decision: "兩被告應連帶給付3,120.40歐元及利息；原告其餘之訴駁回；訴訟費用由原告負擔35%，被告負擔65%。",
          reasoning:
            "倒車駕駛人嚴重違反《道路交通規則》第9條第5項及第10條，但鑑定人認定原告在速限每小時50公里的路段以約62公里行駛，對事故發生亦有影響。法院依《道路交通法》第17條綜合衡量，認定被告負70%、原告負30%之責任，並據此減少財產損害賠償（《德國民法》第249條）及精神慰撫金（第253條第2項）。",
        },
      },
    },
  },

  /* ------------------------------------------------------------- Tax law */
  {
    id: "mock-3",
    snippet: {
      de: "Streitig ist, ob der Kläger Aufwendungen für ein häusliches Arbeitszimmer in Höhe von 4.860,00 € als Werbungskosten abziehen kann. Der Raum enthält neben einem Schreibtisch auch ein Gästebett und ein Bügelbrett …",
      en: "The issue is whether the claimant can deduct €4,860.00 in costs for a home office as work-related expenses. Besides a desk, the room also contains a guest bed and an ironing board …",
      zt: "本案爭點在於原告能否將居家辦公室費用4,860.00歐元列為工作相關費用扣除。該房間除書桌外，還放有客床和燙衣板……",
    },
    court: { id: "mock-fg-muenster", name: "Finanzgericht Münster", type: "tax", city: "Münster", state: "Nordrhein-Westfalen" },
    fileNumber: "7 K 1234/23 E (fiktiv)",
    date: "2024-11-12",
    decisionType: "Urteil",
    keywords: [
      // DE
      "steuer", "steuern", "steuerrecht", "einkommensteuer", "einkommensteuerbescheid", "steuerbescheid", "steuererklärung",
      "arbeitszimmer", "häusliches arbeitszimmer", "homeoffice", "home-office", "homeoffice-pauschale", "werbungskosten", "finanzamt",
      "finanzgericht", "einspruch", "einspruchsentscheidung", "abzug", "absetzen", "absetzbar", "estg", "fgo", "steuerhinterziehung",
      // EN
      "tax", "taxes", "taxation", "income tax", "tax return", "tax office", "tax authority", "tax court", "tax law", "tax evasion",
      "deduction", "deductible", "deduct", "write off", "home office", "study room", "work from home", "working from home", "remote work",
      "business expenses", "work-related expenses", "tax assessment", "objection",
      // ZH (繁體 + 简体)
      "稅", "税", "稅務", "税务", "稅法", "税法", "所得稅", "所得税", "綜合所得稅", "个人所得税", "個人所得稅", "報稅", "报税", "稅務局",
      "税务局", "國稅局", "国税局", "稽徵機關", "扣除", "抵扣", "列舉扣除", "減免", "减免", "節稅", "节税", "逃稅", "逃税", "家庭辦公",
      "家庭办公", "居家辦公", "居家办公", "在家工作", "遠距工作", "远程办公", "書房", "书房", "工作室", "費用", "费用", "復查", "申報",
    ],
    text: `Finanzgericht Münster
Urteil
In dem finanzgerichtlichen Verfahren
des Herrn B. – Kläger –
gegen
das Finanzamt Z. – Beklagter –
wegen Einkommensteuer 2021

(Fiktiver Beispielfall für den Mock-Modus)

Tenor

Die Klage wird abgewiesen.
Die Kosten des Verfahrens trägt der Kläger.
Die Revision wird nicht zugelassen.

Tatbestand

Streitig ist, ob der Kläger Aufwendungen für ein häusliches Arbeitszimmer in Höhe von 4.860,00 € als Werbungskosten bei seinen Einkünften aus nichtselbständiger Arbeit abziehen kann.

Der Kläger ist angestellter Vertriebsmitarbeiter. Ihm steht bei seinem Arbeitgeber in Dortmund ein Schreibtisch in einem Großraumbüro zur Verfügung. Im Streitjahr 2021 arbeitete er nach eigenen Angaben an etwa drei Tagen pro Woche in einem Raum seiner Mietwohnung, der neben einem Schreibtisch auch ein Gästebett und ein Bügelbrett enthält.

Das Finanzamt berücksichtigte im Einkommensteuerbescheid 2021 lediglich die Homeoffice-Pauschale von 600,00 € (§ 4 Abs. 5 Satz 1 Nr. 6b Satz 4 EStG in der für 2021 geltenden Fassung). Der Einspruch blieb erfolglos.

Der Kläger trägt vor, der Raum werde nahezu ausschließlich beruflich genutzt; das Gästebett werde nur zweimal jährlich benötigt. Wegen der Pandemie habe ihm faktisch kein anderer Arbeitsplatz zur Verfügung gestanden.

Der Kläger beantragt, den Einkommensteuerbescheid 2021 in Gestalt der Einspruchsentscheidung dahingehend zu ändern, dass weitere Werbungskosten in Höhe von 4.260,00 € berücksichtigt werden.

Der Beklagte beantragt, die Klage abzuweisen. Er verweist auf die nicht unerhebliche private Mitnutzung des Raumes.

Entscheidungsgründe

Die Klage ist unbegründet. Der angefochtene Bescheid ist rechtmäßig und verletzt den Kläger nicht in seinen Rechten (§ 100 Abs. 1 Satz 1 FGO).

1. Nach § 9 Abs. 5 Satz 1 i.V.m. § 4 Abs. 5 Satz 1 Nr. 6b EStG sind Aufwendungen für ein häusliches Arbeitszimmer grundsätzlich nicht abziehbar. Ein Abzug kommt nur in Betracht, wenn für die betriebliche oder berufliche Tätigkeit kein anderer Arbeitsplatz zur Verfügung steht oder das Arbeitszimmer den Mittelpunkt der gesamten Tätigkeit bildet.

2. Ein häusliches Arbeitszimmer im Sinne dieser Vorschrift setzt voraus, dass der Raum ausschließlich oder nahezu ausschließlich (zu mindestens 90 %) für betriebliche oder berufliche Zwecke genutzt wird. Daran fehlt es. Die Ausstattung mit einem Gästebett und einem Bügelbrett spricht für eine nicht nur untergeordnete private Mitnutzung. Den Nachweis einer nahezu ausschließlich beruflichen Nutzung hat der insoweit feststellungsbelastete Kläger nicht erbracht.

3. Unabhängig davon bestand ein anderer Arbeitsplatz beim Arbeitgeber. Dass der Kläger diesen pandemiebedingt nicht an allen Tagen nutzen konnte, ändert hieran nichts, da ihm die Homeoffice-Pauschale bereits gewährt wurde.

4. Die Kostenentscheidung folgt aus § 135 Abs. 1 FGO. Gründe für die Zulassung der Revision (§ 115 Abs. 2 FGO) liegen nicht vor.`,
    breakdowns: {
      de: {
        legalArea: "Steuerrecht – Einkommensteuer, häusliches Arbeitszimmer",
        parties: { claimant: "Angestellter Steuerpflichtiger (Vertrieb)", respondent: "Finanzamt", description: "Steuerpflichtiger gegen Finanzamt" },
        plainSummary:
          "Ein Vertriebsmitarbeiter wollte rund 4.860 € für ein Zimmer seiner Wohnung absetzen, das er in der Pandemie als Arbeitszimmer nutzte. Das Finanzamt erkannte nur die Homeoffice-Pauschale von 600 € an. Das Finanzgericht gab dem Finanzamt recht und wies die Klage ab.",
        keyIssue: "Ist ein Raum mit Gästebett und Bügelbrett ein absetzbares häusliches Arbeitszimmer, wenn beim Arbeitgeber ein Schreibtisch zur Verfügung steht?",
        arguments: {
          claimant: ["Der Raum wird nahezu ausschließlich beruflich genutzt; das Gästebett nur zweimal im Jahr.", "Wegen der Pandemie stand faktisch kein anderer Arbeitsplatz zur Verfügung."],
          respondent: ["Der Raum wird in nicht unerheblichem Umfang privat mitgenutzt.", "Die Homeoffice-Pauschale deckt die Situation bereits ab."],
        },
        ruling: {
          winner: "Finanzamt (Beklagter)",
          decision: "Die Klage wird abgewiesen; der Kläger trägt die Kosten; die Revision wird nicht zugelassen.",
          reasoning:
            "Nach § 9 Abs. 5 i.V.m. § 4 Abs. 5 Satz 1 Nr. 6b EStG ist ein Arbeitszimmer nur abziehbar, wenn es (nahezu) ausschließlich – zu mindestens 90 % – beruflich genutzt wird. Gästebett und Bügelbrett sprechen für private Mitnutzung, das Gegenteil hat der Kläger nicht nachgewiesen. Zudem gab es einen anderen Arbeitsplatz beim Arbeitgeber.",
        },
      },
      en: {
        legalArea: "Tax law – income tax, deduction of a home office (häusliches Arbeitszimmer)",
        parties: { claimant: "Employee taxpayer (sales employee)", respondent: "Tax office (Finanzamt)", description: "Taxpayer vs. Tax Office" },
        plainSummary:
          "A sales employee wanted to deduct about €4,860 for a room in his flat that he used as a home office during the pandemic. The tax office only granted the flat-rate home-office allowance of €600. The tax court agreed with the tax office and dismissed his lawsuit.",
        keyIssue: "Can a room that also contains a guest bed and ironing board be deducted as a 'home office' when the employee also has a desk at the employer's office?",
        arguments: {
          claimant: ["The room is used almost exclusively for work; the guest bed is used only twice a year.", "Because of the pandemic, he effectively had no other workplace."],
          respondent: ["The room is used privately to a relevant extent.", "The flat-rate home-office allowance already covers his situation."],
        },
        ruling: {
          winner: "Tax office (respondent)",
          decision: "Lawsuit dismissed; the taxpayer pays the costs; no appeal (Revision) allowed.",
          reasoning:
            "Under § 9 Abs. 5 and § 4 Abs. 5 Satz 1 Nr. 6b EStG, a home office is only deductible if it is used (almost) exclusively — at least 90 % — for work. The guest bed and ironing board indicate meaningful private use, and the taxpayer could not prove otherwise. In addition, he had another workplace at his employer.",
        },
      },
      zh: {
        legalArea: "稅法 —— 綜合所得稅，居家辦公室（häusliches Arbeitszimmer）費用扣除",
        parties: { claimant: "受僱納稅義務人（業務人員）", respondent: "稅捐稽徵機關（Finanzamt）", description: "納稅義務人 訴 稅務局" },
        plainSummary:
          "一名業務人員希望將其租屋處中、疫情期間作為居家辦公室使用之房間的費用約4,860歐元，列為工作相關費用扣除。稅務局僅認列600歐元的居家辦公定額扣除。財稅法院支持稅務局的見解，駁回其訴訟。",
        keyIssue: "一個同時放有客床和燙衣板的房間，在受僱人於僱用人處另有辦公桌的情況下，能否作為「居家辦公室」扣除？",
        arguments: {
          claimant: ["該房間幾乎專供工作使用，客床每年僅使用兩次。", "由於疫情，他實際上沒有其他工作場所。"],
          respondent: ["該房間有相當程度的私人使用。", "居家辦公定額扣除已涵蓋其情況。"],
        },
        ruling: {
          winner: "稅務局（被告）勝訴",
          decision: "駁回原告之訴；訴訟費用由納稅義務人負擔；不許可上訴第三審（Revision）。",
          reasoning:
            "依《所得稅法》第9條第5項及第4條第5項第1句第6b款，居家辦公室僅於（幾乎）專供工作使用——至少90%——時始得扣除。客床與燙衣板顯示有明顯的私人使用，納稅義務人未能證明相反事實。此外，他在僱用人處另有工作場所。",
        },
      },
    },
  },
];

/* ------------------------------------------------------------------------ */

function buildDetail(m: MockCase): CaseDetail {
  const tenor = extractTenor(m.text);
  return {
    id: m.id,
    court: m.court,
    fileNumber: m.fileNumber,
    date: m.date,
    decisionType: m.decisionType,
    ecli: null,
    snippet: m.snippet.de,
    snippetI18n: { en: m.snippet.en, zt: m.snippet.zt },
    outcome: classifyOutcome(tenor ?? m.text),
    sourceUrl: "https://de.openlegaldata.io/",
    isMock: true,
    text: m.text,
    tenor,
    citations: extractCitations(m.text),
  };
}

/** Lower-case + umlaut folding that keeps CJK characters (foldName would strip them). */
const foldKeepCjk = (s: string) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss").trim();
const CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;

/**
 * Keyword match that tolerates word forms: "dismissed" ↔ "dismiss", "Kündigungsschutzverfahren" ↔ "kündigung",
 * multi-word phrases, and CJK queries without spaces ("車禍賠償" contains "車禍").
 */
export function matchesKeywords(query: string, keywords: string[]): boolean {
  const q = foldKeepCjk(query);
  if (!q) return true;
  const tokens = q.split(/[\s,;.!?/()"'„“]+/).filter(Boolean);
  return keywords.some((raw) => {
    const k = foldKeepCjk(raw);
    if (CJK_RE.test(k)) return q.includes(k) || (CJK_RE.test(q) && q.length >= 2 && k.includes(q));
    if (/[\s-]/.test(k)) return q.includes(k);
    return tokens.some((t) => t === k || (k.length >= 4 && t.startsWith(k)) || (t.length >= 5 && k.startsWith(t)));
  });
}

export function mockSearch(
  query: string,
  filters: CaseFilters,
  opts: { sort: SortOrder; yearFrom?: number; yearTo?: number } = { sort: "relevance" },
): CaseSummary[] {
  const q = foldName(query);
  const filtered = MOCK_CASES.filter((m) => {
    const y = Number(m.date.slice(0, 4));
    if ((opts.yearFrom && y < opts.yearFrom) || (opts.yearTo && y > opts.yearTo)) return false;
    if (filters.courtType && m.court.type !== filters.courtType) return false;
    if (filters.state && foldName(m.court.state) !== foldName(filters.state)) return false;
    if (filters.city && foldName(m.court.city) !== foldName(filters.city)) return false;
    if (!query.trim()) return true;
    return matchesKeywords(query, m.keywords) || (q.length > 2 && foldName(m.text).includes(q));
  });
  const ordered =
    opts.sort === "relevance"
      ? filtered
      : [...filtered].sort((a, b) => (opts.sort === "oldest" ? 1 : -1) * a.date.localeCompare(b.date));
  return ordered.map((m) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { text, tenor, citations, ...summary } = buildDetail(m);
    return summary;
  });
}

export function mockCase(id: string): { detail: CaseDetail; breakdowns: MockCase["breakdowns"] } | null {
  const m = MOCK_CASES.find((c) => c.id === id);
  return m ? { detail: buildDetail(m), breakdowns: m.breakdowns } : null;
}
