import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import {
  KARTENNAMEN,
  kartenName,
  kartenListe,
  waehleKarte,
  waehlePlatz,
  waehleVorrat,
  satz,
  adresse,
  ausAdresse,
  texte
} from "../src/logik/kriegsrat.js";
import { KARTEN, neueAuswahl } from "../src/logik/freiesspiel.js";

console.log("Kriegsrat, Logik (tests/kriegsrat.test.js):");

const kampLeer = { missionen: {} };
const kampAkt1 = { missionen: { m5_gluttal: { sterne: 1 } } };
const kampAkt2 = { missionen: { m5_gluttal: { sterne: 1 }, m10_eisriese: { sterne: 1 } } };

test("Kartenname: Deutsche Sprache", () => {
  spracheFestlegen("de");
  gleich(kartenName("zwillingsufer"), "Zwillingsufer");
  gleich(kartenName("dreibund"), "Dreibund-Tal");
  gleich(kartenName("vierwinde"), "Vierwinde");
  gleich(kartenName("unbekannt"), "");
  spracheFestlegen("de");
});

test("Kartenname: Englische Sprache", () => {
  spracheFestlegen("en");
  gleich(kartenName("zwillingsufer"), "Twin Shores");
  gleich(kartenName("dreibund"), "Threefold Vale");
  gleich(kartenName("vierwinde"), "Four Winds");
  spracheFestlegen("de");
});

test("Kartenliste: Nur Zwillingsufer offen bei leerer Kampagne", () => {
  spracheFestlegen("de");
  const liste = kartenListe(kampLeer);
  gleich(liste.length, 3);
  
  const zw = liste.find(k => k.id === "zwillingsufer");
  wahr(zw.offen, "Zwillingsufer sollte offen sein");
  gleich(zw.sperre, null);
  gleich(zw.zeile, "2 Startplätze");

  const dr = liste.find(k => k.id === "dreibund");
  wahr(!dr.offen, "Dreibund sollte gesperrt sein");
  gleich(dr.sperre, "Schließe Akt 1 ab");

  const vw = liste.find(k => k.id === "vierwinde");
  wahr(!vw.offen, "Vierwinde sollte gesperrt sein");
  gleich(vw.sperre, "Schließe Akt 2 ab");
  
  spracheFestlegen("de");
});

test("Kartenliste: Alle offen bei akt2", () => {
  spracheFestlegen("de");
  const liste = kartenListe(kampAkt2);
  liste.forEach(k => {
    wahr(k.offen, k.id + " sollte offen sein");
    gleich(k.sperre, null);
  });
  spracheFestlegen("de");
});

test("waehleKarte: Gültige Karte wählen", () => {
  const start = neueAuswahl();
  const neu = waehleKarte(start, "dreibund", kampAkt1);
  gleich(neu.karte, "dreibund");
  // Platz bleibt 0, da 0 < 3
  gleich(neu.platz, 0);
  spracheFestlegen("de");
});

test("waehleKarte: Gesperrte Karte wird ignoriert", () => {
  const start = neueAuswahl();
  const neu = waehleKarte(start, "dreibund", kampLeer);
  gleich(neu.karte, "zwillingsufer");
  spracheFestlegen("de");
});

test("waehleKarte: Platz wird angepasst wenn zu groß", () => {
  const start = { karte: "dreibund", platz: 2, vorrat: "normal", modus: "friedlich" };
  const neu = waehleKarte(start, "zwillingsufer", kampAkt1);
  gleich(neu.karte, "zwillingsufer");
  gleich(neu.platz, 0); // 2 ist >= 2 (plaetze von zwillingsufer), also 0
  spracheFestlegen("de");
});

test("waehleKarte: Eingabe wird nicht verändert", () => {
  const start = { karte: "zwillingsufer", platz: 0, vorrat: "normal", modus: "friedlich" };
  const kopie = JSON.parse(JSON.stringify(start));
  waehleKarte(start, "dreibund", kampAkt1);
  gleich(JSON.stringify(start), JSON.stringify(kopie), "Eingabe wurde verändert");
  spracheFestlegen("de");
});

