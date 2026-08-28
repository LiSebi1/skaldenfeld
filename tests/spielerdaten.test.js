import { test, gleich, wahr } from "./pruef.js";
import { SpielerDaten } from "../src/logik/spielerdaten.js";
import { erfahrungGeben } from "../src/logik/skills.js";
import * as Inv from "../src/logik/inventar.js";

console.log("SpielerDaten (Serialisierung):");

test("toJSON/fromJSON stellt den Zustand exakt wieder her", () => {
  const s = new SpielerDaten();
  erfahrungGeben(s, "bergbau", 250);
  Inv.hinzufuegen(s.inventar, "holz", 4);
  s.ausruestung.waffe = "kupferschwert";
  s.position = "frosttal";

  const text = JSON.stringify(s.toJSON());
  const zurueck = SpielerDaten.fromJSON(JSON.parse(text));

  gleich(zurueck.skillErfahrung("bergbau"), 250);
  gleich(Inv.menge(zurueck.inventar, "holz"), 4);
  gleich(zurueck.ausruestung.waffe, "kupferschwert");
  gleich(zurueck.position, "frosttal");
});

test("fromJSON mit leerem Objekt liefert sinnvolle Standardwerte", () => {
  const s = SpielerDaten.fromJSON(null);
  gleich(s.position, "espenhain");
  wahr(Array.isArray(s.inventar));
});
