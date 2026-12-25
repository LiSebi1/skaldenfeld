import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import { 
  feld, fortschritt, rang, rangName, zustand, freiAus, 
  aufstiegStarten, aufstiegLaden, aufstiegTakt, freischalten, 
  bereiteFelder, fehlt, zielText, pruefen 
} from "../src/logik/aufstieg.js";
import { FELDER, START } from "../src/logik/aufstiegdaten.js";

console.log("Aufstieg, Regeln (tests/aufstieg.test.js):");

function erstelleZustand() {
  const karte = { 
    gebiete: [
      { id: "a", ressourcen: { holz: 100 }, bauplaetze: [{}, {}] }, 
      { id: "b", ressourcen: { kupfererz: 50 }, bauplaetze: [{}, { kai: true }] }
    ] 
  };
  const z = { 
    siedler: 5, 
    armee: { einheiten: [] }, 
    besitz: { a: "spieler", b: "neutral" }, 
    lager: {}, 
    bebaut: { a: [null, null], b: [null, null] } 
  };
  return { z, karte };
}

test("feld() findet Felder", () => {
  const f = feld("ackerbau");
  wahr(f && f.id === "ackerbau");
  wahr(feld("unbekannt") === null);
});

test("fortschritt() berechnet korrekt", () => {
  const { z, karte } = erstelleZustand();
  z.siedler = 10;
  z.armee.einheiten = [{ seite: "spieler", typ: "krieger" }];
  z.lager.stein = 50;
  z.besitz.b = "spieler";
  z.bebaut.a[0] = { typ: "mine", stufe: 1 };

  // Bewohner
  let p = fortschritt({ art: "bewohner", n: 8 }, z, karte);
  wahr(p.erfuellt);
  
  // Krieger
  p = fortschritt({ art: "krieger", n: 1 }, z, karte);
  wahr(p.erfuellt);
  
  // Gebiete
  p = fortschritt({ art: "gebiete", n: 2 }, z, karte);
  wahr(p.erfuellt);
  
  // Lager
  p = fortschritt({ art: "lager", ware: "stein", n: 40 }, z, karte);
  wahr(p.erfuellt);
  
  // Gebäude
  p = fortschritt({ art: "gebaeude", typ: "mine", stufe: 1, n: 1 }, z, karte);
  wahr(p.erfuellt);
  
  // Merkmal Erz
  p = fortschritt({ art: "merkmal", merkmal: "erz" }, z, karte);
  wahr(p.erfuellt);
  
  // Merkmal Hafen
  p = fortschritt({ art: "merkmal", merkmal: "hafen" }, z, karte);
  wahr(p.erfuellt);
  
  // Unbekannt
  p = fortschritt({ art: "falsch", n: 1 }, z, karte);
  wahr(!p.erfuellt);
});

test("Rangsperre und grosses_langhaus", () => {
  const { z, karte } = erstelleZustand();
  aufstiegStarten(z);
  z.siedler = 20;
  z.besitz.b = "spieler";
  z.lager.stein = 100;
  z.lager.kupfererz = 20;
  z.lager.bronze = 15;
  z.lager.eisenerz = 25;
  z.lager.eisen = 15;
  z.lager.silber = 100;
  z.lager.kohle = 20;
  z.lager.stahl = 15;
  z.bebaut.a[0] = { typ: "mine", stufe: 2 };
  z.bebaut.a[1] = { typ: "holzfaeller", stufe: 2 };
  z.bebaut.b[0] = { typ: "mine", stufe: 2 };
  z.bebaut.b[1] = { typ: "holzfaeller", stufe: 2 };
  
  // Rang 1
  wahr(zustand("bergbau", z, karte) === "gesperrt");
  gleich(zustand("grosses_langhaus", z, karte), "gesperrt", "Vorgänger fehlen");
  freischalten(z, karte, "ackerbau"); freischalten(z, karte, "steinbau");
  gleich(zustand("grosses_langhaus", z, karte), "bereit", "steht in Rang 1, führt zu Rang 2");
  
  // Freischalten grosses_langhaus
  let res = freischalten(z, karte, "grosses_langhaus");
  wahr(res.ok);
  wahr(res.neuerRang === 2);
  
  // Jetzt ist bergbau erreichbar
  gleich(zustand("bergbau", z, karte), "bereit");
});

