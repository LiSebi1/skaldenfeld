import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { neueWirtschaft } from "../src/logik/wirtschaft.js";
import { armeeAnlegen } from "../src/logik/armee.js";
import { 
  KARTEN, 
  VORRAETE, 
  SPEICHER_VORSATZ, 
  karteOffen, 
  neueAuswahl, 
  auswahlPruefen, 
  speicherName, 
  karteVorbereiten 
} from "../src/logik/freiesspiel.js";

console.log("Freies Spiel, Logik (tests/freiesspiel-logik.test.js):");

// Hilfsfunktion: Test-Karte erstellen
function testKarte() {
  return {
    id: "zwillingsufer",
    name: "Zwillingsufer",
    name_en: "Twin Shores",
    breite: 10,
    hoehe: 10,
    start: {
      gebiet: "g1",
      waren: { holz: 80, stein: 40 },
      siedler: 4
    },
    startplaetze: [
      { gebiet: "g1" },
      { gebiet: "g2" }
    ],
    ki: { raben: { x: 1 }, frost: { y: 2 } },
    gebiete: [
      { id: "g1", besitz: null, eroberung: { art: "angriff", gegner: ["a"] } },
      { id: "g2", besitz: null, eroberung: { art: "waechter", gegner: ["b"] } },
      { id: "g3", besitz: null } // keine eroberung
    ]
  };
}

test("KARTEN und VORRAETE sind definiert", () => {
  wahr(Array.isArray(KARTEN) && KARTEN.length === 3, "KARTEN hat 3 Einträge");
  wahr(VORRAETE.wenig === 0.5 && VORRAETE.normal === 1 && VORRAETE.viel === 2.5, "Vorräte korrekt");
  wahr(SPEICHER_VORSATZ === "skaldenfeld-heerfahrt-", "Vorsatz korrekt");
});

test("karteOffen: unbekannte ID", () => {
  gleich(karteOffen("unbekannt", {}), false, "Unbekannte Karte ist gesperrt");
});

test("karteOffen: Karte ohne Bedingung", () => {
  gleich(karteOffen("zwillingsufer", {}), true, "Zwillingsufer ist immer offen");
  gleich(karteOffen("zwillingsufer", null), true, "Zwillingsufer ist ohne Kampagne offen");
});

test("karteOffen: Karte mit Bedingung erfüllt", () => {
  const kamp = { missionen: { m5_gluttal: true } };
  gleich(karteOffen("dreibund", kamp), true, "Dreibund ist offen wenn Mission geschafft");
});

test("karteOffen: Karte mit Bedingung nicht erfüllt", () => {
  const kamp = { missionen: {} };
  gleich(karteOffen("dreibund", kamp), false, "Dreibund ist gesperrt wenn Mission nicht geschafft");
  gleich(karteOffen("vierwinde", kamp), false, "Vierwinde ist gesperrt");
});

test("neueAuswahl: Standardwerte", () => {
  const a = neueAuswahl();
  gleich(a, { karte: "zwillingsufer", platz: 0, vorrat: "normal", bauen: "offen", modus: "friedlich", gegner: null }, "Standardauswahl korrekt");
});

test("auswahlPruefen: null und Unsinn", () => {
  const standard = neueAuswahl();
  gleich(auswahlPruefen(null, {}), standard, "null wird Standard");
  gleich(auswahlPruefen("x", {}), standard, "String wird Standard");
  gleich(auswahlPruefen(123, {}), standard, "Number wird Standard");
});

test("auswahlPruefen: unbekannte Karte wird Standard", () => {
  const a = { karte: "unbekannt", platz: 0, vorrat: "normal" };
  const ergebnis = auswahlPruefen(a, {});
  gleich(ergebnis.karte, "zwillingsufer", "Unbekannte Karte wird Zwillingsufer");
});

test("auswahlPruefen: gesperrte Karte wird Standard", () => {
  const a = { karte: "dreibund", platz: 0, vorrat: "normal" };
  const ergebnis = auswahlPruefen(a, {}); // keine Missionen
  gleich(ergebnis.karte, "zwillingsufer", "Gesperrte Karte wird Zwillingsufer");
});

