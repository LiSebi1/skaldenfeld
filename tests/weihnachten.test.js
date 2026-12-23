// Julzeit: Weihnachtsschmuck nur vom 20.12. bis 6.1., abschaltbar
import { test, gleich } from "./pruef.js";
import { julZeit, julAn, julMuetzeFuer, LANGHAUS_MASSE, FELD_HALB, julDekoOrte, julImFeld, julLaternen } from "../src/logik/weihnachten.js";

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
test("Mütze nur für Jarl und friedliche Siedler (keine Krieger, Gegner, Händler, Helmträger)", () => {
  gleich(julMuetzeFuer("jarl"), true, "Jarl");
  gleich(julMuetzeFuer("siedler"), true, "Siedler");
  gleich(julMuetzeFuer("siedler", { clan: "raben" }), false, "Raben-Siedler");
  gleich(julMuetzeFuer("siedler", { clan: "haendler" }), false, "Händler");
  gleich(julMuetzeFuer("siedler", { helm: true }), false, "Siedler mit Eisenhelm");
  for (const a of ["krieger", "speertraeger", "berserker", "bogenschuetze", "gegner_jarl", "gegner_hrafnkel", "gegner_krieger", "frostkriecher", "eisriese"]) gleich(julMuetzeFuer(a), false, a);
});
test("Julbaum und Julbock stehen je Ausbaustufe innerhalb des eigenen Felds und nicht auf der Halle", () => {
  for (let s = 0; s < 3; s++) {
    const o = julDekoOrte(s);
    gleich(o.halle, LANGHAUS_MASSE[s], "Maße Stufe " + s);
    for (const k of ["baum", "bock"]) {
      gleich(julImFeld(o[k], o.halle), true, k + " Stufe " + s + " (u=" + o[k].u + ", v=" + o[k].v + ")");
      // Bildschirm-Raute des Bauplatzes: |x|/16 + |y|/8 <= 1 mit x = u - v, y = (u + v) / 2
      const x = o[k].u - o[k].v, y = (o[k].u + o[k].v) / 2;
      gleich(Math.abs(x) / 16 + Math.abs(y) / 8 <= 1.0001, true, k + " Stufe " + s + " in der Bauplatz-Raute");
    }
    const d = Math.hypot(o.baum.u - o.bock.u, o.baum.v - o.bock.v);
    gleich(d > o.baum.r + o.bock.r + 1, true, "Baum und Bock überlappen nicht (Stufe " + s + ")");
  }
});
test("julImFeld erkennt Stellen auf der Halle bzw. außerhalb des Felds", () => {
  const h = LANGHAUS_MASSE[0];
  gleich(julImFeld({ u: 0, v: 0, r: 0.7 }, h), false, "mitten auf der Halle");
  gleich(julImFeld({ u: 0, v: FELD_HALB, r: 0.7 }, h), false, "ragt über den Feldrand");
  gleich(julImFeld({ u: 0, v: h.b + 1.5, r: 0.7 }, h), true, "vor der Halle");
});
test("Laternen: höchstens drei, an der Vorderwand", () => {
  gleich(julLaternen(11, 4.6, 99).length, 3, "gedeckelt auf 3");
  gleich(julLaternen(11, 4.6, 0).length, 0, "keine");
  for (const l of julLaternen(11, 4.6, 3)) gleich(l.v > 4.6 && l.v < 5.5 && Math.abs(l.u) < 11, true, "an der Wand");
});