test("Ziel bleibt erreicht", () => {
  const { z, karte } = erstelleZustand();
  aufstiegStarten(z);
  z.siedler = 20;
  z.besitz.b = "spieler";
  z.lager.stein = 100;
  
  // Ackerbau freischalten (braucht 8 Bewohner, hat 20)
  freischalten(z, karte, "ackerbau");
  // Steinbau freischalten (braucht 40 Stein, hat 100)
  freischalten(z, karte, "steinbau");
  
  // Großes Langhaus (braucht 12 Bewohner, hat 20)
  wahr(zustand("grosses_langhaus", z, karte) === "bereit");
  
  // Ware weg
  z.lager.stein = 0;
  
  // Zustand sollte immer noch "bereit" sein, weil in ziel? 
  // Nein, "bereit" heißt: Rang erreicht, alle braucht frei, UND (in ziel ODER Bedingung erfüllt).
  // Wenn Bedingung nicht mehr erfüllt ist, aber in ziel, ist es "bereit".
  // Aber aufstiegTakt muss es in ziel schreiben.
  aufstiegTakt(z, karte);
  wahr(z.aufstieg.ziel.includes("grosses_langhaus"));
  wahr(zustand("grosses_langhaus", z, karte) === "bereit");
});

test("aufstiegTakt meldet nur einmal", () => {
  const { z, karte } = erstelleZustand();
  aufstiegStarten(z);
  z.siedler = 20;
  z.besitz.b = "spieler";
  z.lager.stein = 100;
  
  let neu = aufstiegTakt(z, karte);
  wahr(neu.includes("ackerbau"));
  wahr(neu.includes("steinbau"));
  
  neu = aufstiegTakt(z, karte);
  wahr(!neu.includes("ackerbau"));
  wahr(!neu.includes("steinbau"));
});

test("freischalten nur wenn bereit", () => {
  const { z, karte } = erstelleZustand();
  aufstiegStarten(z);
  z.siedler = 5; // Zu wenig für Ackerbau (8)
  
  let res = freischalten(z, karte, "ackerbau");
  wahr(!res.ok);
  wahr(!z.aufstieg.frei.includes("ackerbau"));
  
  z.siedler = 10;
  res = freischalten(z, karte, "ackerbau");
  wahr(res.ok);
  wahr(z.aufstieg.frei.includes("ackerbau"));
});

test("aufstiegLaden mit kaputten Daten", () => {
  const { z, karte } = erstelleZustand();
  z.aufstieg = { 
    frei: ["ackerbau", "unbekannt", "ackerbau"], 
    ziel: ["steinbau", "unbekannt"] 
  };
  aufstiegLaden(z, karte);
  gleich(z.aufstieg.frei, ["ackerbau"]);
  gleich(z.aufstieg.ziel, ["steinbau"]);
  wahr(z.freigeschaltet.getreidefarm === 1);
});

test("ohne z.aufstieg passiert nichts", () => {
  const { z, karte } = erstelleZustand();
  aufstiegStarten(z);
  z.aufstieg = undefined;
  
  wahr(zustand("ackerbau", z, karte) === "gesperrt");
  gleich(aufstiegTakt(z, karte), []);
  wahr(!freischalten(z, karte, "ackerbau").ok);
});

