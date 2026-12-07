// Quick self-test for the regex utilities:  npm run test:parser
// (Node ≥ 22.6 runs TypeScript directly with --experimental-strip-types.)
import assert from "node:assert/strict";
import { classifyOutcome, extractCitations, extractTenor, outcomeSource } from "../src/lib/legal-parser.ts";

let passed = 0;
function check(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.error(`  ✗ ${name}\n    ${(e as Error).message}`);
    process.exitCode = 1;
  }
}

console.log("Citations");
check("multi-code, lists, Abs./Satz, SGB books, Art. GG", () => {
  const text =
    "Der Anspruch folgt aus §§ 280 Abs. 1, 281 und 283 BGB sowie § 823 Abs. 1 BGB i.V.m. Art. 2 Abs. 1 GG. " +
    "Die Kündigung ist sozial ungerechtfertigt (§ 1 Abs. 2 Satz 1 KSchG). Strafbar nach § 263 StGB, verfahrensrechtlich § 153a StPO. " +
    "Kosten: § 91 ZPO, § 154 Abs. 1 VwGO, § 135 Abs. 1 FGO; Bescheid nach § 164 AO; Leistungen nach § 7 SGB II und § 44 SGB X. " +
    "Fundstelle BGBl. I S. 42 ist keine Norm.";
  const c = extractCitations(text);
  const get = (code: string) => c.find((x) => x.code === code)?.refs ?? [];
  assert.deepEqual(get("BGB"), ["§ 280 Abs. 1", "§ 281", "§ 283", "§ 823 Abs. 1"]);
  assert.deepEqual(get("GG"), ["Art. 2 Abs. 1"]);
  assert.deepEqual(get("KSchG"), ["§ 1 Abs. 2 S. 1"]);
  assert.deepEqual(get("StGB"), ["§ 263"]);
  assert.deepEqual(get("StPO"), ["§ 153a"]);
  assert.deepEqual(get("SGB II"), ["§ 7"]);
  assert.deepEqual(get("SGB X"), ["§ 44"]);
  for (const code of ["ZPO", "VwGO", "FGO", "AO"]) assert.ok(get(code).length === 1, code);
  assert.ok(!c.some((x) => x.code.startsWith("BGBl")));
});

check("Absatz lists and Art. chains", () => {
  const c = extractCitations("Abwägung nach § 17 Abs. 1, 2 StVG; Schutz aus Art. 1 und Art. 2 GG.");
  assert.deepEqual(c.find((x) => x.code === "StVG")?.refs, ["§ 17 Abs. 1", "§ 17 Abs. 2"]);
  assert.deepEqual(c.find((x) => x.code === "GG")?.refs, ["Art. 1", "Art. 2"]);
});

console.log("Tenor");
check("extracts text between Tenor and Tatbestand", () => {
  const t = extractTenor("Amtsgericht X\n\nTenor\n\n1. Die Klage wird abgewiesen.\n2. Die Kosten trägt der Kläger.\n\nTatbestand\n\nDie Parteien streiten …");
  assert.ok(t?.startsWith("1. Die Klage wird abgewiesen"));
  assert.ok(!t?.includes("Parteien streiten"));
});

check("decision without Tenor: outcome found in the reasons (II.)", () => {
  const text = "Gründe\n\nI.\n\nDie Beteiligten streiten über die Gewährung von Wohngeld. " + "Sachverhalt. ".repeat(60) +
    "\n\nII.\n\nDie zulässige Berufung der Beklagten hat keinen Erfolg. Das Verwaltungsgericht hat die Beklagte zu Recht verpflichtet.";
  const r = classifyOutcome(outcomeSource(text, extractTenor(text)));
  assert.equal(r.label, "PLAINTIFF_WON", r.evidence.join(" | "));
});

