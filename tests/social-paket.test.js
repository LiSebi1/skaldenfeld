// Social-Paketwerkzeug (werkzeuge/social/paket.py): Texte für das YouTube-Short (Satztrennung, Kürzen, Titel ≤ 100 Zeichen, Schlagwörter ohne
// Namen anderer Spiele) und die Prüfung des Abschnitts "youtube". Läuft nur mit Python (reine Text-Funktionen, keine Aufnahme, kein PyAV, kein Netz).
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { test, gleich, wahr } from "./pruef.js";
import { youtubePruefen, YOUTUBE_GRENZEN } from "../server/social.js";

console.log("Social-Paketwerkzeug (paket.py, YouTube-Teil):");
const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");
const SKRIPT = `
import importlib.util, json, sys
s = importlib.util.spec_from_file_location("paket", sys.argv[1]); m = importlib.util.module_from_spec(s); s.loader.exec_module(m)
auftraege = json.loads(sys.stdin.read())
print(json.dumps([getattr(m, a["f"])(*a.get("a", [])) for a in auftraege], ensure_ascii=False))
`;
function py(auftraege) {
  for (const exe of ["python", "py", "python3"]) {
    const r = spawnSync(exe, ["-I", "-X", "utf8", "-c", SKRIPT, join(wurzel, "werkzeuge", "social", "paket.py")], { input: JSON.stringify(auftraege), encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
    if (!r.error && r.status === 0) return JSON.parse(r.stdout);
    if (!r.error) throw new Error("Python-Fehler: " + r.stderr.slice(-400));
  }
  return null;
}
const neu = JSON.parse(readFileSync(join(wurzel, "src", "daten", "neuigkeiten.json"), "utf8")).versionen;
const eintrag = neu.find((v) => v.version === "0.7.169") || neu[0];
const clip = (name, dauer, b = 1080, h = 1920) => ({ name, art: "clip", dauer_s: dauer, breite: b, hoehe: h });
const mess = (dauer, extra = {}) => ({ dauer_s: dauer, breite: 1080, hoehe: 1920, codec: "h264", audio: 0, audio_codec: null, ...extra });
const lang = { ...eintrag, titel: "Ein außergewöhnlich langer Titel über viele Dinge, die in dieser Version neu sind, und noch mehr Wörter", titel_en: "An exceedingly long title about many things that are new in this version, and even more words" };
const r = py([
  { f: "erster_satz", a: ["Ab dem 6. Jänner gibt es einen Julbaum. Zweiter Satz."] },
  { f: "erster_satz", a: ["Neu: z. B. der Baum, bzw. die Hütte. Mehr"] },
  { f: "erster_satz", a: ["Version 0.7.169 ist da! Los"] },
  { f: "erster_satz", a: ["Das ist ein sehr langer Satz ohne Punkt der immer weiter geht und geht", 30] },
  { f: "kuerzen", a: ["Ein sehr langer Titel mit vielen Wörtern", 20] },
  { f: "kuerzen", a: ["Kurz", 20] },
  { f: "youtube_teil", a: [eintrag, [clip("clip-1.mp4", 19), clip("clip-2.mp4", 29.5)]] },
  { f: "youtube_teil", a: [lang, [clip("clip-1.mp4", 19)]] },
  { f: "youtube_teil", a: [eintrag, [clip("clip-1.mp4", 61), clip("clip-2.mp4", 20, 1080, 1350)]] },
  { f: "youtube_teil", a: [eintrag, [clip("clip-1.mp4", 40), clip("clip-2.mp4", 40)]] },
  { f: "fremder_spielname", a: ["Northgard"] }, { f: "fremder_spielname", a: ["Rune Scape"] }, { f: "fremder_spielname", a: ["Wikinger"] },
]);
if (!r) console.log("  (Python nicht gefunden – Paketwerkzeug-Tests übersprungen)");
else {
  const [s1, s2, s3, s4, k1, k2, yt, ytLang, ytNichts, ytGleich, f1, f2, f3] = r;
  test("Satztrennung: Punkt nach Zahl („6. Jänner“, „0.7.169“) und Abkürzungen („z. B.“, „bzw.“) sind kein Satzende; „!“ ist eines", () => {
    gleich(s1, "Ab dem 6. Jänner gibt es einen Julbaum.");
    gleich(s2, "Neu: z. B. der Baum, bzw. die Hütte.");
    gleich(s3, "Version 0.7.169 ist da!");
  });
  test("Kürzen: nie mitten im Wort, mit Auslassungszeichen, höchstens die Länge; kurzer Text unverändert", () => {
    wahr(s4.length <= 30 && s4.endsWith(" …") && !s4.includes("immer wei "), "Satz: " + s4);
    gleich(k1, "Ein sehr langer…"); wahr(k1.length <= 20); gleich(k2, "Kurz");
  });
  test("YouTube-Teil: nimmt den längsten passenden Clip (nicht doppelt gespeichert), Titel ≤ 100 Zeichen mit #Shorts, beide Sprachen", () => {
    gleich(yt.datei, "clip-2.mp4", "längster Clip ≤ 60 s");
    for (const sp of ["de", "en"]) { wahr(yt.titel[sp].length <= 100 && yt.titel[sp].endsWith("#Shorts"), sp + ": " + yt.titel[sp]); wahr(!yt.titel[sp].includes("\n")); }
    wahr(yt.titel.de.includes("Skaldenfeld") && !/Skaldenfeld.*Skaldenfeld/.test(yt.titel.de), "Skaldenfeld nicht doppelt: " + yt.titel.de);
    gleich(Object.keys(yt), ["datei", "titel", "beschreibung", "tags", "kommentar"]);
  });
  test("YouTube-Titel: ein sehr langer Titel wird sauber gekürzt (≤ 100, nie mitten im Wort, #Shorts bleibt)", () => {
    for (const sp of ["de", "en"]) {
      const t = ytLang.titel[sp]; wahr(t.length <= 100 && t.endsWith("#Shorts") && t.includes("…"), sp + ": " + t);
      const wort = t.split("…")[0].split(" ").pop(); wahr(eintragWorte(lang, sp).includes(wort), "letztes Wort vor … ist ein ganzes Wort: " + wort);
    }
  });
  test("YouTube-Beschreibung: Release-Satz, „Kostenlos im Browser“-Link, Discord, Instagram; Kommentar-Vorschlag; keine Namen anderer Spiele in den Schlagwörtern", () => {
    wahr(yt.beschreibung.de.includes("Kostenlos im Browser: https://spiel.skaldenfeld.com") && yt.beschreibung.en.includes("https://spiel.skaldenfeld.com"), "Link");
    for (const sp of ["de", "en"]) {
      wahr(yt.beschreibung[sp].includes("https://discord.gg/DJ2pAPMkG8") && yt.beschreibung[sp].includes("https://www.instagram.com/skaldenfeld/"), sp + ": Links");
      wahr(yt.beschreibung[sp].includes(eintragSatz(eintrag, sp)), sp + ": Release-Satz fehlt");
      wahr(yt.kommentar[sp].includes("https://spiel.skaldenfeld.com"), "Kommentar " + sp);
    }
    wahr(yt.tags.length >= 1 && yt.tags.length <= YOUTUBE_GRENZEN.tags && yt.tags.every((t) => t.length <= YOUTUBE_GRENZEN.tag && !/[#,]/.test(t)), "Schlagwörter: " + yt.tags);
    gleich([f1, f2, f3], [true, true, false], "Prüfung auf fremde Spiele");
  });
  test("YouTube: kein passender Clip (zu lang, falsches Format) -> kein youtube-Teil; gleich lange Clips: der spätere", () => {
    gleich(ytNichts, null); gleich(ytGleich.datei, "clip-2.mp4");
  });
  test("YouTube-Teil des Werkzeugs besteht die Server-Prüfung (youtubePruefen), auch bei langem Titel", () => {
    for (const y of [yt, ytLang]) {
      const r2 = youtubePruefen(y, [{ name: y.datei, art: "clip", breite: 1080, hoehe: 1920, dauer_s: 19 }]);
      wahr(r2.youtube && !r2.grund, "Server lehnt ab: " + r2.grund);
      gleich(r2.youtube.titel, y.titel, "Titel unverändert");
    }
  });
  const pruef = py([
    { f: "pruefe_youtube", a: [yt, [clip("clip-2.mp4", 29.5)], { "clip-2.mp4": mess(29.5) }] },
    { f: "pruefe_youtube", a: [yt, [clip("clip-2.mp4", 61)], { "clip-2.mp4": mess(61) }] },
    { f: "pruefe_youtube", a: [yt, [clip("clip-2.mp4", 29.5)], { "clip-2.mp4": mess(29.5, { breite: 1920, hoehe: 1080 }) }] },
    { f: "pruefe_youtube", a: [yt, [clip("clip-2.mp4", 29.5)], { "clip-2.mp4": mess(29.5, { audio: 1, audio_codec: "mp3" }) }] },
    { f: "pruefe_youtube", a: [yt, [clip("clip-2.mp4", 29.5)], { "clip-2.mp4": mess(29.5, { audio: 1, audio_codec: "aac" }) }] },
    { f: "pruefe_youtube", a: [{ ...yt, titel: { de: "x".repeat(101) + " #Shorts", en: "kein Tag" } }, [clip("clip-2.mp4", 29.5)], {}] },
    { f: "pruefe_youtube", a: [{ ...yt, tags: ["Skaldenfeld", "Northgard"] }, [clip("clip-2.mp4", 29.5)], {}] },
    { f: "pruefe_youtube", a: [{ ...yt, datei: "gibts.mp4" }, [clip("clip-2.mp4", 29.5)], {}] },
    { f: "pruefe_youtube", a: [{ ...yt, beschreibung: { de: "ohne Links", en: "x" } }, [clip("clip-2.mp4", 29.5)], {}] },
    { f: "pruefe_youtube", a: ["kein objekt", [], {}] },
  ]);
  test("Paketprüfung (pruefe_youtube): gültig = keine Fehler; Short > 60 s, Querformat, Tonspur ≠ AAC, Titel > 100 / ohne #Shorts, fremdes Spiel, falsche Datei, fehlende Links werden gemeldet", () => {
    gleich(pruef[0], [], "gültig");
    wahr(pruef[1].some((x) => x.includes("länger")), "61 s: " + pruef[1]);
    wahr(pruef[2].some((x) => x.includes("1920x1080")), "Querformat: " + pruef[2]);
    wahr(pruef[3].some((x) => x.includes("Tonspur")), "mp3: " + pruef[3]); gleich(pruef[4], [], "AAC-Tonspur ist in Ordnung");
    wahr(pruef[5].some((x) => x.includes("titel.de hat")) && pruef[5].some((x) => x.includes("ohne #Shorts")), "Titel: " + pruef[5]);
    wahr(pruef[6].some((x) => x.includes("anderes Spiel")), "Spiel: " + pruef[6]);
    wahr(pruef[7].some((x) => x.includes("keinen Clip")), "Datei: " + pruef[7]);
    wahr(pruef[8].some((x) => x.includes("ohne https://spiel.skaldenfeld.com")), "Links: " + pruef[8]);
    gleich(pruef[9], ["youtube: kein Objekt"]);
  });
}
// ---- Eigene Beiträge (anlass "post"): Beschreibung werkzeuge/social/beitraege/*.json ----
const beitrag = JSON.parse(readFileSync(join(wurzel, "werkzeuge", "social", "beitraege", "endgegner-eisriese.json"), "utf8"));
const rb = py([
  { f: "beitrag_fehler", a: [beitrag] },
  { f: "beitrag_fehler", a: [{ ...beitrag, id: "endgegner-eisriese" }] },
  { f: "beitrag_fehler", a: [{ ...beitrag, extra: 1 }] },
  { f: "beitrag_fehler", a: [{ ...beitrag, texte: { de: beitrag.texte.de + " Wie Northgard.", en: beitrag.texte.en } }] },
  { f: "beitrag_fehler", a: [{ ...beitrag, texte: { de: "Kurz #a", en: beitrag.texte.en } }] },
  { f: "beitrag_fehler", a: [{ ...beitrag, erzeuger: "../paket.py" }] },
  { f: "beitrag_fehler", a: [{ ...beitrag, youtube: { ...beitrag.youtube, titel: { de: "ohne Kurzfilm-Marke", en: "no mark" } } }] },
  { f: "text_fehler", a: ["de", "Kostenlos – Link im Profil. #a #b #c #d #e"] },
  { f: "text_fehler", a: ["en", "Play free – link in bio. #a #b #c #d #e #f #g #h #i"] },
  { f: "text_fehler", a: ["de", ""] },
  { f: "pruefen", a: ["gibt-es-nicht-xyz"] },
]);
if (!rb) console.log("  (Python nicht gefunden – Beitrags-Tests übersprungen)");
else {
  const [ok, ohneDatum, fremdFeld, fremdesSpiel, wenigTags, fremderErzeuger, ohneShorts, tOk, tZuViele, tLeer, pOhne] = rb;
  test("Beitrag (anlass post): Beschreibung endgegner-eisriese ist gültig; Titel/Texte/YouTube-Teil gelten dieselben strengen Regeln wie bei Release-Paketen", () => {
    gleich(ok, []);
    wahr(beitrag.id === "2026-12-24-endgegner-eisriese" && !("anlass" in beitrag), "Kennung; der Anlass „post“ steckt im Werkzeug, nicht in der Beschreibung");
    const clip = { name: "clip-1.mp4", art: "clip", dauer_s: 25.9, breite: 1080, hoehe: 1920 };
    gleich(youtubePruefen(beitrag.youtube, [clip]).grund, undefined, "Server nimmt den YouTube-Teil an");
    wahr(beitrag.youtube.titel.de.length <= 100 && /#Shorts/.test(beitrag.youtube.titel.en), "Titel");
  });
  test("Beitrag: kaputte Beschreibungen werden abgelehnt (Datum in der Kennung, Fremdfeld, anderes Spiel, zu wenige Hashtags, Erzeuger außerhalb, YouTube ohne #Shorts)", () => {
    wahr(ohneDatum.some((x) => x.includes("<datum>")), "id: " + ohneDatum);
    wahr(fremdFeld.some((x) => x.includes("unbekanntes Feld")), "Fremdfeld: " + fremdFeld);
    wahr(fremdesSpiel.some((x) => x.includes("anderes Spiel")), "Spiel: " + fremdesSpiel);
    wahr(wenigTags.some((x) => x.includes("Hashtags")) && wenigTags.some((x) => x.includes("Link im Profil")), "Tags/Aufruf: " + wenigTags);
    wahr(fremderErzeuger.some((x) => x.includes("erzeuger")), "Erzeuger: " + fremderErzeuger);
    wahr(ohneShorts.some((x) => x.includes("#Shorts")), "Shorts: " + ohneShorts);
  });
  test("Textregeln (alle Anlässe gleich): 5–8 Hashtags und Aufruf „Link im Profil“ / „link in bio“", () => {
    gleich(tOk, []);
    wahr(tZuViele.some((x) => x.includes("Hashtags")), "9 Hashtags: " + tZuViele);
    gleich(tLeer, ["Text de fehlt"]);
    gleich(pOhne, ["paket.json fehlt"], "Ordner ohne paket.json");
    for (const sp of ["de", "en"]) { const n = (beitrag.texte[sp].match(/#\w+/g) || []).length; wahr(n >= 5 && n <= 8, sp + ": " + n + " Hashtags"); }
  });
}
function eintragWorte(e, sp) { return String(sp === "en" ? e.titel_en : e.titel).split(" "); }
function eintragSatz(e, sp) {
  const art = ["neu", "verbessert", "behoben"].find((a) => (e[a + (sp === "en" ? "_en" : "")] || e[a] || []).length);
  const t = (e[art + (sp === "en" ? "_en" : "")] || e[art])[0];
  return t.split(/(?<=\w{2}[.!?])\s/)[0].slice(0, 40);   // Anfang des ersten Satzes genügt als Nachweis
}