test("auswahlPruefen: Platz bereinigen", () => {
  const kamp = { missionen: { m5_gluttal: true } };
  
  // Platz 9 (zu groß für dreibund mit 3 Plätzen)
  let a = { karte: "dreibund", platz: 9, vorrat: "normal" };
  let ergebnis = auswahlPruefen(a, kamp);
  gleich(ergebnis.platz, 0, "Platz 9 wird 0");

  // Platz -1
  a = { karte: "dreibund", platz: -1, vorrat: "normal" };
  ergebnis = auswahlPruefen(a, kamp);
  gleich(ergebnis.platz, 0, "Platz -1 wird 0");

  // Platz 1.5 (nicht ganzzahlig)
  a = { karte: "dreibund", platz: 1.5, vorrat: "normal" };
  ergebnis = auswahlPruefen(a, kamp);
  gleich(ergebnis.platz, 0, "Platz 1.5 wird 0");

  // Gültiger Platz
  a = { karte: "dreibund", platz: 2, vorrat: "normal" };
  ergebnis = auswahlPruefen(a, kamp);
  gleich(ergebnis.platz, 2, "Platz 2 bleibt 2");
});

test("auswahlPruefen: Vorrat bereinigen", () => {
  const a = { karte: "zwillingsufer", platz: 0, vorrat: "unbekannt" };
  const ergebnis = auswahlPruefen(a, {});
  gleich(ergebnis.vorrat, "normal", "Unbekannter Vorrat wird normal");
});

test("auswahlPruefen: Modus immer friedlich", () => {
  const a = { karte: "zwillingsufer", platz: 0, vorrat: "normal", modus: "krieg" };
  const ergebnis = auswahlPruefen(a, {});
  gleich(ergebnis.modus, "friedlich", "Modus wird immer friedlich");
});

test("speicherName: korrekt", () => {
  const a = { karte: "zwillingsufer" };
  gleich(speicherName(a), "skaldenfeld-heerfahrt-zwillingsufer", "Speichername korrekt");
});

// ---- echte Karten: jeder Startplatz ist spielbar ----
const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const T = lies("../src/daten/gebietsthemen.json"), D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json");
const alle = KARTEN.flatMap((k) => { const def = lies("../src/daten/karten/" + k.id + ".json"); return def.startplaetze.map((id, platz) => ({ k, def, id, platz })); });

test("Karten: so viele Startplätze wie angegeben, Karte ist gültig", () => {
  for (const k of KARTEN) { const def = lies("../src/daten/karten/" + k.id + ".json"); gleich([def.id, def.startplaetze.length], [k.id, k.plaetze]); wahr(def.name && def.name_en, "Name DE/EN"); }
  gleich(alle.length, 9, "2 + 3 + 4 Plätze");
});
test("jeder Startplatz auf jeder Karte: Langhaus steht dort, alles andere neutral und ohne Kampf besetzbar, Original unverändert", () => {
  for (const { k, def, id, platz } of alle) {
    const vorher = JSON.stringify(def), v = karteVorbereiten(def, { karte: k.id, platz, vorrat: "normal" }), name = k.id + " Platz " + (platz + 1);
    gleich(JSON.stringify(def), vorher, name + ": Original verändert");
    gleich(v.gebiete.filter((g) => g.besitz === "spieler").map((g) => g.id), [id], name);
    wahr(v.gebiete.every((g) => g.id === id ? g.eroberung === null : g.eroberung.art === "besetzen" && !g.eroberung.gegner && Object.values(g.eroberung.kosten).some((n) => n > 0)), name + ": friedlich");
    wahr(!v.ki && v.friedlich && v.ohneRuhm, name);
    const karte = erzeugeKarte(v, T), z = neueWirtschaft(karte, v, D);
    gleich(z.bebaut[id][0]?.typ, "langhaus", name + ": Langhaus");
    armeeAnlegen(karte, z, E, T);
    wahr(z.armee.einheiten.some((u) => u.typ === "jarl"), name + ": Jarl");
    gleich(z.armee.einheiten.filter((u) => u.seite !== "spieler").length, 0, name + ": keine Gegner");
  }
});
test("Startvorräte: wenig, normal, viel", () => {
  const def = alle[0].def, l = (vorrat) => karteVorbereiten(def, { platz: 0, vorrat }).start.lager;
  gleich(l("normal"), def.start.lager); gleich(l("wenig").holz, Math.round(def.start.lager.holz * 0.5)); gleich(l("viel").holz, Math.round(def.start.lager.holz * 2.5)); gleich(l("Unsinn"), def.start.lager);
});
