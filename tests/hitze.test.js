import { test, gleich, wahr } from "./pruef.js";
import { zielHitze, hitzeTick, kohleEinwerfen, TAKT } from "../src/logik/hitze.js";

console.log("Hitze-Simulation:");

const OFEN = { tMin: 700, tMax: 2200, faktor: 15 };

test("zielHitze = tMin + glut*faktor, gedeckelt auf tMax", () => {
  gleich(zielHitze(0, 700, 2200, 15), 700);
  gleich(zielHitze(20, 700, 2200, 15), 1000);
  gleich(zielHitze(1000, 700, 2200, 15), 2200); // Deckel
});

test("Kohle einwerfen hebt Glut, deckelt bei 100, verbraucht Kohle", () => {
  const s = { temp: 940, glut: 18 };
  const verbraucht = kohleEinwerfen(s, 46, 3, 11);
  gleich(verbraucht, 3);
  gleich(s.glut, 18 + 33);
  const s2 = { temp: 0, glut: 95 };
  kohleEinwerfen(s2, 10, 3, 11);
  gleich(s2.glut, 100); // gedeckelt
});

test("Zu wenig Kohle -> nichts passiert", () => {
  const s = { temp: 0, glut: 10 };
  gleich(kohleEinwerfen(s, 2, 3, 11), 0);
  gleich(s.glut, 10);
});

test("Aufheizen nähert sich der Zielhitze an", () => {
  const s = { temp: 940, glut: 60 }; // ziel = 700+900 -> 1600
  const ziel = zielHitze(s.glut, OFEN.tMin, OFEN.tMax, OFEN.faktor);
  const vorher = s.temp;
  for (let i = 0; i < 50; i++) hitzeTick(s, { ...OFEN, laeuft: false });
  wahr(s.temp > vorher, "wird heißer");
  wahr(s.temp <= ziel + 1, "überschießt nicht wesentlich");
});

test("Ohne Glut kühlt der Ofen langsam ab", () => {
  const s = { temp: 1500, glut: 0 };
  const vorher = s.temp;
  for (let i = 0; i < 30; i++) hitzeTick(s, { ...OFEN, laeuft: false });
  wahr(s.temp < vorher, "kühlt ab");
  wahr(s.temp > 700, "aber langsam");
});

test("Glut brennt im Lauf schneller ab als im Leerlauf", () => {
  const leer = { temp: 1000, glut: 50 }; const lauf = { temp: 1000, glut: 50 };
  for (let i = 0; i < 20; i++) { hitzeTick(leer, { ...OFEN, laeuft: false }); hitzeTick(lauf, { ...OFEN, laeuft: true }); }
  wahr(lauf.glut < leer.glut, "im Lauf weniger Glut übrig");
});
