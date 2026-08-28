import { test, gleich, wahr } from "./pruef.js";
import { benoetigteErfahrung, levelAusErfahrung, gesamtErfahrungFuerLevel, fortschritt } from "../src/logik/levelkurve.js";

console.log("Levelkurve:");

test("Level 1 braucht 100 XP fürs nächste", () => {
  gleich(benoetigteErfahrung(1), 100);
});

test("Formel floor(100 * level^1.8) bei Level 10", () => {
  gleich(benoetigteErfahrung(10), Math.floor(100 * Math.pow(10, 1.8)));
});

test("0 XP = Level 1", () => {
  gleich(levelAusErfahrung(0), 1);
});

test("genau 100 XP = Level 2", () => {
  gleich(levelAusErfahrung(100), 2);
});

test("99 XP = noch Level 1", () => {
  gleich(levelAusErfahrung(99), 1);
});

test("Gesamt-XP für Level steigt monoton", () => {
  let vorher = -1;
  for (let l = 1; l <= 30; l++) {
    const g = gesamtErfahrungFuerLevel(l);
    wahr(g > vorher, `Level ${l} muss mehr Gesamt-XP brauchen`);
    vorher = g;
  }
});

test("Fortschritt liefert Anteil zwischen 0 und 1", () => {
  const f = fortschritt(150); // Level 2, mitten drin
  gleich(f.level, 2);
  wahr(f.anteil >= 0 && f.anteil < 1, "Anteil im gültigen Bereich");
});
