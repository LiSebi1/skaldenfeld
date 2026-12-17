import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import {
  erzeugeKarte, pruefeKartenDef, BODEN, iso, kachelAus, isoRahmen, gebietBei, gebietNachId, bodenBei,
  bauplatzBei, startZustand, erkundet, sichtbarkeit, grenztAnEigenes, bauplaetzeFrei, gebietsRahmen,
} from "../src/logik/gebietskarte.js";
import {
  neueKamera, anpassen, zoomUm, verschiebe, schirmZuWelt, weltZuSchirm, zentriereAuf, detailStufe, naehe, fitZoom,
  kameraAufRahmen, START_MINDESTZOOM,
} from "../src/logik/zoomkamera.js";

import { praegungFuer } from "../src/darstellung/gebietskarte.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const DEF = lies("../src/daten/karten/espenhain_tal.json");
const THEMEN = lies("../src/daten/gebietsthemen.json");
const KARTE = erzeugeKarte(DEF, THEMEN);
const I = (k, x, y) => y * k.breite + x;

console.log("Gebietskarte (Heerfahrt, Etappe 1):");

test("Kartendaten Espenhain-Tal sind gültig", () => {
  gleich(pruefeKartenDef(DEF, THEMEN), []);
  gleich(KARTE.gebiete.length, 11);
});

test("Erzeugung ist deterministisch (gleiche Saat = gleiche Karte)", () => {
  const b = erzeugeKarte(DEF, THEMEN);
  wahr(Buffer.from(b.gebietVon.buffer).equals(Buffer.from(KARTE.gebietVon.buffer)), "Gebietszuordnung gleich");
  wahr(Buffer.from(b.boden).equals(Buffer.from(KARTE.boden)), "Boden gleich");
  gleich(b.deko, KARTE.deko);
  gleich(b.gebiete.map((g) => g.bauplaetze), KARTE.gebiete.map((g) => g.bauplaetze));
});

test("Andere Saat ergibt eine andere Karte", () => {
  const b = erzeugeKarte({ ...DEF, saat: 4711 }, THEMEN);
  wahr(!Buffer.from(b.gebietVon.buffer).equals(Buffer.from(KARTE.gebietVon.buffer)));
});

test("Jedes Gebiet ist EIN zusammenhängendes Stück und enthält sein Zentrum", () => {
  for (const g of KARTE.gebiete) {
    gleich(KARTE.gebietVon[I(KARTE, g.zentrum.x, g.zentrum.y)], g.index, g.id + " Zentrum");
    const seen = new Set([I(KARTE, g.zentrum.x, g.zentrum.y)]), st = [[g.zentrum.x, g.zentrum.y]];
    while (st.length) {
      const [x, y] = st.pop();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, j = I(KARTE, nx, ny);
        if (nx < 0 || ny < 0 || nx >= KARTE.breite || ny >= KARTE.hoehe || seen.has(j) || KARTE.gebietVon[j] !== g.index) continue;
        seen.add(j); st.push([nx, ny]);
      }
    }
    gleich(seen.size, g.kachelAnzahl, g.id + " zusammenhängend");
  }
});

test("Gebiete haben eine sinnvolle Größe (mind. 40 Kacheln) und Meer am Kartenrand", () => {
  for (const g of KARTE.gebiete) wahr(g.kachelAnzahl >= 40, g.id + " hat nur " + g.kachelAnzahl);
  for (let x = 0; x < KARTE.breite; x++) { gleich(KARTE.gebietVon[I(KARTE, x, 0)], -1); gleich(KARTE.gebietVon[I(KARTE, x, KARTE.hoehe - 1)], -1); }
  for (let y = 0; y < KARTE.hoehe; y++) { gleich(KARTE.gebietVon[I(KARTE, 0, y)], -1); gleich(KARTE.gebietVon[I(KARTE, KARTE.breite - 1, y)], -1); }
  for (let i = 0; i < KARTE.gebietVon.length; i++) if (KARTE.gebietVon[i] < 0) gleich(BODEN[KARTE.boden[i]], "wasser");
});

test("Nachbarschaften sind gegenseitig und passen zu den Grenzkanten", () => {
  for (const g of KARTE.gebiete) {
    wahr(g.nachbarn.length >= 1, g.id + " ohne Nachbarn");
    for (const nb of g.nachbarn) wahr(gebietNachId(KARTE, nb).nachbarn.includes(g.id), g.id + "<->" + nb);
  }
  for (const k of KARTE.grenzen) {
    const [bx, by] = k.seite === "o" ? [k.x + 1, k.y] : [k.x, k.y + 1];
    gleich(KARTE.gebietVon[I(KARTE, k.x, k.y)], k.a); gleich(KARTE.gebietVon[I(KARTE, bx, by)], k.b);
    wahr(KARTE.gebiete[k.a].nachbarn.includes(KARTE.gebiete[k.b].id));
  }
  // Startgebiet liegt in der Mitte und hat mehrere Nachbarn
  wahr(gebietNachId(KARTE, "espenwald").nachbarn.length >= 4);
});

