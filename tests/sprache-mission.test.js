// Englisch in der Mission (Anzeige-Code, Agent B): kein deutscher Text mehr ohne t()-Übersetzung
// 1) Quelltext-Prüfung: deutsche Zeichen (ä ö ü ß) in String-Literalen, die NICHT im ersten Argument von tr(…) stehen
//    (Kommentare und Regex-Literale zählen nicht), mit begründeter Ausnahmeliste
// 2) Gegenprobe: die Prüfung schlägt bei einem absichtlich eingebauten deutschen Text an
// 3) Laufzeit: Englisch-Schalter, Zahlenformat und tx() der Anzeige-Dateien
import fs from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { t, tx, zahl, spracheFestlegen } from "../src/sprache.js";

console.log("Mission auf Englisch (Anzeige)");

const DEUTSCH = /[äöüßÄÖÜ]/;

// Kleiner JS-Zerleger: findet String-/Template-Literale und meldet die mit deutschen Zeichen, die nicht im ersten Argument
// eines Aufrufs von `funktion` stehen. Kommentare und Regex-Literale werden übersprungen.
export function deutschOhneUebersetzung(quelltext, funktion = "tr") {
  const treffer = [];
  const q = quelltext;
  let i = 0, zeile = 1;
  const rahmen = [];   // Klammern: { tr: Aufruf von funktion?, komma: Anzahl Kommas auf dieser Ebene }
  const modi = ["code"];   // "code" oder "schablone-ausdruck" (innerhalb ${ … })
  let letzteZeichen = "", letztesWort = "";
  const imErstenArg = () => rahmen.some((r) => r.tr && r.komma === 0);
  const melde = (text, z) => { if (DEUTSCH.test(text) && !imErstenArg()) treffer.push({ zeile: z, text: text.slice(0, 80) }); };
  const schablone = () => {   // ab dem öffnenden ` ; liest bis zum schließenden `, ${…} wird als Code weitergeführt
    const z0 = zeile; let roh = ""; i++;
    while (i < q.length) {
      const c = q[i];
      if (c === "\\") { roh += c + (q[i + 1] || ""); i += 2; continue; }
      if (c === "\n") zeile++;
      if (c === "`") { i++; melde(roh, z0); return; }
      if (c === "$" && q[i + 1] === "{") { melde(roh, z0); roh = ""; i += 2; codeBis("}"); continue; }
      roh += c; i++;
    }
  };
  function codeBis(ende) {   // liest Code, bis die passende schließende geschweifte Klammer kommt (ende) – oder bis zum Dateiende
    let tiefe = 0;
    while (i < q.length) {
      const c = q[i], n = q[i + 1];
      if (c === "\n") { zeile++; i++; continue; }
      if (c === "/" && n === "/") { while (i < q.length && q[i] !== "\n") i++; continue; }
      if (c === "/" && n === "*") { i += 2; while (i < q.length && !(q[i] === "*" && q[i + 1] === "/")) { if (q[i] === "\n") zeile++; i++; } i += 2; continue; }
      if (c === '"' || c === "'") {
        const z0 = zeile; let roh = ""; i++;
        while (i < q.length && q[i] !== c) { if (q[i] === "\\") { roh += q[i] + (q[i + 1] || ""); i += 2; continue; } if (q[i] === "\n") zeile++; roh += q[i]; i++; }
        i++; melde(roh, z0); letzteZeichen = c; letztesWort = ""; continue;
      }
      if (c === "`") { schablone(); letzteZeichen = "`"; letztesWort = ""; continue; }
      if (c === "/" && /[(,=:[!&|?{};]|^$/.test(letzteZeichen) && letztesWort === "") {   // Regex-Literal
        i++; let inKlasse = false;
        while (i < q.length && (q[i] !== "/" || inKlasse)) { if (q[i] === "\\") i++; else if (q[i] === "[") inKlasse = true; else if (q[i] === "]") inKlasse = false; i++; }
        i++; while (/[a-z]/i.test(q[i] || "")) i++;
        letzteZeichen = "r"; continue;
      }
      if (/[A-Za-z_$]/.test(c)) { let w = ""; while (i < q.length && /[\w$]/.test(q[i])) w += q[i++]; letztesWort = w; letzteZeichen = "w"; continue; }
      if (/\d/.test(c)) { while (i < q.length && /[\w.]/.test(q[i])) i++; letztesWort = ""; letzteZeichen = "0"; continue; }
      if (c === "(") { rahmen.push({ tr: letztesWort === funktion && q[i - funktion.length - 1] !== ".", komma: 0 }); letztesWort = ""; letzteZeichen = c; i++; continue; }
      if (c === ")") { rahmen.pop(); letztesWort = ""; letzteZeichen = c; i++; continue; }
      if (c === ",") { if (rahmen.length) rahmen[rahmen.length - 1].komma++; letztesWort = ""; letzteZeichen = c; i++; continue; }
      if (c === "{") { tiefe++; rahmen.push({ tr: false, komma: 1 }); letztesWort = ""; letzteZeichen = c; i++; continue; }
      if (c === "}") {
        if (ende === "}" && tiefe === 0) { i++; return; }
        tiefe--; rahmen.pop(); letztesWort = ""; letzteZeichen = c; i++; continue;
      }
      if (!/\s/.test(c)) { letztesWort = ""; letzteZeichen = c; }
      i++;
    }
  }
  codeBis(null);
  return treffer;
}

// Zeilen, die absichtlich deutsch bleiben (Tester-/Admin-Spur, kein Spielertext): Kennung -> Begründung
const AUSNAHMEN_HEERFAHRT = [
  { enthaelt: "gewählt", grund: "spurEintrag (Tester-Log, bleibt deutsch)" },
  { enthaelt: "(angreifen)", grund: "spurEintrag (Tester-Log, bleibt deutsch)" },
  { enthaelt: "(hinlaufen)", grund: "spurEintrag (Tester-Log, bleibt deutsch)" },
  { enthaelt: "Weg über", grund: "spurEintrag (Tester-Log, bleibt deutsch)" },
  { enthaelt: "Spielzeit", grund: "spurEintrag (Tester-Log, bleibt deutsch)" },
];

test("heerfahrt.js: jeder deutsche Text steht in tr(…) (Ausnahmen begründet)", () => {
  const quelltext = fs.readFileSync(new URL("../src/darstellung/heerfahrt.js", import.meta.url), "utf8");
  const zeilen = quelltext.split("\n");
  const rest = deutschOhneUebersetzung(quelltext).filter((h) => !AUSNAHMEN_HEERFAHRT.some((a) => zeilen[h.zeile - 1].includes(a.enthaelt) || h.text.includes(a.enthaelt)));
  gleich(rest.map((h) => h.zeile + ": " + h.text), [], "deutsche Texte ohne tr()");
});

for (const datei of ["film.js", "filmszene.js", "weltkarte.js", "gebietskarte.js", "treffer.js", "ton.js"]) {
  test(datei + ": jeder deutsche Text steht in tr(…)", () => {
    const quelltext = fs.readFileSync(new URL("../src/darstellung/" + datei, import.meta.url), "utf8");
    const rest = deutschOhneUebersetzung(quelltext);
    gleich(rest.map((h) => h.zeile + ": " + h.text), [], "deutsche Texte ohne tr()");
  });
}

// Startbildschirm: dort heißt die Übersetzung t(…) (nicht tr)
// (Wochen-Rangliste: Fenster und Texte der Herausforderung; die Logik hat nur Server-Texte auf Deutsch ohne Spieleranzeige, daher nur die Anzeige)
// Geführte Einführung (Anzeige und Logik): ebenfalls t(…); die Texte der Schritte stehen zweisprachig in src/daten/einfuehrung.json
for (const pfad of ["darstellung/startseite.js", "logik/startseite.js", "darstellung/rangliste.js", "darstellung/einfuehrung.js", "logik/einfuehrung.js"]) {
  test(pfad + ": jeder deutsche Text steht in t(…)", () => {
    const quelltext = fs.readFileSync(new URL("../src/" + pfad, import.meta.url), "utf8");
    const rest = deutschOhneUebersetzung(quelltext, "t");
    gleich(rest.map((h) => h.zeile + ": " + h.text), [], "deutsche Texte ohne t()");
  });
}

test("Gegenprobe: die Prüfung findet einen deutschen Text ohne tr() – und lässt tr() zu", () => {
  const schlecht = 'const a = tr("Gebäude", "Building");\nconst b = "Gebäude";\nconst c = `Größe ${x}`;\nconst d = tr("Lager für " + x + " voll", "full");\n// Kommentär\nconst e = /ä/.test(s);';
  const h = deutschOhneUebersetzung(schlecht);
  gleich(h.map((x) => x.zeile), [2, 3], "nur Zeile 2 und 3 melden (tr, Kommentar, Regex sind erlaubt)");
});

test("Gegenprobe: ein zweites Argument von tr() zählt nicht als Übersetzung", () => {
  gleich(deutschOhneUebersetzung('x(tr("a", "Grüße"))').length, 1, "deutsches Zeichen im englischen Argument wird gemeldet");
});

test("Quelltext: heerfahrt.js importiert t/tx/zahl aus sprache.js und kennt kein toLocaleString(\"de\") mehr", () => {
  const q = fs.readFileSync(new URL("../src/darstellung/heerfahrt.js", import.meta.url), "utf8");
  wahr(/import \{[^}]*\bt as tr\b[^}]*\btx\b[^}]*\} from "\.\.\/sprache\.js"/.test(q), "Import");
  wahr(!/toLocaleString\("de/.test(q), "kein festes de-DE-Zahlenformat");
});

test("Laufzeit: Englisch-Schalter, Zahlenformat und tx() wie in der Mission benutzt", () => {
  try {
    spracheFestlegen("en");
    gleich(t("Bauen", "Build"), "Build");
    gleich(zahl(1234.5), "1,234.5");
    gleich(tx({ name: "Langhaus", name_en: "Longhouse" }, "name"), "Longhouse");
    gleich(tx({ name: "Langhaus" }, "name"), "Langhaus", "fehlt name_en: Deutsch als Rückfall");
    gleich(tx(undefined, "name"), undefined, "ohne Objekt: undefined (heerfahrt.js benutzt tx(x,…) || id)");
  } finally { spracheFestlegen("de"); }
  gleich(t("Bauen", "Build"), "Bauen");
  wahr(/,5$/.test(zahl(1234.5)) && !/\.5$/.test(zahl(1234.5)), "Deutsch: Komma als Dezimaltrenner");
});
