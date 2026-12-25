import { test, gleich, wahr } from "./pruef.js";
import {
    meisterZiele,
    dorfKennung,
    meistern,
    anzahlGemeistert,
    gemeistertText,
    zielKurz
} from "../src/logik/meistern.js";
import { spracheFestlegen } from "../src/sprache.js";

console.log("Freies Spiel, Karte meistern (tests/meistern.test.js):");

// Hilfsfunktion für Testzustand
function testZustand({ aufstieg = null, besitz = {}, bebaut = {}, frei = null } = {}) {
    const z = {
        besitz,
        bebaut,
        frei
    };
    if (aufstieg) z.aufstieg = aufstieg;
    return z;
}

const karte = {
    id: "zwillingsufer",
    gebiete: [{ id: "g1" }, { id: "g2" }]
};

// 1. meisterZiele
test("meisterZiele: leerer Zustand", () => {
    const z = testZustand();
    const ziele = meisterZiele(z, karte);
    gleich(ziele.length, 2); // ohne Aufstieg
    wahr(ziele[0].id === "gebiete");
    wahr(ziele[0].ist === 0);
    wahr(ziele[0].erfuellt === false);
    wahr(ziele[1].id === "langhaus");
    wahr(ziele[1].ist === 0);
    wahr(ziele[1].erfuellt === false);
});

test("meisterZiele: mit Aufstieg", () => {
    const z = testZustand({
        aufstieg: { frei: ["f1", "f2"], ziel: [] },
        besitz: { g1: "spieler", g2: "spieler" },
        bebaut: { g1: [null, { typ: "langhaus", stufe: 3 }] }
    });
    const ziele = meisterZiele(z, karte);
    gleich(ziele.length, 3);
    wahr(ziele[0].erfuellt === true);
    wahr(ziele[1].erfuellt === true);
    // Abhängig von FELDER.length, hier nur Struktur prüfen
    wahr(ziele[2].id === "aufstieg");
});

test("meisterZiele: unbekannte Aufstieg-Felder", () => {
    const z = testZustand({
        aufstieg: { frei: ["unbekannt1", "unbekannt2"], ziel: [] },
        besitz: { g1: "spieler", g2: "spieler" },
        bebaut: { g1: [null, { typ: "langhaus", stufe: 3 }] }
    });
    const ziele = meisterZiele(z, karte);
    wahr(ziele[2].ist === 0); // keine gültigen Felder
    wahr(ziele[2].erfuellt === false);
});

// 2. dorfKennung
test("dorfKennung: erzeugt neue Kennung", () => {
    const z = testZustand();
    const kennung = dorfKennung(z, () => 0); // immer 'a'
    wahr(kennung === "aaaaaaaa");
    wahr(z.frei.dorf === "aaaaaaaa");
});

test("dorfKennung: nutzt bestehende Kennung", () => {
    const z = testZustand({ frei: { dorf: "bestehend" } });
    const kennung = dorfKennung(z, () => 0.5);
    wahr(kennung === "bestehend");
});

test("dorfKennung: leere Kennung wird ersetzt", () => {
    const z = testZustand({ frei: { dorf: "" } });
    const kennung = dorfKennung(z, () => 0);
    wahr(kennung === "aaaaaaaa");
});

// 3. meistern
test("meistern: Ziele nicht erfüllt", () => {
    const z = testZustand({ besitz: { g1: "spieler" } });
    const kamp = {};
    const ergebnis = meistern(z, karte, kamp);
    wahr(ergebnis.neu === false);
    wahr(z.frei?.gemeistert !== true);
});

test("meistern: erfolgreich gemeistert", () => {
    const z = testZustand({
        besitz: { g1: "spieler", g2: "spieler" },
        bebaut: { g1: [null, { typ: "langhaus", stufe: 3 }] }
    });
    const kamp = {};
    const ergebnis = meistern(z, karte, kamp, () => 0);
    wahr(ergebnis.neu === true);
    wahr(ergebnis.anzahl === 1);
    wahr(z.frei.gemeistert === true);
    wahr(kamp.gemeistert["zwillingsufer"].length === 1);
});

test("meistern: doppeltes Meistern (neu=false)", () => {
    const z = testZustand({
        besitz: { g1: "spieler", g2: "spieler" },
        bebaut: { g1: [null, { typ: "langhaus", stufe: 3 }] },
        frei: { dorf: "testdorf" }
    });
    const kamp = { gemeistert: { "zwillingsufer": ["testdorf"] } };
    const ergebnis = meistern(z, karte, kamp, () => 0);
    wahr(ergebnis.neu === false);
    wahr(ergebnis.anzahl === 1);
    wahr(z.frei.gemeistert === true);
});

test("meistern: Grenze 200", () => {
    const z = testZustand({
        besitz: { g1: "spieler", g2: "spieler" },
        bebaut: { g1: [null, { typ: "langhaus", stufe: 3 }] },
        frei: { dorf: "neudorf" }
    });
    const alte = Array.from({ length: 200 }, (_, i) => `alt${i}`);
    const kamp = { gemeistert: { "zwillingsufer": alte } };
    const ergebnis = meistern(z, karte, kamp, () => 0);
    wahr(ergebnis.neu === true);
    wahr(ergebnis.anzahl === 200); // max 200
    wahr(kamp.gemeistert["zwillingsufer"][0] === "alt1"); // älteste entfernt
    wahr(kamp.gemeistert["zwillingsufer"][199] === "neudorf");
});

// 4. anzahlGemeistert
test("anzahlGemeistert: kaputte Daten", () => {
    wahr(anzahlGemeistert(null, "id") === 0);
    wahr(anzahlGemeistert({}, "id") === 0);
    wahr(anzahlGemeistert({ gemeistert: null }, "id") === 0);
    wahr(anzahlGemeistert({ gemeistert: { id: "text" } }, "id") === 0);
    wahr(anzahlGemeistert({ gemeistert: { id: [1, 2, "a", "b"] } }, "id") === 2);
});

// 5. gemeistertText
test("gemeistertText: 0", () => {
    spracheFestlegen("de");
    wahr(gemeistertText(0) === "");
});

test("gemeistertText: deutsch", () => {
    spracheFestlegen("de");
    wahr(gemeistertText(3) === "3× gemeistert");
});

test("gemeistertText: englisch", () => {
    spracheFestlegen("en");
    wahr(gemeistertText(3) === "Mastered 3×");
    spracheFestlegen("de"); // zurücksetzen
});

// 6. zielKurz
test("zielKurz: nicht fertig", () => {
    const z = testZustand({ besitz: { g1: "spieler" } });
    const kurz = zielKurz(z, karte);
    wahr(kurz.erfuellt === 0);
    wahr(kurz.gesamt === 2);
    wahr(kurz.fertig === false);
});

test("zielKurz: fertig", () => {
    const z = testZustand({
        besitz: { g1: "spieler", g2: "spieler" },
        bebaut: { g1: [null, { typ: "langhaus", stufe: 3 }] }
    });
    const kurz = zielKurz(z, karte);
    wahr(kurz.erfuellt === 2);
    wahr(kurz.gesamt === 2);
    wahr(kurz.fertig === true);
});