test("Alle Gebiete sind über Nachbarschaften erreichbar (keine Insel)", () => {
  const ziel = new Set(["espenwald"]), st = ["espenwald"];
  while (st.length) for (const nb of gebietNachId(KARTE, st.pop()).nachbarn) if (!ziel.has(nb)) { ziel.add(nb); st.push(nb); }
  gleich(ziel.size, KARTE.gebiete.length);
});

test("Bauplätze: richtige Anzahl, im eigenen Gebiet, nicht am Rand, bebaubar, ohne Deko, mit Abstand", () => {
  const dekoAuf = new Set(KARTE.deko.map((d) => d.x + "," + d.y));
  for (const g of KARTE.gebiete) {
    gleich(g.bauplaetze.length, g.bauplatzZahl, g.id + " Anzahl");
    g.bauplaetze.forEach((p, i) => {
      gleich(p.nr, i);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) gleich(KARTE.gebietVon[I(KARTE, p.x + dx, p.y + dy)], g.index, g.id + " Platz " + i + " am Rand");
      wahr(THEMEN.boeden[bodenBei(KARTE, p.x, p.y)].bebaubar, g.id + " Platz " + i + " nicht bebaubar");
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) wahr(!dekoAuf.has((p.x + dx) + "," + (p.y + dy)), g.id + " Deko in der Lichtung um Platz " + i);
    });
    for (let i = 0; i < g.bauplaetze.length; i++) for (let j = i + 1; j < g.bauplaetze.length; j++) {
      const a = g.bauplaetze[i], b = g.bauplaetze[j];
      wahr(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) >= 2, g.id + " Plätze zu eng");
    }
  }
});

test("Deko nur auf passendem Boden innerhalb von Gebieten", () => {
  wahr(KARTE.deko.length > 100, "zu wenig Deko: " + KARTE.deko.length);
  for (const d of KARTE.deko) {
    wahr(gebietBei(KARTE, d.x, d.y), "Deko im Meer");
    wahr(!["wasser", "glut"].includes(bodenBei(KARTE, d.x, d.y)) || d.art === "felsen", d.art + " auf " + bodenBei(KARTE, d.x, d.y));
  }
  wahr(KARTE.deko.some((d) => d.art === "erz" && d.erz === "kupfer"), "Kupfer-Erz am Kupferhang");
});

test("Abfragen: gebietBei/bauplatzBei mit Kommazahlen, außerhalb = null", () => {
  const g = gebietNachId(KARTE, "grauer_bruch"), p = g.bauplaetze[0];
  gleich(gebietBei(KARTE, p.x + 0.7, p.y + 0.2).id, "grauer_bruch");
  gleich(bauplatzBei(KARTE, p.x + 0.5, p.y + 0.5).platz.nr, 0);
  gleich(bauplatzBei(KARTE, g.mitte.x + 0.5, g.mitte.y + 0.5 + 40), null);
  gleich(gebietBei(KARTE, -1, 5), null); gleich(gebietBei(KARTE, 0, 0), null); gleich(bodenBei(KARTE, 999, 2), null);
});

test("Iso-Projektion: kachelAus ist die Umkehrung von iso, Rahmen umfasst alle Ecken", () => {
  for (const [x, y] of [[0, 0], [3.5, 7.25], [47, 35]]) {
    const [px, py] = iso(x, y), k = kachelAus(px, py);
    wahr(Math.abs(k.x - x) < 1e-9 && Math.abs(k.y - y) < 1e-9, x + "," + y);
  }
  const r = isoRahmen(KARTE);
  for (const [x, y] of [[0, 0], [KARTE.breite, 0], [0, KARTE.hoehe], [KARTE.breite, KARTE.hoehe]]) {
    const [px, py] = iso(x, y);
    wahr(px >= r.x0 && px <= r.x1 && py >= r.y0 && py <= r.y1, "Ecke " + x + "," + y);
  }
});

