// Freies Spiel „1 gegen 1“: Auswahl, eigene Dörfer, Stammsitz, Ränge, Angriffe, Sieg – und keine Sackgasse, egal was der Gegner besitzt
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test, gleich, wahr } from "./pruef.js";
import { KARTEN, GEGNER_ARTEN, TEMPI, neueAuswahl, auswahlPruefen, speicherName, alleSpeicherNamen, karteVorbereiten, gebietsPlan } from "../src/logik/freiesspiel.js";
import { waehleGegner, waehlePlatz, waehleKarte, waehleBauen, adresse, ausAdresse } from "../src/logik/kriegsrat.js";
import { gegnerSatz } from "../src/logik/gegnerwahl.js";
import { speichern, laden, liste, gespeicherteKarten, zusammenfassung } from "../src/logik/spielstaende.js";
import { gegnerAnlegen, gegnerTakt, gegnerRang, gegnerBesiegt, gegnerInfo, gegnerZeilen, ersterAngriffMin, rangWerte, ERSTER_ANGRIFF_S, TEMPO, START_WACHE } from "../src/logik/gegner.js";
import { SCHLUESSEL_MUSTER } from "../server/konto.js";
import { erzeugeKarte, grenztAnEigenes } from "../src/logik/gebietskarte.js";
import { fortschritt, angepasst, zielText, freiAus, rang, rangName } from "../src/logik/aufstieg.js";
import { FELDER } from "../src/logik/aufstiegdaten.js";
import { zufallAus } from "../src/logik/forderungenrunde.js";
import { meisterZiele, meistern } from "../src/logik/meistern.js";
import * as W from "../src/logik/wirtschaft.js";
import * as A from "../src/logik/armee.js";
import * as KI from "../src/logik/ki.js";
import { spracheFestlegen } from "../src/sprache.js";

console.log("Freies Spiel, 1 gegen 1 (tests/gegner.test.js):");
const lies = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8"), j = (f) => JSON.parse(lies("src/daten/" + f));
const T = j("gebietsthemen.json"), D = j("gebaeude.json"), E = j("einheiten.json"), KAMP = { missionen: { m5_gluttal: {}, m10_eisriese: {} } };
const G = (platz = 1, tempo = "gleich", fraktion = "raben") => ({ platz, fraktion, tempo });
const roh = Object.fromEntries(KARTEN.map((k) => [k.id, j("karten/" + k.id + ".json")]));
function start(karteId = "zwillingsufer", platz = 0, gegner = G(), runde = 0) {
  const def = karteVorbereiten(roh[karteId], { karte: karteId, platz, vorrat: "normal", runde, gegner }), karte = erzeugeKarte(def, T), z = W.neueWirtschaft(karte, def, D);
  z.frei = { platz, vorrat: "normal", bauen: "offen", ...(gegner ? { gegner: { ...gegner } } : {}) };
  A.armeeAnlegen(karte, z, E, T); KI.kiAnlegen(karte, z, D, E, T, def); gegnerAnlegen(karte, z, D);
  return { def, karte, z };
}
const schritt = ({ karte, z }, s = 0.5) => { W.takt(karte, z, D, s); return [...A.armeeTakt(karte, z, D, E, T, s), ...KI.kiTakt(karte, z, D, E, T, s), ...gegnerTakt(karte, z, D, E, T, s)]; };
const lauf = (sp, sek, je) => { const ev = []; for (let t = 0; t < sek; t += 0.5) for (const e of schritt(sp)) { ev.push({ ...e, t: sp.z.ki.zeit }); je?.(e); } return ev; };
const raben = (z) => z.armee.einheiten.filter((u) => u.clan === "raben");

