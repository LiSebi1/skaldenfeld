import { test, gleich, wahr } from "./pruef.js";
import { neueAuswahl, auswahlPruefen } from "../src/logik/freiesspiel.js";
import { waehleBauen, waehleKarte, waehlePlatz, waehleVorrat, adresse, ausAdresse, satz, texte } from "../src/logik/kriegsrat.js";
import { zusammenfassung } from "../src/logik/spielstaende.js";
import { spracheFestlegen } from "../src/sprache.js";

const kampLeere = { missionen: {} };
const kampGluttal = { missionen: { m5_gluttal: { sterne: 1 } } };

console.log("Aufstieg, Auswahl (tests/aufstieg-auswahl.test.js):");

test("Standard-Auswahl ist offen", () => {
  const a = neueAuswahl();
  gleich(a.bauen, "offen");
});

test("Ungültige Bauen-Werte werden offen", () => {
  const a = auswahlPruefen({ karte: "zwillingsufer", platz: 0, vorrat: "normal", bauen: "falsch" }, kampLeere);
  gleich(a.bauen, "offen");
  const b = auswahlPruefen({ karte: "zwillingsufer", platz: 0, vorrat: "normal", bauen: "aufstieg" }, kampLeere);
  gleich(b.bauen, "aufstieg");
});

test("waehleBauen funktioniert", () => {
  let a = neueAuswahl();
  a = waehleBauen(a, "aufstieg", kampLeere);
  gleich(a.bauen, "aufstieg");
  a = waehleBauen(a, "offen", kampLeere);
  gleich(a.bauen, "offen");
  a = waehleBauen(a, "falsch", kampLeere);
  gleich(a.bauen, "offen");
});

test("Bauen bleibt bei Wechseln erhalten", () => {
  let a = neueAuswahl();
  a = waehleBauen(a, "aufstieg", kampLeere);
  
  a = waehleKarte(a, "dreibund", kampGluttal);
  gleich(a.bauen, "aufstieg");
  
  a = waehlePlatz(a, 1, kampGluttal);
  gleich(a.bauen, "aufstieg");
  
  a = waehleVorrat(a, "viel", kampGluttal);
  gleich(a.bauen, "aufstieg");
});

test("Adresse und ausAdresse für Aufstieg", () => {
  let a = neueAuswahl();
  a = waehleBauen(a, "aufstieg", kampLeere);
  const url = adresse(a);
  wahr(url.includes("&bauen=aufstieg"));
  
  const b = ausAdresse(url, kampLeere);
  gleich(b.bauen, "aufstieg");
});

test("Adresse und ausAdresse für Offen", () => {
  let a = neueAuswahl();
  a = waehleBauen(a, "offen", kampLeere);
  const url = adresse(a);
  wahr(!url.includes("bauen"));
  
  const b = ausAdresse(url, kampLeere);
  gleich(b.bauen, "offen");
});

test("Satz Deutsch und Englisch", () => {
  spracheFestlegen("de");
  let a = neueAuswahl();
  a = waehleBauen(a, "aufstieg", kampLeere);
  const sDe = satz(a);
  wahr(sDe.includes("Vom kleinen Hof Rang für Rang aufsteigen, ohne Gegner."));
  
  spracheFestlegen("en");
  const sEn = satz(a);
  wahr(sEn.includes("Rise rank by rank from a small farm, no foes."));
  
  spracheFestlegen("de");
  a = waehleBauen(a, "offen", kampLeere);
  const sDeOffen = satz(a);
  wahr(sDeOffen.includes("In Ruhe bauen, ohne Gegner."));
});

test("Zusammenfassung mit und ohne Bauen", () => {
  const standMitBauen = JSON.stringify({ karte: "zwillingsufer", zeit: 65, siedler: 5, besitz: { a: "spieler" }, frei: { platz: 1, vorrat: "viel", bauen: "aufstieg" } });
  const sumMit = zusammenfassung(standMitBauen);
  gleich(sumMit.frei.bauen, "aufstieg");
  
  const standOhneBauen = JSON.stringify({ karte: "zwillingsufer", zeit: 65, siedler: 5, besitz: { a: "spieler" }, frei: { platz: 1, vorrat: "viel" } });
  const sumOhne = zusammenfassung(standOhneBauen);
  gleich(sumOhne.frei.bauen, "offen");
});

test("Texte enthalten Bauen-Einträge", () => {
  const tx = texte();
  wahr(tx.bauen === "Bauen");
  wahr(tx.offen === "Alles offen");
  wahr(tx.aufstieg === "Aufstieg");
  
  spracheFestlegen("en");
  const txEn = texte();
  wahr(txEn.bauen === "Building");
  wahr(txEn.offen === "Everything open");
  wahr(txEn.aufstieg === "Rise");
  
  spracheFestlegen("de");
});
