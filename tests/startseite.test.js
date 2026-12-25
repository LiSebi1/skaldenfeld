// Startbildschirm (Variante C): Auswahl „Weiterspielen“, Sternsumme, Texte (Deutsch/Englisch), Adress-Regeln.
import { readFileSync } from "node:fs";
import { test, gleich, wahr } from "./pruef.js";
import { spracheFestlegen } from "../src/sprache.js";
import * as MI from "../src/logik/mission.js";
import { weiterspielen, sterneStand, startTexte, spruch, mehrspielerArten, startseiteZeigen, aktVon, DISCORD_LINK, sterneZeichen } from "../src/logik/startseite.js";

const K = JSON.parse(readFileSync(new URL("../src/daten/kampagne.json", import.meta.url), "utf8"));
const MS = MI.alleMissionen(K);
const UMLAUT = /[äöüÄÖÜß]/;

console.log("Startbildschirm:");

test("Freies Spiel", () => {
  gleich(startTexte(K, MI.neueKampagne()).frei.titel, "Freies Spiel");
  spracheFestlegen("en");
  gleich(startTexte(K, MI.neueKampagne()).frei.titel, "Free play");
  spracheFestlegen("de");
  gleich(startseiteZeigen("?frei=zwillingsufer&platz=1"), false);
  gleich(startseiteZeigen(""), true);
});

// Kampagne mit Siegen: erste n Missionen gewonnen (je `sterne` Sterne)
const stand = (n, sterne = 2) => { const k = MI.neueKampagne(); MS.slice(0, n).forEach((m) => { k.missionen[m.id] = { sterne, ruhm: 10 }; }); return k; };

test("neuer Spieler: Weiterspielen = Mission 1, neu, keine Sterne-Angabe", () => {
  const w = weiterspielen(K, MI.neueKampagne());
  gleich(w.mission.id, MS[0].id); gleich(w.nr, 1); gleich(w.neu, true); gleich(w.abgeschlossen, false); gleich(w.sterneZuletzt, null);
  gleich(w.akt.nr, 1);
});

test("nach Sieg in Mission 1: Weiterspielen = Mission 2, Sterne der zuletzt gespielten Mission", () => {
  const k = stand(1, 3);
  const w = weiterspielen(K, k);
  gleich(w.mission.id, MS[1].id); gleich(w.nr, 2); gleich(w.neu, false); gleich(w.sterneZuletzt, 3);
});

test("zuletzt gespielt: laut kamp.zuletzt, wenn dort ein Ergebnis liegt – sonst die letzte gewonnene", () => {
  const k = stand(3, 1); k.missionen[MS[0].id].sterne = 3; k.zuletzt = { mission: MS[0].id };
  gleich(weiterspielen(K, k).sterneZuletzt, 3, "M1 zuletzt wiederholt");
  k.zuletzt = { mission: MS[3].id };   // laufende Mission ohne Ergebnis → letzte gewonnene (M3: 1 Stern)
  gleich(weiterspielen(K, k).sterneZuletzt, 1);
  k.zuletzt = { kampagne: true };
  gleich(weiterspielen(K, k).sterneZuletzt, 1);
});

test("Sieg in Mission 3 → Mission 4; die Mission davor mit Lücke zählt nicht (nur offene, nicht gewonnene)", () => {
  const k = stand(3);
  gleich(weiterspielen(K, k).nr, 4);
  const luecke = MI.neueKampagne(); luecke.missionen[MS[1].id] = { sterne: 1, ruhm: 1 };   // M2 ohne M1: M2 bleibt gesperrt
  gleich(weiterspielen(K, luecke).nr, 1, "erste offene Mission ohne Sieg");
});

test("Akt-Wechsel: nach Mission 5 mit genug Sternen → Mission 6 in Akt 2; zu wenig Sterne → letzte offene Mission, „wiederholen“", () => {
  const w = weiterspielen(K, stand(5, 2));   // 10 Sterne ≥ 8
  gleich(w.nr, 6); gleich(w.akt.nr, 2); gleich(w.wiederholen, false);
  const arm = weiterspielen(K, stand(5, 1));   // 5 Sterne < 8: Akt 2 gesperrt
  gleich(arm.wiederholen, true); gleich(arm.nr, 5, "letzte offene Mission zum Wiederholen");
  gleich(arm.abgeschlossen, false);
});

test("alles gewonnen → abgeschlossen, keine Mission", () => {
  const w = weiterspielen(K, stand(MS.length, 3));
  gleich(w.abgeschlossen, true); gleich(w.mission, null); gleich(w.sterneZuletzt, 3);
  const fast = weiterspielen(K, stand(MS.length - 1, 3));
  gleich(fast.abgeschlossen, false); gleich(fast.nr, MS[MS.length - 1].nr, "Gegenprobe: eine fehlt noch");
});

test("kaputter/leerer Stand bricht nicht ab", () => {
  gleich(weiterspielen(K, null).nr, 1);
  gleich(weiterspielen(K, { missionen: {} }).nr, 1);
});

