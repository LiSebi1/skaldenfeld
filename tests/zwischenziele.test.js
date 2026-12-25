import { test, gleich, wahr } from "./pruef.js";
import { wegZu, merken, gemerkt, merkSaeubern, zwischenziele, feld, rang, freischalten } from "../src/logik/aufstieg.js";
import { FELDER } from "../src/logik/aufstiegdaten.js";

console.log("Aufstieg, Zwischenziele (tests/zwischenziele.test.js):");

const karte = { gebiete: [{ id: "a", ressourcen: {}, bauplaetze: [{}] }] };
const z = { 
  siedler: 5, 
  armee: { einheiten: [] }, 
  besitz: { a: "spieler" }, 
  lager: { stein: 10 }, 
  bebaut: { a: [null] }, 
  aufstieg: { frei: [], ziel: [] } 
};

test("wegZu Struktur", () => {
  for (const f of FELDER) {
    const weg = wegZu(f.id, []);
    wahr(weg.length > 0, "Pfad nicht leer");
    gleich(weg[weg.length - 1], f.id, "Endet mit Ziel");
    wahr(new Set(weg).size === weg.length, "Keine Doppelten");
    
    const frei = [];
    for (const wid of weg) {
      const wf = feld(wid);
      wahr(wf.rang <= rang(frei), "Rang korrekt");
      for (const b of wf.braucht) {
        wahr(frei.includes(b), "Vorgänger frei");
      }
      frei.push(wid);
    }
  }
});

test("wegZu soeldner", () => {
  const weg = wegZu("soeldner", []);
  wahr(weg.includes("handel"), "handel enthalten");
  wahr(weg.includes("eisen"), "eisen enthalten");
  wahr(weg.includes("stollen"), "stollen enthalten");
  wahr(weg.includes("weite_felder"), "weite_felder enthalten");
  wahr(weg.includes("grosses_langhaus"), "grosses_langhaus enthalten");
  wahr(!weg.includes("turm"), "turm nicht enthalten");
});

test("wegZu mit freien", () => {
  const weg = wegZu("eisen", ["stollen"]);
  wahr(!weg.includes("stollen"), "stollen fehlt");
  wahr(weg.includes("eisen"), "eisen vorhanden");
});

test("merken Logik", () => {
  const zTest = { ...z, aufstieg: { frei: [], ziel: [], merk: [] } };
  gleich(merken(zTest, "ackerbau"), { ok: true, gemerkt: true }, "Merken");
  wahr(gemerkt(zTest, "ackerbau"), "Ist gemerkt");
  gleich(merken(zTest, "ackerbau"), { ok: true, gemerkt: false }, "Entfernen");
  wahr(!gemerkt(zTest, "ackerbau"), "Nicht mehr gemerkt");
  
  zTest.aufstieg.merk = ["eisen", "stahl", "bogen"];
  gleich(merken(zTest, "turm"), { ok: false, voll: true }, "Voll");
  gleich(merken(zTest, "unbekannt"), { ok: false, voll: false }, "Unbekannt");
  zTest.aufstieg.frei = ["turm"];
  gleich(merken(zTest, "turm"), { ok: false, voll: false }, "Frei");
  gleich(merken({ ...z, aufstieg: undefined }, "turm"), { ok: false, voll: false }, "Ohne Aufstieg");
});

test("merkSaeubern: Doppelte, Unbekannte, freie und kaputte Daten", () => {
  const zTest = { ...z, aufstieg: { frei: ["ackerbau"], ziel: [], merk: ["eisen", "eisen", "quatsch", null, "ackerbau", "stahl", "bogen", "turm"] } };
  merkSaeubern(zTest); gleich(zTest.aufstieg.merk, ["eisen", "stahl", "bogen"]);
  for (const kaputt of ["eisen", null, 5, {}]) { zTest.aufstieg.merk = kaputt; merkSaeubern(zTest); gleich(zTest.aufstieg.merk, []); }
  const ohne = { siedler: 5 }; merkSaeubern(ohne); gleich(ohne, { siedler: 5 });
});

test("zwischenziele: nächster Schritt, erst bereit, dann offen; erreichtes Ziel verschwindet", () => {
  const zTest = { ...z, aufstieg: { frei: [], ziel: [], merk: ["eisen", "ackerbau"] } };
  gleich(zwischenziele(zTest, karte), [{ id: "eisen", offen: wegZu("eisen", []).length, schritt: "ackerbau", bereit: false, ist: 5, soll: 8 }, { id: "ackerbau", offen: 1, schritt: "ackerbau", bereit: false, ist: 5, soll: 8 }]);
  zTest.lager = { stein: 50 }; gleich([zwischenziele(zTest, karte)[0].schritt, zwischenziele(zTest, karte)[0].bereit], ["steinbau", true], "bereit geht vor");
  zTest.siedler = 8; freischalten(zTest, karte, "ackerbau"); gleich(zTest.aufstieg.merk, ["eisen"]);
  gleich(zwischenziele({ siedler: 5 }, karte), []);
});
