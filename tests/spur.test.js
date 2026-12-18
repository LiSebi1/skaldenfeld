import { test, gleich, wahr } from "./pruef.js";
import { neueSpur, knopfText, neuereVersion, versionAusText, SPUR_MAX } from "../src/darstellung/spur.js";

console.log("Spur („Was ist davor passiert?“):");

test("Einträge: älteste zuerst, s = Sekunden vor jetzt mit einer Nachkommastelle", () => {
  let t = 0; const sp = neueSpur(() => t);
  sp.eintrag("aktion", "A"); t = 1500; sp.eintrag("ereignis", "B"); t = 10234; sp.eintrag("lage", "C");
  gleich(sp.holen(12000), [{ s: 12, art: "aktion", text: "A" }, { s: 10.5, art: "ereignis", text: "B" }, { s: 1.8, art: "lage", text: "C" }]);
});
test("nur die letzten 180 s, auch beim Eintragen fallen alte heraus", () => {
  let t = 0; const sp = neueSpur(() => t);
  sp.eintrag("aktion", "alt"); t = 100000; sp.eintrag("aktion", "mitte"); t = 185000; sp.eintrag("aktion", "neu");
  gleich(sp.holen(185000).map((e) => e.text), ["mitte", "neu"]);
  t = 400000; gleich(sp.holen(400000), []);
  gleich(sp.holen(364000).map((e) => e.text), ["neu"]); gleich(sp.holen(366000), []);   // genau an der 180-s-Grenze
});
test("Ringpuffer: höchstens 400 Einträge, die ältesten fallen heraus", () => {
  let t = 0; const sp = neueSpur(() => t);
  for (let i = 0; i < 450; i++) { t += 10; sp.eintrag("aktion", "e" + i); }
  const h = sp.holen(t); gleich(h.length, SPUR_MAX); gleich(h[0].text, "e50"); gleich(h[399].text, "e449");
});
test("gleiche aufeinanderfolgende Einträge werden zusammengefasst: „… (3×)“", () => {
  let t = 0; const sp = neueSpur(() => t);
  sp.eintrag("aktion", "Knopf „+“"); t = 100; sp.eintrag("aktion", "Knopf „+“"); t = 200; sp.eintrag("aktion", "Knopf „+“");
  t = 300; sp.eintrag("aktion", "Knopf „−“"); t = 400; sp.eintrag("aktion", "Knopf „+“");
  gleich(sp.holen(500).map((e) => e.text), ["Knopf „+“ (3×)", "Knopf „−“", "Knopf „+“"]);
  t = 500; sp.eintrag("ereignis", "Knopf „+“");   // andere Art → nicht zusammenfassen
  gleich(sp.holen(500).length, 4);
});
test("Text auf 200 Zeichen gekürzt (auch mit „(n×)“), Leerraum geglättet, leer wird ignoriert", () => {
  let t = 0; const sp = neueSpur(() => t);
  sp.eintrag("aktion", "x".repeat(500)); sp.eintrag("aktion", "x".repeat(500)); sp.eintrag("aktion", "  "); sp.eintrag("aktion", "a \n  b");
  const h = sp.holen(0); gleich(h.length, 2); wahr(h[0].text.length <= 200, "Länge"); wahr(h[0].text.endsWith("(2×)"), h[0].text.slice(-10)); gleich(h[1].text, "a b");
});
test("unbekannte Art wird zur Aktion; nie eine Ausnahme", () => {
  const sp = neueSpur(() => 0); sp.eintrag("quatsch", "T"); sp.eintrag(undefined, null);
  gleich(sp.holen(0), [{ s: 0, art: "aktion", text: "T" }]);
});
test("Knopf-Beschriftung: aria-label vor sichtbarem Text, gekürzt", () => {
  const knopf = (aria, text) => ({ getAttribute: () => aria, textContent: text, title: "" });
  gleich(knopfText(knopf("Schließen", "✕")), "Schließen");
  gleich(knopfText(knopf(null, "  Mine \n bauen ")), "Mine bauen");
  gleich(knopfText(knopf(null, "y".repeat(100))).length <= 60, true);
  gleich(knopfText(null), "");
});
test("Versionsvergleich semantisch (0.7.110 > 0.7.9, nicht als Text)", () => {
  wahr(neuereVersion("0.7.110", "0.7.109")); wahr(neuereVersion("0.7.10", "0.7.9")); wahr(neuereVersion("0.8.0", "0.7.999")); wahr(neuereVersion("1.0.0", "0.99.99"));
  wahr(!neuereVersion("0.7.109", "0.7.109")); wahr(!neuereVersion("0.7.108", "0.7.109")); wahr(!neuereVersion("0.6.200", "0.7.0"));
  wahr(!neuereVersion("kaputt", "0.7.1")); wahr(!neuereVersion("0.7.1", "")); wahr(!neuereVersion(null, undefined));
});
test("VERSION aus dem Text von version.js lesen", () => {
  gleich(versionAusText('// x\nexport const VERSION = "0.7.110";\n'), "0.7.110");
  gleich(versionAusText("<html>404</html>"), null);
});