test("ganzer Baum freischalten", () => {
  const { z, karte } = erstelleZustand();
  aufstiegStarten(z);
  
  // Reicher Zustand
  z.siedler = 100;
  z.besitz = { a: "spieler", b: "spieler", c: "spieler", d: "spieler", e: "spieler", f: "spieler" };
  z.lager = { stein: 200, kupfererz: 50, bronze: 50, eisenerz: 50, eisen: 50, silber: 100, kohle: 50, stahl: 50 };
  z.bebaut = { 
    a: [{ typ: "mine", stufe: 2 }, { typ: "holzfaeller", stufe: 2 }],
    b: [{ typ: "mine", stufe: 2 }, { typ: "holzfaeller", stufe: 2 }],
    c: [{ typ: "mine", stufe: 2 }, { typ: "holzfaeller", stufe: 2 }],
    d: [{ typ: "mine", stufe: 2 }, { typ: "holzfaeller", stufe: 2 }],
    e: [{ typ: "mine", stufe: 2 }, { typ: "holzfaeller", stufe: 2 }],
    f: [{ typ: "mine", stufe: 2 }, { typ: "holzfaeller", stufe: 2 }]
  };
  z.armee.einheiten = Array(15).fill({ seite: "spieler", typ: "krieger" });
  
  freischalten(z, karte, "ackerbau");
  gleich([zustand("ackerbau", z, karte), freischalten(z, karte, "ackerbau").ok], ["frei", false], "jedes Feld nur einmal");
  let iterationen = 0;
  const maxIterationen = 100;
  
  while (iterationen < maxIterationen) {
    const bereit = bereiteFelder(z, karte);
    if (bereit.length === 0) break;
    
    let gefortschritten = false;
    for (const id of bereit) {
      const res = freischalten(z, karte, id);
      if (res.ok) {
        gefortschritten = true;
        break;
      }
    }
    
    if (!gefortschritten) break;
    iterationen++;
  }
  
  const erwarteteFreigeschaltet = { 
    langhaus:3, haus:3, holzfaeller:3, jaeger:2, hof:3, fischer:2, getreidefarm:3, 
    steinmetz:3, mine:2, schmelze:3, schmiede:3, koehlerei:3, handelsposten:3, 
    lager:3, kriegerhalle:3, speertraeger:1, berserker:1, wachturm:2 
  };
  
  gleich([z.aufstieg.frei.length, new Set(z.aufstieg.frei).size], [FELDER.length, FELDER.length]);
  for (const [typ, stufe] of Object.entries(erwarteteFreigeschaltet)) {
    wahr(z.freigeschaltet[typ] === stufe, `Fehler bei ${typ}: ${z.freigeschaltet[typ]} statt ${stufe}`);
  }
});

test("rangName(5)", () => {
  spracheFestlegen("de");
  gleich(rangName(5), "Stadt 2");
  spracheFestlegen("en");
  gleich(rangName(5), "Town 2");
  spracheFestlegen("de");
});

test("pruefen() findet Fehler", () => {
  const fehler = pruefen(FELDER, START);
  gleich(fehler, []);
  
  const kaputt = [
    { id: "a", rang: 1, braucht: [], gibt: { x: 1 }, bedingung: { art: "bewohner", n: 1 }, ort: [1,1] },
    { id: "a", rang: 1, braucht: [], gibt: { x: 1 }, bedingung: { art: "bewohner", n: 1 }, ort: [1,1] }
  ];
  const f2 = pruefen(kaputt, {});
  wahr(f2.length > 0);
});

test("zielText deutsch und englisch", () => {
  let warenName = () => "Stein";
  
  spracheFestlegen("de");
  gleich(zielText({ art: "bewohner", n: 12 }, warenName), "12 Bewohner haben");
  gleich(zielText({ art: "lager", ware: "stein", n: 10 }, warenName), "10 Stein im Lager haben");
  gleich(zielText({ art: "merkmal", merkmal: "erz" }, warenName), "Ein Gebiet mit Erz besitzen");
  gleich(zielText({ art: "gebaeude", typ: "mine", stufe: 2, n: 2 }, warenName), "2 Minen auf Stufe 2 haben");
  
  spracheFestlegen("en"); warenName = () => "Stone";
  gleich(zielText({ art: "bewohner", n: 12 }, warenName), "Have 12 people");
  gleich(zielText({ art: "lager", ware: "stein", n: 10 }, warenName), "Have 10 Stone in store");
  gleich(zielText({ art: "merkmal", merkmal: "erz" }, warenName), "Own a territory with ore");
  gleich(zielText({ art: "gebaeude", typ: "mine", stufe: 2, n: 2 }, warenName), "Have 2 Mines at level 2");
  
  spracheFestlegen("de");
});
