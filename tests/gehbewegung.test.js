// Gehbewegung nach zurückgelegtem Weg (src/darstellung/gehbewegung.js) und ihr Einbau in Karte und Filmszenen
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { Gehbewegung, GANG_MS, GANG_WEG, GANG_MAX, DREH_MS } from "../src/darstellung/gehbewegung.js";

console.log("Gehbewegung (tests/gehbewegung.test.js):");
test("langsames Gehen", () => {
  const g = new Gehbewegung();
  const id = 1;
  let t0 = 0;
  let x = 0;
  let y = 0;
  
  // Initialisierung
  g.schritt(id, x, y, "rechts", true, 0, 1);
  t0 = g.schritt(id, x, y, "rechts", true, 0, 1).t;

  // 16ms Schritte über 1s (60 Schritte)
  for (let i = 1; i <= 60; i++) {
    const jetzt = i * 16;
    // 2 Bildpunkte pro Sekunde -> in 16ms: 2 * 0.016 = 0.032 px
    x += 0.032;
    g.schritt(id, x, y, "rechts", true, jetzt, 1);
  }
  
  const t1 = g.schritt(id, x, y, "rechts", true, 960, 1).t;
  const delta = t1 - t0;
  wahr(delta < 100, `Delta ${delta} sollte < 100 sein`);
});

test("normales Gehen", () => {
  const g = new Gehbewegung();
  const id = 2;
  let t0 = 0;
  let x = 0;
  let y = 0;
  
  g.schritt(id, x, y, "rechts", true, 0, 1);
  t0 = g.schritt(id, x, y, "rechts", true, 0, 1).t;

  // 27 Bildpunkte pro Sekunde
  // In 16ms: 27 * 0.016 = 0.432 px
  for (let i = 1; i <= 60; i++) {
    const jetzt = i * 16;
    x += 0.432;
    g.schritt(id, x, y, "rechts", true, jetzt, 1);
  }
  
  const t1 = g.schritt(id, x, y, "rechts", true, 960, 1).t;
  const delta = t1 - t0;
  // Erwartet: 27px / 22px * 817ms = ~1000ms
  wahr(Math.abs(delta - 1000) < 60, `Delta ${delta} sollte ~1000 sein`);
});

test("sehr schnelles Gehen", () => {
  const g = new Gehbewegung();
  const id = 3;
  let t0 = 0;
  let x = 0;
  let y = 0;
  
  g.schritt(id, x, y, "rechts", true, 0, 1);
  t0 = g.schritt(id, x, y, "rechts", true, 0, 1).t;

  // 200 Bildpunkte pro Sekunde
  // In 16ms: 200 * 0.016 = 3.2 px
  for (let i = 1; i <= 60; i++) {
    const jetzt = i * 16;
    x += 3.2;
    g.schritt(id, x, y, "rechts", true, jetzt, 1);
  }
  
  const t1 = g.schritt(id, x, y, "rechts", true, 960, 1).t;
  const delta = t1 - t0;
  wahr(delta <= 1000 * GANG_MAX + 1, `Delta ${delta} sollte <= ${1000 * GANG_MAX + 1} sein`);
});

test("Stehen", () => {
  const g = new Gehbewegung();
  const id = 4;
  
  g.schritt(id, 0, 0, "rechts", false, 0, 1);
  const t0 = g.schritt(id, 0, 0, "rechts", false, 0, 1).t;

  // 100ms warten
  const t1 = g.schritt(id, 0, 0, "rechts", false, 100, 1).t;
  
  gleich(t1 - t0, 100, "t sollte um 100ms zugenommen haben");
});

test("fast senkrechtes Gehen", () => {
  const g = new Gehbewegung();
  const id = 5;
  
  // Start
  g.schritt(id, 0, 0, "rechts", true, 0, 1);
  let blick = "rechts";
  
  // Bewege sich fast senkrecht (y ändert sich stark, x kaum)
  // x: 0.1px pro Schritt, y: 10px pro Schritt
  // DREH_ANTEIL = 0.3. |dx| < 0.3 * d
  for (let i = 1; i <= 10; i++) {
    const jetzt = i * 16;
    const x = 0.1 * i;
    const y = 10 * i;
    // Blick wechselt bei jedem Bild
    blick = (i % 2 === 0) ? "links" : "rechts";
    const res = g.schritt(id, x, y, blick, true, jetzt, 1);
    // Der gezeigte Blick sollte sich nie ändern, da die Bedingung für Umdrehen nie erfüllt ist
    // (oder zu langsam)
    // Da wir hier nur prüfen, dass er sich *nie* ändert, merken wir uns den ersten gezeigten Blick
    if (i === 1) {
      wahr(res.blick === "rechts", "Erster Blick sollte rechts sein");
    } else {
      wahr(res.blick === "rechts", `Blick sollte bei Schritt ${i} rechts bleiben, ist ${res.blick}`);
    }
  }
});

