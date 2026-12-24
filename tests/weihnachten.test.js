// Julzeit: Weihnachtsschmuck nur vom 20.12. bis 6.1., abschaltbar
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { julZeit, julAn, julMuetzeFuer, LANGHAUS_MASSE, JUL_BAUM, JUL_BOCK, julHallenRand, julDekoOrte, julLaternen } from "../src/logik/weihnachten.js";

console.log("Julzeit");

const tag = (j, m, t) => new Date(j, m - 1, t, 12);
test("Zeitraum 20.12. bis 6.1. (Grenzen eingeschlossen)", () => {
  gleich(julZeit(tag(2026, 12, 19)), false, "19.12.");
  gleich(julZeit(tag(2026, 12, 20)), true, "20.12.");
  gleich(julZeit(tag(2026, 12, 24)), true, "24.12.");
  gleich(julZeit(tag(2026, 12, 31)), true, "31.12.");
  gleich(julZeit(tag(2027, 1, 1)), true, "1.1.");
  gleich(julZeit(tag(2027, 1, 6)), true, "6.1.");
  gleich(julZeit(tag(2027, 1, 7)), false, "7.1.");
  gleich(julZeit(tag(2027, 7, 15)), false, "Sommer");
});
test("Spieler-Schalter geht vor dem Datum", () => {
  gleich(julAn(tag(2026, 12, 24), "0"), false, "abgeschaltet");
  gleich(julAn(tag(2027, 7, 15), "1"), true, "erzwungen");
  gleich(julAn(tag(2026, 12, 24), null), true, "automatisch an");
  gleich(julAn(tag(2027, 3, 1), "x"), false, "unbekannter Wert = automatisch");
});

console.log("Schneefall");
import { flockenAnzahl, neueFlocke, flockeWeiter, FLOCKEN_MIN, FLOCKEN_MAX } from "../src/logik/schneefall.js";

test("Flockenzahl wächst mit der Fläche, mit Unter- und Obergrenze", () => {
  gleich(flockenAnzahl(0, 0), FLOCKEN_MIN, "leer = Untergrenze");
  gleich(flockenAnzahl(NaN, 800), FLOCKEN_MIN, "ungültig = Untergrenze");
  gleich(flockenAnzahl(100, 100), FLOCKEN_MIN, "winzig");
  gleich(flockenAnzahl(8000, 6000), FLOCKEN_MAX, "riesig = Obergrenze");
  const handy = flockenAnzahl(390, 844), desktop = flockenAnzahl(1280, 800), gross = flockenAnzahl(2560, 1440);
  gleich(handy >= FLOCKEN_MIN && handy < desktop, true, "Handy weniger als Desktop");
  gleich(desktop <= gross && gross <= FLOCKEN_MAX, true, "größer = nicht weniger, nie über MAX");
});
test("Flocken: feste Werte aus dem Zufall, in sinnvollen Grenzen", () => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 200; i++) {
    const f = neueFlocke(r);
    gleich(f.x >= 0 && f.x <= 1 && f.y >= 0 && f.y <= 1, true, "Start in der Fläche");
    gleich(f.radius >= 1.3 && f.radius <= 4, true, "Größe 1,3..4 px");
    gleich(f.deckkraft > 0.3 && f.deckkraft < 0.9, true, "halbtransparent");
    gleich(f.fall > 0, true, "fällt nach unten");
  }
});
test("Flocken fallen, wehen seitlich und laufen am Rand um", () => {
  const f = { x: 0.5, y: 0.5, radius: 2, fall: 30, wehen: 10, phase: 0, deckkraft: 0.5 };
  flockeWeiter(f, 1, 400, 600, 0);
  gleich(f.y > 0.5, true, "y wächst (fällt)");
  gleich(f.x !== 0.5, true, "x ändert sich (Wehen)");
  const u = { x: 0.5, y: 1.01, radius: 2, fall: 60, wehen: 0, phase: 0, deckkraft: 0.5 };
  flockeWeiter(u, 1, 400, 600, 0);
  gleich(u.y < 0.2, true, "unten raus = oben wieder rein");
  const r = { x: 1.03, y: 0.5, radius: 2, fall: 0, wehen: 0, phase: 0, deckkraft: 0.5 };
  flockeWeiter(r, 1, 400, 600, 0);
  gleich(r.x < 0.1, true, "rechts raus = links wieder rein");
});

console.log("Julschmuck: Geometrie und Mützen");
test("Mütze nur für Jarl und friedliche Siedler (keine Krieger, Gegner, Händler)", () => {
  gleich(julMuetzeFuer("jarl"), true, "Jarl");
  gleich(julMuetzeFuer("siedler"), true, "Siedler");
  gleich(julMuetzeFuer("siedler", { clan: "raben" }), false, "Raben-Siedler");
  gleich(julMuetzeFuer("siedler", { clan: "haendler" }), false, "Händler");
  for (const a of ["krieger", "speertraeger", "berserker", "bogenschuetze", "gegner_jarl", "gegner_hrafnkel", "gegner_krieger", "frostkriecher", "eisriese"]) gleich(julMuetzeFuer(a), false, a);
});
test("Julbaum und Julbock stehen in jeder Ausbaustufe neben der Halle und verdecken sie nicht", () => {
  for (let s = 0; s < 3; s++) {
    const o = julDekoOrte(s), rand = julHallenRand(s);
    gleich(o.halle, LANGHAUS_MASSE[s], "Maße Stufe " + s);
    wahr(o.baum.x + JUL_BAUM.rechts < -rand, "Baum links neben der Halle, Stufe " + s);
    wahr(o.bock.x - JUL_BOCK.links > rand, "Bock rechts neben der Halle, Stufe " + s);
    wahr(-o.baum.x - rand < 12 && o.bock.x - rand < 12, "beide nah an der Halle, Stufe " + s);
  }
});
test("Laternen: höchstens drei, an der Vorderwand", () => {
  gleich(julLaternen(11, 4.6, 99).length, 3, "gedeckelt auf 3");
  gleich(julLaternen(11, 4.6, 0).length, 0, "keine");
  for (const l of julLaternen(11, 4.6, 3)) gleich(l.v > 4.6 && l.v < 5.5 && Math.abs(l.u) < 11, true, "an der Wand");
});
test("Julzeit: jeder Bewohner trägt die Mütze, auch die mit Eisenhelm (Meldung 24.12.)", () => {
  const q = readFileSync(new URL("../src/darstellung/figurengrafik.js", import.meta.url), "utf8");
  const muetze = q.indexOf('julMuetzeFuer("siedler"'), helm = q.indexOf("% 4 === 3) { // Eisenhelm");
  wahr(muetze > 0 && helm > 0 && muetze < helm, "Mütze wird vor dem Eisenhelm geprüft");
});
