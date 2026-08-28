import { test, gleich, wahr } from "./pruef.js";
import * as Inv from "../src/logik/inventar.js";

console.log("Inventar:");

test("Hinzufügen stapelt gleiche Rohstoffe", () => {
  const inv = [];
  Inv.hinzufuegen(inv, "holz", 3);
  Inv.hinzufuegen(inv, "holz", 2);
  gleich(inv.length, 1);
  gleich(Inv.menge(inv, "holz"), 5);
});

test("Nicht-stapelbar legt eigene Einträge an", () => {
  const inv = [];
  Inv.hinzufuegen(inv, "kupferschwert", 1, false);
  Inv.hinzufuegen(inv, "kupferschwert", 1, false);
  gleich(inv.length, 2);
});

test("hatMenge prüft korrekt", () => {
  const inv = [{ id: "eisenerz", menge: 2 }];
  wahr(Inv.hatMenge(inv, "eisenerz", 2));
  wahr(!Inv.hatMenge(inv, "eisenerz", 3));
});

test("Entfernen zieht ab und räumt leere Einträge weg", () => {
  const inv = [];
  Inv.hinzufuegen(inv, "holz", 5);
  gleich(Inv.entfernen(inv, "holz", 5), true);
  gleich(inv.length, 0);
});

test("Entfernen scheitert bei zu wenig Bestand", () => {
  const inv = [{ id: "holz", menge: 1 }];
  gleich(Inv.entfernen(inv, "holz", 2), false);
  gleich(Inv.menge(inv, "holz"), 1);
});
