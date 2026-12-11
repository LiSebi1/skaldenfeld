import { test, gleich, wahr } from "./pruef.js";
import { KAPITEL, naechsterStand, schrittIndex, erledigtSchritt, fertig } from "../src/logik/story.js";

console.log("Story-Geruest (Glut unter dem Frost):");

test("Frischer Stand: keine Bedingung erfüllt -> Schritt 0", () => {
  gleich(naechsterStand({}, 0), 0);
  gleich(schrittIndex("grauklamm"), 3);
});

test("Rückt nur durch NACHEINANDER erfüllte Schritte vor", () => {
  // Akt 1 komplett (kohle/barren/klinge), aber Grauklamm noch nicht -> Stand 3
  const z = { koehlern: 5, schmelzen: 5, schmieden: 5 };
  gleich(naechsterStand(z, 0), 3);
  // spätere Bedingung (frost) erfüllt, aber Grauklamm fehlt -> bleibt bei 3
  gleich(naechsterStand({ ...z, frostkriecher: 20 }, 0), 3);
  // mit Grauklamm springt er über frost (20>=8) weiter bis mooswehr fehlt -> 5
  gleich(naechsterStand({ ...z, grauklamm: true, frostkriecher: 20 }, 0), 5);
});

test("Gluttal-Story-Bedingung: Kapitel grauklamm gilt erst als erledigt ab Stand 4", () => {
  wahr(!erledigtSchritt("grauklamm", 3), "bei Stand 3 noch nicht");
  wahr(erledigtSchritt("grauklamm", 4), "ab Stand 4 erledigt");
});

test("Alles erfüllt -> Story fertig", () => {
  const z = { koehlern: 1, schmelzen: 1, schmieden: 1, grauklamm: true, frostkriecher: 8, mooswehr: true, gluttalFrei: true, glutgeist: 1 };
  gleich(naechsterStand(z, 0), KAPITEL.length);
  wahr(fertig(KAPITEL.length), "fertig() true");
});