// ---------- Auswahl, Adresse, Speicher ----------
test("Auswahl: Gegner nur auf einem fremden Startplatz, mit bekannter Fraktion und bekanntem Tempo; alles andere ist friedlich", () => {
  gleich([neueAuswahl().gegner, neueAuswahl().modus], [null, "friedlich"]); gleich(TEMPI, ["langsam", "gleich", "schnell"]); wahr(GEGNER_ARTEN.includes("raben"));
  const mit = (gegner, mehr) => auswahlPruefen({ karte: "zwillingsufer", platz: 0, ...mehr, gegner }, KAMP);
  gleich([mit(G()).gegner, mit(G()).modus], [G(), "gegner"]); gleich(Object.keys(mit({ ...G(), boese: 1 }).gegner), ["platz", "fraktion", "tempo"]);
  for (const g of [undefined, null, "raben", 1, {}, G(0), G(2), G(-1), G(1.5), G("1"), G(1, "rasend"), G(1, undefined, "wölfe"), { platz: 1 }, G(1, "toString"), []]) gleich([mit(g).gegner, mit(g).modus], [null, "friedlich"], JSON.stringify(g));
  gleich(auswahlPruefen({ karte: "vierwinde", platz: 0, gegner: G(3) }, {}).gegner, null, "gesperrte Karte: zurück auf Zwillingsufer, dort gibt es keinen vierten Platz");
});
test("Kriegsrat: Gegner wählen, ändern, abwählen; auf seinen Platz setzen tauscht; andere Karte sucht ihm einen Platz", () => {
  let a = waehleGegner({ ...neueAuswahl(), karte: "dreibund" }, {}, KAMP); gleich(a.gegner, G(1));
  a = waehleGegner(a, { platz: 2 }, KAMP); a = waehleGegner(a, { tempo: "schnell" }, KAMP); gleich([a.gegner, a.modus], [G(2, "schnell"), "gegner"]);
  gleich(waehleGegner(a, { platz: 0 }, KAMP).gegner, a.gegner, "eigener Platz ändert nichts");
  gleich([waehlePlatz(a, 2, KAMP).platz, waehlePlatz(a, 2, KAMP).gegner.platz], [2, 0]); gleich(waehlePlatz(a, 1, KAMP).gegner, G(2, "schnell"));
  gleich(waehleKarte(a, "zwillingsufer", KAMP).gegner, G(1, "schnell")); gleich(waehleBauen(a, "aufstieg", KAMP).gegner, a.gegner);
  gleich([waehleGegner(a, null, KAMP).gegner, waehleGegner(a, null, KAMP).modus], [null, "friedlich"]);
});
test("Adresse: mit Gegner hin und zurück, ohne Gegner genau wie bisher, Unsinn ist friedlich", () => {
  const a = auswahlPruefen({ karte: "dreibund", platz: 0, vorrat: "viel", bauen: "aufstieg", gegner: G(1) }, KAMP);
  gleich(adresse(a), "./?frei=dreibund&platz=1&vorrat=viel&bauen=aufstieg&gegner=raben-2-gleich"); gleich(ausAdresse(adresse(a), KAMP), a);
  gleich(adresse({ ...a, gegner: null }), "./?frei=dreibund&platz=1&vorrat=viel&bauen=aufstieg");
  for (const g of ["raben-1-gleich", "raben-9-gleich", "raben-2", "raben-2-gleich-x", "wolf-2-gleich", "", "%00"]) gleich(ausAdresse("?frei=dreibund&platz=1&gegner=" + g, KAMP).gegner, null, g);
});
test("Satz unter der Karte nennt den Gegner, deutsch und englisch", () => {
  const a = auswahlPruefen({ karte: "zwillingsufer", platz: 0, gegner: G() }, KAMP);
  spracheFestlegen("de"); wahr(/Gegen den Rabenclan \(Mittel\) auf Platz 2/.test(gegnerSatz(a)), gegnerSatz(a));
  spracheFestlegen("en"); wahr(/Against the Raven Clan \(Medium\) on spot 2/.test(gegnerSatz(a)), gegnerSatz(a)); spracheFestlegen("de");
});
test("Eigene Dörfer: friedlich und gegen einen Gegner liegen getrennt, der Server nimmt alle Namen an", () => {
  const namen = alleSpeicherNamen(); gleich(new Set(namen).size, 12); for (const n of namen) wahr(SCHLUESSEL_MUSTER.test(n), n);
  for (const k of KARTEN) for (const bauen of ["offen", "aufstieg"]) for (const gegner of [null, G()]) wahr(namen.includes(speicherName({ karte: k.id, bauen, gegner })));
  gleich(speicherName({ karte: "dreibund", bauen: "offen", gegner: null }), "skaldenfeld-heerfahrt-dreibund"); gleich(speicherName({ karte: "dreibund", bauen: "aufstieg", gegner: G() }), "skaldenfeld-heerfahrt-dreibund_aufstieg_gegner");
});
test("Speicherplätze geben den Gegner zurück, Unsinn im Stand gilt als friedlich", () => {
  const { z } = start(), m = new Map(), sp = { lies: (k) => m.get(k) ?? null, setze: (k, v) => m.set(k, v), loesche: (k) => m.delete(k) };
  wahr(speichern(sp, 2, W.speichern(z), "Krieg", 5).ok); gleich(laden(sp, "zwillingsufer", 2).frei.gegner, G()); gleich(liste(sp, "zwillingsufer")[1].gegner, G());
  gleich(gespeicherteKarten(sp, "dreibund").map((k) => [k.karte, k.plaetze.map((p) => [p.nr, p.gegner])]), [["zwillingsufer", [[2, G()]]]], "Fenster je Karte kennt den Gegner"); gleich(liste(sp, "vierwinde").every((p) => p.leer), true, "andere Karte bleibt frei");
  z.frei.gegner.platz = 0; gleich(zusammenfassung(W.speichern(z)).frei.gegner, null); delete z.frei.gegner; gleich(zusammenfassung(W.speichern(z)).frei.gegner, null);
});