test("waehlePlatz: Gültiger Platz", () => {
  const start = neueAuswahl();
  const neu = waehlePlatz(start, 1, kampLeer);
  gleich(neu.platz, 1);
  spracheFestlegen("de");
});

test("waehlePlatz: Ungültiger Platz (zu groß)", () => {
  const start = neueAuswahl();
  const neu = waehlePlatz(start, 5, kampLeer);
  gleich(neu.platz, 0);
  spracheFestlegen("de");
});

test("waehlePlatz: Ungültiger Platz (negativ)", () => {
  const start = neueAuswahl();
  const neu = waehlePlatz(start, -1, kampLeer);
  gleich(neu.platz, 0);
  spracheFestlegen("de");
});

test("waehleVorrat: Gültiger Vorrat", () => {
  const start = neueAuswahl();
  const neu = waehleVorrat(start, "viel", kampLeer);
  gleich(neu.vorrat, "viel");
  spracheFestlegen("de");
});

test("waehleVorrat: Ungültiger Vorrat", () => {
  const start = neueAuswahl();
  const neu = waehleVorrat(start, "extrem", kampLeer);
  gleich(neu.vorrat, "normal");
  spracheFestlegen("de");
});

test("satz: Deutsche Sprache", () => {
  spracheFestlegen("de");
  const a = { karte: "zwillingsufer", platz: 0, vorrat: "normal", modus: "friedlich" };
  const s = satz(a);
  gleich(s, "Zwillingsufer, Startplatz 1, normale Vorräte. In Ruhe bauen, ohne Gegner.");
  
  const b = { karte: "zwillingsufer", platz: 1, vorrat: "wenig", modus: "friedlich" };
  const s2 = satz(b);
  gleich(s2, "Zwillingsufer, Startplatz 2, wenig Vorräte. In Ruhe bauen, ohne Gegner.");
  
  const c = { karte: "zwillingsufer", platz: 0, vorrat: "viel", modus: "friedlich" };
  const s3 = satz(c);
  gleich(s3, "Zwillingsufer, Startplatz 1, viele Vorräte. In Ruhe bauen, ohne Gegner.");
  
  spracheFestlegen("de");
});

test("satz: Englische Sprache", () => {
  spracheFestlegen("en");
  const a = { karte: "zwillingsufer", platz: 0, vorrat: "normal", modus: "friedlich" };
  const s = satz(a);
  gleich(s, "Twin Shores, start spot 1, normal supplies. Build in peace, no foes.");
  
  const b = { karte: "zwillingsufer", platz: 1, vorrat: "wenig", modus: "friedlich" };
  const s2 = satz(b);
  gleich(s2, "Twin Shores, start spot 2, few supplies. Build in peace, no foes.");
  
  const c = { karte: "zwillingsufer", platz: 0, vorrat: "viel", modus: "friedlich" };
  const s3 = satz(c);
  gleich(s3, "Twin Shores, start spot 1, plenty of supplies. Build in peace, no foes.");
  
  spracheFestlegen("de");
});

test("adresse: Erzeugt korrekte URL", () => {
  const a = { karte: "dreibund", platz: 1, vorrat: "viel", modus: "friedlich" };
  const url = adresse(a);
  gleich(url, "./?frei=dreibund&platz=2&vorrat=viel");
  spracheFestlegen("de");
});

test("ausAdresse: Liest gültige Adresse", () => {
  const url = "?frei=dreibund&platz=2&vorrat=viel";
  const a = ausAdresse(url, kampAkt1);
  wahr(a !== null, "Auswahl sollte nicht null sein");
  gleich(a.karte, "dreibund");
  gleich(a.platz, 1);
  gleich(a.vorrat, "viel");
  spracheFestlegen("de");
});

test("ausAdresse: Fehlt 'frei'", () => {
  const url = "?platz=1&vorrat=normal";
  const a = ausAdresse(url, kampLeer);
  gleich(a, null);
  spracheFestlegen("de");
});

