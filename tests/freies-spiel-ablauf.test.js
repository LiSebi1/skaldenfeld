// Freies Spiel im Ganzen: Bilder und Startplätze des Kriegsrats passen zu den Karten, jeder Startplatz ist spielbar und bleibt friedlich.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { KARTEN, VORRAETE, karteVorbereiten, speicherName } from "../src/logik/freiesspiel.js";
import { PLAETZE } from "../src/darstellung/kriegsrat.js";
import { SCHLUESSEL_MUSTER } from "../server/konto.js";
import { erzeugeKarte } from "../src/logik/gebietskarte.js";
import { alleSchluessel, speichern, laden, liste } from "../src/logik/spielstaende.js";
import * as W from "../src/logik/wirtschaft.js";
import * as A from "../src/logik/armee.js";
import * as KI from "../src/logik/ki.js";

console.log("Freies Spiel, Ablauf (tests/freies-spiel-ablauf.test.js):");
const lies = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8"), j = (f) => JSON.parse(lies("src/daten/" + f));
const T = j("gebietsthemen.json"), D = j("gebaeude.json"), E = j("einheiten.json");

test("Kriegsrat: je Karte zwei Bilder und so viele Startplätze wie in den Kartendaten", () => {
  for (const k of KARTEN) {
    gleich(PLAETZE[k.id].length, k.plaetze); gleich(j("karten/" + k.id + ".json").startplaetze.length, k.plaetze);
    for (const [x, y] of PLAETZE[k.id]) wahr(x > 0 && x < 1 && y > 0 && y < 1);
    for (const e of ["", "-klein"]) wahr(existsSync(new URL("../web/bilder/frei-" + k.id + e + ".webp", import.meta.url)), k.id + e);
  }
});
test("Spielstand: der Server nimmt den Namen an (Abgleich zwischen Geräten)", () => { for (const k of KARTEN) wahr(SCHLUESSEL_MUSTER.test(speicherName({ karte: k.id })), k.id); });
test("Jeder Startplatz: ein Gebiet mit Langhaus, Vorräte nach Wahl, 40 Minuten ohne Gegner und ohne Überfall", () => {
  for (const k of KARTEN) for (let platz = 0; platz < k.plaetze; platz++) {
    const roh = j("karten/" + k.id + ".json"), def = karteVorbereiten(roh, { karte: k.id, platz, vorrat: "viel" }), karte = erzeugeKarte(def, T), z = W.neueWirtschaft(karte, def, D);
    A.armeeAnlegen(karte, z, E, T); KI.kiAnlegen(karte, z, D, E, T, def);
    gleich(Object.entries(z.besitz).filter((x) => x[1] === "spieler").map((x) => x[0]).join(), roh.startplaetze[platz]);
    gleich(z.bebaut[roh.startplaetze[platz]].filter((b) => b?.typ === "langhaus").length, 1);
    gleich(z.lager.holz, Math.round(roh.start.lager.holz * VORRAETE.viel));
    for (let s = 0; s < 2400; s += 2) { W.takt(karte, z, D, 2); A.armeeTakt(karte, z, D, E, T, 2); for (const e of KI.kiTakt(karte, z, D, E, T, 2) || []) wahr(!/ueberfall|angriff|feldzug|vormarsch/i.test(e.art), k.id + ": " + e.art); }
    gleich(z.armee.einheiten.filter((e) => e.seite !== "spieler").length, 0);
  }
});
test("Alles baubar (Wunsch Sebastian 25.12.2026): jedes Gebäude hat auf jeder Karte einen passenden Platz, alle Stufen sind frei, Häfen mit Kai und alle Erze sind da", () => {
  for (const k of KARTEN) {
    const def = karteVorbereiten(j("karten/" + k.id + ".json"), { karte: k.id, platz: 0, vorrat: "normal" }), karte = erzeugeKarte(def, T), z = W.neueWirtschaft(karte, def, D);
    for (const g of karte.gebiete) z.besitz[g.id] = "spieler";
    for (const w of Object.keys(T.ressourcen)) z.lager[w] = 1e5;
    z.siedler = 99;
    for (const [typ, d] of Object.entries(D.gebaeude)) {
      gleich(def.freigeschaltet[typ], d.stufen.length, k.id + ": " + typ + " bis zur letzten Stufe");
      if (typ !== "langhaus") wahr(karte.gebiete.some((g) => g.bauplaetze.some((p, nr) => W.kannBauen(karte, z, D, g.id, nr, typ, T).ok)), k.id + ": " + typ + " ist nirgends baubar");
    }
    wahr(karte.gebiete.filter((g) => g.bauplaetze.some((p) => p.kai)).length >= 2, k.id + ": mindestens zwei Häfen");
    for (const erz of ["kupfererz", "zinnerz", "eisenerz"]) wahr(karte.gebiete.some((g) => (g.ressourcen[erz] || 0) > 0), k.id + ": " + erz);
  }
});
test("Speicherplätze: Server nimmt die Namen an, echter Spielstand kommt unverändert zurück und lädt, verschluckter Speicherfehler wird gemeldet", () => {
  for (const s of alleSchluessel()) wahr(SCHLUESSEL_MUSTER.test(s), s);
  const def = karteVorbereiten(j("karten/dreibund.json"), { karte: "dreibund", platz: 1, vorrat: "viel" }), karte = erzeugeKarte(def, T), z = W.neueWirtschaft(karte, def, D); z.frei = { platz: 1, vorrat: "viel" };
  const m = new Map(), sp = { lies: (k) => m.get(k) ?? null, setze: (k, v) => m.set(k, v), loesche: (k) => m.delete(k) };
  gleich(speichern(sp, 3, W.speichern(z), "Mein Dorf", 5).ok, true); const l = laden(sp, "dreibund", 3);
  gleich(l.stand, W.speichern(z)); gleich(l.frei, { platz: 1, vorrat: "viel", bauen: "offen", gegner: null }); wahr(W.laden(l.stand, karte), "lädt"); gleich(liste(sp, "dreibund")[2].gebiete, 1);
  gleich(speichern({ ...sp, setze() {} }, 4, W.speichern(z), "x", 5).ok, false, "Browser-Speicher voll, Fehler verschluckt");
});
test("Speichern nur im Freien Spiel: Knopf 💾 nur dort, Fenster auch über dem Kriegsrat sichtbar", () => {
  const h = lies("src/darstellung/heerfahrt.js"), i = h.indexOf('id: "b-staende"');
  wahr(i > 0 && h.lastIndexOf("if (freiWahl) {", i) > i - 120, "Knopf nur im Freien Spiel");
  wahr(lies("heerfahrt.html").includes(":not(#kriegsrat):not(#sl-fenster)"));
});
test("Einbau: Startkarte öffnet den Kriegsrat, er ist auf dem Startbildschirm sichtbar, „zuletzt“ bleibt bei der Kampagne", () => {
  const h = lies("src/darstellung/heerfahrt.js"), html = lies("heerfahrt.html");
  wahr(h.includes("onFrei: zeigeFrei") && h.includes('"#kampagne, #startseite, #kriegsrat,') && h.includes("!freiWahl && MI.zuletztSetzen("));
  wahr(/body\.auf-kampagne > \*:not\(\.kampagne\):not\(#startseite\):not\(#kriegsrat\)/.test(html), "sonst blendet die Seite den Kriegsrat aus");
});
test("Kriegsrat: der Tisch richtet sich nach dem freien Platz (iPad-Fehler vom 26.12.2026), die Zielliste klappt von selbst zu", () => {
  const k = lies("src/darstellung/kriegsrat.js"), h = lies("src/darstellung/heerfahrt.js");
  wahr(k.includes("Math.min(580, freieHoehe(niedrig))") && !k.includes("window.innerHeight - 400"), "feste Höhe wäre auf dem iPad zu groß");
  wahr(h.includes("MEISTER_OFFEN_MS") && h.includes("if (freiWahl) meisterZuklappen();"));
});
test("Jeder Rohstoff ist auf der Karte zu sehen: auf ALLEN Karten liegt für Stein und jedes Erz eine Gruppe Brocken (Meldung 26.12.2026: kein Eisen im Westbruch)", () => {
  for (const f of readdirSync(new URL("../src/daten/karten", import.meta.url))) {
    const k = erzeugeKarte(j("karten/" + f), T), plaetze = new Set(k.gebiete.flatMap((g) => g.bauplaetze.map((p) => p.x + "," + p.y)));
    for (const g of k.gebiete) for (const r of ["stein", "kupfererz", "zinnerz", "eisenerz", "gluterz"]) if (g.ressourcen[r] > 0) {
      const b = k.deko.filter((d) => d.vorkommen === r && k.gebietVon[d.y * k.breite + d.x] === g.index);
      wahr(b.length >= 2, f + " " + g.id + ": " + r + " hat " + b.length + " Brocken"); wahr(b.every((d) => !plaetze.has(d.x + "," + d.y)), f + " " + g.id + ": Brocken auf Bauplatz");
    }
  }
});
test("Hunger ist im Freien Spiel keine Falle (Durchspielen 26.12.2026): die Ernte bleibt voll, alles andere geht halb so schnell; Kampagne unverändert", () => {
  const def = karteVorbereiten(j("karten/zwillingsufer.json"), { karte: "zwillingsufer", platz: 0, vorrat: "viel" }), karte = erzeugeKarte(def, T), z = W.neueWirtschaft(karte, def, D), f = D.regeln.hunger_faktor;
  z.hunger = true; z.frei = { platz: 0 }; gleich([W.ernteHunger(z, D, "nahrung"), W.ernteHunger(z, D, "holz")], [1, f]); wahr(f < 1);
  delete z.frei; gleich(W.ernteHunger(z, D, "nahrung"), f, "Kampagne wie bisher"); z.hunger = false; gleich(W.ernteHunger(z, D, "holz"), 1);
});