test("Angepasste Zahl „n Gebiete besitzen“: Kachel (auch am Handy), Fußleiste und Zwischenziele nennen dieselbe, ein einzelnes Gebiet in der Einzahl", () => {
  const { karte, z } = start("dreibund", 0, G(2)); let n = 0; for (const g of karte.gebiete) if (z.besitz[g.id] === "neutral" && n++ < 2) z.besitz[g.id] = "gegner";   // er hat 3 Gebiete
  const felder = FELDER.filter((f) => f.bedingung.art === "gebiete"); wahr(felder.length >= 3);
  for (const f of felder) { const soll = Math.max(1, f.bedingung.n - 2); gleich(fortschritt(f.bedingung, z, karte).soll, soll, f.id); gleich(zielText(f.bedingung, (x) => x, z), soll === 1 ? "1 Gebiet besitzen" : soll + " Gebiete besitzen", f.id); }
  const h = readFileSync(new URL("../src/darstellung/aufstieghandy.js", import.meta.url), "utf8");
  wahr(h.includes("p = fortschritt(f.bedingung, z, karte)") && h.includes('p.ist + " / " + p.soll') && !h.includes("bedingung.n"), "Kachel am Handy nimmt die Zahl aus fortschritt(), nie die rohe");
});
test("Handy quer: Zielliste endet über den Knöpfen, Meldungen stehen bei offener Liste neben der Titelzeile; „⌂ Start“ ist mindestens 44 × 44 px", () => {
  const h = readFileSync(new URL("../heerfahrt.html", import.meta.url), "utf8");
  wahr(/\.k-start\{[^}]*min-width:44px;min-height:44px/.test(h), "⌂ Start");
  wahr(/#frei-ziele:not\(\.zu\):not\(\[hidden\]\)\{[^}]*max-height:calc\(100dvh - 232px/.test(h), "Liste begrenzt, in Missionen bleibt sie versteckt");
  wahr(/:is\(#frei-ziele,#ziele\):not\(\.zu\):not\(\[hidden\]\) ~ \.toasts\{position:absolute/.test(h), "Meldungen");
});

// ---------- Aufbau ----------
test("Jeder Startplatz gegen jeden anderen: Stammsitz mit Langhaus, Startgebäuden, Jarl Hrafnkel und Wache; Rest neutral mit unveränderten Bedingungen", () => {
  for (const k of KARTEN) for (let p = 0; p < k.plaetze; p++) for (let q = 0; q < k.plaetze; q++) if (p !== q) {
    const wo = k.id + " " + p + "/" + q, { karte, z } = start(k.id, p, G(q)), fried = start(k.id, p, null), heim = roh[k.id].startplaetze[q];
    gleich(Object.keys(z.besitz).filter((g) => z.besitz[g] === "gegner"), [heim], wo); gleich(Object.values(z.besitz).filter((b) => b === "spieler").length, 1, wo);
    const bauten = z.ki.bebaut[heim].filter(Boolean).map((b) => b.typ); gleich(bauten, ["langhaus", "holzfaeller", "jaeger"], wo);
    gleich(raben(z).map((u) => u.typ).sort(), [...START_WACHE].sort(), wo); wahr(raben(z).every((u) => u.heim === heim), wo); wahr(z.ki.raben.aktiv && gegnerRang(z) === 1, wo);
    for (const g of karte.gebiete) if (g.id !== heim) gleich(g.eroberung, fried.karte.gebiete.find((x) => x.id === g.id).eroberung, wo + " " + g.id);
    wahr(W.kannBesetzen(karte, z, heim, T).kampf, wo + ": Stammsitz nur im Kampf"); gleich(gegnerInfo(karte, z).gebiete, [heim]);
  }
});
test("Friedlich bleibt friedlich: gleiche Kartendaten mit gegner null oder ohne Feld, kein Gegner-Zustand; die Kampagne bekommt keine der neuen Einstellungen", () => {
  const a = { karte: "dreibund", platz: 1, vorrat: "normal" }; gleich(karteVorbereiten(roh.dreibund, { ...a, gegner: null }), karteVorbereiten(roh.dreibund, a)); gleich(karteVorbereiten(roh.dreibund, { ...a, gegner: G(1) }), karteVorbereiten(roh.dreibund, a), "eigener Platz");
  const f = start("dreibund", 1, null); wahr(f.def.friedlich && !f.def.ki && f.z.gegner === undefined && !("gegner" in f.z.frei)); gleich([gegnerRang(f.z), gegnerInfo(f.karte, f.z), gegnerTakt(f.karte, f.z, D, E, T, 1)], [0, null, []]);
  for (const feld of ["stufen_ertrag", "wohnen_je_stufe", "besetzen_kosten", "max_gebiete", "naechstes_zuerst", "land_zuerst", "heer_vor_sparen", "verteidigen", "rueckzug_anteil", "vorsicht", "ungeduld_s", "nur_heer_zaehlt", "kai_frei"]) wahr(!(feld in KI.KI_STANDARD.raben), feld);
  gleich(A.wirksameWerte(f.z, E, { typ: "gegner_krieger", seite: "gegner", clan: "raben" }).angriff, E.einheiten.gegner_krieger.angriff);
});

// ---------- Verlauf: untätiger Spieler, 45 Minuten bei „gleich“ ----------
const V = start("dreibund", 0, G(1)), vLog = [], raenge = [];
V.z.besitz.schneekamm = "spieler"; V.z.lager.nahrung = 9e4;   // ein Grenzgebiet, das er angreifen kann
vLog.push(...lauf(V, 1500)); const mitte = JSON.stringify(V.z); vLog.push(...lauf(V, 1200)); for (const e of vLog) if (e.art === "gegnerRang") raenge.push(e);
test("Ränge: 1 bis mindestens 3 in 45 Minuten, jeder nur einmal gemeldet, nie zurück", () => {
  wahr(raenge.length >= 2, "Ränge: " + raenge.length); gleich(raenge.map((e) => e.rang), raenge.map((_, i) => i + 2)); gleich(gegnerRang(V.z), raenge.length + 1);
  const z = V.z, vor = gegnerRang(z), kopie = JSON.parse(JSON.stringify(z)); for (const g of Object.keys(kopie.besitz)) if (kopie.besitz[g] === "gegner" && g !== kopie.ki.raben.heim) kopie.besitz[g] = "neutral";
  kopie.ki.zeit = 60; gegnerTakt(V.karte, kopie, D, E, T, 0.5); gleich(gegnerRang(kopie), vor, "Land verloren: Rang bleibt"); spracheFestlegen("de"); gleich(gegnerInfo(V.karte, z).rangName, rangName(vor));
});
test("Er wächst: mehr Gebiete, mehr Krieger, ausgebaute Gebäude, nie mehr als sein Rang erlaubt", () => {
  const i = gegnerInfo(V.karte, V.z); wahr(i.gebiete.length >= 4, "Gebiete " + i.gebiete.length); wahr(i.krieger >= 12, "Krieger " + i.krieger);
  const st = i.gebiete.flatMap((g) => V.z.ki.bebaut[g]).filter(Boolean).map((b) => b.stufe); wahr(Math.max(...st) === 2, "höchste Stufe " + Math.max(...st));
  wahr(raben(V.z).filter((u) => u.rolle === "heer").length <= rangWerte(gegnerRang(V.z), "gleich", 9).max_krieger);
  for (const g of V.karte.gebiete) g.bauplaetze.forEach((p, nr) => { if (p.kai) wahr(!V.z.ki.bebaut[g.id][nr], "Kai bleibt frei: " + g.id); });
});
test("Harmlos am Anfang: kein Angriff in Rang 1 und in den ersten zehn Minuten, danach greift er an und nimmt ein unverteidigtes Gebiet", () => {
  const erster = vLog.find((e) => e.art === "kiAngriff"), zwei = raenge[0]; wahr(erster, "greift nie an"); wahr(erster.t >= ERSTER_ANGRIFF_S && ERSTER_ANGRIFF_S >= 600 && erster.t > zwei.t, "erster Angriff nach " + erster.t + " s");
  wahr(vLog.some((e) => e.art === "verloren" && e.gid === "schneekamm"));
});
test("Neu geladen geht es genauso weiter wie ohne Unterbrechung", () => {
  const def = karteVorbereiten(roh.dreibund, { karte: "dreibund", platz: 0, vorrat: "normal", gegner: G(1) }), karte = erzeugeKarte(def, T), z = W.laden(mitte, karte);
  A.armeeAnlegen(karte, z, E, T); KI.kiAnlegen(karte, z, D, E, T, def); gegnerAnlegen(karte, z, D);
  gleich([gegnerRang(z), z.ki.raben.cfg.max_krieger], [JSON.parse(mitte).gegner.rang, rangWerte(gegnerRang(z), "gleich", 9).max_krieger], "gleich nach dem Laden gelten die Werte seines Rangs"); wahr(gegnerRang(z) > 1); lauf({ karte, z }, 1200);
  gleich([z.besitz, gegnerRang(z), z.ki.raben.lager, raben(z).length], [V.z.besitz, gegnerRang(V.z), V.z.ki.raben.lager, raben(V.z).length]);
});
test("Tempo: langsam greift später an als schnell, schnell darf mehr Krieger haben", () => {
  const erster = (tempo) => { const sp = start("zwillingsufer", 0, G(1, tempo)); sp.z.besitz.furtwest = "spieler"; sp.z.lager.nahrung = 9e4; let t = null; for (let s = 0; s < 1500 && t === null; s += 0.5) if (schritt(sp).some((e) => e.art === "kiAngriff")) t = sp.z.ki.zeit; return t; };
  const s = erster("schnell"), l = erster("langsam"); wahr(s && l && s < l && l >= ERSTER_ANGRIFF_S / TEMPO.langsam.faktor && s >= ERSTER_ANGRIFF_S / TEMPO.schnell.faktor, s + " / " + l);
  for (let r = 1; r <= 4; r++) wahr(rangWerte(r, "schnell", 9).max_krieger >= rangWerte(r, "langsam", 9).max_krieger);
  for (const tempo of TEMPI) for (let r = 2; r <= 4; r++) { const a = rangWerte(r - 1, tempo, 9), b = rangWerte(r, tempo, 9); wahr(b.max_krieger > a.max_krieger && b.max_gebiete >= a.max_gebiete && b.angriff_pause_s <= rangWerte(2, tempo, 9).angriff_pause_s && b.max_krieger >= b.min_heer_angriff, tempo + " " + r); }
});
test("Kampfwerte: kleiner Zuschlag je Rang, nur für seine Krieger", () => {
  const { karte, z } = start(), w = (typ, clan) => A.wirksameWerte(z, E, { typ, clan, seite: clan === "raben" ? "gegner" : "spieler" }), vor = w("gegner_krieger", "raben").angriff, ich = w("krieger", undefined).angriff;
  let alt = vor; for (const min of [13, 31, 53]) { z.ki.zeit = min * 60; gegnerTakt(karte, z, D, E, T, 0.5); const neu = w("gegner_krieger", "raben").angriff; wahr(neu > alt && neu - alt <= 2, min + " min: " + alt + " → " + neu); alt = neu; }
  gleich([gegnerRang(z), w("krieger", undefined).angriff], [4, ich]);
});

test("Zeilen für die Zielliste: Name, Rang, Gebiete, nächster Angriff; nach dem Sieg und friedlich keine", () => {
  const sp = start(), { karte, z } = sp, zl = () => gegnerZeilen(gegnerInfo(karte, z), (g) => "<" + g + ">"); spracheFestlegen("de");
  gleich(zl(), { stand: "Rabenclan: Siedlung (Rang 1), 1 Gebiet", greiftAn: false, angriff: "Plant noch keinen Angriff" });
  z.gegner.rang = 2; z.besitz.furtost = "gegner"; const in_ = (s) => { z.ki.raben.naechsterAngriff = z.ki.zeit + s; return zl().angriff; };
  gleich([zl().stand, in_(200), in_(59), in_(0), in_(-50)], ["Rabenclan: Dorf (Rang 2), 2 Gebiete", "Angriff frühestens in 3 min", "Angriff frühestens in weniger als 1 min", "Kann jederzeit angreifen", "Kann jederzeit angreifen"]);
  z.ki.raben.feldzug = { art: "verteidigung", gid: "furtost" }; gleich(zl().greiftAn, false); z.ki.raben.feldzug = { art: "angriff", gid: "westufer" }; gleich([zl().greiftAn, zl().angriff], [true, "Greift an: <westufer>"]);
  spracheFestlegen("en"); gleich([zl().stand, zl().angriff], ["Raven Clan: Village (rank 2), 2 territories", "Attacking: <westufer>"]); spracheFestlegen("de");
  z.gegner.besiegt = true; gleich([zl(), gegnerZeilen(null)], [null, null]); gleich(TEMPI.map(ersterAngriffMin), [17, 12, 9]);
});

// ---------- Kampf, Sieg ----------
test("Keine Niederlage: Seine Krieger stehen zwei Minuten allein in deinem Langhaus-Gebiet, es bleibt deins", () => {
  const sp = start(), { karte, z } = sp, m = karte.gebiete.find((g) => g.id === "westufer").mitte; z.siedler = 0; z.armee.einheiten = z.armee.einheiten.filter((u) => u.seite !== "spieler");
  const steh = () => { for (const u of z.armee.einheiten.filter((x) => x.da)) { u.x = m.x + 1.5; u.y = m.y + 1.5; u.ziel = null; u.pfad = []; } }; for (let i = 0; i < 3; i++) A.einheitErzeugen(z, E, "gegner_krieger", { x: m.x + 1.5, y: m.y + 1.5 }, { clan: "raben", rolle: "garnison", da: true });
  const ev = lauf(sp, 120, steh); gleich(z.besitz.westufer, "spieler"); wahr(!z.verloren && !ev.some((e) => e.art === "langhausVerloren"));
});
test("Verteidigung: Steht deine Armee in seinem Land, rückt sein Heer aus", () => {
  const sp = start(), { karte, z } = sp; z.besitz.furtost = "gegner"; const o = karte.gebiete.find((g) => g.id === "ostufer").mitte, f = karte.gebiete.find((g) => g.id === "furtost").mitte;
  for (let i = 0; i < 4; i++) A.einheitErzeugen(z, E, "gegner_krieger", { x: o.x + 1.5, y: o.y + 1.5 }, { clan: "raben", rolle: "heer" }); A.einheitErzeugen(z, E, "krieger", { x: f.x + 0.5, y: f.y + 0.5 });
  const ev = lauf(sp, 12); wahr(ev.some((e) => e.art === "kiFeldzug" && e.ziel === "verteidigung" && e.gid === "furtost"));
});
test("Sieg: sein letztes Gebiet fällt → genau ein Ereignis, seine Leute sind weg, er kommt nicht zurück; „Karte meistern“ verlangt es", () => {
  const sp = start("zwillingsufer", 0, G()), { karte, z } = sp; lauf(sp, 60);
  const ziel = () => meisterZiele(z, karte).find((x) => x.id === "gegner"); gleich([ziel().ist, ziel().soll, ziel().erfuellt], [0, 1, false]);
  z.bebaut.westufer[0].stufe = 3; for (const g of karte.gebiete) if (g.id !== "ostufer") z.besitz[g.id] = "spieler"; gleich(meistern(z, karte, {}).neu, false, "Gegner lebt noch");
  // echter Kampf um den Stammsitz
  const m = karte.gebiete.find((g) => g.id === "furtost").mitte; for (let i = 0; i < 30; i++) A.einheitErzeugen(z, E, "berserker", { x: m.x + 0.5, y: m.y + 0.5 });
  A.befehl(karte, z, E, T, z.armee.einheiten.filter((u) => u.seite === "spieler").map((u) => u.id), { art: "gebiet", gid: "ostufer" }); const kampf = lauf(sp, 240);
  gleich(z.besitz.ostufer, "spieler"); gleich(kampf.filter((e) => e.art === "gegnerBesiegt").length, 1); wahr(gegnerBesiegt(z) && gegnerInfo(karte, z).besiegt && ziel().erfuellt); gleich(raben(z).length, 0);
  z.ki.uebernahmen = ["furtwest"]; z.besitz.ostbruch = "neutral"; const danach = lauf(sp, 1200); wahr(!danach.some((e) => /^(ki|gegner)/.test(e.art)), "danach still"); wahr(!Object.values(z.besitz).includes("gegner")); z.besitz.ostbruch = "spieler"; wahr(meistern(z, karte, {}).neu);
  const neu = W.laden(W.speichern(z), karte); KI.kiAnlegen(karte, neu, D, E, T, sp.def); gegnerAnlegen(karte, neu, D); gleich(lauf({ karte, z: neu }, 60).filter((e) => e.art === "gegnerBesiegt").length, 0, "auch nach dem Laden nicht noch einmal");
});
test("Nach dem Sieg zieht auch sein Heer draußen ab, begonnene Eroberungen enden", () => {
  const sp = start(), { karte, z } = sp, m = karte.gebiete.find((g) => g.id === "furtwest").mitte; A.einheitErzeugen(z, E, "gegner_krieger", { x: m.x + 0.5, y: m.y + 0.5 }, { clan: "raben", rolle: "heer" });
  for (const g of karte.gebiete) z.besitz[g.id] = "spieler"; z.eroberung = { furtwest: { von: "raben", t: 5 } }; gegnerTakt(karte, z, D, E, T, 0.5); gleich([raben(z).length, z.eroberung, gegnerBesiegt(z)], [0, {}, true]);
});
test("Neutrale Gebiete nimmt er nach eigenen Regeln: Deine Bedingungen und Kosten (Stahl, Eisen) halten ihn nicht auf", () => {
  const sp = start(), { karte, z } = sp; for (const g of karte.gebiete) if (g.eroberung?.art === "besetzen") g.eroberung = { art: "besetzen", kosten: { stahl: 99 }, braucht: [{ art: "krieger", n: 99 }] };
  const ev = lauf(sp, 700); wahr(ev.some((e) => e.art === "kiBesetzt"), "besetzt nichts");
});
test("Stammsitz verloren, Land übrig: Er sammelt sich im größten Gebiet und ist noch nicht besiegt", () => {
  const sp = start(), { z } = sp; z.besitz.ostufer = "spieler"; z.besitz.ostwiese = "gegner"; const ev = lauf(sp, 5); gleich(z.ki.raben.heim, "ostwiese"); wahr(!gegnerBesiegt(z) && !ev.some((e) => e.art === "gegnerBesiegt"));
});

// ---------- Keine Sackgasse ----------
test("„n Gebiete besitzen“ zählt sein Land nicht mit; Anzeige und Prüfung nennen dieselbe Zahl; ohne Gegner unverändert", () => {
  const { karte, z } = start(), b = { art: "gebiete", n: 4 }; z.besitz.furtost = "gegner"; spracheFestlegen("de");
  gleich([angepasst(b, z, true).n, angepasst(b, z).n, fortschritt(b, z, karte).soll], [2, 3, 3]); wahr(zielText(b, (x) => x, z).startsWith("3 ") && zielText(b, (x) => x).startsWith("4 "));
  const w = W.besetzenBraucht(karte, z, "furtost", T); gleich(w.find((x) => x.bedingung.art === "gebiete").soll, 2); wahr(w.some((x) => x.text.startsWith("2 Gebiete")));
  const f = start("zwillingsufer", 0, null); f.z.besitz.furtost = "gegner"; gleich(fortschritt(b, f.z, f.karte).soll, 4, "nur gegen einen Gegner"); gleich(angepasst({ art: "krieger", n: 4 }, z), { art: "krieger", n: 4 });
});
// Was ist mit den eigenen Gebieten erreichbar? Wie in forderungen.test.js, dazu: Mit einer Kriegerhalle lassen sich angrenzende Gebiete des Gegners erobern
function durchspielen(karte, z, aufstieg, kampf, passe = angepasst) {
  const mein = () => karte.gebiete.filter((g) => z.besitz[g.id] === "spieler"), felder = [], frei = () => (aufstieg ? freiAus(felder) : z.freigeschaltet);
  const steht = (typ, stufe) => (frei()[typ] || 0) >= stufe && mein().some((g) => { const d = D.gebaeude[typ]; return (!d.themen || d.themen.includes(g.thema)) && (!d.rohstoff || d.rohstoff.some((r) => g.ressourcen[r] > 0)) && (!d.nur_kai || g.bauplaetze.some((x) => x.kai)); });
  const erz = (r) => steht("mine", 1) && mein().some((g) => g.ressourcen[r] > 0);
  const ware = { nahrung: () => true, holz: () => true, stein: () => steht("steinmetz", 1), kupfererz: () => erz("kupfererz"), zinnerz: () => erz("zinnerz"), eisenerz: () => erz("eisenerz"), silber: () => steht("handelsposten", 1), kohle: () => steht("koehlerei", 1),
    bronze: () => steht("schmelze", 1) && erz("kupfererz") && erz("zinnerz"), eisen: () => steht("schmelze", 2) && erz("eisenerz"), stahl: () => steht("schmelze", 3) && erz("eisenerz") && steht("koehlerei", 1) };
  const geht = (b) => (b.art === "krieger" ? steht("kriegerhalle", 1) : b.art === "gebiete" ? mein().length >= b.n : b.art === "gebaeude" ? steht(b.typ, b.stufe) : b.art === "lager" ? ware[b.ware]() : b.art === "merkmal" ? fortschritt(b, z, karte).erfuellt : b.art === "bewohner" || b.art === "ruhm");
  for (let neu = true; neu;) {
    neu = false;
    for (const g of karte.gebiete) if (z.besitz[g.id] === "neutral" && grenztAnEigenes(karte, z, g.id) && Object.keys(g.eroberung.kosten).every((w) => ware[w]()) && g.eroberung.braucht.every((b) => geht(passe(b, z, true)))) { z.besitz[g.id] = "spieler"; neu = true; }
    if (kampf && !neu && steht("kriegerhalle", 1)) { const g = karte.gebiete.find((x) => z.besitz[x.id] === "gegner" && grenztAnEigenes(karte, z, x.id)); if (g) { z.besitz[g.id] = "spieler"; neu = true; } }
    if (aufstieg) for (const f of FELDER) if (!felder.includes(f.id) && f.rang <= rang(felder) && f.braucht.every((v) => felder.includes(v)) && geht(passe(f.bedingung, z))) { felder.push(f.id); neu = true; }
  }
  return { offen: karte.gebiete.filter((g) => z.besitz[g.id] !== "spieler").map((g) => g.id), felder: felder.length };
}
// Der Gegner hat irgendein zusammenhängendes Stück Land, bis hin zu allem außer deinem Langhaus-Gebiet
function verteilen(karte, z, n, zufall) { for (let i = 0; i < n; i++) { const l = karte.gebiete.filter((g) => z.besitz[g.id] === "neutral" && g.nachbarn.some((b) => z.besitz[b] === "gegner")); if (l.length) z.besitz[l[Math.floor(zufall() * l.length)].id] = "gegner"; } }
function faelle(je) {
  const zufall = zufallAus(4711);
  for (const k of KARTEN) for (let p = 0; p < k.plaetze; p++) for (let q = 0; q < k.plaetze; q++) if (p !== q) for (const runde of [0, 1, 2, 7]) {
    const { karte, z } = start(k.id, p, G(q), runde), vorher = JSON.stringify(z.besitz);
    for (let n = 0; n <= karte.gebiete.length - 2; n++) { z.besitz = JSON.parse(vorher); verteilen(karte, z, n, zufall); je(karte, z, k.id + " " + p + "/" + q + " Runde " + runde + " +" + n, { karte: k.id, platz: p, runde }); }
  }
}
test("Keine Sackgasse: Was der Gegner auch besitzt, auf jeder Karte und jedem Platz ist alles erreichbar, mit und ohne „Aufstieg“", () => faelle((karte, z, wo) => {
  const b = JSON.stringify(z.besitz); gleich(durchspielen(karte, z, false, true).offen, [], wo + " offen"); z.besitz = JSON.parse(b); gleich(durchspielen(karte, z, true, true), { offen: [], felder: FELDER.length }, wo + " Aufstieg");
}));
test("Auch ohne Kampf scheitert das leichteste freie Gebiet nie an „n Gebiete besitzen“", () => faelle((karte, z, wo, a) => {
  durchspielen(karte, z, false, false); const folge = gebietsPlan(roh[a.karte], a).folge, erstes = folge.map((id) => karte.gebiete.find((g) => g.id === id)).find((g) => z.besitz[g.id] === "neutral");
  for (const b of erstes?.eroberung.braucht || []) if (b.art === "gebiete") wahr(fortschritt(angepasst(b, z, true), z, karte).erfuellt, wo + ": " + erstes.id);
}));
test("Gegenprobe: ohne die angepasste Zahl gibt es Sackgassen", () => {
  let n = 0; faelle((karte, z) => { if (durchspielen(karte, z, true, true, (b) => b).offen.length) n++; }); wahr(n > 0, "keine gefunden");
});
test("Einbau: anlegen beim Start und beim Neustart, Takt und beide Meldungen, eigener Startplatz und Gegner kommen aus dem gespeicherten Dorf", () => {
  // heerfahrt.js läuft nur im Browser: hier wenigstens die Syntax prüfen (ein doppelter Name legte sonst das ganze Spiel lahm)
  gleich(spawnSync(process.execPath, ["--check", fileURLToPath(new URL("../src/darstellung/heerfahrt.js", import.meta.url))]).status, 0, "Syntax");
  const h = lies("src/darstellung/heerfahrt.js"); gleich(h.split("gegnerAnlegen(karte, zustand, D);").length, 3); wahr(h.includes("gegnerTakt(karte, zustand, D, E, themen, sek)") && h.includes('e.art === "gegnerRang"') && h.includes('e.art === "gegnerBesiegt"') && h.includes("gegnerPruefen(f.gegner, freiWahl.karte, f.platz)") && h.includes("gegnerZeilen(gegnerInfo(karte, zustand), gebName)"));
});