test("ausAdresse: Unbekannte Karte", () => {
  const url = "?frei=unbekannt&platz=1&vorrat=normal";
  const a = ausAdresse(url, kampLeer);
  gleich(a, null);
  spracheFestlegen("de");
});

test("ausAdresse: Gesperrte Karte", () => {
  const url = "?frei=dreibund&platz=1&vorrat=normal";
  const a = ausAdresse(url, kampLeer);
  gleich(a, null);
  spracheFestlegen("de");
});

test("ausAdresse: Ungültiger Platz wird auf 0 gesetzt", () => {
  const url = "?frei=zwillingsufer&platz=99&vorrat=normal";
  const a = ausAdresse(url, kampLeer);
  wahr(a !== null, "Auswahl sollte nicht null sein");
  gleich(a.platz, 0);
  spracheFestlegen("de");
});

test("ausAdresse: Ungültiger Vorrat wird auf normal gesetzt", () => {
  const url = "?frei=zwillingsufer&platz=1&vorrat=extrem";
  const a = ausAdresse(url, kampLeer);
  wahr(a !== null, "Auswahl sollte nicht null sein");
  gleich(a.vorrat, "normal");
  spracheFestlegen("de");
});

test("Roundtrip: adresse -> ausAdresse", () => {
  const original = { karte: "dreibund", platz: 2, vorrat: "wenig", modus: "friedlich" };
  const url = adresse(original);
  const zurueck = ausAdresse(url, kampAkt1);
  wahr(zurueck !== null, "Zurückgegebene Auswahl sollte nicht null sein");
  gleich(zurueck.karte, original.karte);
  gleich(zurueck.platz, original.platz);
  gleich(zurueck.vorrat, original.vorrat);
  spracheFestlegen("de");
});

test("texte: Deutsche Sprache", () => {
  spracheFestlegen("de");
  const tx = texte();
  gleich(tx.titel, "Freies Spiel");
  gleich(tx.karte, "Karte");
  gleich(tx.vorrat, "Startvorräte");
  gleich(tx.wenig, "Wenig");
  gleich(tx.normal, "Normal");
  gleich(tx.viel, "Viel");
  gleich(tx.los, "Spiel beginnen");
  gleich(tx.weiter, "Weiterspielen");
  gleich(tx.neu, "Neu beginnen");
  gleich(tx.ruhm, "Kein Ruhm im freien Spiel");
  gleich(tx.du, "Du");
  gleich(tx.jarl, "Dein Jarl");
  gleich(tx.platz, "Startplatz");
  gleich(tx.frei, "frei");
  gleich(tx.hier, "hier beginnen");
  gleich(tx.ruhe, "In Ruhe bauen");
  gleich(tx.ruheU, "Kein Feind weit und breit");
  gleich(tx.bald, "bald");
  gleich(tx.gegnerBald, "Gegner und Verbündete kommen bald.");
  gleich(tx.zurueck, "Zurück");
  spracheFestlegen("de");
});

test("texte: Englische Sprache", () => {
  spracheFestlegen("en");
  const tx = texte();
  gleich(tx.titel, "Free Play");
  gleich(tx.karte, "Map");
  gleich(tx.vorrat, "Starting supplies");
  gleich(tx.wenig, "Few");
  gleich(tx.normal, "Normal");
  gleich(tx.viel, "Plenty");
  gleich(tx.los, "Start game");
  gleich(tx.weiter, "Continue");
  gleich(tx.neu, "Start over");
  gleich(tx.ruhm, "No Renown in free play");
  gleich(tx.du, "You");
  gleich(tx.jarl, "Your Jarl");
  gleich(tx.platz, "Start spot");
  gleich(tx.frei, "open");
  gleich(tx.hier, "start here");
  gleich(tx.ruhe, "Build in peace");
  gleich(tx.ruheU, "No foe far and wide");
  gleich(tx.bald, "soon");
  gleich(tx.gegnerBald, "Foes and allies are coming soon.");
  gleich(tx.zurueck, "Back");
  spracheFestlegen("de");
});