console.log("Outcomes");
const cases: [string, string][] = [
  ["DISMISSED", "Die Klage wird abgewiesen. Die Kosten des Rechtsstreits trägt der Kläger."],
  ["DISMISSED", "Die Berufung des Klägers gegen das Urteil des Landgerichts Köln wird zurückgewiesen. Der Kläger trägt die Kosten des Berufungsverfahrens."],
  ["PLAINTIFF_WON", "Die Beklagte wird verurteilt, an den Kläger 4.500,00 € nebst Zinsen zu zahlen. Die Beklagte trägt die Kosten des Rechtsstreits."],
  ["PLAINTIFF_WON", "Es wird festgestellt, dass das Arbeitsverhältnis der Parteien durch die Kündigung vom 12.03.2024 nicht aufgelöst worden ist. Die Beklagte hat die Kosten zu tragen."],
  ["PLAINTIFF_WON", "Der Einkommensteuerbescheid 2021 vom 3. Mai 2023 in Gestalt der Einspruchsentscheidung wird aufgehoben. Die Kosten des Verfahrens trägt der Beklagte."],
  ["PARTIAL", "Die Beklagten werden verurteilt, an die Klägerin 2.000 € zu zahlen. Im Übrigen wird die Klage abgewiesen. Von den Kosten des Rechtsstreits tragen die Klägerin 40 % und die Beklagten 60 %."],
  ["PARTIAL", "Die Kosten des Verfahrens werden gegeneinander aufgehoben."],
  ["DEFENDANT_WON", "Auf die Berufung der Beklagten wird das Urteil des Amtsgerichts Hamburg vom 1.2.2023 abgeändert und die Klage abgewiesen. Die Klägerin trägt die Kosten beider Rechtszüge."],
  ["DEFENDANT_WON", "Der Angeklagte wird freigesprochen. Die Kosten des Verfahrens und die notwendigen Auslagen des Angeklagten trägt die Staatskasse."],
  ["PLAINTIFF_WON", "Auf die Revision des Klägers wird das Urteil des Landesarbeitsgerichts aufgehoben und die Sache zur neuen Verhandlung und Entscheidung zurückverwiesen."],
  ["UNCLEAR", "Der Streitwert wird auf 5.000 € festgesetzt."],
  // Appeal direction: a rejected appeal by the DEFENDANT means the original claimant prevails
  ["PLAINTIFF_WON", "Die Berufung der Beklagten gegen das Urteil des Arbeitsgerichts Bielefeld vom 15.03.2012 – 3 Ca 2142/11 – wird zurückgewiesen. Die Beklagte trägt die Kosten des Berufungsverfahrens."],
  ["PLAINTIFF_WON", "Die Revision des Angeklagten gegen das Urteil des Landgerichts Berlin vom 4. Mai 2021 wird als unbegründet verworfen. Der Beschwerdeführer hat die Kosten des Rechtsmittels zu tragen."],
  ["PLAINTIFF_WON", "Die Berufung wird zurückgewiesen. Die Kosten des Berufungsverfahrens trägt die Beklagte."],
  ["DISMISSED", "Die Beschwerde des Antragstellers gegen den Beschluss des Verwaltungsgerichts Köln wird zurückgewiesen. Der Antragsteller trägt die Kosten des Beschwerdeverfahrens."],
  ["PARTIAL", "Die Berufungen beider Parteien gegen das Urteil des Landgerichts München I werden zurückgewiesen. Von den Kosten des Berufungsverfahrens tragen der Kläger 60 % und die Beklagte 40 %."],
  // Beschlüsse
  ["PLAINTIFF_WON", "Die aufschiebende Wirkung des Widerspruchs des Antragstellers gegen den Bescheid vom 2. Juni 2023 wird angeordnet. Die Antragsgegnerin trägt die Kosten des Verfahrens."],
  ["PLAINTIFF_WON", "Der Antragsgegnerin wird bei Meidung eines Ordnungsgeldes untersagt, die Äußerung zu verbreiten."],
  ["DEFENDANT_WON", "Die Vollstreckung des Restes der Freiheitsstrafe aus dem Urteil des Landgerichts Marburg wird zur Bewährung ausgesetzt."],
  ["DISMISSED", "Der Antrag auf Bewilligung von Prozesskostenhilfe wird abgelehnt."],
  // Reasoning wording (decisions without Tenor heading)
  ["PLAINTIFF_WON", "Die zulässige Berufung der Beklagten hat keinen Erfolg. Das Verwaltungsgericht hat der Klage zu Recht stattgegeben."],
  ["DEFENDANT_WON", "Die zulässige Berufung der Beklagten ist begründet. Das Verwaltungsgericht hätte die Klage abweisen müssen."],
  ["PLAINTIFF_WON", "Die Berufung des Klägers ist begründet."],
  ["DISMISSED", "Die Klage ist zulässig, aber unbegründet."],
];
for (const [expected, tenor] of cases) {
  check(`${expected.padEnd(13)} ← ${tenor.slice(0, 60)}…`, () => {
    const r = classifyOutcome(tenor);
    assert.equal(r.label, expected, `got ${r.label} (evidence: ${r.evidence.join(" | ")})`);
  });
}

console.log(`\n${passed} checks passed${process.exitCode ? ", some FAILED" : ""}.`);