test("Zustand: Start-Besitz aus den Daten, Bauplätze leer, Erkundung = eigene + Nachbarn", () => {
  const z = startZustand(KARTE);
  gleich(z.besitz.espenwald, "spieler"); gleich(z.besitz.rabenfels, "gegner"); gleich(z.besitz.glutspalte, "gesperrt");
  gleich(bauplaetzeFrei(z, "espenwald"), 5);
  const e = erkundet(KARTE, z);
  gleich([...e].sort(), ["espenwald", ...gebietNachId(KARTE, "espenwald").nachbarn].sort());
  gleich(sichtbarkeit(KARTE, z, "espenwald"), "eigen");
  gleich(sichtbarkeit(KARTE, z, "grauer_bruch"), "erkundet");
  gleich(sichtbarkeit(KARTE, z, "eisgrat"), "nebel");
  wahr(grenztAnEigenes(KARTE, z, "grauer_bruch")); wahr(!grenztAnEigenes(KARTE, z, "espenwald")); wahr(!grenztAnEigenes(KARTE, z, "eisgrat"));
  // Zustand ist reines JSON (serialisierbar)
  gleich(JSON.parse(JSON.stringify(z)), z);
  // nach einer (gedachten) Eroberung wächst das erkundete Gebiet
  const z2 = { ...z, besitz: { ...z.besitz, kupferhang: "spieler" } };
  gleich(sichtbarkeit(KARTE, z2, "eisgrat"), "erkundet");
});

test("Fehlerhafte Kartendaten werden klar gemeldet", () => {
  const f = pruefeKartenDef({ ...DEF, gebiete: [{ ...DEF.gebiete[0], thema: "gibtsnicht", zentrum: [0, 0] }, { ...DEF.gebiete[0] }] }, THEMEN);
  wahr(f.some((t) => t.includes("unbekanntes Thema")));
  wahr(f.some((t) => t.includes("zentrum")));
  wahr(f.some((t) => t.includes("doppelte")));
  wahr(pruefeKartenDef({ ...DEF, gebiete: DEF.gebiete.map((g) => ({ ...g, besitz: "neutral" })) }, THEMEN).some((t) => t.includes("Startgebiet")));
  let geworfen = false;
  try { erzeugeKarte({ ...DEF, breite: 3 }, THEMEN); } catch (e) { geworfen = /breite/.test(e.message); }
  wahr(geworfen, "erzeugeKarte wirft bei kaputten Daten");
});

test("Erzeugung ist schnell genug für schwache Geräte (< 150 ms hier)", () => {
  // eigene Uhr (unabhängig von globalThis.performance)
  const t0 = process.hrtime.bigint(); erzeugeKarte(DEF, THEMEN); const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  wahr(ms < 150, "dauerte " + ms.toFixed(1) + " ms");
  console.log("      (Karte erzeugt in " + ms.toFixed(1) + " ms)");
});

console.log("Zoom-Kamera:");
const R = isoRahmen(KARTE);
const GERAETE = [[390, 844], [844, 390], [820, 1180], [1180, 820], [1366, 768], [1920, 1080], [2560, 1440]];

test("Übersicht zeigt die ganze Karte auf allen Gerätegrößen", () => {
  for (const [vw, vh] of GERAETE) {
    const k = neueKamera(vw, vh, R);
    const a = weltZuSchirm(k, vw, vh, R.x0, R.y0), b = weltZuSchirm(k, vw, vh, R.x1, R.y1);
    wahr(a.x >= -0.5 && a.y >= -0.5 && b.x <= vw + 0.5 && b.y <= vh + 0.5, vw + "x" + vh);
    gleich(detailStufe(k), "fern", vw + "x" + vh);
    wahr(k.max >= k.fit * 2 && k.min < k.fit);
  }
});

test("Zoom um einen Punkt hält den Weltpunkt unter dem Finger fest", () => {
  const vw = 1366, vh = 768; let k = neueKamera(vw, vh, R);
  const sx = 900, sy = 300, vor = schirmZuWelt(k, vw, vh, sx, sy);
  k = zoomUm(k, 2, sx, sy, vw, vh, R);
  const nach = schirmZuWelt(k, vw, vh, sx, sy);
  wahr(Math.abs(vor.x - nach.x) < 1e-6 && Math.abs(vor.y - nach.y) < 1e-6, JSON.stringify([vor, nach]));
  gleich(detailStufe(k), "nah");
  wahr(naehe(k) > 0.9);
});

test("Zoom bleibt in den Grenzen, Verschieben stoppt am Kartenrand", () => {
  const vw = 390, vh = 844; let k = neueKamera(vw, vh, R);
  for (let i = 0; i < 40; i++) k = zoomUm(k, 1.5, 100, 100, vw, vh, R);
  gleich(k.zoom, k.max);
  for (let i = 0; i < 40; i++) k = zoomUm(k, 0.5, 100, 100, vw, vh, R);
  gleich(k.zoom, k.min);
  k = zentriereAuf(k, 0, 0, vw, vh, R, k.max);
  const k2 = verschiebe(k, 1e6, 1e6, vw, vh, R);   // weit nach links oben ziehen
  const ecke = weltZuSchirm(k2, vw, vh, R.x0, R.y0);
  wahr(Math.abs(ecke.x) < 1e-6 && Math.abs(ecke.y) < 1e-6, "linke obere Kartenecke sitzt am Bildschirmrand: " + JSON.stringify(ecke));
});

