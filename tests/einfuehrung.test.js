// Geführte Einführung: Schrittfolge, Bedingungen gegen nachgestellten Spielzustand, Belohnung nur einmal, Kampagnenstand unverändert,
// Start nur nach Neu-Registrierung, Karte „Lichtung am Fjord“, Erzähler-Katalog (einfuehrung/schritt-<n>.mp3), alte Spielstände.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import * as EF from "../src/logik/einfuehrung.js";
import * as MI from "../src/logik/mission.js";
import * as W from "../src/logik/wirtschaft.js";
import * as A from "../src/logik/armee.js";
import * as KI from "../src/logik/ki.js";
import { erzeugeKarte, pruefeKartenDef } from "../src/logik/gebietskarte.js";
import { aufnahmeEinfuehrung } from "../src/logik/erzaehler.js";

const lies = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const K0 = lies("../src/daten/kampagne.json"), EFD = lies("../src/daten/einfuehrung.json"), THEMEN = lies("../src/daten/gebietsthemen.json");
const D = lies("../src/daten/gebaeude.json"), E = lies("../src/daten/einheiten.json"), ROH = lies("../src/daten/karten/lichtung.json");
const UMLAUT = /[äöüÄÖÜß]/;

console.log("Geführte Einführung:");

// Spielzustand wie in heerfahrt.js: Karte, Wirtschaft, Armee, KI, Mission (Mini-Kampagne mit einer Mission)
function neuesSpiel() {
  const K = EF.einfuehrungK(K0, EFD), def = MI.missionsKarte(K, EF.MISSION_ID, ROH), karte = erzeugeKarte(def, THEMEN);
  const z = W.neueWirtschaft(karte, def, D);
  A.armeeAnlegen(karte, z, E, THEMEN); KI.kiAnlegen(karte, z, D, E, THEMEN, def);
  MI.missionAnlegen(karte, z, K, EF.MISSION_ID, MI.neueKampagne());
  z.mission.faehigkeiten = K.faehigkeiten.map((f) => f.id);
  return { K, def, karte, z };
}
const frei = (z, gid = "lichtung") => z.bebaut[gid].findIndex((b) => !b);
const bauen = (S, typ, gid = "lichtung") => { const nr = frei(S.z, gid), r = W.baue(S.karte, S.z, D, gid, nr, typ, THEMEN); wahr(r.ok, typ + ": " + r.grund); return nr; };
const ok = (id, S, ui = {}) => EF.bedingung(id, { z: S.z, ui }).ok;