test("Sternsumme „n von m“: beste Wertung je Mission, 3 je Mission als Höchstwert", () => {
  gleich(sterneStand(K, MI.neueKampagne()), { n: 0, max: MS.length * 3 });
  gleich(sterneStand(K, stand(2, 3)), { n: 6, max: MS.length * 3 });
  const k = stand(3, 1); k.missionen[MS[1].id].sterne = 3;
  gleich(sterneStand(K, k).n, 5, "1 + 3 + 1");
  gleich(sterneZeichen(2), "★★☆"); gleich(sterneZeichen(0), "☆☆☆");
});

test("Akt einer Mission aus der Weltkarte", () => {
  gleich(aktVon(K, MS[0]).nr, 1); gleich(aktVon(K, MS[5]).nr, 2);
  gleich(aktVon(K, MS[5]).name, "Hrafnkels Rache");
});

test("Texte Deutsch: Weiterspielen, Kampagne, Mehrspieler", () => {
  spracheFestlegen("de");
  const n = startTexte(K, MI.neueKampagne());
  gleich(n.haupt.klein, "Weiterspielen"); gleich(n.haupt.titel, MS[0].titel); gleich(n.haupt.zeile, "Mission 1 · Akt 1"); gleich(n.haupt.knopf, "▶ Starten");
  gleich(n.kampagne.titel, "Kampagne"); gleich(n.kampagne.zeile, "Weltkarte · 0 von " + MS.length * 3 + " ★");
  gleich(n.mehrspieler.bald, "bald"); gleich(n.mehrspieler.titel, "Mehrspieler");
  const m = startTexte(K, stand(2, 2));
  gleich(m.haupt.zeile, "Mission 3 · Akt 1 · ★★☆ zuletzt");
  gleich(m.kampagne.zeile, "Weltkarte · 4 von " + MS.length * 3 + " ★");
  const fertig = startTexte(K, stand(MS.length, 3));
  gleich(fertig.haupt.titel, "Kampagne abgeschlossen"); gleich(fertig.haupt.knopf, "🗺 Zur Weltkarte");
  gleich(spruch().join(""), "Das Herdfeuer ist erloschen. Entfache es neu.");
  gleich(mehrspielerArten().map((a) => a.name), ["Koop gegen Bosse", "Mit Freunden gegen KI", "Rangliste", "Duell"]);
});

test("Texte Englisch: übersetzt, ohne Umlaute, Missionsname aus _en", () => {
  spracheFestlegen("en");
  try {
    const n = startTexte(K, MI.neueKampagne());
    gleich(n.haupt.knopf, "▶ Start"); gleich(n.haupt.zeile, "Mission 1 · Act 1"); gleich(n.haupt.titel, MS[0].titel_en);
    gleich(n.kampagne.zeile, "World map · 0 of " + MS.length * 3 + " ★"); gleich(n.mehrspieler.bald, "soon");
    gleich(spruch().join(""), "The Hearth-Fire has gone out. Rekindle it.");
    const m = startTexte(K, stand(2, 3));
    gleich(m.haupt.zeile, "Mission 3 · Act 1 · ★★★ last played");
    const fertig = startTexte(K, stand(MS.length, 3));
    gleich(fertig.haupt.titel, "Campaign complete");
    const alle = JSON.stringify([n, m, fertig, spruch(), mehrspielerArten()]);
    wahr(!UMLAUT.test(alle), "keine Umlaute im Englischen: " + (alle.match(/.{0,20}[äöüÄÖÜß].{0,20}/) || [""])[0]);
    wahr(mehrspielerArten().every((a) => a.name && a.text), "alle vier Arten haben Name und Text");
    gleich(mehrspielerArten().length, 4);
  } finally { spracheFestlegen("de"); }
});

test("Gegenprobe: Deutsch und Englisch unterscheiden sich, Deutsch hat die Umlaute (Prüfung ist nicht blind)", () => {
  spracheFestlegen("de"); const de = JSON.stringify([startTexte(K, MI.neueKampagne()), spruch(), mehrspielerArten()]);
  spracheFestlegen("en"); const en = JSON.stringify([startTexte(K, MI.neueKampagne()), spruch(), mehrspielerArten()]);
  spracheFestlegen("de");
  wahr(de !== en); wahr(UMLAUT.test(de), "deutsche Texte enthalten Umlaute (Gegenprobe der Englisch-Prüfung)");
});

test("Wann erscheint der Startbildschirm: nur ohne Direktlink, Mitschauen und Bot", () => {
  gleich(startseiteZeigen(""), true); gleich(startseiteZeigen("?konto=pflicht"), true); gleich(startseiteZeigen("?lang=en"), true);
  gleich(startseiteZeigen("?mission=m1_ankunft"), false);
  gleich(startseiteZeigen("?mission=m9_silber&bot=normal"), false);
  gleich(startseiteZeigen("?bot=normal"), false);
  gleich(startseiteZeigen("?karte=espenhain_tal"), false);
  gleich(startseiteZeigen("?ansicht=kampagne"), false);
  gleich(startseiteZeigen("?zuschauen=ABC123"), false);
  gleich(startseiteZeigen("?ansicht=etwas"), true, "unbekannte Ansicht → Start");
});

test("Discord-Link", () => { gleich(DISCORD_LINK, "https://discord.gg/DJ2pAPMkG8"); });