test("Drehen/Größenänderung behält das Zoom-Verhältnis", () => {
  let k = neueKamera(390, 844, R);
  k = zoomUm(k, 2.5, 195, 422, 390, 844, R);
  const rel = k.zoom / k.fit;
  const k2 = anpassen(k, 844, 390, R);
  wahr(Math.abs(k2.zoom / k2.fit - rel) < 1e-9);
  gleich(k2.fit, fitZoom(844, 390, R));
});

test("Startansicht (wie Northgard): eigenes Gebiet + Nachbarn, auf Handys nicht winzig", () => {
  const z = startZustand(KARTE);
  const box = gebietsRahmen(KARTE, [...erkundet(KARTE, z)]);
  wahr(box && box.x0 >= R.x0 && box.x1 <= R.x1 && box.y0 >= R.y0 && box.y1 <= R.y1, "Rahmen innerhalb der Karte");
  wahr(box.x1 - box.x0 < R.x1 - R.x0, "Ausschnitt kleiner als die ganze Karte");
  // alle Kacheln des Startgebiets liegen im Rahmen
  const g = gebietNachId(KARTE, "espenwald");
  for (let y = 0; y < KARTE.hoehe; y++) for (let x = 0; x < KARTE.breite; x++) if (KARTE.gebietVon[I(KARTE, x, y)] === g.index) {
    const [px, py] = iso(x + 0.5, y + 0.5);
    wahr(px > box.x0 && px < box.x1 && py > box.y0 && py < box.y1, "Kachel " + x + "," + y);
  }
  gleich(gebietsRahmen(KARTE, ["gibtsnicht"]), null);
  for (const [vw, vh] of GERAETE) {
    const k = kameraAufRahmen(neueKamera(vw, vh, R), box, vw, vh, R);
    wahr(k.zoom >= START_MINDESTZOOM - 1e-9 && k.zoom >= k.fit, vw + "x" + vh + " Zoom " + k.zoom);
    gleich(detailStufe(k), "fern", vw + "x" + vh + " startet in der Übersicht (mit Namen)");
    wahr(naehe(k) < 0.05, vw + "x" + vh + " Namen voll sichtbar, naehe=" + naehe(k));
    // Mitte des Startgebiets ist auf dem Bildschirm
    const [mx, my] = iso(g.mitte.x + 0.5, g.mitte.y + 0.5), s = weltZuSchirm(k, vw, vh, mx, my);
    wahr(s.x > 0 && s.x < vw && s.y > 0 && s.y < vh, vw + "x" + vh + " Startgebiet sichtbar");
  }
  gleich(kameraAufRahmen(neueKamera(800, 600, R), null, 800, 600, R).zoom, neueKamera(800, 600, R).zoom);
});

test("Handy hoch: „nah“ erst bei lesbarer Kachelgröße, nicht schon knapp über der Übersicht", () => {
  const k = neueKamera(390, 844, R);
  gleich(detailStufe({ ...k, zoom: 0.6 }), "fern");
  gleich(detailStufe({ ...k, zoom: 1.1 }), "nah");
});

test("Prägung: Rabenland mit Frost-Pakt = rabenfrost, ohne Pakt = raben, Frostland = frost, eigenes Land = null", () => {
  const g = { id: "a" };
  const z = (be, pakt, extra = {}) => ({ besitz: { a: be }, ki: { bebaut: {}, frost: { cfg: { pakt_raben: pakt }, land: [] }, ...extra } });
  gleich(praegungFuer(z("gegner", true), g), "rabenfrost");
  gleich(praegungFuer(z("gegner", false), g), "raben");
  gleich(praegungFuer(z("gegner", undefined), g), "raben");
  gleich(praegungFuer(z("spieler", true), g), null);
  gleich(praegungFuer(z("neutral", true), g), null);
  gleich(praegungFuer(z("gesperrt", true), g), null);
  gleich(praegungFuer(z("neutral", true, { frost: { cfg: { pakt_raben: true }, land: ["a"] } }), g), "frost");
  gleich(praegungFuer(z("gegner", true, { frost: { cfg: { pakt_raben: true }, land: ["a"] } }), g), "frost");
  gleich(praegungFuer(z("neutral", true, { bebaut: { a: [{ typ: "eishoehle", clan: "frost" }] } }), g), "frost");
  gleich(praegungFuer(z("neutral", true, { bebaut: { a: [{ typ: "langhaus", clan: "raben" }] } }), g), "rabenfrost");
  gleich(praegungFuer(z("neutral", false, { bebaut: { a: [{ typ: "langhaus", clan: "raben" }] } }), g), "raben");
  gleich(praegungFuer({ besitz: { a: "gegner" } }, g), "raben");   // Heerfahrt 1: ganz ohne KI-Zustand
});