// ---------- Schrittfolge ----------
test("zwölf Schritte in Reihenfolge 1–12, eindeutige Kennungen, Teile vorhanden", () => {
  const s = EF.schritte(EFD);
  gleich(s.length, 12); gleich(EF.anzahl(EFD), 12);
  gleich(s.map((x) => x.nr), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  gleich(new Set(s.map((x) => x.id)).size, 12);
  for (const x of s) wahr(EF.teilVon(EFD, x), x.id + ": Teil " + x.teil + " fehlt");
  gleich(s.filter((x) => x.weiter).map((x) => x.nr), [5, 12], "nur die reinen Lese-Schritte haben „Weiter“");
});

test("jeder Schritt hat Titel und Text auf Deutsch und Englisch – Englisch ohne Umlaute und anders als Deutsch", () => {
  for (const x of EF.schritte(EFD)) {
    for (const f of ["titel", "text"]) {
      wahr(x[f] && x[f].length > 3, x.id + " " + f + " fehlt");
      wahr(x[f + "_en"] && x[f + "_en"].length > 3, x.id + " " + f + "_en fehlt");
      wahr(!UMLAUT.test(x[f + "_en"]), x.id + " " + f + "_en hat Umlaut: " + x[f + "_en"]);
      wahr(x[f] !== x[f + "_en"], x.id + " " + f + " nicht übersetzt");
    }
    wahr(x.text.length <= 190 && x.text_en.length <= 190, x.id + ": Text zu lang für die Blase (" + x.text.length + "/" + x.text_en.length + ")");
  }
  for (const p of EFD.teile) wahr(p.name && p.name_en && !UMLAUT.test(p.name_en), p.id + ": Teil-Name");
  wahr(EFD.belohnung.abzeichen && EFD.belohnung.abzeichen_en && !UMLAUT.test(EFD.belohnung.abzeichen_en), "Abzeichen");
  gleich(EFD.belohnung.ruhm, 10);
});

test("Texte je Sprache über schrittTexte(): Deutsch Standard, Englisch nach Umschalten", () => {
  const s = EF.schrittNach(EFD, 3);
  gleich(EF.schrittTexte(EFD, s).titel, "Holzfällerhütte bauen");
  try { spracheFestlegen("en"); gleich(EF.schrittTexte(EFD, s).titel, "Build a Woodcutter's Hut"); gleich(EF.schrittTexte(EFD, s).teil, "Building"); gleich(EF.abzeichen(EFD), "Jarl's Apprentice"); }
  finally { spracheFestlegen("de"); }
  gleich(EF.abzeichen(EFD), "Lehrling des Jarls");
});

test("jeder Schritt hat eine Bedingung (nicht „immer falsch“ ohne Zustand) und ein Ziel für den Lichtkegel", () => {
  const S = neuesSpiel();
  for (const x of EF.schritte(EFD)) {
    const b = EF.bedingung(x.id, { z: S.z, ui: {} });
    wahr(b && typeof b.ok === "boolean", x.id + ": Bedingung liefert { ok }");
    wahr(EF.ziele(x.id, { z: S.z, ui: {} }).length > 0, x.id + ": ohne Ziel");
  }
  gleich(EF.bedingung("gibt_es_nicht", { z: S.z, ui: {} }).ok, false, "unbekannter Schritt: nie erfüllt");
});

// ---------- Bedingungen gegen nachgestellten Spielzustand ----------
test("Schritt 1 und 2: Kamera bewegt / Gebiet gewählt (nur das richtige Gebiet)", () => {
  const S = neuesSpiel();
  gleich(ok("karte", S, {}), false); gleich(ok("karte", S, { kameraBewegt: true }), true);
  gleich(ok("gebiet", S, {}), false);
  gleich(ok("gebiet", S, { auswahl: { typ: "gebiet", id: "wiesenhang" } }), false, "falsches Gebiet");
  gleich(ok("gebiet", S, { auswahl: { typ: "gebiet", id: "lichtung" } }), true);
});

test("Schritt 3 + 4: Holzfällerhütte – im Bau noch nicht, fertig ja; Arbeiter erst mit Zuteilung", () => {
  const S = neuesSpiel();
  gleich(ok("holzfaeller", S), false, "vorher");
  const nr = bauen(S, "holzfaeller");
  const b = EF.bedingung("holzfaeller", { z: S.z, ui: {} });
  gleich(b.ok, false, "im Bau"); wahr(/Wird gebaut|Under construction/.test(b.hinweis), "Hinweis: " + b.hinweis);
  W.takt(S.karte, S.z, D, 60);
  gleich(ok("holzfaeller", S), true, "fertig");
  gleich(S.z.bebaut.lichtung[nr].arbeiter, 2, "freie Siedler arbeiten von selbst mit");
  // Schritt 4: erst Minus (Arbeiter weg), dann Plus (zurück) – so wird das Zuteilen wirklich geübt
  const ui = {}, pruefe = () => { EF.beobachte("arbeiter", S.z, ui); return EF.bedingung("arbeiter", { z: S.z, ui }).ok; };
  gleich(pruefe(), false, "noch nichts getan");
  gleich(EF.ziele("arbeiter", { z: S.z, ui })[0], { dom: '[data-bot="arbeiter-"]:not([disabled])' }, "erst Minus");
  W.setzeArbeiter(S.z, D, "lichtung", nr, 1);
  gleich(pruefe(), false, "nur weggenommen"); wahr(/Plus|plus/.test(EF.bedingung("arbeiter", { z: S.z, ui }).hinweis));
  gleich(EF.ziele("arbeiter", { z: S.z, ui })[0], { dom: '[data-bot="arbeiter+"]:not([disabled])' }, "dann Plus");
  W.setzeArbeiter(S.z, D, "lichtung", nr, 2);
  gleich(pruefe(), true, "zurückgegeben");
  // Gegenprobe: erst Plus ohne vorheriges Minus (geht gar nicht, Hütte voll) zählt nicht
  const T = neuesSpiel(), n2 = bauen(T, "holzfaeller"); W.takt(T.karte, T.z, D, 60);
  const ui2 = {}; EF.beobachte("arbeiter", T.z, ui2); W.setzeArbeiter(T.z, D, "lichtung", n2, 3);
  EF.beobachte("arbeiter", T.z, ui2); gleich(EF.bedingung("arbeiter", { z: T.z, ui: ui2 }).ok, false, "Hütte voll: Plus ändert nichts");
});

test("Gegenprobe: ein anderes Gebäude erfüllt Schritt 3 nicht (Jagdhütte ≠ Holzfäller, Haus ≠ Nahrung)", () => {
  const S = neuesSpiel();
  bauen(S, "jaeger"); W.takt(S.karte, S.z, D, 60);
  gleich(ok("holzfaeller", S), false); gleich(ok("arbeiter", S), false); gleich(ok("wohnhaus", S), false);
  gleich(ok("nahrung", S), true, "Jagdhütte zählt als Nahrung");
});

test("Schritt 5 und 12: nur mit „Weiter“", () => {
  const S = neuesSpiel();
  for (const id of ["vorraete", "ziele"]) { gleich(ok(id, S, {}), false); gleich(ok(id, S, { weiter: true }), true); }
});

test("Schritt 6 + 7: Wohnhaus fertig; Nahrung: Jagdhütte oder Hof", () => {
  const S = neuesSpiel();
  gleich(ok("wohnhaus", S), false); bauen(S, "haus"); gleich(ok("wohnhaus", S), false, "im Bau"); W.takt(S.karte, S.z, D, 60); gleich(ok("wohnhaus", S), true);
  gleich(ok("nahrung", S), false); bauen(S, "jaeger"); W.takt(S.karte, S.z, D, 60); gleich(ok("nahrung", S), true);
});

test("Schritt 8: Wiesenhang besetzen (Nahrung), nicht schon durch Bauen", () => {
  const S = neuesSpiel();
  gleich(ok("besetzen", S), false);
  const r = W.besetzen(S.karte, S.z, "wiesenhang", THEMEN);
  wahr(r.ok, "besetzen: " + r.grund);
  gleich(ok("besetzen", S), true);
});

test("Schritt 9: Kriegerhalle gebaut UND ein Axtkrieger ausgebildet; Hinweis ohne freien Siedler", () => {
  const S = neuesSpiel();
  gleich(ok("krieger", S), false);
  const nr = bauen(S, "kriegerhalle"); W.takt(S.karte, S.z, D, 60);
  gleich(ok("krieger", S), false, "Halle allein genügt nicht");
  const r = A.ausbilden(S.z, D, E, "lichtung", nr, "krieger", THEMEN);
  wahr(r.ok, "ausbilden: " + r.grund);
  const b = EF.bedingung("krieger", { z: S.z, ui: {} }); gleich(b.ok, false); wahr(/unterwegs|on his way/.test(b.hinweis), "Hinweis: " + b.hinweis);
  A.einheitErzeugen(S.z, E, "krieger", { x: 10, y: 10 }); S.z.bebaut.lichtung[nr].ausbildung = [];   // so, als wäre er an der Halle angekommen
  gleich(ok("krieger", S), true);
  // ohne freien Siedler: Hinweis
  const T = neuesSpiel(); const n2 = bauen(T, "kriegerhalle"); W.takt(T.karte, T.z, D, 60);
  T.z.siedler = 0; wahr(/Kein freier Siedler|No free settler/.test(EF.bedingung("krieger", { z: T.z, ui: {} }).hinweis));
});

test("Schritt 10: Angriff auf die Frostmulde – Marschbefehl dorthin zählt, ein Ziel anderswo nicht", () => {
  const S = neuesSpiel();
  A.einheitErzeugen(S.z, E, "krieger", { x: 12, y: 15 });
  const ids = A.spielerEinheiten(S.z).map((u) => u.id);
  gleich(ok("angriff", S), false);
  A.befehl(S.karte, S.z, E, THEMEN, ids, { art: "gehen", x: 14, y: 16 });
  gleich(ok("angriff", S), false, "nur hinlaufen ist kein Angriff");
  A.befehl(S.karte, S.z, E, THEMEN, ids, { art: "gebiet", gid: "wiesenhang" });
  gleich(ok("angriff", S), false, "falsches Gebiet");
  A.befehl(S.karte, S.z, E, THEMEN, ids, { art: "gebiet", gid: "frostmulde" });
  gleich(ok("angriff", S), true);
  // Ziel des Lichtkegels: erst die Armee-Taste, im Befehlsmodus das Gebiet
  gleich(EF.ziele("angriff", { z: S.z, ui: {} })[0], { dom: "#b-armee" });
  gleich(EF.ziele("angriff", { z: S.z, ui: { befehlsmodus: true } })[0], { gebiet: "frostmulde" });
});

test("Schritt 11: beide Fähigkeiten benutzt (Schlachtruf und Heilung), eine allein genügt nicht", () => {
  const S = neuesSpiel(), f = S.K.faehigkeiten;
  gleich(ok("faehigkeiten", S), false);
  wahr(A.faehigkeitNutzen(S.z, E, f.find((x) => x.id === "schlachtruf")).ok);
  gleich(ok("faehigkeiten", S), false, "nur Schlachtruf");
  wahr(A.faehigkeitNutzen(S.z, E, f.find((x) => x.id === "heilung")).ok);
  gleich(ok("faehigkeiten", S), true);
});

test("Lichtkegel-Ziele: beim Bauen erst der Bauen-Knopf, dann freier Platz, dann das Gebiet", () => {
  const S = neuesSpiel();
  const z = EF.ziele("holzfaeller", { z: S.z, ui: {} });
  gleich(z[0], { dom: '[data-bot="bauen:holzfaeller"]' });
  gleich(z[z.length - 1], { gebiet: "lichtung" });
  wahr(z.some((k) => k.platz && k.platz.gebiet === "lichtung" && k.platz.nr === frei(S.z)), "freier Bauplatz als Ziel");
});

// ---------- Mini-Kampagne, Belohnung ----------
test("Kampagne der Einführung: genau eine Mission, offen, mit Karte lichtung – K0 bleibt unverändert", () => {
  const vorher = JSON.stringify(K0);
  const K = EF.einfuehrungK(K0, EFD);
  gleich(JSON.stringify(K0), vorher, "Original unberührt");
  gleich(MI.alleMissionen(K).map((m) => m.id), [EF.MISSION_ID]);
  gleich(MI.missionNach(K, EF.MISSION_ID).karte, "lichtung");
  wahr(MI.missionOffen(K, MI.neueKampagne(), EF.MISSION_ID), "offen ohne Fortschritt");
  gleich(MI.freigeschaltetFuer(K, EF.MISSION_ID).kriegerhalle, 1, "Basis-Freischaltungen der Kampagne");
  gleich(MI.alleMissionen(K0).length, 10);
});

test("Belohnung: einmalig +10 Clan-Ruhm und Abzeichen; weitere Abschlüsse ändern nichts", () => {
  const kamp = MI.neueKampagne();
  const r1 = EF.belohnungVergeben(kamp, EFD, 1000);
  gleich(r1, { neu: true, ruhm: 10 }); gleich(kamp.clanRuhm, 10); gleich(kamp.einfuehrung, { fertig: true, am: 1000 }); wahr(EF.hatAbzeichen(kamp));
  const r2 = EF.belohnungVergeben(kamp, EFD, 2000);
  gleich(r2, { neu: false, ruhm: 0 }); gleich(kamp.clanRuhm, 10, "nicht zweimal"); gleich(kamp.einfuehrung.am, 1000);
  wahr(!EF.hatAbzeichen(MI.neueKampagne()));
});

test("Kampagnenstand unverändert (außer Belohnungs-Merker und Clan-Ruhm) und übersteht Speichern/Laden (geräteübergreifend)", () => {
  const kamp = MI.neueKampagne();
  kamp.missionen.m1_ankunft = { sterne: 3, ruhm: 80 }; kamp.missionen.m2_kupferhang = { sterne: 2, ruhm: 40 }; kamp.clanRuhm = 120; kamp.zuletzt = { kampagne: true };
  const vorher = JSON.parse(JSON.stringify(kamp));
  EF.belohnungVergeben(kamp, EFD, 5);
  const nachher = JSON.parse(JSON.stringify(kamp));
  gleich(nachher.missionen, vorher.missionen, "Missionen unverändert"); gleich(nachher.zuletzt, vorher.zuletzt); gleich(nachher.version, vorher.version);
  gleich(nachher.clanRuhm, 130);
  const rest = { ...nachher }; delete rest.einfuehrung; rest.clanRuhm = vorher.clanRuhm; gleich(rest, vorher, "sonst nichts verändert");
  // wie auf einem anderen Gerät: Text aus dem Konto laden
  const andere = MI.kampagneLaden(JSON.stringify(kamp));
  wahr(EF.hatAbzeichen(andere), "Abzeichen kommt mit"); gleich(andere.clanRuhm, 130);
  gleich(EF.belohnungVergeben(andere, EFD, 9).neu, false, "auch dort nur einmal");
});

test("alte Kampagnen-Spielstände (ohne Einführungs-Feld) laden weiter und sind ohne Abzeichen", () => {
  const alt = JSON.stringify({ version: 1, missionen: { m1_ankunft: { sterne: 2, ruhm: 50 } }, clanRuhm: 50, zuletzt: { mission: "m2_kupferhang" } });
  const k = MI.kampagneLaden(alt);
  gleich(k.clanRuhm, 50); gleich(k.missionen.m1_ankunft.sterne, 2); wahr(!EF.hatAbzeichen(k)); gleich(k.einfuehrung, undefined);
  wahr(MI.missionOffen(K0, k, "m2_kupferhang"));
});

test("alte Missions-Spielstände laden weiter (W.laden) – die neue Karte stört sie nicht", () => {
  const roh = lies("../src/daten/karten/espenhain_tal.json"), K = K0;
  const def = MI.missionsKarte(K, "m1_ankunft", roh), karte = erzeugeKarte(def, THEMEN);
  const z = W.neueWirtschaft(karte, def, D), text = W.speichern(z);
  wahr(W.laden(text, karte), "Spielstand lädt");
  // …und ein Einführungs-Stand lädt mit Schritt-Merker
  const S = neuesSpiel(); EF.setzeSchritt(S.z, 7);
  const z2 = W.laden(W.speichern(S.z), S.karte);
  wahr(z2, "Einführungs-Stand lädt"); gleich(EF.aktuellerSchritt(z2), 7);
  gleich(EF.aktuellerSchritt({}), 1);
  gleich(W.laden(W.speichern(S.z), karte), null, "Stand der Einführung passt nicht zur Espenhain-Karte");
});

// ---------- Start ----------
test("Start der Einführung: nur direkt nach einer Neu-Registrierung, angemeldet, ohne Fortschritt, nie zweimal", () => {
  const neu = MI.neueKampagne();
  wahr(EF.startetNachRegistrierung({ neuRegistriert: true, angemeldet: true, kamp: neu }));
  wahr(!EF.startetNachRegistrierung({ neuRegistriert: false, angemeldet: true, kamp: neu }), "Anmelden/Besuch: nein");
  wahr(!EF.startetNachRegistrierung({ neuRegistriert: true, angemeldet: false, kamp: neu }), "nicht angemeldet: nein");
  const fertig = MI.neueKampagne(); EF.belohnungVergeben(fertig, EFD);
  wahr(!EF.startetNachRegistrierung({ neuRegistriert: true, angemeldet: true, kamp: fertig }), "schon gemacht: nein");
  const alt = MI.neueKampagne(); alt.missionen.m1_ankunft = { sterne: 1, ruhm: 1 };
  wahr(!EF.startetNachRegistrierung({ neuRegistriert: true, angemeldet: true, kamp: alt }), "mit Fortschritt (z. B. Spielstand ohne Konto): nein");
  wahr(EF.startetNachRegistrierung({ neuRegistriert: true, angemeldet: true, kamp: null }), "ohne Kampagnenstand: wie neu");
  // Quelltext: der Merker wird beim Registrieren gesetzt und beim Lesen verbraucht, heerfahrt.js leitet nur dann um
  const konto = readFileSync(new URL("../src/darstellung/konto.js", import.meta.url), "utf8");
  wahr(/sessionStorage\.setItem\(NEU_REGISTRIERT, "1"\)/.test(konto) && /sessionStorage\.removeItem\(NEU_REGISTRIERT\)/.test(konto), "Merker setzen und verbrauchen");
  const hf = readFileSync(new URL("../src/darstellung/heerfahrt.js", import.meta.url), "utf8");
  wahr(/EF\.startetNachRegistrierung\(\{ neuRegistriert: neuRegistriertAbholen\(\)/.test(hf), "Start nach Registrierung eingebunden");
  wahr(/q\.get\("einfuehrung"\) === "1"/.test(hf), "?einfuehrung=1");
});

test("Einführung zählt nichts: kein mission_start/-sieg, kein Zuschau-Bot, kein Kampagnen-Fortschritt, Startbildschirm-Knopf", () => {
  const hf = readFileSync(new URL("../src/darstellung/heerfahrt.js", import.meta.url), "utf8");
  wahr(/!hfEintrag && !efModus\) try \{ window\.skaldenZaehler\?\.\("mission_start"/.test(hf), "mission_start nur außerhalb der Einführung");
  wahr(/if \(efModus\) \{[^\n]*\} else if \(mission && !zuschauLauf && !hfEintrag\) zuschauBotAn\(/.test(hf), "kein Bot");
  wahr(/function speichereKampagne\(k\) \{ if \(hfModus\) return; if \(efModus\) return;/.test(hf), "speichereKampagne gesperrt");
  wahr(!/skaldenZaehler\?\.\("einf/.test(hf), "kein eigenes Ereignis");
  const st = readFileSync(new URL("../src/darstellung/startseite.js", import.meta.url), "utf8");
  wahr(/id: "st-einfuehrung"/.test(st) && /opts\.onEinfuehrung \? einfKnopf : null/.test(st), "📖 Einführung im Startbildschirm");
});

// ---------- Karte ----------
test("Karte „Lichtung am Fjord“: gültig, drei Gebiete, Start/Nachbar/Frostkriecher, ruhig (kein Rabenclan, Frost erst nach einer Stunde)", () => {
  gleich(pruefeKartenDef(ROH, THEMEN), []);
  const karte = erzeugeKarte(ROH, THEMEN);
  gleich(karte.gebiete.map((g) => g.id), ["lichtung", "wiesenhang", "frostmulde"]);
  for (const g of karte.gebiete) wahr(g.kachelAnzahl >= 40, g.id + " zu klein");
  gleich(ROH.gebiete.map((g) => g.besitz), ["spieler", "neutral", "neutral"]);
  gleich(ROH.gebiete[1].eroberung.art, "besetzen"); gleich(ROH.gebiete[2].eroberung.gegner, ["frostkriecher", "frostkriecher"]);
  wahr(!ROH.gebiete.some((g) => g.besitz === "gegner"), "kein Rabenclan");
  wahr(ROH.ki.frost.erste_s >= 3600, "erster Frost-Überfall erst nach einer Stunde");
  wahr(ROH.gebiete[0].bauplaetze >= 5, "genug Bauplätze für Holzfäller, Haus, Nahrung, Halle");
  gleich(karte.gebiete[0].nachbarn.sort(), ["frostmulde", "wiesenhang"], "beide Ziele grenzen an das Startgebiet");
  const S = neuesSpiel();
  gleich(S.z.besitz, { lichtung: "spieler", wiesenhang: "neutral", frostmulde: "neutral" });
  gleich(A.verteidiger(S.z, "frostmulde").length, 2);
  wahr(!S.z.ki.raben.aktiv, "Rabenclan inaktiv");
  gleich(S.z.mission.faehigkeiten, ["schlachtruf", "heilung"], "Fähigkeiten stehen für Schritt 11 bereit");
});

test("Missionsziele der Einführung sind spielbar (Bürger, besetzen, besiegen) und die Zeit läuft ohne Frost-Überfall", () => {
  const S = neuesSpiel();
  gleich(S.K.heerfahrten[0].missionen[0].ziele.map((z) => z.art), ["buerger", "besitzen", "besiegen"]);
  for (const zi of S.K.heerfahrten[0].missionen[0].ziele) wahr(["buerger", "besitzen", "besiegen"].includes(zi.art) && (zi.text_en || "").length > 3 && !UMLAUT.test(zi.text_en));
  for (let i = 0; i < 6; i++) { const ev = []; W.takt(S.karte, S.z, D, 5); const e = A.armeeTakt(S.karte, S.z, D, E, THEMEN, 5); ev.push(...(e || [])); }
  wahr(!(S.z.ki.frost.zug), "kein Frost-Zug in den ersten Minuten");
});

// ---------- Erzähler ----------
test("Erzähler: Aufnahme nur bei genau passendem Text; Katalog einfuehrung.schritte[nr-1] mit Datei einfuehrung/schritt-<nr>.mp3", () => {
  const s = EF.schrittNach(EFD, 4);
  const kat = { einfuehrung: { schritte: EF.schritte(EFD).map((x) => ({ datei: "einfuehrung/schritt-" + x.nr + ".mp3", text: x.text, dauer: 6.5 })) } };
  gleich(aufnahmeEinfuehrung(kat, 4, s.text).datei, "einfuehrung/schritt-4.mp3");
  gleich(aufnahmeEinfuehrung(kat, 4, s.text + " geändert"), null, "Text weicht ab: still");
  gleich(aufnahmeEinfuehrung(kat, 5, s.text), null, "falscher Schritt");
  gleich(aufnahmeEinfuehrung(null, 4, s.text), null, "ohne Katalog still");
  gleich(aufnahmeEinfuehrung({ einfuehrung: {} }, 4, s.text), null);
  gleich(aufnahmeEinfuehrung({ einfuehrung: { schritte: [null, null, null, { datei: "x.mp3", text: s.text, dauer: 0 }] } }, 4, s.text), null, "Dauer 0: ungültig");
  gleich(aufnahmeEinfuehrung(kat, 0, s.text), null);
});

test("Der Katalog der Stimme (de/en) darf Einführungs-Einträge noch nicht haben oder sie müssen stimmen", () => {
  for (const [pfad, en] of [["../src/ton/erzaehler/erzaehler.json", false], ["../src/ton/erzaehler/en/erzaehler.json", true]]) {
    let kat = null; try { kat = lies(pfad); } catch (_) { continue; }
    const liste = kat.einfuehrung?.schritte;
    if (!liste) continue;
    EF.schritte(EFD).forEach((x) => { const a = liste[x.nr - 1]; if (a) { gleich(a.text, en ? x.text_en : x.text, "Schritt " + x.nr + ": Katalogtext = Anzeigetext"); gleich(a.datei, (en ? "en/" : "") + "einfuehrung/schritt-" + x.nr + ".mp3"); } });
  }
});

// ---------- Englisch ----------
test("Englisch: Hinweise der Bedingungen und Texte ohne deutsche Umlaute", () => {
  try {
    spracheFestlegen("en");
    const S = neuesSpiel(); bauen(S, "holzfaeller");
    const h = EF.bedingung("holzfaeller", { z: S.z, ui: {} }).hinweis; wahr(/Under construction/.test(h) && !UMLAUT.test(h), h);
    S.z.siedler = 0; const h2 = EF.bedingung("arbeiter", { z: S.z, ui: {} }).hinweis; wahr(!UMLAUT.test(h2 || ""), h2);
    for (const x of EF.schritte(EFD)) { const tt = EF.schrittTexte(EFD, x); wahr(!UMLAUT.test(tt.titel + tt.text + tt.teil), x.id); }
  } finally { spracheFestlegen("de"); }
});