test("echte Richtungsumkehr", () => {
  const g = new Gehbewegung();
  const id = 6;
  
  // Start nach rechts
  g.schritt(id, 0, 0, "rechts", true, 0, 1);
  
  
  
  
  // Schritt 1-5: Nach rechts bewegen, Blick "rechts" -> "links" gewünscht (passt nicht)
  let x = 0, y = 0;
  let blickGezeigt = "rechts";
  
  for (let i = 1; i <= 5; i++) {
    const jetzt = i * 16;
    x += 5; // 5px nach rechts
    const res = g.schritt(id, x, y, "links", true, jetzt, 1);
    blickGezeigt = res.blick;
    wahr(blickGezeigt === "rechts", `Schritt ${i}: Blick sollte noch rechts sein`);
  }
  
  // Jetzt bewegen wir uns nach links
  let startZeit = 80; // Zeit nach 5 Schritten (5*16)
  let umgekehrt = false;
  let zeitBeiUmkehr = 0;
  
  for (let i = 6; i <= 20; i++) {
    const jetzt = i * 16;
    x -= 5; // 5px nach links
    const res = g.schritt(id, x, y, "links", true, jetzt, 1);
    
    if (res.blick === "links" && !umgekehrt) {
      umgekehrt = true;
      zeitBeiUmkehr = jetzt;
    }
  }
  
  wahr(umgekehrt, "Blick sollte irgendwann wechseln");
  
  
  
  
  
  // Prüfen wir die Zeitdifferenz ab dem ersten passenden Schritt.
  const zeitErsterPassender = 6 * 16; // 96ms
  const dauer = zeitBeiUmkehr - zeitErsterPassender;
  wahr(dauer >= DREH_MS - 16, `Dauer ${dauer} sollte >= ${DREH_MS - 16} sein`); // Toleranz für dt-Schritte
  wahr(dauer <= 250, `Dauer ${dauer} sollte <= 250 sein`);
});

test("Zeitsprung", () => {
  const g = new Gehbewegung();
  const id = 7;
  
  g.schritt(id, 0, 0, "rechts", true, 0, 1);
  const t0 = g.schritt(id, 0, 0, "rechts", true, 0, 1).t;

  // 5s Sprung
  const t1 = g.schritt(id, 0, 0, "rechts", true, 5000, 1).t;
  
  gleich(t1, t0, "t sollte nicht gesprungen sein");
});

test("LRU-Aufräumen", () => {
  const g = new Gehbewegung();
  
  // 1000 verschiedene ids
  for (let i = 0; i < 1000; i++) {
    g.schritt(i, 0, 0, "rechts", true, i * 16, 1);
  }
  
  wahr(g.zu.size <= 600, `Größe ${g.zu.size} sollte <= 600 sein`);
});

test("nach einer langen Pause geht es normal weiter (Beine bleiben nicht stehen)", () => {
  const g = new Gehbewegung();
  g.schritt(8, 0, 0, "rechts", true, 0);
  const t0 = g.schritt(8, 0, 0, "rechts", true, 5000).t;
  let r; for (let i = 1; i <= 60; i++) r = g.schritt(8, i * 0.432, 0, "rechts", true, 5000 + i * 16);
  wahr(r.t - t0 > 900, "Beinuhr steht: " + (r.t - t0));
});

test("Einbau: Spielkarte und Filmszenen benutzen die Gehbewegung für Schritt und Blick", () => {
  const gk = readFileSync(new URL("../src/darstellung/gebietskarte.js", import.meta.url), "utf8");
  gleich((gk.match(/this\._gehen\.schritt\(/g) || []).length, 2, "Einheiten und Filmfiguren");
  wahr(!/f\.flucht \? ta \* 1\.6/.test(gk), "Flucht läuft nicht mehr nach der Uhr");
});
