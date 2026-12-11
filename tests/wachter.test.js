import { test, gleich, wahr } from "./pruef.js";
import { pruefeZustand } from "../src/logik/wachter.js";
import { istFremdFehler } from "../src/darstellung/wachter.js";

console.log("Wächter (Laufzeit-Invarianten):");

test("Fremdfehler aus Browser-/Erweiterungs-Skripten werden ignoriert, echte nicht", () => {
  wahr(istFremdFehler("undefined is not an object (evaluating 'window.__firefox__.playlistLongPressed_6CE07B')"), "Firefox-iOS-Inject");
  wahr(istFremdFehler("Script error."), "cross-origin Script error");
  wahr(istFremdFehler("safari-web-extension://abc/inject.js"), "Safari-Extension-Quelle");
  wahr(!istFremdFehler("TypeError: ITEMS[id] is not a function"), "echter Spielfehler bleibt gemeldet");
  wahr(!istFremdFehler(""), "leer ist kein Fremdfehler");
});

const gut = { inventar: [{ id: "holz", menge: 3 }, { id: "kohle", menge: 12 }], kapazitaet: 24, leben: 30, maxLeben: 40, kraft: 80, maxKraft: 100, tileGueltig: true };

test("Sauberer Zustand liefert keine Probleme", () => {
  gleich(pruefeZustand(gut).length, 0);
});

test("Überbelegter Rucksack wird erkannt", () => {
  const inv = Array.from({ length: 25 }, (_, i) => ({ id: "x" + i, menge: 1 }));
  const p = pruefeZustand({ ...gut, inventar: inv });
  wahr(p.some((s) => s.includes("ueberbelegt")), "Überbelegung gemeldet");
});

test("Ungültige Menge und fehlende id werden erkannt", () => {
  const p = pruefeZustand({ ...gut, inventar: [{ id: "holz", menge: 0 }, { menge: 2 }] });
  wahr(p.some((s) => s.includes("Ungueltige Menge")), "Menge 0 gemeldet");
  wahr(p.some((s) => s.includes("gueltige id")), "fehlende id gemeldet");
});

test("Doppelter Stapel nur bei STAPELBAREN Waren, nicht bei Erz/Holz", () => {
  const stapelbar = new Set(["kohle"]);
  const doppeltStapelbar = pruefeZustand({ ...gut, stapelbar, inventar: [{ id: "kohle", menge: 1 }, { id: "kohle", menge: 1 }] });
  wahr(doppeltStapelbar.some((s) => s.includes("Doppelter Stapel")), "stapelbares Duplikat gemeldet");
  // Kupfererz ist stapelbar:false -> mehrere Eintraege sind korrekt, kein Fehlalarm
  const doppeltErz = pruefeZustand({ ...gut, stapelbar, inventar: [{ id: "kupfererz", menge: 1 }, { id: "kupfererz", menge: 1 }] });
  wahr(!doppeltErz.some((s) => s.includes("Doppelter Stapel")), "nicht-stapelbares Duplikat erlaubt");
});

test("Leben/Kraft ausserhalb der Spanne und NaN werden erkannt", () => {
  wahr(pruefeZustand({ ...gut, leben: 99 }).some((s) => s.includes("Leben ueber Maximum")), "Leben > max");
  wahr(pruefeZustand({ ...gut, kraft: -5 }).some((s) => s.includes("Kraft ist negativ")), "Kraft < 0");
  wahr(pruefeZustand({ ...gut, leben: NaN }).some((s) => s.includes("keine Zahl")), "NaN erkannt");
});

test("Ungültige Position wird gemeldet, gültige nicht", () => {
  wahr(pruefeZustand({ ...gut, tileGueltig: false }).some((s) => s.includes("begehbar")), "ungueltig gemeldet");
  gleich(pruefeZustand({ ...gut, tileGueltig: true }).length, 0);
});

test("Fehlender Schnappschuss wird abgefangen", () => {
  wahr(pruefeZustand(null).length > 0, "null liefert Problem");
  wahr(pruefeZustand({ inventar: "kaputt", kapazitaet: 24 }).some((s) => s.includes("kein Array")), "Nicht-Array erkannt");
});
