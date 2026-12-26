// Einstieg der Heerfahrt (Etappe 2 – Wirtschaft): Daten laden, Spielstand, Spielschleife,
// Ressourcenleiste, Info-Fenster (Gebiet / Bau-Menü / Gebäude), Meldungen.
// Die Spielregeln stehen in ../logik/wirtschaft.js – hier ist nur die Oberfläche.

import { erzeugeKarte, grenztAnEigenes, bauplaetzeFrei, BODEN } from "../logik/gebietskarte.js";
import { naechsteBegehbare } from "../logik/wege.js";
import * as W from "../logik/wirtschaft.js";
import { neueBewohner, bewohnerTakt, bewohnerSichern, bewohnerLaden } from "../logik/bewohner.js";
import { GebietskarteAnsicht, gebietsArt } from "./gebietskarte.js";
import { standortTipp, platzKurzinfo, bauMenueReihenfolge, alternativen } from "../logik/standort.js";
import * as A from "../logik/armee.js";
import * as KI from "../logik/ki.js";
import { VERSION } from "../version.js";
import { t as tr, tx, zahl as zahlS } from "../sprache.js";
import { richteInstallierenEin, ladeEvtlEin } from "./installieren.js";
import * as MI from "../logik/mission.js";
import { zieleSzene, aufnahmeEinfuehrung } from "../logik/erzaehler.js";
import * as EF from "../logik/einfuehrung.js";
import { einfuehrungAn } from "./einfuehrung.js";
import { speicher, kontoStart, abgleich, allesHochladen, angemeldet, zeigeAnmeldung, abmelden, neuRegistriertAbholen, beanspruchen, istPassiv, beiUeberholt, zeigeUeberholt, neuLaden, vorherigerStand, vorherigenVerwerfen, vorherigenSichern } from "./konto.js";
import { zeigeStartseite } from "./startseite.js";
import { zeigeKriegsrat } from "./kriegsrat.js";
import { fundeTakt } from "../logik/funde.js";
import { hafenFelder } from "../logik/hafen.js";
import { zeigeSpielstaende } from "./spielstandfenster.js";
import { laden as platzLaden, alleSchluessel as platzSchluesselAlle } from "../logik/spielstaende.js";
import { zeigeAufstieg, bild as aufstiegBild } from "./aufstieg.js";
import { zeigeRangfeier } from "./rangfeier.js";
import { zeigeRegeln } from "./regelfenster.js";
import { regelnNeu, regelnGelesen } from "../logik/freiregeln.js";
import { aufstiegStarten, aufstiegLaden, aufstiegTakt, bereiteFelder, feld as aufstiegFeld, fehlt as aufstiegFehlt, rang as aufstiegRang, rangName, zwischenziele, feldFuerBedingung, woGibtEs, zielText as aufstiegZielText } from "../logik/aufstieg.js";
import { karteVorbereiten, gebietsPlan, gegnerPruefen, speicherName, doerferTrennen, alleSpeicherNamen } from "../logik/freiesspiel.js";
import { gegnerAnlegen, gegnerTakt, gegnerInfo, gegnerZeilen, gegnerName as feindName } from "../logik/gegner.js";
import { meisterZiele, dorfKennung, meistern, anzahlGemeistert, zielKurz as meisterKurz } from "../logik/meistern.js";
import { adresse as freiAdresse, ausAdresse as freiAusAdresse } from "../logik/kriegsrat.js";
import * as HF from "../logik/herausforderung.js";
import { zeigeHfErgebnis, ergebnisSenden, ranglisteHolen, wertungKurz, wertungText, zeigeGewinne, titelAbzeichen } from "./rangliste.js";
import { startseiteZeigen } from "../logik/startseite.js";
import { zeigeKampagne, zeigeEinsatz, zeigeAbschluss, neueFreischaltungen, vorherFrei, ruhmChips, sterneEl } from "./kampagne.js";
import { spieleFilm } from "./film.js";
import { spieleFilmszene } from "./filmszene.js";
import { zeichneNebel, nebelOverlay } from "./nebel.js";
import { endgegnerEinrichten } from "./endgegner.js";
import { schneeEinrichten, schneeAnmeldung } from "./schnee.js";
import { probeErlaubt } from "../logik/probe.js";
import { nebelEinstellung, nebelZiel, nebelAngleichen } from "../logik/atmosphaere.js";
import { vollbildKnopf } from "./vollbild.js";
import { melderKnopfAn, fehlerMelderAn, melderKontext, versionsHinweisAn } from "./melder.js";
import { spurEintrag, knopfText } from "./spur.js";
import { zuschauBotAn } from "./zuschaubot.js";
import { zuschauerAn, kontoPflicht, angemeldetAnzeige } from "./konto.js";
import { zuschauParam, zuschauerLaden, zuschauerStart } from "./zuschauer.js";
import { tonEinrichten, tonKnopf, spiele, ui, meldungsTon, ereignisTon, karteHoeren, tonStatistik, erzaehlerKatalog, erzaehlerNachher, erzaehlerSpiele } from "./ton.js";

function fehler(text) {
  if (window.__heerfahrtFehler) window.__heerfahrtFehler(text);
  else document.body.dataset.status = "fehler: " + text;
}

async function lade(url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(url + " konnte nicht geladen werden (" + r.status + ")");
  return r.json();
}

// Kleiner DOM-Helfer: el("div", {class:"x"}, "Text", kind …) – Texte immer als Text, nie als HTML.
function el(tag, attr, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr || {})) {
    if (v === false || v == null) continue;
    if (k === "class") e.className = v; else if (k === "onclick") e.onclick = v; else if (k === "disabled") e.disabled = true; else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
// Dynamischer Teil: wird beim Live-Aktualisieren gezielt überschrieben, ohne das Fenster neu aufzubauen.
const dyn = (tag, attr, ...kinder) => el(tag, { ...attr, "data-dyn": "" }, ...kinder);

const gname = (g) => tx(g, "name");   // Gebiet/Karte/Mission: Name je Sprache (name_en, sonst name)
const GEGNER_NAMEN = { frostkriecher: tr("Frostkriecher", "Frost Crawler"), hoehlenwicht: tr("Höhlenwicht", "Cave Wight"), fjordbestie: tr("Fjordbestie", "Fjord Beast"), jarl: "Jarl" };
const gegnerName = (id) => GEGNER_NAMEN[id] || (id.charAt(0).toUpperCase() + id.slice(1));
function gegnerListe(liste) {
  const z = new Map();
  for (const id of liste || []) z.set(id, (z.get(id) || 0) + 1);
  return [...z].map(([id, n]) => (n > 1 ? n + "× " : "") + gegnerName(id)).join(", ");
}
const zahl = (n) => zahlS(n);
const eine = (n) => zahlS(Math.round(n * 10) / 10);
const EINHEIT_ICON = { jarl: "👑", krieger: "🪓", bogenschuetze: "🏹", speertraeger: "🔱", berserker: "🐻", gegner_jarl: "👑", gegner_krieger: "🗡️", frostkriecher: "🐛", hoehlenwicht: "👹", fjordbestie: "🐺" };
const einheitIcon = (typ) => EINHEIT_ICON[typ] || "⚔️";
const dauer = (s) => (s < 60 ? s + " s" : Math.floor(s / 60) + " min" + (s % 60 ? " " + (s % 60) + " s" : ""));

// Eigene Rohstoff-Symbole (icons/rohstoffe/*.svg) statt Emoji: nach dem Aufbau werden die Erz-/Barren-Emoji in
// Textknoten durch Bilder ersetzt (Tooltips/Meldungstexte behalten das Emoji als Ersatz).
const BILD_SYMBOLE = { "🟠": "kupfererz", "⚪": "zinnerz", "⚫": "eisenerz", "🌋": "gluterz", "🟫": "bronze", "🔩": "eisen", "⬛": "kohle", "🔷": "stahl" };
const SYMBOL_TEIL = /(🟠|⚪|⚫|🌋|🟫|🔩|⬛|🔷)/u;
function symboleErsetzen(wurzel) {
  if (!wurzel) return wurzel;
  const w = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT), liste = [];
  while (w.nextNode()) if (SYMBOL_TEIL.test(w.currentNode.nodeValue)) liste.push(w.currentNode);
  for (const t of liste) {
    const frag = document.createDocumentFragment();
    for (const s of t.nodeValue.split(SYMBOL_TEIL)) {
      if (!s) continue;
      if (BILD_SYMBOLE[s]) { const i = document.createElement("img"); i.className = "ri"; i.src = "icons/rohstoffe/" + BILD_SYMBOLE[s] + ".svg"; i.alt = s; i.draggable = false; frag.append(i); }
      else frag.append(s);
    }
    t.replaceWith(frag);
  }
  return wurzel;
}

const KAMPAGNE_SPEICHER = "skaldenfeld-kampagne";
const missionSpeicher = (id) => "skaldenfeld-mission-" + id;
// Speichern über konto.js: im Browser und – wenn angemeldet – auf dem Server (gleicher Stand auf allen Geräten)
function ladeKampagne() { try { return MI.kampagneLaden(speicher.lies(KAMPAGNE_SPEICHER) || ""); } catch (_) { return MI.neueKampagne(); } }
// Wochen-Herausforderung (?herausforderung=<woche>): spielt auf einer eigenen Mini-Kampagne und fasst den echten Kampagnen-Stand nie an
let hfModus = false;
// Geführte Einführung (?einfuehrung=1, nach der Registrierung oder „📖 Einführung“ im Startbildschirm): eigene Mini-Kampagne mit einer Mission,
// der Kampagnen-Stand bleibt unberührt – nur der Abschluss trägt einmalig Abzeichen und Clan-Ruhm ein (efAbschluss)
let efModus = false;
function speichereKampagne(k) { if (hfModus) return; if (efModus) return; speicher.setze(KAMPAGNE_SPEICHER, JSON.stringify(k)); }
// Kehrt man zur Seite zurück: dieses Gerät wird wieder das aktive; hat ein anderes Gerät inzwischen
// weitergespielt, neu laden (= dessen Stand). Übernimmt ein anderes Gerät, während diese Seite offen ist:
// anhalten (anhalten()) und „Hier weiterspielen“ anbieten.
// Einmal eingerichtet; ein späterer Aufruf (Kampagne → Mission auf derselben Seite) ersetzt nur Schlüssel und Rückrufe.
const rueck = { schluessel: [], vorher: null, anhalten: null, an: false };
function abgleichBeiRueckkehr(schluessel, vorher, anhalten) {
  Object.assign(rueck, { schluessel, vorher, anhalten });
  if (rueck.an) return;
  rueck.an = true;
  document.addEventListener("visibilitychange", async () => {
    if (document.hidden) { rueck.vorher?.(); allesHochladen(); return; }
    if (!angemeldet()) return;
    const warPassiv = istPassiv();
    await beanspruchen();
    const neu = await abgleich();
    if (warPassiv || rueck.schluessel.some((k) => neu.has(k))) neuLaden();
  });
  window.addEventListener("pagehide", () => { rueck.vorher?.(); allesHochladen(); });
  beiUeberholt(() => { rueck.anhalten?.(); zeigeUeberholt(); });
}

// „Was ist davor passiert?“: Klicks auf Knöpfe/Links mitschneiden (nur Beschriftung, nie Eingaben) – einmal je Seite
function klickSpurAn() {
  if (klickSpurAn.an) return; klickSpurAn.an = true;
  document.addEventListener("click", (e) => {
    try {
      const k = e.target?.closest?.("button, a, [role=button]");
      if (!k || k.closest("#melder-dialog, #anmeldung, #tempo, form")) return;   // Meldetext/Anmeldung/Tempo (eigener Eintrag) nie
      const t = knopfText(k); if (!t) return;
      const fenster = document.querySelector("#info.offen h2")?.textContent;
      spurEintrag("aktion", "Knopf „" + t + "“" + (fenster ? " in „" + fenster.replace(/\s+/g, " ").trim() + "“" : ""));
    } catch (_) { /* nie stören */ }
  }, true);
}

async function start() {
  klickSpurAn();
  versionsHinweisAn({ vorher: () => { rueck.vorher?.(); allesHochladen(); }, beschaeftigt: () => !!document.getElementById("film") });   // „Neue Version verfügbar“ (Kampagnenkarte + Mission)
  // Seiten-Adresse: ohne Angabe → Kampagnenkarte; ?mission=<id> → diese Mission; ?karte=<id> → freies Spiel auf der Karte
  const q = new URLSearchParams(location.search);
  // Mitschauen: ?zuschauen=CODE – dieses Gerät sieht einem Lauf zu (kein Speichern, keine Bedienung, kein Konto nötig; src/darstellung/zuschauer.js)
  const zuschauParamWert = zuschauParam(location.search);
  if (zuschauParamWert) zuschauerAn();
  const zuschauLauf = zuschauParamWert ? await zuschauerLaden(zuschauParamWert) : null;
  if (zuschauParamWert && !zuschauLauf) return;
  let missionId = zuschauLauf ? String(zuschauLauf.mission).replace(/[^a-z0-9_]/g, "") : (q.get("mission") || "").replace(/[^a-z0-9_]/g, "");
  let kartenParam = zuschauLauf ? "" : (q.get("karte") || "").replace(/[^a-z0-9_]/g, "");
  // Wochen-Herausforderung: Adresse ?herausforderung=2026-W52 (oder vom Rangliste-Fenster gewählt); ?rangliste=1 öffnet den Startbildschirm mit dem Rangliste-Fenster
  let hfWoche = zuschauLauf ? "" : ((q.get("herausforderung") || "").match(/^\d{4}-W\d{2}$/) || [""])[0];
  efModus = !zuschauLauf && !hfWoche && q.get("einfuehrung") === "1";
  const [, themen, D, E0, K0, EFD] = await Promise.all([
    kontoStart().then(() => null),   // angemeldet? dann zuerst den neuesten Stand vom Server holen
    lade("src/daten/gebietsthemen.json"),
    lade("src/daten/gebaeude.json"),
    lade("src/daten/einheiten.json"),
    lade("src/daten/kampagne.json"),
    lade("src/daten/einfuehrung.json"),
  ]);
  let E = E0;   // Einheitenwerte; eine Mission kann einzelne überschreiben (unten, sobald die Mission feststeht)
  // Nur mit Konto spielen (Alpha): ohne Anmeldung zuerst Anmelden / „Alpha-Tester werden“ – weder Kampagnenkarte noch Mission.
  // Ausnahmen: Zuschauen (?zuschauen=CODE) und der Testserver ohne ?konto=pflicht (Browser-Prüfungen, Bot) – siehe kontoPflicht()
  if (!zuschauLauf && !angemeldet() && kontoPflicht(location.hostname, location.search)) {
    document.body.dataset.status = "anmeldung";
    zeigeAnmeldung({ pflicht: true, onFertig: () => location.reload() });
    schneeAnmeldung();   // Julzeit: Schnee auch auf dem Anmeldebildschirm
    return;   // nach dem Anmelden lädt die Seite neu und startet normal
  }
  let K = K0;
  if (hfWoche && !angemeldet()) { document.body.dataset.status = "anmeldung"; zeigeAnmeldung({ pflicht: true, onFertig: () => location.reload() }); schneeAnmeldung(); return; }   // mitspielen geht nur mit Konto
  let kamp = ladeKampagne();
  // Direkt nach einer NEUEN Registrierung (nicht beim Anmelden) beginnt die geführte Einführung – einmal, nur ohne Kampagnen-Fortschritt
  if (!zuschauLauf && !hfWoche && !efModus && EF.startetNachRegistrierung({ neuRegistriert: neuRegistriertAbholen(), angemeldet: !!angemeldet(), kamp })) {
    speicher.loesche(EF.SPEICHER); location.replace("./?einfuehrung=1"); return;
  }
  // Freies Spiel (Kriegsrat): ?frei=<karte>&platz=&vorrat= – eine gesperrte oder unbekannte Karte führt zum Kriegsrat
  if (!zuschauLauf && !hfWoche && !efModus) doerferTrennen(speicher);   // bis v0.7.189 lag ein Aufstiegs-Dorf am selben Platz wie „Alles offen“
  let freiWahl = zuschauLauf || hfWoche || efModus ? null : freiAusAdresse(location.search, kamp);
  if (freiWahl) { kartenParam = freiWahl.karte; missionId = ""; }
  if (efModus) { K = EF.einfuehrungK(K0, EFD); missionId = EF.MISSION_ID; kartenParam = ""; }
  // Direkt geöffnet (Neuladen, App wieder geöffnet, nach dem Abgleich): zuletzt wurde woanders etwas anderes gespielt → dorthin
  // – aber nur, wenn dieser Tab die Adresse schon selbst geöffnet hatte; ein angeklickter Link gilt so, wie er ist
  const EIGENE = "skaldenfeld-eigene-adresse";
  const merkeAdresse = () => { try { sessionStorage.setItem(EIGENE, location.search); } catch (_) {} };
  let eigene = null; try { eigene = sessionStorage.getItem(EIGENE); } catch (_) {}
  const umleiten = zuschauLauf || hfWoche || freiWahl || q.has("kriegsrat") ? null : efModus ? null : MI.weiterleitungBeimStart(K, kamp, { mission: missionId, karte: kartenParam }, eigene, location.search);
  if (umleiten) { location.replace(umleiten === "./" ? "./?ansicht=kampagne" : umleiten); return; }   // „Kampagne“ = die Karte, nicht der Startbildschirm
  merkeAdresse();
  schneeEinrichten();   // Schneefall in der Julzeit (ein Canvas, abschaltbar in den Einstellungen)
  tonEinrichten();   // Ton entsteht beim ersten Antippen (Browser-Regel)
  if (!missionId && !kartenParam && !hfWoche) {   // Kampagnenkarte
    document.body.classList.add("auf-kampagne");
    // Missionskarten laden, damit „Ruhm bekommst du für …“ nur die Gegner nennt, die es in der Mission wirklich gibt
    const karten = {};
    await Promise.all([...new Set(MI.alleMissionen(K).map((m) => m.karte))].map(async (id) => { try { karten[id] = await lade("src/daten/karten/" + id + ".json"); } catch (_) { /* dann allgemeine Liste */ } }));
    const ruhmFuer = (id) => { const m = MI.alleMissionen(K).find((x) => x.id === id), def = m && karten[m.karte];
      return def ? MI.ruhmQuellen(K, E, MI.missionsKarte(K, id, def).gebiete) : MI.ruhmQuellen(K, E); };
    // Mission/freies Spiel startet OHNE Seitenwechsel: Der Tipp auf „Weiterspielen“ gibt den Ton frei (Browser-Regel),
    // und er läuft in der Mission einfach weiter – bei einem Seitenwechsel wäre dort erneut ein Antippen nötig.
    const wahl = await new Promise((weiter) => {
      const kontoDaten = { name: angemeldetAnzeige(), get abzeichen() { return EF.hatAbzeichen(kamp) ? "📖 " + EF.abzeichen(EFD) : null; }, get titel() { return titelAbzeichen(HF.neuesterTitel(kamp)); }, anmelden: () => zeigeAnmeldung({ onFertig: () => location.reload() }), anmeldenRangliste: () => zeigeAnmeldung({ onFertig: () => location.replace("./?rangliste=1") }), abmelden: async () => { await abmelden(); location.reload(); } };
      const starten = (id, neu) => { if (neu) speicher.loesche(missionSpeicher(id)); allesHochladen(); weiter({ mission: id }); };   // gemeinsamer Startweg: Startbildschirm und Kampagnenkarte
      // Gewinne der Wochen-Herausforderung (Platz 1–3): einmal je Woche im Kampagnen-Stand gutschreiben (Clan-Ruhm + kamp.wochenGewinne[woche]),
      // gespeichert wie die Belohnung der Einführung (speicher.setze + allesHochladen), danach ein kleines Fenster
      const gewinneEinloesen = async (rl) => {
        try {
          if (!rl || !Array.isArray(rl.meineGewinne) || !rl.meineGewinne.length || istPassiv()) return;
          const plan = await lade("src/daten/herausforderungen.json");
          const neu = HF.gewinneEinloesen(kamp, rl.meineGewinne, (w) => HF.preiseFuer(plan, w));
          if (!neu.length) return;
          speicher.setze(KAMPAGNE_SPEICHER, JSON.stringify(kamp));
          allesHochladen();
          spiele("sieg", { bus: "ui", hoehe: 1 });
          zeigeGewinne(neu);
        } catch (_) { /* ohne Netz oder Plan: beim nächsten Start wieder */ }
      };
      const zeigeKarte = () => {
        document.getElementById("startseite")?.remove();
        zeigeKampagne({ K, D, kamp, version: VERSION, ruhmFuer, tonKnopf: tonKnopf("k-konto k-ton"), vollbildKnopf: vollbildKnopf("k-konto k-ton"),
          melderKnopf: melderKnopfAn(null, { klasse: "k-konto k-ton", id: "k-melder" }),   // 💡 auch auf der Kampagnenkarte
          gespeichert: (id) => !!speicher.lies(missionSpeicher(id)),
          onStart: starten,
          zumStart: () => zeigeStart(),   // „⌂ Start“: zurück zum Startbildschirm
          konto: kontoDaten });
        document.body.dataset.status = "kampagne";
      };
      // Freies Spiel: Karte, Startplatz und Vorräte wählen; ein gespeichertes Dorf je Karte kann weitergespielt werden
      const zeigeFrei = () => {
        document.getElementById("startseite")?.remove();
        doerferTrennen(speicher);
        zeigeKriegsrat({ kamp, onZurueck: () => zeigeStart(), gemeistert: (id) => anzahlGemeistert(kamp, id),
          gespeichert: (id, bauen, gegner) => { try { const z = JSON.parse(speicher.lies(speicherName({ karte: id, bauen, gegner })) || "null"); return z ? { platz: 0, vorrat: "normal", bauen: "offen", gegner: null, ...(z.frei || {}) } : null; } catch (_) { return null; } },
          staende: { sp: speicher, onLaden: (karte, nr) => { const l = platzLaden(speicher, karte, nr); if (!l) return false; speicher.setze(speicherName({ karte: l.karte, ...l.frei }), l.stand); allesHochladen(); weiter({ karte: l.karte, frei: { karte: l.karte, ...l.frei, modus: l.frei.gegner ? "gegner" : "friedlich" } }); return true; } },
          onStart: (a, neu) => { if (neu) speicher.loesche(speicherName(a)); allesHochladen(); weiter({ karte: a.karte, frei: a }); } });
        document.body.dataset.status = "kriegsrat";
      };
      const zeigeStart = () => {
        document.getElementById("kampagne")?.remove();   // die Weltkarte räumt sich selbst auf
        zeigeStartseite({ K, kamp, version: VERSION, konto: kontoDaten, tonKnopf: () => tonKnopf("k-konto k-ton"), vollbildKnopf: () => vollbildKnopf("k-konto k-ton"),
          onWeiter: (id) => starten(id, false), onKampagne: zeigeKarte,
          onHerausforderung: (woche) => { allesHochladen(); weiter({ herausforderung: woche }); }, ranglisteOffen: q.has("rangliste"), onRangliste: gewinneEinloesen,
          onFrei: zeigeFrei,
          onEinfuehrung: () => { speicher.loesche(EF.SPEICHER); weiter({ einfuehrung: true }); } });   // Wiederholen: startet immer neu
        document.body.dataset.status = "startseite";
      };
      abgleichBeiRueckkehr([KAMPAGNE_SPEICHER, ...MI.alleMissionen(K).map((m) => missionSpeicher(m.id)), ...alleSpeicherNamen(), ...platzSchluesselAlle()]);
      const vEl = document.getElementById("version"); if (vEl) vEl.textContent = "v" + VERSION;
      document.body.dataset.version = VERSION;
      // Nach dem Laden/Anmelden zuerst der Startbildschirm; Direktlinks (?ansicht=kampagne, Bot, Mitschauen) gehen wie bisher zur Karte
      if (q.has("kriegsrat")) zeigeFrei(); else if (startseiteZeigen(location.search)) zeigeStart(); else zeigeKarte();
      ladeEvtlEin();   // Einladung „Skaldenfeld als App“ (Handy/Tablet, nicht als App, nicht kürzlich weggeklickt)
    });
    missionId = wahl.mission || ""; kartenParam = wahl.karte || ""; freiWahl = wahl.frei || null; hfWoche = wahl.herausforderung || "";
    if (wahl.einfuehrung) { efModus = true; K = EF.einfuehrungK(K0, EFD); missionId = EF.MISSION_ID; }
    history.pushState(null, "", wahl.einfuehrung ? "./?einfuehrung=1" : wahl.herausforderung ? "./?herausforderung=" + wahl.herausforderung : wahl.frei ? freiAdresse(wahl.frei) : wahl.mission ? "./?mission=" + wahl.mission : "./?karte=" + wahl.karte);
    merkeAdresse();   // selbst geöffnet: beim Neuladen darf „zuletzt“ von einem anderen Gerät wieder weiterleiten
    window.addEventListener("popstate", () => location.reload());   // „Zurück“ (Browser/Wischgeste) → Kampagnenkarte neu laden
    for (const e of document.querySelectorAll("#kampagne, #startseite, #kriegsrat, #st-fenster, #anmeldung, .app-einladung, .app-pfeil, #ton-feld, #rl-fenster")) e.remove();
    document.body.classList.remove("auf-kampagne");
  }
  // Herausforderung: nur, wenn sie diese Woche läuft (der Server entscheidet); Kampagnen-Daten und -Stand werden durch Kopien ersetzt
  let hfEintrag = null;
  if (hfWoche) {
    const [rl, plan] = await Promise.all([ranglisteHolen(), lade("src/daten/herausforderungen.json")]);
    hfEintrag = HF.herausforderungNach(plan, hfWoche);
    if (!hfEintrag || !rl || rl.zustand !== "laeuft" || rl.woche !== hfWoche) { location.replace("./?rangliste=1"); return; }
    hfModus = true;
    K = HF.herausforderungK(K0, hfEintrag); missionId = HF.missionsId(hfEintrag); kamp = MI.neueKampagne();
  }
  const mission = missionId ? MI.missionNach(K, missionId) : null;
  if (mission) E = MI.missionsEinheiten(K, mission.id, E0);
  fehlerMelderAn();   // JS-Fehler automatisch an den Server melden (1× je Fehler, max. 5)
  { let vorTempo = 0; melderKnopfAn(document.getElementById("b-neu"), { onOffen: () => { vorTempo = tempoFaktor; setzeTempo(0); }, onZu: () => { if (vorTempo > 0 && tempoFaktor === 0) setzeTempo(vorTempo); } }); }   // 💡 Idee/Fehler melden (Spiel pausiert solange)
  document.getElementById("b-neu")?.before(tonKnopf("neu"));   // 🔊 Ton: stumm, Lautstärken
  { const vb = vollbildKnopf("neu"); if (vb) document.querySelector(".titel .ton-knopf")?.before(vb); }   // Vollbild (PC/Mac/Linux/iPad)
  if (missionId && (!mission || (!zuschauLauf && !MI.missionOffen(K, kamp, missionId)))) { location.replace("./?ansicht=kampagne"); return; }
  if (efModus) { /* Einführung: „zuletzt“ bleibt unberührt */ } else if (!zuschauLauf && !hfEintrag && !freiWahl && MI.zuletztSetzen(kamp, { mission: missionId, karte: kartenParam })) speichereKampagne(kamp);   // für die anderen Geräte   // für die anderen Geräte
  // Steht schon ein Dorf da, gilt sein Startplatz (danach richten sich die Anforderungen der Gebiete), nicht der aus der Adresse
  if (freiWahl) try { const f = JSON.parse(speicher.lies(speicherName(freiWahl)) || "null")?.frei; if (f && Number.isInteger(f.platz)) freiWahl = { ...freiWahl, platz: f.platz, vorrat: f.vorrat || freiWahl.vorrat, gegner: freiWahl.gegner && (gegnerPruefen(f.gegner, freiWahl.karte, f.platz) || freiWahl.gegner) }; } catch (_) { /* unlesbar: neu */ }
  // Runde der Anforderungen: im Dorf gemerkt; ein neues Dorf bekommt nach jedem Meistern der Karte neue (Dörfer von vor v0.7.191: die ersten)
  if (freiWahl) { let f = null; try { f = JSON.parse(speicher.lies(speicherName(freiWahl)) || "null")?.frei || null; } catch (_) { /* unlesbar: neu */ } freiWahl = { ...freiWahl, runde: f ? f.runde || 0 : anzahlGemeistert(kamp, freiWahl.karte) }; }
  const kartenId = mission ? mission.karte : kartenParam;
  const roh = await lade("src/daten/karten/" + kartenId + ".json");
  const def = mission ? MI.missionsKarte(K, mission.id, roh) : freiWahl ? karteVorbereiten(roh, freiWahl) : roh;
  const karte = erzeugeKarte(def, themen);
  const SPEICHER = efModus ? EF.SPEICHER : hfEintrag ? "skaldenfeld-hf-" + hfEintrag.woche : mission ? missionSpeicher(mission.id) : freiWahl ? speicherName(freiWahl) : "skaldenfeld-heerfahrt-" + karte.id;   // Herausforderung: nie gespeichert/hochgeladen (jeder Versuch beginnt neu)
  const neuerStand = () => W.neueWirtschaft(karte, def, D);
  const ladeStand = () => { if (hfEintrag) return null; try { const t = zuschauLauf ? zuschauLauf.stand.stand : speicher.lies(SPEICHER); return t ? W.laden(t, karte) : null; } catch (_) { return null; } };
  let efBeendet = false;   // Einführung abgeschlossen/übersprungen: der Zwischenstand wird nicht mehr geschrieben
  let ef = null, efKatalog = null, efVorTempo = 0;   // Anzeige der Einführung (einfuehrung.js), Katalog der Erzählerstimme
  const speichere = () => {
    if (efBeendet) return;
    if (zuschauLauf || hfEintrag || zustand?.mission?.ende) return;   // Zuschauer speichern nie; die Herausforderung auch nicht
    try { if (bew) zustand.anzeige = { bew: bewohnerSichern(bew), raben: bewRaben ? bewohnerSichern(bewRaben) : null }; } catch (_) { /* nur Anzeige */ }
    try { speicher.setze(SPEICHER, W.speichern(zustand)); } catch (_) { /* privater Modus o. ä. */ }
  };
  // Ein gespeicherter Stand, der sich nicht laden lässt, wird nicht einfach überschrieben, sondern gesichert
  // (bis v0.7.80 verwarf das Spiel z. B. Stände mit weniger Bauplätzen und fing die Mission neu an)
  { const roh = speicher.lies(SPEICHER); if (roh && !ladeStand()) vorherigenSichern(SPEICHER, roh); }
  let zustand = ladeStand() || neuerStand();
  // Freies Spiel: Auswahl merken (damit der Kriegsrat zeigen kann, wo dein Dorf steht) und den Aufstieg anlegen bzw. auffrischen
  const freiAnlegen = () => {
    if (!freiWahl) return;
    if (!zustand.frei) { zustand.frei = { platz: freiWahl.platz, vorrat: freiWahl.vorrat, bauen: freiWahl.bauen || "offen", runde: freiWahl.runde || 0, ...(freiWahl.gegner ? { gegner: { ...freiWahl.gegner } } : {}) }; if (freiWahl.bauen === "aufstieg" && !(zustand.zeit > 0)) aufstiegStarten(zustand); }
    zustand.frei.bauen = zustand.aufstieg ? "aufstieg" : "offen";   // es zählt, wie das Dorf begonnen wurde
    zustand.frei.ruhm = kamp.clanRuhm || 0;   // manche Gebiete verlangen Clan-Ruhm aus der Kampagne
    dorfKennung(zustand);
    for (const g of karte.gebiete) for (const [r, n] of Object.entries(g.ressourcen || {})) if (zustand.vorrat[g.id] && zustand.vorrat[g.id][r] === undefined) zustand.vorrat[g.id][r] = n;   // später ergänzte Vorkommen (Schneekamm) auch in laufenden Dörfern
    aufstiegLaden(zustand);
  };
  freiAnlegen();
  A.armeeAnlegen(karte, zustand, E, themen);   // auch für alte Spielstände ohne Armee
  KI.kiAnlegen(karte, zustand, D, E, themen, def);   // Gegner-KI (Etappe 4), ebenfalls für alte Spielstände
  gegnerAnlegen(karte, zustand, D);   // Freies Spiel „1 gegen 1“: Rang und Startgebäude des Gegners
  if (mission) MI.missionAnlegen(karte, zustand, K, mission.id, kamp);   // Ziele, Ruhm (Etappe 5)
  // Einführung: Schlachtruf und Heilung stehen von Anfang an bereit (Schritt 11), die Einsatzbesprechung entfällt
  const efVorbereiten = () => { if (!efModus || !zustand.mission) return; zustand.mission.gesehen = true; zustand.mission.faehigkeiten = (K.faehigkeiten || []).map((f) => f.id); };
  efVorbereiten();
  if (mission && !zuschauLauf && !hfEintrag && !efModus) try { window.skaldenZaehler?.("mission_start", { m: mission.id }); } catch (_) { /* Besucher-Statistik (web/zaehler.js): zählt nur die erste Mission im Trichter */ }
  // Sichtbare Bewohner: Darstellung; ihr Stand (wo wer steht, Arbeit, Last, Tiere, Bäume) wird mit dem Spielstand
  // gespeichert (zustand.anzeige) – nach dem Neuladen oder auf einem anderen Gerät machen alle dort weiter
  let bew = neueBewohner(karte, themen, karte.saat);
  // Leute des Rabenclans: eigene Begleit-Simulation (nur Anzeige, ändert die KI-Wirtschaft nicht)
  let bewRaben = neueBewohner(karte, themen, karte.saat, { clan: "raben" });
  bewohnerLaden(bew, karte, zustand.anzeige?.bew); bewohnerLaden(bewRaben, karte, zustand.anzeige?.raben);

  const info = document.getElementById("info");
  document.getElementById("missionsname").textContent = efModus ? "📖 " + tx(mission, "titel") : hfEintrag ? "🏆 " + tx(hfEintrag, "titel") : mission ? mission.nr + ". " + tx(mission, "titel") : gname(karte);
  if (efModus) {   // Einführung: der Link oben führt zum Startbildschirm
    const zur = document.querySelector(".titel a"); if (zur) { zur.replaceChildren("⌂", el("span", { class: "lang" }, tr(" Start", " Start"))); zur.href = "./"; zur.setAttribute("aria-label", tr("Zum Start", "To the start")); zur.title = tr("Zum Start", "To the start"); }
    const sub = document.querySelector(".titel .sub"); if (sub && sub.firstChild) sub.firstChild.textContent = tr("Geführte Mission · ", "Guided mission · ");
  } else if (hfEintrag) {   // Herausforderung: der Link oben führt zurück zur Rangliste, Untertitel = Woche
    const zur = document.querySelector(".titel a"); if (zur) { zur.replaceChildren("🏆", el("span", { class: "lang" }, tr(" Rangliste", " Leaderboard"))); zur.href = "./?rangliste=1"; zur.setAttribute("aria-label", tr("Rangliste", "Leaderboard")); zur.title = tr("Rangliste", "Leaderboard"); }
    const sub = document.querySelector(".titel .sub"); if (sub && sub.firstChild) sub.firstChild.textContent = tr("Wochen-Herausforderung · KW ", "Weekly challenge · week ") + Number(hfEintrag.woche.split("-W")[1]) + " · ";
  } else if (mission) {   // in der Kampagne: „Zum Spiel“ wird „Kampagne“, Untertitel = Heerfahrt
    const zur = document.querySelector(".titel a"); if (zur) { zur.replaceChildren("🗺", el("span", { class: "lang" }, tr(" Kampagne", " Campaign"))); zur.href = "./?ansicht=kampagne"; }
    const sub = document.querySelector(".titel .sub"); if (sub && sub.firstChild) sub.firstChild.textContent = tx(K.heerfahrten.find((h) => h.id === mission.heerfahrt) || K.heerfahrten[0], "name") + " · ";   // Heerfahrt der Mission
  } else { const sub = document.querySelector(".titel .sub"); if (sub && sub.firstChild) sub.firstChild.textContent = tr("Freies Spiel · ", "Free Play · "); const zur = document.querySelector(".titel a"); if (zur) { zur.href = freiWahl ? "./?kriegsrat=1" : "./?ansicht=kampagne"; if (freiWahl) { zur.replaceChildren("⌂", el("span", { class: "lang" }, tr(" Freies Spiel", " Free Play"))); zur.setAttribute("aria-label", tr("Zum Freien Spiel", "To Free Play")); zur.title = tr("Zum Freien Spiel", "To Free Play"); } } }
  if (zustand.winter) document.body.classList.add("winter");

  const res = (id) => themen.ressourcen?.[id] || { name: id, icon: "▫️" };
  const rn = (id) => tx(res(id), "name");   // Warenname je Sprache
  const typDef = (typ) => D.gebaeude[typ];
  const besitzText = (g) => {
    const b = zustand.besitz[g.id];
    if (b === "spieler") return [tr("Dein Gebiet", "Your territory"), "spieler"];
    if (b === "gegner") return [tr("Feindlich – ", "Hostile – ") + ((tx(g.bonus, "text") || "").match(/Jarl \S+/)?.[0] || tr("Rabenclan", "Raven Clan")), "gegner"];
    if (b === "gesperrt") return [tr("Versiegelt", "Sealed"), "gesperrt"];
    return [tr("Neutral", "Neutral"), "neutral"];
  };

  // ---------- Meldungen ----------
  const toastBox = document.getElementById("toasts");
  // ziel (Gebiets-ID): Meldung antippen → die Karte fährt dorthin. Ohne Angabe: Ort des gerade gemeldeten Ereignisses.
  let toastOrt = null;
  // immer: Bestätigung einer eigenen Handlung (Verkauf, Söldner …) – kommt bei jedem Tipp, auch wenn derselbe Text noch zu sehen ist
  function toast(text, warn, lang, ziel = toastOrt, immer = false) {
    if (!immer) for (const t of toastBox.children) if (t.dataset.text === text) return;
    spurEintrag("ereignis", (warn ? "Warnung: " : "") + text);
    // Handy: höchstens 2 Meldungen gleichzeitig (sonst verdecken sie die Karte), Desktop 3.
    // Wichtige (lang) Meldungen bleiben – zuerst fliegen die älteren unwichtigen raus.
    const max = window.matchMedia("(max-width: 599px)").matches ? 2 : 3;
    while (toastBox.children.length >= max) {
      const alt = [...toastBox.children].find((c) => !c.classList.contains("lang")) || toastBox.firstChild;
      alt.remove();
    }
    const ort = ziel && karte.gebiete.some((g) => g.id === ziel) ? ziel : null;
    const t = el(ort ? "button" : "div", { class: "toast" + (warn ? " warn" : "") + (lang ? " lang" : "") + (ort ? " ort" : ""), role: "status", type: ort ? "button" : null,
      title: ort ? tr("Hinzoomen", "Zoom in") : null, onclick: ort ? () => { ansicht.hinzoomen(ort); t.remove(); } : null }, text);
    t.dataset.text = text; symboleErsetzen(t);
    meldungsTon(warn);   // ein besonderer Klang kurz davor (Horn, Ziel, Bau fertig) hat Vorrang
    toastBox.append(t);
    setTimeout(() => t.remove(), lang ? 6500 : 2800);
  }

  // ---------- Ereignisse erkennen (für Meldungen) ----------
  let merk = null;
  const voll = (id) => W.istBegrenzt(D, id) && W.lagerKapazitaet(zustand, D) > 0 && (zustand.lager[id] || 0) > 0 && W.lagerVoll(zustand, D, id);
  function merkeAlles() {
    merk = { siedler: zustand.siedler, hunger: !!zustand.hunger, bau: new Map(), voll: new Set(), ausruestung: W.ausruestungObjekt(zustand) };
    for (const { gid, nr, g } of W.alleGebaeude(zustand)) merk.bau.set(gid + ":" + nr, { bau: !!g.bau, abriss: !!g.abriss, name: tx(typDef(g.typ), "name") });
    for (const id of Object.keys(zustand.lager)) if (voll(id)) merk.voll.add(id);
  }
  function ereignisse() {
    const neu = new Map();
    for (const { gid, nr, g } of W.alleGebaeude(zustand)) {
      const key = gid + ":" + nr, vor = merk.bau.get(key);
      if (vor?.bau && !g.bau) ui("bauFertig"), toast(tx(typDef(g.typ), "name") + (g.stufe > 1 ? tr(": Stufe " + g.stufe + " fertig", ": level " + g.stufe + " complete") : tr(" fertig", " complete")));
      neu.set(key, { bau: !!g.bau, abriss: !!g.abriss, name: tx(typDef(g.typ), "name") });
    }
    // Abriss abgeschlossen: das Gebäude ist weg (war vorher im Abriss)
    for (const [key, vor] of merk.bau) if (vor.abriss && !neu.has(key)) toast(vor.name + tr(" abgerissen", " demolished"));
    merk.bau = neu;
    if (zustand.siedler > merk.siedler) toast(tr("Ein Siedler ist angekommen", "A settler has arrived"));
    merk.siedler = zustand.siedler;
    if (zustand.hunger && !merk.hunger) toast(tr("Hunger! Baue Nahrung", "Hunger! Build food"), true);
    merk.hunger = !!zustand.hunger;
    // Schmiede fertig: neue Ausrüstung für eine Truppenart
    const aus = W.ausruestungObjekt(zustand);
    for (const t of W.AUSRUESTUNG_TYPEN) if ((aus[t] || 0) > (merk.ausruestung[t] || 0)) {
      const w = E.ausruestung?.stufen?.[aus[t]];
      toast("⚒️ " + (tx(typDef("schmiede")?.auftraege?.[aus[t]], "name") || tr("Ausrüstung", "Equipment")) + tr(" fertig – ", " complete – ") + einheitIcon(t) + " " + (tx(E.einheiten[t], "name") || t) + ": ⚔ +" + (w?.angriff || 0) + tr(" Angriff, 🛡 +", " attack, 🛡 +") + (w?.ruestung || 0) + tr(" Rüstung", " armor"), false, true);
    }
    merk.ausruestung = aus;
    for (const id of Object.keys(zustand.lager)) {
      const v = voll(id);
      if (v && !merk.voll.has(id)) { merk.voll.add(id); toast(tr("Lager für " + rn(id) + " voll", rn(id) + " storage full"), true); }
      else if (!v && merk.voll.has(id) && !W.lagerVoll(zustand, D, id)) merk.voll.delete(id);
    }
  }

  // ---------- Ressourcenleiste ----------
  const resBox = document.getElementById("res");
  const LEISTE_KOMPAKT_AB = 7;   // so viele Kästchen (Rohstoffe + Bürger), dann am Handy kompakt
  const kleinesGeraet = matchMedia("(max-width:599px), (max-height:500px)");
  let resSig = "";
  // Handy (kleinesGeraet): die Leiste ist standardmäßig eine schmale Zeile (nur Symbol + Zahl, Ketten nur mit Endprodukt);
  // Antippen klappt die ausführliche Ansicht auf (Klasse „p-offen“), erneut Antippen klappt zu. Der Zustand hängt nur an der
  // Klasse auf #res, nicht am Inhalt – die laufende Aktualisierung (resSig) ändert ihn nie.
  const resAufEl = el("span", { class: "p-auf", "aria-hidden": "true" }, "▾");
  resBox.addEventListener("click", () => {
    if (!kleinesGeraet.matches) return;
    const offen = resBox.classList.toggle("p-offen");
    resAufEl.textContent = offen ? "▴" : "▾";
    resBox.setAttribute("aria-expanded", offen ? "true" : "false");
  });
  resBox.setAttribute("aria-expanded", "false");
  function bilanzText(v) {
    // „/min“ in eigenem Teil: in der kompakten Leiste (Handy) ausgeblendet
    const pm = () => el("span", { class: "pm" }, "/min");
    if (v > 0.04) return el("span", { class: "pos" }, "+" + eine(v), pm());
    if (v < -0.04) return el("span", { class: "neg" }, "−" + eine(-v), pm());
    return el("span", {}, "±0", pm());
  }
  function leiste() {
    const z = zustand, bil = W.bilanzProMinute(karte, z, D), kap = W.lagerKapazitaet(z, D);
    const belegt = W.arbeiterBelegt(z), frei = W.freieSiedler(z), wohn = W.wohnplaetze(z, D);
    // nur Rohstoffe, die man in dieser Mission gewinnen kann (Mission 1: kein Stein, keine Erze)
    const ids = W.leistenRohstoffe(z, D, bil);   // auch was gerade gefördert wird (Mine arbeitet → Erze gleich sichtbar)
    const kaempfer = W.kaempfer(z);
    // Kompakt (Wunsch 13.12.2026): am Handy (schmal, oder quer mit wenig Höhe) ab LEISTE_KOMPAKT_AB Kästchen –
    // kleinere Kästchen im Raster, ohne „/Lagergröße“ und „/min“ (volles Lager bleibt rot, Details im Tooltip)
    const kompakt = ids.length + 1 + (mission ? 1 : 0) >= LEISTE_KOMPAKT_AB && kleinesGeraet.matches;   // + Bürger (+ Ruhm)
    const ruhmJetzt = mission && z.mission ? [Math.floor(z.mission.ruhm), MI.ruhmProMinute(karte, z)] : null;
    const sig = JSON.stringify([kompakt, ids.map((id) => [Math.floor(z.lager[id] || 0), bil[id] || 0, W.lagerVoll(z, D, id)]), kap, belegt, z.siedler, wohn, !!z.hunger, kaempfer, ruhmJetzt, [...W.aktiveZutaten(z, D).knapp]]);
    if (sig === resSig) return;
    resSig = sig;
    resBox.classList.toggle("kompakt", kompakt);
    resBox.parentElement.classList.toggle("kompakt", kompakt);   // Kopfzeile: auch der Titel wird schlanker
    // Die Kästchen bleiben bestehen – nur geänderte Zahlen/Texte werden ersetzt. (Vorher wurde die ganze Leiste
    // jedes Mal neu gebaut; die Erz-Bildchen luden dabei neu und die Leiste flackerte, v. a. auf iPhone/iPad.)
    // Zusammengehöriges als Gruppe (Kupfererz + Zinnerz → Bronze, Eisenerz → Eisen): gemeinsamer Rahmen, „+“/„→“ dazwischen
    const reihen = W.leistenReihen(D, ids), rolle = new Map(), knapp = W.aktiveZutaten(z, D).knapp;
    for (const rh of reihen) if (rh.ids.length > 1) for (const id of rh.ids) rolle.set(id, rh.ziele.includes(id) ? " ziel" : " zutat");   // Kette: Eisen ist Ergebnis UND Zutat (… → Eisen + Kohle → Stahl)
    const chipRoots = ids.map((id) => {
      const n = Math.floor(z.lager[id] || 0), begrenzt = W.istBegrenzt(D, id);
      const istVoll = begrenzt && W.lagerVoll(z, D, id);
      const hunger = id === "nahrung" && z.hunger;
      const c = leistenChip(id, res(id).icon);
      const istKnapp = knapp.has(id) && !istVoll;   // Schmelze wartet auf diese Zutat
      setzeChip(c, "rc" + (rolle.get(id) || "") + (istVoll ? " voll" : "") + (istKnapp ? " knapp" : "") + (hunger ? " hunger" : ""), rn(id) + " " + zahl(n) + (begrenzt && kap ? "/" + zahl(kap) : "") + (istVoll ? tr(" – Lager voll", " – storage full") : "") + (istKnapp ? tr(" – wird sofort verbraucht, die Schmelze wartet auf Nachschub", " – used up at once, the smelter is waiting for more") : ""),
        zahl(n) + (begrenzt && kap && !kompakt ? "/" + zahl(kap) : ""),
        hunger ? "hunger:" + (bil[id] || 0) : id === "silber" ? "" : "b:" + (bil[id] || 0),
        () => (hunger ? [el("span", { class: "neg" }, kompakt ? "Hunger!" : "Hunger! "), ...(kompakt ? [] : [bilanzText(bil[id] || 0)])] : id === "silber" ? [] : [bilanzText(bil[id] || 0)]), zahl(n));
      return c.root;
    });
    const wurzel = new Map(ids.map((id, i) => [id, chipRoots[i]]));
    const roots = reihen.map((rh) => (rh.ids.length === 1 ? wurzel.get(rh.ids[0]) : leistenGruppe(rh.ids.map((id) => wurzel.get(id)), rh.ids.join("+"))));
    // Bürger zuerst, dann + Krieger, dann die Summe (zählt gegen die Wohnplätze)
    const bc = leistenChip("_bev", "👥");
    const wohnVoll = z.siedler + kaempfer >= wohn;   // Handy-Zeile: Zahl rot, wenn alle Wohnplätze belegt sind (nur Klasse, am PC/iPad ohne Wirkung)
    setzeChip(bc, "rc bev" + (wohnVoll ? " wohnvoll" : ""), tr("Bürger " + z.siedler + " (davon " + belegt + " bei der Arbeit, " + frei + " frei)" + (kaempfer ? " + Krieger " + kaempfer + " = " + (z.siedler + kaempfer) : "") + " · Wohnplätze " + wohn,
        "Citizens " + z.siedler + " (" + belegt + " at work, " + frei + " free)" + (kaempfer ? " + warriors " + kaempfer + " = " + (z.siedler + kaempfer) : "") + " · Housing " + wohn),
      kompakt ? String(z.siedler) : z.siedler + (kaempfer ? " + ⚔️ " + kaempfer + " = " + (z.siedler + kaempfer) : ""),
      kompakt + "|" + frei + "|" + wohn + "|" + kaempfer, () => kompakt ? [frei > 0 ? el("span", { class: "frei" }, frei + tr(" frei", " free"))
          // belegte/alle Wohnplätze – Krieger wohnen mit (Meldung 16.12.2026: „12 · 🏠14“ sah nach 2 freien Plätzen aus, war aber voll)
          : el("span", { class: z.siedler + kaempfer >= wohn ? "neg" : "" }, "🏠" + (z.siedler + kaempfer) + "/" + wohn)]   // kompakt: Krieger stehen auf „Armee (n)“
        : [frei > 0 ? el("span", { class: "frei" }, frei + tr(" frei · ", " free · ")) : "", tr("Plätze ", "Housing ") + wohn], String(z.siedler));
    roots.push(bc.root);
    // Ruhm der Mission (Wunsch 14.12.2026): Stand und laufender Zuwachs aus eigenen Ruhm-Gebieten (z. B. Ahnenfeuer +1/min)
    if (mission && z.mission) {
      const rp = MI.ruhmProMinute(karte, z), rc = leistenChip("_ruhm", "⭐");
      setzeChip(rc, "rc ruhm", tr("Ruhm dieser Mission: ", "Renown this mission: ") + Math.floor(z.mission.ruhm) + (rp ? tr(" – +" + rp + " je Minute aus deinen Ruhm-Gebieten", " – +" + rp + " per minute from your Renown territories") : tr(" – Ruhm gibt es für Siege, Eroberungen und Ruhm-Gebiete", " – Renown comes from victories, conquests and Renown territories")),
        String(Math.floor(z.mission.ruhm)), kompakt + "|" + rp, () => [rp ? el("span", { class: "pos" }, "+" + rp, el("span", { class: "pm" }, "/min")) : el("span", {}, "±0", el("span", { class: "pm" }, "/min"))], String(Math.floor(z.mission.ruhm)));
      roots.push(rc.root);
    }
    roots.push(resAufEl);   // ▾/▴ am Ende (nur in der schmalen Handy-Zeile sichtbar)
    if (roots.length !== resBox.children.length || roots.some((r, i) => resBox.children[i] !== r)) resBox.replaceChildren(...roots);
  }
  // Ein Kästchen der Ressourcenleiste (einmal gebaut, danach nur aktualisiert)
  const leistenChips = new Map();
  function leistenChip(key, icon) {
    let c = leistenChips.get(key);
    if (!c) {
      // kurzEl: nur die Zahl (ohne „/Lager“ usw.) – zeigt nur die schmale Handy-Zeile (CSS .p-mini), sonst unsichtbar
      const ic = symboleErsetzen(el("span", { class: "ic" }, icon)), zahlEl = el("span", { class: "zn" }), kurzEl = el("span", { class: "kz" }), sub = el("div", { class: "s" });
      c = { root: el("div", { class: "rc" }, el("div", { class: "w" }, ic, " ", zahlEl, kurzEl), sub), zahlEl, kurzEl, sub, subSig: null };
      leistenChips.set(key, c);
    }
    return c;
  }
  // Rahmen um eine Gruppe zusammengehöriger Kästchen (einmal gebaut; Inhalt nur bei Änderung neu gesetzt)
  const leistenGruppen = new Map();
  function leistenGruppe(kinder, key) {
    let g = leistenGruppen.get(key);
    if (!g) { g = el("div", { class: "rgruppe" }); g.style.setProperty("--n", kinder.length); leistenGruppen.set(key, g); }
    if (kinder.length !== g.children.length || kinder.some((k, i) => g.children[i] !== k)) g.replaceChildren(...kinder);
    g.classList.toggle("hat-knapp", kinder.some((k) => k.classList.contains("knapp")));   // Handy-Zeile: orange Rahmen, wenn eine Zutat knapp ist
    return g;
  }
  function setzeChip(c, klasse, titel, zahlText, subSig, subInhalt, kurz) {
    if (c.root.className !== klasse) c.root.className = klasse;
    if (c.root.title !== titel) c.root.title = titel;
    if (c.zahlEl.textContent !== zahlText) c.zahlEl.textContent = zahlText;
    const kz = kurz == null ? zahlText : kurz;
    if (c.kurzEl.textContent !== kz) c.kurzEl.textContent = kz;
    if (c.subSig !== subSig) { c.subSig = subSig; c.sub.replaceChildren(...subInhalt()); }
  }

  // ---------- Info-Fenster ----------
  let aktuell = null;             // { typ, gebiet, platz }
  let panelSchluessel = "", panelSig = "";
  let bestaetigung = null;        // { key, t } für „zweiter Tipp“
  let gedrueckt = false, gedruecktSeit = 0;   // Finger/Maus gerade auf dem Fenster -> nicht neu schreiben (höchstens 1,5 s)
  const BEST_MS = 3000;
  const bestaetigt = (key) => bestaetigung && bestaetigung.key === key && performance.now() - bestaetigung.t < BEST_MS;

  const abschnitt = (titel, ...inhalt) => el("div", { class: "abs" }, el("div", { class: "t" }, titel), ...inhalt);
  // Zusatzklasse für Handy-Anpassungen (CSS in heerfahrt.html: „nh“ = nur am Handy sichtbar, „kh“ = am Handy ausgeblendet)
  const mitKlasse = (klasse, e) => { if (e) e.classList.add(...klasse.split(" ")); return e; };
  // zurueckZu: Handy – der Untertitel („in Espenwald ›“) wird zum Link zurück ins Gebiet; am PC/iPad ohne Wirkung (dort gibt es „‹ Zum Gebiet“)
  const kopf = (icon, titel, unter, zurueckZu) => el("div", { class: "kopf" },
    el("div", { class: "ic" }, icon),
    el("div", { class: "tx" }, el("h2", {}, titel),
      el("div", { class: "thema" + (zurueckZu ? " p-link" : ""), onclick: zurueckZu ? () => { if (kleinesGeraet.matches) ansicht.waehle({ typ: "gebiet", id: zurueckZu.id }); } : null },
        unter, zurueckZu ? el("span", { class: "nh" }, " ›") : null)),
    el("button", { class: "zu", type: "button", "aria-label": tr("Schließen", "Close"), onclick: () => ansicht.waehle(null) }, "✕"));
  const chipsVon = (kosten, fehlt) => el("div", { class: "chips" },
    Object.entries(kosten || {}).map(([id, n]) => el("span", { class: "chip" + (fehlt && fehlt[id] ? " fehlt" : "") }, res(id).icon + " " + zahl(n))),
    fehlt && Object.keys(fehlt).length ? warteChip(fehlt, kosten) : null);
  // Wartezeit bis die fehlenden Rohstoffe da sind (aus dem aktuellen Zuwachs; Bilanz höchstens alle 0,5 s neu berechnet)
  let bilanzZwischen = { t: -1e9, v: null };
  const bilanzJetzt = () => { const t = performance.now(); if (t - bilanzZwischen.t > 500) bilanzZwischen = { t, v: W.bilanzProMinute(karte, zustand, D) }; return bilanzZwischen.v; };
  function warteChip(fehlt, kosten) {
    const w = W.wartezeit(zustand, D, fehlt, bilanzJetzt(), kosten);
    const namen = (ids) => ids.map((id) => rn(id)).join(tr(" und ", " and "));
    const text = w.sek != null ? tr("⏳ in ca. ", "⏳ in approx. ") + dauer(Math.max(1, w.sek))
      : w.zuKlein ? tr("⏳ Lager zu klein für ", "⏳ Storage too small for ") + namen(w.zuKlein) : "⏳ " + W.ohneZuwachsText(w.ohne, rn);
    return dyn("span", { class: "warte" + (w.sek == null ? " nie" : ""), title: tr("Geschätzt aus dem aktuellen Zuwachs", "Estimated from the current growth") }, text);
  }
  const waehlePlatz = (gid, nr) => { ansicht.waehle({ typ: "bauplatz", id: gid, nr }); ansicht.zoomZuPlatz(gid, nr); };
  const nachAktion = () => { speichere(); aktualisiere(true); ansicht.zeichneNeu(); };

  // ----- a) Gebiet -----
  // Standort-Hinweise auf den Kacheln: welche Kachel-Hinweiszeile gerade offen ist ("gid:nr" oder null)
  let offenerHinweis = null;
  const offeneBeschr = new Set();   // Handy-Baumenü: Gebäudearten, deren Beschreibung gerade aufgeklappt ist
  const prozent = (b) => Math.round(b * 100) + " %";
  const SYMBOL_STIL = {
    "⭐": { farbe: "var(--gold)", titel: (k) => tr("Standort-Bonus +", "Site bonus +") + prozent(k.bonus) },
    "◐": { farbe: "var(--text)", titel: (k) => tr("Standort-Bonus +", "Site bonus +") + prozent(k.bonus) },
    "○": { farbe: "var(--text-dim)", titel: () => tr("Kein Standort-Bonus", "No site bonus") },
  };
  // Hinweistext für die ⓘ-Zeile einer Kachel (null = kein ⓘ)
  function platzHinweis(k, gebaut) {
    if (gebaut) {
      if (k.besser) return tr("Hier brächte " + k.besser.icon + " " + k.besser.name + " +" + prozent(k.besser.bonus), k.besser.icon + " " + k.besser.name + " would give +" + prozent(k.besser.bonus) + " here");
      if (k.symbol === "⭐") return tr("Bester Standort für dieses Gebäude", "Best site for this building");
      if (k.symbol === "◐") return "+" + prozent(k.bonus) + tr(" Standort-Bonus", " site bonus");
      return null;
    }
    const top = (k.vorschlaege || []).filter((v) => v.bonus > 0).slice(0, 3);
    if (!k.besser || !top.length) return null;
    return tr("Hier am besten: ", "Best here: ") + top.map((v) => v.icon + " " + v.name + " +" + prozent(v.bonus)).join(", ");
  }
  function platzKachel(g, p) {
    const b = zustand.bebaut[g.id][p.nr];
    let ic = "➕", name = tr("Frei", "Free"), sub;
    if (b) {
      const d = typDef(b.typ);
      ic = d.icon; name = tx(d, "name");
      if (b.bau) {
        const f = b.bau.dauer > 0 ? 1 - b.bau.rest / b.bau.dauer : 1;
        sub = [b.stufe === 0 ? tr("Im Bau ", "Building ") : tr("Ausbau ", "Upgrading "), dyn("span", {}, Math.floor(f * 100) + " %")];
      } else if (b.abriss) sub = [tr("🪓 Abriss", "🪓 Demolition")];
      else sub = [tr("Stufe ", "Level ") + b.stufe + (b.arbeiter ? " · 👷 " + b.arbeiter : "")];
    } else sub = [tr("+ bauen", "+ build")];
    const k = platzKurzinfo(karte, zustand, D, g.id, p.nr);
    const hinweis = platzHinweis(k, !!b);
    const schluessel = g.id + ":" + p.nr, offen = !!hinweis && offenerHinweis === schluessel;
    const sym = b && k.symbol && SYMBOL_STIL[k.symbol];
    const rechts = hinweis || sym ? 30 : 8;   // eigene rechte Spalte für Standort-Symbol (oben) und ⓘ (unten)
    const kachel = el("button", { class: "kachel" + (b ? "" : " frei"), type: "button", style: "width:100%;padding-right:" + rechts + "px",
      onclick: () => waehlePlatz(g.id, p.nr) },
      el("span", { class: "ki" }, ic), el("span", {}, el("b", {}, name), el("span", { class: "dim" }, sub)));
    // Standort-Symbol oben rechts (nur Anzeige, Antippen geht durch zur Kachel)
    const symbol = sym ? el("span", { style: "position:absolute;top:4px;right:6px;font-size:14px;line-height:1;pointer-events:none;color:" + sym.farbe,
      title: sym.titel(k), "aria-label": sym.titel(k) }, k.symbol) : null;
    // ⓘ-Knopf: eigener Bereich neben der Kachel, damit ein Tipp nicht die Kachel auswählt
    const knopf = hinweis ? el("button", { class: "info-knopf", type: "button", "aria-label": tr("Standort-Hinweis", "Site tip"), "aria-expanded": offen ? "true" : "false",
      style: "position:absolute;right:0;bottom:0;width:32px;height:32px;padding:0;border:none;background:transparent;color:var(--gold);font-size:15px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center",
      onclick: (ev) => { ev.preventDefault(); ev.stopPropagation(); offenerHinweis = offen ? null : schluessel; zeigePanel(true); } }, "ⓘ") : null;
    const zeile = offen ? el("div", { class: "kl", style: "margin-top:4px;padding:6px 8px;line-height:1.35;color:var(--text);background:#1f1812;border:1px solid #4a3c2e;border-radius:9px" }, hinweis) : null;
    // Äußere Hülle: Kachel samt Symbol/ⓘ in einem eigenen Bezugsrahmen, die aufgeklappte Zeile darunter
    return el("div", { style: "min-width:0" },
      el("div", { style: "position:relative;min-width:0" }, kachel, symbol, knopf), zeile);
  }

  function gebietInhalt(g) {
    const sicht = ansicht.sicht[g.index];
    if (sicht === "nebel") {
      return [kopf("❓", tr("Unbekanntes Gebiet", "Unknown territory"), tr("Unerkundet", "Unexplored")),
        el("div", { class: "inhalt" }, el("div", { class: "hinweis" }, tr("Unerkundet – erobere ein angrenzendes Gebiet, um es zu erkunden.", "Unexplored – conquer a neighbouring territory to explore it.")))];
    }
    const eigen = zustand.besitz[g.id] === "spieler";
    const [bt, bk] = besitzText(g);
    // Plätze mit Bauten des Gegners (Rabenclan, Lager der Frostwesen) sind nicht frei
    const frei = bauplaetzeFrei(zustand, g.id) - (eigen ? 0 : (zustand.ki?.bebaut?.[g.id] || []).filter(Boolean).length), gesamt = g.bauplaetze.length;
    const teile = [];
    const ga = gebietsArt(g, zustand.besitz[g.id], A.istFrostland(zustand, g.id));
    teile.push(mitKlasse("p-besitz", abschnitt(tr("Besitz", "Ownership"), el("span", { class: "badge " + bk }, (ga ? ga.icon + " " : "") + (ga && ga.art !== "eigen" ? ga.text + " – " : "") + bt),
      grenztAnEigenes(karte, zustand, g.id) ? el("div", { class: "nachbar" }, tr("➜ grenzt an dein Gebiet", "➜ borders your territory")) : null)));   // Handy: beides in einer Reihe
    const ero = zustand.eroberung?.[g.id];
    if (ero) {   // Eroberung läuft (du oder der Rabenclan): Zähler, Zustand, und dass hier niemand arbeitet
      const lim = E.regeln.erobern_s || 30, du = ero.von === "spieler";
      teile.push(abschnitt(du ? tr("🚩 Du eroberst", "🚩 You are conquering") : tr("⚠ Der Rabenclan erobert", "⚠ The Raven Clan is conquering"),
        el("div", { class: "balken" }, dyn("div", { class: "fuell", style: "width:" + Math.round(Math.min(1, ero.t / lim) * 100) + "%;background:" + (ero.pause ? "#8a8a8a" : du ? "var(--gold)" : "#c8503c") })),
        el("div", { class: "kl" }, tr("Noch ", "Hold for "), dyn("b", {}, Math.max(0, Math.ceil(lim - ero.t)) + " s"), tr(" halten", " more"),
          dyn("span", { class: "dim" }, ero.pause ? tr(" – gestoppt: Gegner im Gebiet", " – halted: enemies in the territory") : ero.zurueck ? tr(" – läuft zurück: keine Eroberer im Gebiet", " – counting back: no conquerors in the territory") : "")),
        el("div", { class: "dim kl" }, tr("Solange erobert wird, arbeiten die Bürger hier nicht.", "While it is being conquered, citizens do not work here."))));
    }
    const e = g.eroberung;
    const rabe = zustand.besitz[g.id] === "gegner";
    if (rabe) teile.push(...rabenGebietAbschnitte(g));
    else if (!eigen && e) {
      if (e.art === "besetzen") {
        const p = W.kannBesetzen(karte, zustand, g.id, themen);
        // Handy: Kosten stehen im Knopf („Besetzen · 🌾 40“), die Kostenkästchen entfallen dort
        const kostenText = Object.entries(e.kosten || {}).map(([id, n]) => res(id).icon + " " + zahl(n)).join(" ");
        const noetig = W.besetzenBraucht(karte, zustand, g.id, themen);   // Freies Spiel: jedes Gebiet hat eigene Bedingungen (Krieger, Gebäude, Gebiete …)
        teile.push(mitKlasse("p-besetzen", abschnitt(tr("Besetzen", "Occupy"),
          noetig.length ? el("ul", { class: "fordern" }, noetig.map((x) => el("li", { class: x.erfuellt ? "ok" : null }, el("span", {}, (x.erfuellt ? "✓ " : "✗ ") + x.text), x.erfuellt || x.soll < 2 ? null : dyn("b", {}, x.ist + " / " + x.soll)))) : null,
          ...noetig.filter((x) => !x.erfuellt).map((x) => feldFuerBedingung(x.bedingung, zustand)).filter((f, i, l) => f && l.indexOf(f) === i).map((f) => zumFeld(f, tr("🔒 Dafür noch nicht freigeschaltet", "🔒 Not unlocked for this yet"))),
          noetig.length ? el("div", { class: "dim kl" }, tr("Kosten:", "Cost:")) : null, chipsVon(e.kosten, p.fehlt),
          el("button", { class: "knopf", type: "button", "data-bot": "besetzen", disabled: !p.ok, onclick: () => besetze(g) }, tr("Besetzen", "Occupy"), kostenText ? el("span", { class: "nh" }, " · " + kostenText) : null),
          p.ok || (p.braucht && p.braucht.some((x) => !x.erfuellt)) ? null : dyn("div", { class: "warn kl" }, p.grund))));
      } else if (e.art === "waechter" || e.art === "angriff") {
        const vt = A.verteidiger(zustand, g.id), meine = A.spielerEinheiten(zustand);
        const titel = e.art === "angriff" ? tr("Angriff auf die Festung", "Assault on the fortress") : tr("Wächter besiegen", "Defeat the guardians");
        if (vt.length) {
          teile.push(abschnitt(titel,
            el("div", { class: "liste1" }, vt.map((u) => { const d = E.einheiten[u.typ];
              return el("div", { class: "vert" }, el("span", {}, einheitIcon(u.typ) + " " + (tx(d, "name") || gegnerName(u.typ))),
                dyn("b", {}, "❤ " + Math.max(1, Math.ceil(u.lp)) + "/" + (d?.lp ?? "?"))); })),
            el("button", { class: "knopf", type: "button", disabled: !meine.length, onclick: () => schickeArmee(g) }, tr("⚔️ Armee hinschicken", "⚔️ Send army")),
            meine.length ? null : el("div", { class: "warn kl" }, tr("Keine Einheiten verfügbar", "No units available"))));
        } else if (zustand.armee?.befreit?.[g.id]) {
          teile.push(abschnitt(titel, el("div", { class: "hinweis" }, grenztAnEigenes(karte, zustand, g.id)
            ? tr("Wächter besiegt – stell eigene Einheiten ins Gebiet und halte es " + (E.regeln.erobern_s || 30) + " s ohne Gegner, dann gehört es dir.", "Guardians defeated – place your own units in the territory and hold it for " + (E.regeln.erobern_s || 30) + " s without enemies, then it is yours.")
            : tr("Wächter besiegt – " + g.name + " kannst du erobern, sobald es an dein Land grenzt.", "Guardians defeated – you can conquer " + gname(g) + " as soon as it borders your land."))));
        } else teile.push(abschnitt(titel, el("span", {}, gegnerListe(e.gegner))));
        teile.push(...lagerBautenAbschnitte(g));
      } else {
        const sz = mission?.ziele.find((x) => x.art === "siegel" && x.gebiet === g.id);
        if (sz) {   // Mission 5: das Siegel öffnen
          const p = MI.kannSiegelOeffnen(karte, zustand, sz);
          teile.push(abschnitt(tr("🔥 Das Siegel", "🔥 The Seal"), el("div", { class: "dim kl" }, tr("Öffne das Siegel, dann gehört die Glutspalte dir. Doch der Frost lauert schon darauf.", "Open the seal, then the Ember Rift is yours. But the Frost is waiting for exactly that.")),
            chipsVon(sz.kosten, p.fehlt),
            el("div", { class: "zeile" }, el("span", {}, tr("⭐ Ruhm nötig", "⭐ Renown needed")), dyn("b", {}, Math.floor(zustand.mission?.ruhm || 0) + " / " + sz.ruhm)),
            el("button", { class: "knopf", type: "button", "data-bot": "siegel", disabled: !p.ok, onclick: () => { const r = MI.siegelOeffnen(karte, zustand, sz); if (!r.ok) toast(r.grund, true); else { toast(tr("🔥 Das Siegel bricht!", "🔥 The seal breaks!"), false, true); nachAktion(); } } }, tr("🔥 Siegel öffnen", "🔥 Open seal")),
            p.ok ? null : dyn("div", { class: "warn kl" }, p.grund)));
        } else teile.push(abschnitt(tr("Eroberung", "Conquest"), el("span", {}, e.art === "story" ? tr("Durch die Geschichte freizuschalten", "Unlocked by the story") : String(e.art))));
      }
    }
    if (eigen) teile.push(abschnitt(el("span", { style: frei === 0 && gesamt ? "color:#ff7a66" : "" }, tr("Bauplätze " + (gesamt - frei) + "/" + gesamt + " belegt" + (frei === 0 && gesamt ? " · voll" : ""), "Building plots " + (gesamt - frei) + "/" + gesamt + " used" + (frei === 0 && gesamt ? " · full" : ""))), el("div", { class: "liste" }, g.bauplaetze.map((p) => platzKachel(g, p)))));
    // Rohstoffe, die man in dieser Mission nicht gewinnen kann, und Boni dazu werden nicht gezeigt
    const nutzbar = W.nutzbareRohstoffe(zustand, D);
    // Freies Spiel: dazu später aufgetauchte Vorkommen (funde.js)
    const funde = Object.fromEntries((zustand.funde?.liste || []).filter((f) => f.gid === g.id && !(g.ressourcen[f.rohstoff] > 0)).map((f) => [f.rohstoff, f.menge]));
    const rs = Object.entries({ ...g.ressourcen, ...funde }).filter(([id]) => nutzbar.has(id));
    const bonusRoh = Object.keys(g.bonus || {}).filter((k) => !["text", "ruhm", "handel", "hafen"].includes(k));   // Hafen-Bonus gilt immer
    const bonusZeigen = !!g.bonus?.text && (bonusRoh.length ? bonusRoh.some((k) => nutzbar.has(k))
      : !/erz|stein|eisen|kupfer|zinn|bronze/i.test(g.bonus.text) || Object.keys(g.ressourcen).some((id) => nutzbar.has(id) && /erz|stein/.test(id)));
    // Holz und Nahrung gehen nie ganz aus: statt einer Zahl steht da, dass sie wiederkommen (Hinweis Sebastian 26.12.2026)
    const kommtWieder = (id) => (D.regeln.nachwachsend || []).includes(id), wiederText = (id) => (id === "holz" ? tr("wächst nach", "grows back") : tr("erneuert sich", "renews itself"));
    const knapp = (id, n) => eigen && (zustand.vorrat[g.id]?.[id] ?? n) < n * 0.1;
    teile.push(mitKlasse("kh", abschnitt(eigen ? tr("Vorrat im Gebiet", "Stock in territory") : tr("Ressourcen", "Resources"), rs.length
      ? rs.map(([id, n]) => el("div", { class: "zeile" }, el("span", {}, res(id).icon + " " + rn(id)),
        kommtWieder(id) ? dyn("span", { class: "dim" }, (knapp(id, n) ? tr("gerade knapp, ", "scarce right now, ") : "") + wiederText(id)) : eigen ? dyn("b", {}, zahl(Math.floor(zustand.vorrat[g.id]?.[id] ?? n))) : el("b", {}, zahl(n))))
      : el("span", { class: "dim" }, tr("keine", "none")))));
    if (bonusZeigen) teile.push(mitKlasse("kh", abschnitt("Bonus", el("span", {}, tx(g.bonus, "text")))));
    if (!eigen) teile.push(mitKlasse("kh", abschnitt(tr("Bauplätze", "Building plots"), el("div", { class: "zeile" }, el("span", {}, tr("frei / gesamt", "free / total")), el("b", {}, frei + " / " + gesamt)))));
    // Handy: Vorräte, Bonus und freie Bauplätze als kleine Felder in einer Zeile (die Abschnitte oben sind dort ausgeblendet)
    teile.push(mitKlasse("nh p-chips", el("div", { class: "abs" },
      ...rs.map(([id, n]) => el("span", { class: "pc", title: rn(id) + (kommtWieder(id) ? ": " + wiederText(id) : "") }, res(id).icon + " ", kommtWieder(id) ? "↻" : eigen ? dyn("b", {}, zahl(Math.floor(zustand.vorrat[g.id]?.[id] ?? n))) : el("b", {}, zahl(n)))),
      bonusZeigen ? el("span", { class: "pc bonus" }, tx(g.bonus, "text")) : null,
      !eigen ? el("span", { class: "pc", title: tr("freie Bauplätze", "free building plots") }, "🧱 " + frei + " / " + gesamt + tr(" frei", " free")) : null)));
    teile.push(el("button", { class: "knopf sek", type: "button", onclick: () => ansicht.hinzoomen(g.id) }, tr("🔍 Hinzoomen", "🔍 Zoom in")));
    return [kopf(g.themaDef.icon, gname(g), tx(g.themaDef, "name") + (rabe ? tr(" · 🏴 Rabenclan", " · 🏴 Raven Clan") : "")), el("div", { class: "inhalt" }, teile)];
  }

  // Bauten der Gegner im Gebiet: Rabenclan (Gebäude mit Stufe/Bau) oder Lager der Frostwesen (Eishöhle …)
  function lagerBautenAbschnitte(g) {
    const out = [];
    const bau = (zustand.ki?.bebaut?.[g.id] || []).map((b) => { const d = b && (D.gebaeude[b.typ] || KI.LAGER_BAUTEN[b.typ]); return d ? { d, b } : null; }).filter(Boolean);
    if (!bau.length) return out;
    const frostBau = bau.every(({ b }) => b.clan === "frost");
    out.push(abschnitt(frostBau ? tr("Bauten der Frostwesen", "Buildings of the Frost creatures") : tr("Gebäude des Rabenclans", "Raven Clan buildings"),
      el("div", { class: "liste1" }, bau.map(({ d, b }) => el("div", { class: "vert" }, el("span", {}, d.icon + " " + tx(d, "name")),
        el("span", { class: "dim kl" }, b.clan === "frost" ? (b.typ === "eishoehle" ? tr("Ursprung der Überfälle", "Source of the raids") : "") : b.bau ? tr("im Bau", "under construction") : tr("Stufe ", "Level ") + (b.stufe || 1)))))));
    if (frostBau) out.push(el("div", { class: "hinweis" }, bau.some(({ b }) => b.typ === "eishoehle")
      ? tr("Aus der Eishöhle kriechen die Frost-Überfälle. Eroberst du das Gebiet, ist sie zerstört.", "The Frost raids crawl out of the ice cave. Conquer the territory and it is destroyed.")
      : tr("Eroberst du das Gebiet, sind die Bauten der Frostwesen zerstört und die Bauplätze frei.", "Conquer the territory and the Frost creatures' buildings are destroyed and the building plots freed.")));
    return out;
  }

  // Gebiet des Rabenclans: Besatzung, Gebäude, Angriffsknopf (+ beim Rabenfels der Clan-Überblick)
  function rabenGebietAbschnitte(g) {
    const out = [];
    const sie = new Map();
    for (const u of A.verteidiger(zustand, g.id)) sie.set(u.id, u);
    for (const u of A.einheitenIm(karte, zustand, g.id, (x) => x.clan === "raben" && x.lp > 0)) sie.set(u.id, u);
    const vt = [...sie.values()], meine = A.spielerEinheiten(zustand);
    out.push(abschnitt(tr("Besatzung", "Garrison"),
      vt.length
        ? el("div", { class: "liste1" }, vt.map((u) => { const d = E.einheiten[u.typ];
            return el("div", { class: "vert" }, el("span", {}, einheitIcon(u.typ) + " " + (tx(d, "name") || gegnerName(u.typ))),
              dyn("b", {}, "❤ " + Math.max(1, Math.ceil(u.lp)) + "/" + (d?.lp ?? "?"))); }))
        : el("span", { class: "dim" }, tr("Niemand – das Gebiet ist unverteidigt.", "Nobody – the territory is undefended.")),
      el("button", { class: "knopf", type: "button", disabled: !meine.length, onclick: () => schickeArmee(g) }, tr("⚔️ Armee hinschicken", "⚔️ Send army")),
      meine.length ? null : el("div", { class: "warn kl" }, tr("Keine Einheiten verfügbar", "No units available"))));
    out.push(...lagerBautenAbschnitte(g));
    out.push(el("div", { class: "hinweis" }, tr("Besiege die Besatzung, stell eigene Einheiten ins Gebiet und halte es " + (E.regeln.erobern_s || 30) + " s ohne Gegner – dann gehört es dir.", "Defeat the garrison, place your own units in the territory and hold it for " + (E.regeln.erobern_s || 30) + " s without enemies – then it is yours.")));
    const info = zustand.ki ? KI.kiInfo(karte, zustand, E) : null;
    if (info && g.id === zustand.ki.raben.heim) {
      const r = info.raben;
      out.push(abschnitt(tr("🏴 Rabenclan", "🏴 Raven Clan"),
        el("div", { class: "zeile" }, el("span", {}, tr("Gebiete", "Territories")), dyn("b", {}, String(r.gebiete.length))),
        el("div", { class: "zeile" }, el("span", {}, tr("Krieger (Heer / gesamt)", "Warriors (army / total)")), dyn("b", {}, r.heer + " / " + r.krieger)),
        el("div", { class: "zeile" }, el("span", {}, tr("Bevölkerung", "Population")), dyn("b", {}, String(r.bevoelkerung))),
        r.besiegt ? el("div", { class: "gut kl" }, tr("👑 Der Rabenclan ist besiegt.", "👑 The Raven Clan is defeated."))
          : gegnerInfo(karte, zustand)?.angriffIn === null ? el("div", { class: "dim kl" }, tr("Er plant noch keinen Angriff.", "No attack planned yet."))
          : el("div", { class: "dim kl" }, tr("Nächster Angriff frühestens in ", "Next attack no sooner than "), dyn("b", {}, dauer(r.naechsterAngriffIn)))));
    }
    return out;
  }

  function besetze(g) {
    const r = W.besetzen(karte, zustand, g.id, themen);
    if (!r.ok) { toast(r.grund, true); return; }
    toast(gname(g) + tr(" besetzt", " occupied"));
    ansicht.setzeZustand(zustand);
    nachAktion();
  }

  // ----- b) Bau-Menü / c) Gebäude -----
  function zurueck(g) {
    return el("button", { class: "zurueck", type: "button", onclick: () => ansicht.waehle({ typ: "gebiet", id: g.id }) }, tr("‹ Zum Gebiet ", "‹ Back to ") + gname(g));
  }

  // Standort-Tipp im Bau-Menü (art: gut | mittel | schlecht | besser)
  function tippZeile(t, g) {
    const [praefix, farbe] = {
      gut: [tr("⭐ Guter Platz: ", "⭐ Good spot: "), "color:#d9e8a0"],
      mittel: ["◐ ", "color:var(--text)"],
      schlecht: ["⚠ ", "color:#c9978c"],
      besser: ["💡 ", "color:#f0d98a"],
    }[t.art];
    const teile = [el("div", { class: "kl", style: farbe + ";line-height:1.35" }, praefix + t.text)];
    if (t.art === "besser") teile.push(el("button", { class: "knopf sek", type: "button", style: "align-self:flex-start", onclick: () => waehlePlatz(g.id, t.besserNr) }, tr("Zu Bauplatz ", "Go to plot ") + (t.besserNr + 1)));
    return el("div", { style: "display:flex;flex-direction:column;gap:6px" }, ...teile);
  }

  // Wie oft hast du ein Gebäude schon, und wo? (typ → [[Gebietsname, Anzahl], …]; Baustellen zählen mit)
  function bestandJeTyp() {
    const m = new Map();
    for (const gg of karte.gebiete) (zustand.bebaut[gg.id] || []).forEach((b) => {
      if (!b) return;
      const je = m.get(b.typ) || new Map();
      je.set(gname(gg), (je.get(gname(gg)) || 0) + 1);
      m.set(b.typ, je);
    });
    return m;
  }
  function bestandAbzeichen(typ, name, bestand) {
    const je = bestand.get(typ);
    if (!je) return el("span", { class: "anz neu", title: tr("Du hast noch kein Gebäude dieser Art", "You have no building of this type yet") }, tr("noch keins", "none yet"));
    const n = [...je.values()].reduce((a, b) => a + b, 0);
    const wo = [...je].map(([gn, k]) => gn + (k > 1 ? " (" + k + "×)" : "")).join(", ");
    // Desktop: beim Drüberfahren; Handy: Antippen zeigt die Gebiete als Meldung
    return el("span", { class: "anz", title: name + tr(" steht in: ", " stands in: ") + wo, onclick: (ev) => { ev.stopPropagation(); toast(name + " " + n + "× – " + "in " + wo); } }, n + "×");
  }

  function bauMenue(g, p) {
    const bestand = bestandJeTyp();
    // Nur, was hier wirklich geht (W.bauMenueOptionen): kein Langhaus, nichts noch nicht Freigeschaltetes, keine Schmiede,
    // wenn schon eine steht, kein Fischer ohne Wasser, keine Mine ohne Erz usw. – nur fehlende Rohstoffe lassen es grau.
    const opts = W.bauMenueOptionen(karte, zustand, D, g.id, p.nr, themen);
    // Reihenfolge (standort.bauMenueReihenfolge): passende zuerst, davon bester Standort-Bonus zuerst (+20 % vor
    // +10 % vor ortsunabhängigen wie Wohnhaus vor 0 %), dann unpassende. Bezahlbar-Werden verschiebt nichts.
    const bonusRang = (o) => { const t = standortTipp(karte, zustand, g.id, p.nr, o.typ); return t ? t.bonus : 0.05; };
    // bei gleichem Bonus zuerst, was nur an wenigen Plätzen im Gebiet so gut geht (Stein nur hier, Holz überall)
    const karten = bauMenueReihenfolge(opts, bonusRang, (o) => alternativen(karte, zustand, g.id, p.nr, o.typ)).map((o) => {
      const kopfZ = el("div", { class: "oben" }, el("div", { class: "oi" }, o.icon),
        el("div", { class: "ot" }, el("b", {}, tx(typDef(o.typ), "name") || o.name), bestandAbzeichen(o.typ, tx(typDef(o.typ), "name") || o.name, bestand), el("div", { class: "dim kl" }, tx(typDef(o.typ), "text") || o.text)));
      // Tipp nur für sofort baubare Gebäude oder solche, die nur an Kosten scheitern
      const tipp = o.ok || (o.fehlt && Object.keys(o.fehlt).length) ? standortTipp(karte, zustand, g.id, p.nr, o.typ) : null;
      // Handy: eine kompakte Zeile je Gebäude (Bild | Name, Kosten, Standort | Bauen); die Beschreibung erscheint erst nach dem
      // Antippen der Zeile (offeneBeschr, bleibt beim laufenden Aktualisieren erhalten). Am PC/iPad ohne Wirkung.
      const auf = offeneBeschr.has(o.typ);
      const tippEl = tipp ? mitKlasse("tipp", tippZeile(tipp, g)) : null;
      return el("div", { class: "opt" + (o.ok ? "" : " aus") + (auf ? " auf" : ""), "aria-expanded": auf ? "true" : "false",
        onclick: (ev) => {
          if (!kleinesGeraet.matches || ev.target.closest("button, .anz")) return;
          if (offeneBeschr.has(o.typ)) offeneBeschr.delete(o.typ); else offeneBeschr.add(o.typ);
          zeigePanel(true);
        } }, kopfZ,
        el("div", { class: "unten kosten" }, chipsVon(o.kosten, o.fehlt), el("span", { class: "dim kl" }, "⏱ " + dauer(o.bauzeit))),
        tippEl,
        el("div", { class: "unten bauen" },
          el("button", { class: "knopf", type: "button", "data-bot": "bauen:" + o.typ, disabled: !o.ok, onclick: () => baueHier(g, p, o.typ) }, tr("Bauen", "Build")),
          o.ok ? null : dyn("span", { class: "warn kl" }, o.grund)),
        o.ok ? null : mitKlasse("nh grund", dyn("div", { class: "warn kl" }, o.grund)));
    });
    const kai = p.kai ? el("div", { class: "kl hafen-bonus" }, tr("⚓ Kai am Wasser – nur für den Handelsposten. Nur hier gilt der Hafen-Bonus (50 % mehr Silber beim Verkauf, 25 % billiger beim Kauf).", "⚓ Quay by the water – for the Trading Post only. Only here the harbour bonus applies (50% more silver when selling, 25% cheaper when buying).")) : null;
    return [kopf(p.kai ? "⚓" : "🧱", p.kai ? tr("Kai (Bauplatz " + (p.nr + 1) + ")", "Quay (building plot " + (p.nr + 1) + ")") : tr("Bauplatz Nr. " + (p.nr + 1), "Building plot no. " + (p.nr + 1)), "in " + gname(g), g),
      el("div", { class: "inhalt" }, mitKlasse("kh", zurueck(g)), kai, mitKlasse("kh", abschnitt(tr("Was soll hier entstehen?", "What should be built here?"))), ...karten,
        ...gesperrteBauten(g, p),
        freiWahl && !p.kai && W.maxStufe(zustand, D, "mine") >= 1 && !["kupfererz", "zinnerz", "eisenerz"].some((r) => zustand.vorrat[g.id]?.[r] > 0) ? el("div", { class: "dim kl ohne-erz" }, tr("⛏️ Für eine Mine fehlt hier Erz.", "⛏️ There is no ore for a mine here."), ortText({ art: "merkmal", merkmal: "erz" })) : null,
        karten.length || (zustand.aufstieg && W.bauNochGesperrt(karte, zustand, D, g.id, p.nr, themen).length) ? null : el("div", { class: "dim kl" }, tr("Hier passt gerade nichts – alles Einmalige steht schon, und für den Rest fehlt im Gebiet das Nötige.", "Nothing fits here right now – all one-off buildings are already built, and the territory lacks what the rest needs.")))];
  }

  // Aufstieg: Gebäude, die hier passen, aber noch gesperrt sind – ein Tipp führt zum Feld im Baum (Wunsch Sebastian 25.12.2026)
  function zumFeld(f, text) {
    return el("button", { type: "button", class: "zum-feld", "data-feld-knopf": f.id, onclick: () => aufstiegOeffnen(f.id) }, el("span", {}, text), el("b", {}, tr("⬆ Zum Baum: ", "⬆ To the tree: ") + tx(f, "name")));
  }
  function gesperrteBauten(g, p) {
    if (!zustand.aufstieg) return [];
    const l = W.bauNochGesperrt(karte, zustand, D, g.id, p.nr, themen).map((o) => [o, aufstiegFehlt(o.typ, 1)]).filter(([, f]) => f);
    return l.length ? [abschnitt(tr("Noch nicht freigeschaltet", "Not unlocked yet"), ...l.map(([o, f]) => zumFeld(f, "🔒 " + o.icon + " " + (tx(typDef(o.typ), "name") || o.name))))] : [];
  }

  // Handy (Info-Fenster als Bottom-Sheet, Umschaltpunkt 900 px wie im CSS): Fenster schließen wie ✕ und
  // die Karte auf den Bauplatz fahren, damit man die Arbeiter kommen sieht. Am Desktop bleibt es offen.
  // Gibt true zurück, wenn es auf dem Handy so gemacht wurde.
  function aufHandyZumPlatz(g, p) {
    if (!(window.matchMedia("(max-width: 899px)").matches && document.body.classList.contains("info-offen"))) return false;
    ansicht.waehle(null);
    ansicht.zoomZuPlatz(g.id, p.nr);
    speichere();
    aktualisiere(true);
    ansicht.zeichneNeu();
    return true;
  }

  function baueHier(g, p, typ) {
    const r = W.baue(karte, zustand, D, g.id, p.nr, typ, themen);
    if (!r.ok) { toast(r.grund, true); aktualisiere(true); return; }
    ui("bauStart");
    if (aufHandyZumPlatz(g, p)) return;
    nachAktion();
  }

  function sterne(i) {
    const out = [];
    // nur die Stufen, die es in dieser Mission gibt (spätere sind ausgeblendet)
    const bis = Math.min(i.stufenGesamt, Math.max(i.stufe, i.maxStufe));
    for (let s = 1; s <= bis; s++) out.push(s <= i.stufe ? el("span", {}, "★") : el("span", { class: "leer" }, "☆"));
    return el("div", { class: "sterne", "aria-label": tr("Stufe " + i.stufe + " von " + bis, "Level " + i.stufe + " of " + bis) }, out);
  }

  // Kriegerhalle: Einheiten ausbilden (keine Warteschlange – wer ankommt, wird sofort Krieger) + wer gerade unterwegs ist
  const zurueckWahl = new Map();   // Kriegerhalle: gewählte Anzahl je Truppenart fürs Zurückbilden
  function hallenAbschnitte(g, p, gb) {
    const out = [];
    // Einheiten, deren Hallen-Stufe es in dieser Mission nicht gibt, sind ausgeblendet
    const frei = (typ, d) => !d.freischaltung || (zustand.freigeschaltet?.[typ] || 0) >= 1;   // Speerträger/Berserker erst mit eigener Freischaltung
    const zeilen = Object.entries(E.einheiten).filter(([typ, d]) => d.seite === "spieler" && d.kosten && frei(typ, d) && (d.halleStufe || 1) <= W.maxStufe(zustand, D, "kriegerhalle")).map(([typ, d]) => {
      const k = A.kannAusbilden(zustand, D, E, g.id, p.nr, typ, themen);
      const w = A.wirksameWerte(zustand, E, { typ, seite: "spieler" });   // mit Ausrüstung aus der Schmiede
      return el("div", { class: "opt" + (k.ok ? "" : " aus") + (k.gesperrt ? " gesperrt" : "") },
        el("div", { class: "oben" }, el("div", { class: "oi" }, einheitIcon(typ)),
          el("div", { class: "ot" }, el("b", {}, tx(d, "name")),
            el("div", { class: "dim kl" }, "❤ " + d.lp + " · ⚔ " + w.angriff + " · 🛡 " + w.ruestung + tr(" · Reichweite ", " · Range ") + eine(d.reichweite) + (d.nah ? tr(" · 🗡 im Nahkampf ", " · 🗡 in melee ") + (w.angriff + d.nah.angriff - d.angriff) : "")
              + (w.ausruestung ? " · " + ausruestungName(w.ausruestung) : "")))),
        el("div", { class: "unten" }, chipsVon(d.kosten, k.fehlt)),
        el("div", { class: "unten" },
          el("button", { class: "knopf", type: "button", "data-bot": "ausbilden:" + typ, disabled: !k.ok, onclick: () => bilde(g, p, typ) }, tr("Ausbilden", "Train")),
          k.ok ? null : k.gesperrt ? el("span", { class: "dim kl" }, "🔒 " + k.grund) : dyn("span", { class: "warn kl" }, k.grund)));
    });
    out.push(abschnitt(tr("Ausbilden", "Train"), el("div", { class: "dim kl" }, tr("Ein freier Siedler läuft zur Halle – sobald er dort ist, wird er zum Krieger.", "A free settler walks to the hall – once he is there, he becomes a warrior.")), ...zeilen));
    // Zurückbilden: ein Krieger geht zur Halle, legt die Waffen ab und ist wieder Siedler
    const arten = Object.entries(E.einheiten).filter(([t, d]) => d.seite === "spieler" && d.kosten && t !== "jarl" && A.spielerEinheiten(zustand).some((u) => u.typ === t));
    if (arten.length) out.push(abschnitt(tr("Zurück zum Bürger", "Back to citizen"),
      el("div", { class: "dim kl" }, tr("Er geht zur Halle, legt die Waffen ab und arbeitet wieder als Siedler. Die Ausbildungskosten gibt es nicht zurück.", "He walks to the hall, lays down his weapons and works as a settler again. Training costs are not refunded.")),
      ...arten.map(([t, d]) => {
        // je Truppenart mit −/+ wählen, wie viele zurückgehen (höchstens so viele, wie gerade frei sind)
        const n = A.spielerEinheiten(zustand).filter((u) => u.typ === t).length, k = A.kannZurueckbilden(zustand, E, t);
        const max = k.ok ? k.frei.length : 0, wahl = Math.min(max, Math.max(1, zurueckWahl.get(t) || 1));
        const setze = (w) => { zurueckWahl.set(t, w); aktualisiere(true); };
        return el("div", { class: "zurueckwahl" },
          el("div", { class: "zwname" }, einheitIcon(t) + " " + tx(d, "name") + " ", dyn("span", { class: "dim kl" }, tr("(" + n + " da)", "(" + n + " present)"))),
          el("div", { class: "zwknoepfe" },
            el("div", { class: "arb" },
              el("button", { type: "button", "aria-label": tr("Einen " + d.name + " weniger zurückschicken", "Send one " + tx(d, "name") + " fewer back"), disabled: !k.ok || wahl <= 1, onclick: () => setze(wahl - 1) }, "−"),
              el("span", { class: "zahl" }, String(k.ok ? wahl : 0)),
              el("button", { type: "button", "aria-label": tr("Einen " + d.name + " mehr zurückschicken", "Send one " + tx(d, "name") + " more back"), disabled: !k.ok || wahl >= max, onclick: () => setze(wahl + 1) }, "+")),
            el("button", { class: "knopf sek", type: "button", disabled: !k.ok, title: k.ok ? "" : k.grund, onclick: () => {
              const r = A.zurueckbilden(karte, zustand, E, themen, g.id, p.nr, t, wahl);
              if (!r.ok) toast(r.grund, true);
              else { zurueckWahl.set(t, 1); toast(tr("↩ " + (r.n === 1 ? "Ein " + d.name + " geht" : r.n + " " + d.name + " gehen") + " zur Halle und " + (r.n === 1 ? "wird" : "werden") + " wieder Bürger", "↩ " + (r.n === 1 ? "One " + tx(d, "name") + " returns" : r.n + " × " + tx(d, "name") + " return") + " to the hall and become" + (r.n === 1 ? "s" : "") + " a citizen again")); nachAktion(); }
            } }, tr("↩ Zurück zum Bürger", "↩ Back to citizen"))),
          k.ok ? null : dyn("div", { class: "dim kl" }, k.grund));
      })));
    const heim = A.spielerEinheiten(zustand).filter((u) => u.zurueck && u.zurueck.gid === g.id && u.zurueck.nr === p.nr);
    const q = gb.ausbildung || [];
    if (q.length || heim.length) out.push(abschnitt(tr("Unterwegs zur Halle", "On the way to the hall"),
      el("div", { class: "liste1" }, q.map((a) => el("div", { class: "vert" }, el("span", {}, "🚶 " + einheitIcon(a.typ) + " " + (tx(E.einheiten[a.typ], "name") || a.typ)), el("span", { class: "dim kl" }, tr("wird Krieger", "becomes warrior")))),
        heim.map((u) => el("div", { class: "vert" }, el("span", {}, "↩ " + einheitIcon(u.typ) + " " + (tx(E.einheiten[u.typ], "name") || u.typ)), el("span", { class: "dim kl" }, tr("wird Bürger", "becomes citizen")))))));
    return out;
  }
  // ----- Handelsposten (Heerfahrt 2): Waren ↔ Silber, Söldner für Silber -----
  function handelsAbschnitte(g, p, gb) {
    const hafen = W.hafenBonus(karte, g.id, p.nr);
    const out = [], d = typDef(gb.typ), preise = W.handelsPreise(zustand, D, gb.typ, hafen), waren = W.handelsWaren(zustand, D, gb), si = res("silber");
    const max = W.maxStufe(zustand, D, gb.typ), abStufe = (feld, wert) => d.stufen.findIndex((s) => (s[feld] || []).includes(wert)) + 1;
    const knopfH = (id, art, text) => {
      const k = W.kannHandeln(zustand, D, g.id, p.nr, id, art, themen, karte);
      return el("button", { class: "knopf sek hk", type: "button", "data-bot": "handel:" + id + ":" + art, disabled: !k.ok, title: k.ok ? "" : k.grund, onclick: () => {
        const r = W.handeln(zustand, D, g.id, p.nr, id, art, themen, karte);
        if (!r.ok) { toast(r.grund, true); aktualisiere(true); return; }
        const warenText = (o) => Object.entries(o).map(([w, n]) => n + " " + res(w).icon + " " + rn(w)).join(" + ");
        toast("⚖️ " + (art === "verkauf" ? tr("Verkauft: ", "Sold: ") : tr("Gekauft: ", "Bought: ")) + warenText(art === "verkauf" ? r.kosten : r.erhalt) + (art === "verkauf" ? " → +" + warenText(r.erhalt) : tr(" für ", " for ") + warenText(r.kosten)), false, false, undefined, true);
        nachAktion();
      } }, text);
    };
    const offen = waren.filter((id) => preise[id]?.menge);
    const spaeter = Object.keys(preise).filter((id) => !waren.includes(id) && abStufe("handelt", id) > 0 && abStufe("handelt", id) <= max);
    const haendler = W.kannHandeln(zustand, D, g.id, p.nr, offen[0], "verkauf", themen, karte);
    out.push(abschnitt(tr("⚖️ Handel", "⚖️ Trade"),
      el("div", { class: "dim kl" }, tr("Ein Tipp tauscht ein Bündel – sofort, zu festen Preisen.", "One tap trades one bundle – instantly, at fixed prices.")),
      hafen ? el("div", { class: "kl hafen-bonus" }, tr("⚓ Hafen-Bonus: " + Math.round(((hafen.verkauf ?? 1) - 1) * 100) + " % mehr Silber beim Verkauf, " + Math.round((1 - (hafen.kauf ?? 1)) * 100) + " % billiger beim Kauf", "⚓ Harbour bonus: " + Math.round(((hafen.verkauf ?? 1) - 1) * 100) + "% more silver when selling, " + Math.round((1 - (hafen.kauf ?? 1)) * 100) + "% cheaper when buying")) : null,
      haendler.haendler ? el("div", { class: "warn kl" }, "💤 " + haendler.grund) : null,
      // Kompakt (Wunsch 18.12.2026: „man muss weit runterscrollen bis Söldner“): eine Zeile je Ware, Spaltenköpfe statt Text in jedem Knopf
      offen.length ? el("div", { class: "handel hkopf" }, el("span", {}, tr("Ware", "Goods")), el("span", {}, tr("Verkaufen", "Sell")), el("span", {}, tr("Kaufen", "Buy"))) : null,
      ...offen.map((id) => { const pr = preise[id];
        return el("div", { class: "handel" }, erzName(id, String(Math.floor(zustand.lager[id] || 0))),
          knopfH(id, "verkauf", pr.menge + " → " + pr.verkauf + " " + si.icon),
          knopfH(id, "kauf", pr.kauf + " " + si.icon + " → " + pr.menge)); }),   // beide Knöpfe: „gibst → bekommst“
      spaeter.length ? el("div", { class: "dim kl" }, tr("🔒 Mit Ausbau: ", "🔒 With upgrade: ") + spaeter.map((id) => res(id).icon + " " + rn(id) + tr(" (Stufe ", " (level ") + abStufe("handelt", id) + ")").join(", ")) : null));
    const st = W.soeldnerStand(zustand, D);
    const arten = Object.keys(d.soeldner || {}).filter((t) => abStufe("heuert", t) > 0 && abStufe("heuert", t) <= max && E.einheiten[t]);
    if (arten.length) out.push(abschnitt(tr("🗡 Söldner", "🗡 Mercenaries"),
      el("div", { class: "dim kl" }, tr("Sofort kampfbereit – ohne Siedler, nur für Silber. Sie essen nicht mit, brauchen keinen Wohnplatz und werden nie zu Bürgern. Bis zu " + st.max + " gleichzeitig – fällt einer, kannst du für Silber einen neuen anheuern.", "Ready to fight at once – no settlers needed, silver only. They don't eat, need no housing and never become citizens. Up to " + st.max + " at a time – if one falls, you can hire a new one for silver.")),
      el("div", { class: "zeile" }, el("span", {}, tr("Söldner im Dienst", "Mercenaries in service")), dyn("b", {}, st.n + tr(" von ", " of ") + st.max)),
      ...arten.map((t) => {
        const k = A.kannAnheuern(zustand, D, E, g.id, p.nr, t, themen), ed = E.einheiten[t], w = A.wirksameWerte(zustand, E, { typ: t, seite: "spieler" });
        return el("div", { class: "opt" + (k.ok ? "" : " aus") + (k.gesperrt ? " gesperrt" : "") },
          el("div", { class: "oben" }, el("div", { class: "oi" }, einheitIcon(t)),
            el("div", { class: "ot" }, el("b", {}, tx(ed, "name") + tr(" (Söldner)", " (mercenary)")), el("div", { class: "dim kl" }, "❤ " + ed.lp + " · ⚔ " + w.angriff + " · 🛡 " + w.ruestung + (w.ausruestung ? " · " + ausruestungName(w.ausruestung) : "")))),
          el("div", { class: "unten" }, chipsVon(d.soeldner[t], k.fehlt)),
          el("div", { class: "unten" },
            el("button", { class: "knopf", type: "button", "data-bot": "anheuern:" + t, disabled: !k.ok, onclick: () => heuere(g, p, t) }, tr("Anheuern", "Hire")),
            k.ok ? null : k.gesperrt ? el("span", { class: "dim kl" }, "🔒 " + k.grund) : dyn("span", { class: "warn kl" }, k.grund)));
      })));
    return out;
  }
  function heuere(g, p, typ) {
    const r = A.anheuern(karte, zustand, D, E, themen, g.id, p.nr, typ, themen);
    if (!r.ok) { toast(r.grund, true); aktualisiere(true); return; }
    const st = W.soeldnerStand(zustand, D);
    toast(tr("🗡 Ein Söldner (" + (E.einheiten[typ]?.name || typ) + ") steht vor dem Handelsposten bereit" + (st.frei ? " – noch " + st.frei + " frei" : " – jetzt sind " + st.max + " im Dienst"),
      "🗡 A mercenary (" + (tx(E.einheiten[typ], "name") || typ) + ") is ready outside the Trading Post" + (st.frei ? " – " + st.frei + " more free" : " – now " + st.max + " in service")), false, true, undefined, true);
    ansicht.setzeArmee?.(zustand.armee, E);
    nachAktion();
  }
  // ----- Erz-Kette: Schmelze und Schmiede -----
  // Ausrüstungsstufe der Armee als Text, z. B. „🟫 Bronze (⚔ +2 · 🛡 +1)“
  function ausruestungName(st) {
    const w = E.ausruestung?.stufen?.[st];
    if (!w) return tr("keine", "none");
    return res(w.name.toLowerCase()).icon + " " + tx(w, "name");
  }
  const ausruestungText = (st) => { const w = E.ausruestung?.stufen?.[st]; return w ? ausruestungName(st) + " (⚔ +" + w.angriff + " · 🛡 +" + w.ruestung + ")" : tr("Keine – Grundwerte", "None – base stats"); };
  const rezeptText = (r) => Object.entries(r.zutaten).map(([id, n]) => res(id).icon + " " + n + " " + rn(id)).join(" + ") + " → " + res(r.ware).icon + " 1 " + rn(r.ware);

  // Name in den −/+-Zeilen (Mine/Schmelze): Bild fest links, daneben der Name, darunter klein der Zusatz (z. B. „noch 162“) –
  // bricht so nie zwischen Bild und Name oder mitten im Zusatz um
  const erzName = (id, zusatz) => el("span", { class: "erzname" }, el("span", { class: "eic" }, res(id).icon),
    el("span", { class: "etx" }, rn(id), zusatz ? el("small", { class: "dim" }, zusatz) : null));
  // Wer fehlende Zutaten liefert (Hinweis, wenn Schmelze/Köhlerei ruht)
  const lieferant = (id) => /erz$/.test(id) ? tr("Eine Mine fördert Erz.", "A mine produces ore.") : id === "holz" ? tr("Ein Holzfäller schlägt Holz.", "A woodcutter fells wood.") : id === "kohle" ? tr("Eine Köhlerei macht Kohle aus Holz.", "A charcoal kiln makes charcoal from wood.")
    : id === "eisen" ? tr("Die Schmelze macht Eisen aus Eisenerz.", "The smelter makes iron from iron ore.") : "";
  const warenListe = (ids) => ids.map((id) => res(id).icon + " " + rn(id)).join(tr(" und ", " and "));
  function schmelzeAbschnitte(i, g, p) {
    const sm = i.schmelze, out = [], meiler = i.typ === "koehlerei", ofen = meiler ? "Meiler" : "Ofen", ofenE = meiler ? "kiln" : "furnace", OfenE = meiler ? "Kiln" : "Furnace";
    // Zutaten dieser Ware, von denen weniger als ein Rezept im Lager liegt (der Ofen läuft nur, solange Nachschub kommt)
    const knappFuer = (ware) => Object.entries((sm.alleRezepte || []).find((r) => r.ware === ware)?.zutaten || {}).filter(([id, n]) => (zustand.lager[id] || 0) + 1e-9 < n).map(([id]) => id);
    const zeilen = [];
    if (sm.linien && g && p) {   // ab Stufe 2: je Ware ein Ofen mit eigenen Arbeitern (−/+ verschiebt, wie bei der Mine)
      for (const l of sm.linien) {
        zeilen.push(el("div", { class: "zeile erzwahl" },
          erzName(l.ware),
          el("div", { class: "arb" },
            el("button", { type: "button", "aria-label": tr("Ein Arbeiter weniger auf ", "One worker fewer on ") + rn(l.ware), disabled: l.arbeiter <= 0, onclick: () => { W.verschiebeWare(zustand, D, g.id, p.nr, l.ware, -1); nachAktion(); } }, "−"),
            el("span", { class: "zahl" }, String(l.arbeiter)),
            el("button", { type: "button", "aria-label": tr("Ein Arbeiter mehr auf ", "One worker more on ") + rn(l.ware), disabled: l.arbeiter >= i.arbeiter, onclick: () => { W.verschiebeWare(zustand, D, g.id, p.nr, l.ware, +1); nachAktion(); } }, "+")),
          l.arbeiter && l.proMin > 0 && (l.art === "laeuft" || l.art === "bereit") ? dyn("b", { class: "kl" }, (knappFuer(l.ware).length ? tr("bis +", "up to +") : "+") + eine(l.proMin) + "/min") : el("span", {})));
        if (l.art === "laeuft") zeilen.push(el("div", { class: "balken" }, dyn("div", { class: "fuell", style: "width:" + Math.round(l.fort * 100) + "%;background:#e0803a" })));
        if (l.arbeiter > 0 && l.art === "laeuft" && knappFuer(l.ware).length) zeilen.push(el("div", { class: "warn kl" }, tr("⚠ Nachschub knapp: " + warenListe(knappFuer(l.ware)) + " fehlt im Lager – es geht nur so schnell, wie es nachkommt.", "⚠ Supply running low: " + warenListe(knappFuer(l.ware)) + " missing from storage – it only goes as fast as supplies arrive.")));
        else if (l.arbeiter > 0 && l.art === "zutaten") zeilen.push(el("div", { class: "dim kl" }, tr(ofen + " kalt – es fehlt " + warenListe(l.fehlt || []) + ".", OfenE + " cold – " + warenListe(l.fehlt || []) + " missing.")));
        else if (l.arbeiter > 0 && l.art === "voll") zeilen.push(el("div", { class: "dim kl" }, tr("Ruht – kein Platz im Lager.", "Idle – no room in storage.")));
      }
      const auto = Object.entries(W.schmelzVerteilung(D, { typ: i.typ, stufe: i.stufe }, i.arbeiter).je).map(([w, k]) => k + tr(" auf ", " on ") + rn(w)).join(", ");
      zeilen.push(el("div", { class: "dim kl" }, sm.manuell ? tr("Fest eingestellt.", "Fixed.") : tr("Automatisch: ", "Automatic: ") + (auto || "–") + "."));
      if (sm.manuell) zeilen.push(el("button", { class: "knopf sek", type: "button", onclick: () => { W.warenAutomatisch(zustand, g.id, p.nr); nachAktion(); } }, tr("↺ Automatisch verteilen", "↺ Distribute automatically")));
      if (i.arbeiter === 0) zeilen.push(el("div", { class: "warn kl" }, meiler ? tr("Ohne Arbeiter ruht die Köhlerei.", "Without workers the charcoal kiln is idle.") : tr("Ohne Arbeiter ruht die Schmelze.", "Without workers the smelter is idle.")));
    } else if (sm.art === "laeuft") {
      zeilen.push(el("div", { class: "zeile" }, el("span", {}, tr("Im " + ofen + ": ", "In the " + ofenE + ": ") + res(sm.ware).icon + " " + rn(sm.ware)), dyn("b", {}, Math.floor(sm.fort * 100) + " %")),
        el("div", { class: "balken" }, dyn("div", { class: "fuell", style: "width:" + Math.round(sm.fort * 100) + "%;background:#e0803a" })));
    } else if (sm.art === "bereit") zeilen.push(el("div", { class: "kl" }, tr("Gleich in den " + ofen + ": ", "Next into the " + ofenE + ": ") + res(sm.ware).icon + " " + rn(sm.ware)));
    else if (sm.art === "zutaten") zeilen.push(el("div", { class: "dim kl" }, tr("Der " + ofen + " ist kalt – es fehlt " + warenListe(sm.fehlt) + " im Lager.", "The " + ofenE + " is cold – " + warenListe(sm.fehlt) + " missing from storage.")));
    else if (sm.art === "voll") zeilen.push(el("div", { class: "dim kl" }, tr("Der " + ofen + " ruht – kein Platz im Lager für " + rn(sm.ware) + ".", "The " + ofenE + " is idle – no room in storage for " + rn(sm.ware) + ".")));
    if (sm.linien && g && p) { /* Ertrag steht je Ware in der Zeile */ }
    else if (sm.proMin > 0 && (sm.art === "laeuft" || sm.art === "bereit")) zeilen.push(el("div", { class: "zeile" }, el("span", {}, tr("Ertrag", "Yield")), dyn("b", {}, "+" + eine(sm.proMin) + tr(" Stück/min", " pcs/min"))));
    else if (i.arbeiter === 0) zeilen.push(el("div", { class: "warn kl" }, meiler ? tr("Ohne Arbeiter ruht die Köhlerei.", "Without workers the charcoal kiln is idle.") : tr("Ohne Arbeiter ruht die Schmelze.", "Without workers the smelter is idle.")));
    out.push(abschnitt(meiler ? tr("♨️ Verkohlen", "♨️ Charring") : tr("🔥 Schmelzen", "🔥 Smelting"), ...zeilen));
    // Rezepte mit Lagerbestand (erst mit Ausbau: Schloss; in dieser Mission gar nicht möglich: ausgeblendet)
    const kann = new Set(sm.rezepte.map((r) => r.ware));
    const rezeptStufe = (r) => typDef(i.typ).stufen.findIndex((s) => (s.stellt_her || []).includes(r.ware)) + 1;
    const lagerZeile = (r) => Object.keys(r.zutaten).map((id) => res(id).icon + " " + zahl(Math.floor(zustand.lager[id] || 0))).join(" · ");
    out.push(abschnitt(tr("Rezepte (aus dem Lager)", "Recipes (from storage)"),
      ...sm.alleRezepte.filter((r) => kann.has(r.ware) || rezeptStufe(r) <= W.maxStufe(zustand, D, i.typ)).map((r) => kann.has(r.ware)
        ? el("div", { style: "display:flex;flex-direction:column;gap:2px" }, el("div", { class: "kl" }, rezeptText(r)), el("div", { class: "dim kl" }, tr("Im Lager: ", "In storage: "), dyn("span", {}, lagerZeile(r))))
        : el("div", { class: "kl dim" }, "🔒 " + rezeptText(r) + tr(" – ab Stufe ", " – from level ") + rezeptStufe(r))),
      null));
    return out;
  }

  // Truppenarten, für die geschmiedet werden kann (Bogenschützen nur, wenn es sie in dieser Mission gibt)
  const schmiedeTypen = () => W.AUSRUESTUNG_TYPEN.filter((t) => t === "jarl" || ((E.einheiten[t]?.halleStufe || 1) <= W.maxStufe(zustand, D, "kriegerhalle") && (!E.einheiten[t]?.freischaltung || (zustand.freigeschaltet?.[t] || 0) >= 1)));
  function schmiedeAbschnitte(g, p, i) {
    const sd = i.schmiede, out = [];
    out.push(abschnitt(tr("🛡 Ausrüstung je Truppenart", "🛡 Equipment per unit type"),
      ...schmiedeTypen().map((t) => el("div", { class: "zeile" }, el("span", {}, einheitIcon(t) + " " + (tx(E.einheiten[t], "name") || t)), el("b", {}, ausruestungText(sd.ausruestung[t] || 0)))),
      el("div", { class: "dim kl" }, tr("Gilt für alle Einheiten dieser Art – auch für später ausgebildete.", "Applies to all units of this type – including those trained later."))));
    if (sd.auftrag) {
      out.push(abschnitt(tr("⚒️ Wird geschmiedet: ", "⚒️ Being forged: ") + (tx(typDef("schmiede")?.auftraege?.[sd.auftrag.stufe], "name") || sd.auftrag.name),
        el("div", { class: "balken" }, dyn("div", { class: "fuell", style: "width:" + Math.round(sd.auftrag.fortschritt * 100) + "%;background:#e0803a" })),
        el("div", { class: "kl" }, tr("Für: ", "For: ") + einheitIcon(sd.auftrag.typ || "krieger") + " " + (sd.auftrag.typ ? tx(E.einheiten[sd.auftrag.typ], "name") : tr("die ganze Armee", "the whole army"))),
        el("div", { class: "dim kl" }, tr("Noch ", "Remaining: "), dyn("b", {}, dauer(sd.auftrag.restS))),
        i.arbeiter === 0 ? el("div", { class: "warn kl" }, tr("Kein Schmied da – der Auftrag ruht. Teile einen Siedler zu (+).", "No smith present – the order is idle. Assign a settler (+).")) : null));
    }
    const auftraege = typDef("schmiede")?.auftraege || {};
    // Aufträge, für die die Schmiede in dieser Mission nicht hoch genug ausgebaut werden kann: ausgeblendet
    const schmiedeStufe = (st) => typDef("schmiede").stufen.findIndex((s) => (s.schmiedet || []).includes(Number(st))) + 1;
    // je Truppenart eine Karte: die nächste Stufe, die es in dieser Mission gibt (Bronze, dann Eisen)
    const stufen = Object.keys(auftraege).map(Number).filter((st) => schmiedeStufe(st) <= W.maxStufe(zustand, D, "schmiede")).sort((a, b) => a - b);
    const karten = schmiedeTypen().map((t) => {
      const hat = sd.ausruestung[t] || 0, st = stufen.find((x) => x > hat), name = tx(E.einheiten[t], "name") || t;
      if (st == null) return el("div", { class: "opt" }, el("div", { class: "oben" }, el("div", { class: "oi" }, einheitIcon(t)),
        el("div", { class: "ot" }, el("b", {}, tx(E.einheiten[t], "name") || t), el("div", { class: "gut kl" }, "✔ " + (hat ? ausruestungName(hat) : "–") + tr(" – mehr geht in dieser Mission nicht", " – nothing more is possible in this mission")))));
      const k = W.kannSchmieden(zustand, D, g.id, p.nr, st, themen, t), w = E.ausruestung?.stufen?.[st] || {};
      return el("div", { class: "opt" + (k.ok ? "" : " aus") + (k.gesperrt ? " gesperrt" : "") },
        el("div", { class: "oben" }, el("div", { class: "oi" }, einheitIcon(t)),
          el("div", { class: "ot" }, el("b", {}, name + " → " + ausruestungName(st)), el("div", { class: "dim kl" }, "⚔ +" + w.angriff + tr(" Angriff · 🛡 +", " attack · 🛡 +") + w.ruestung + tr(" Rüstung", " armor") + (hat ? tr(" (statt ", " (instead of ") + ausruestungName(hat) + ")" : "")))),
        el("div", { class: "unten" }, chipsVon(k.kosten, k.fehlt), el("span", { class: "dim kl" }, "⏱ " + dauer(k.dauer))),
        el("div", { class: "unten" },
          el("button", { class: "knopf", type: "button", "data-bot": "schmieden:" + t + ":" + st, disabled: !k.ok, onclick: () => schmiedeAuftrag(g, p, st, t) }, tr((tx(typDef("schmiede")?.auftraege?.[st], "name") || k.name) + " schmieden", "Forge " + (tx(typDef("schmiede")?.auftraege?.[st], "name") || k.name))),
          k.ok ? null : k.gesperrt ? el("span", { class: "dim kl" }, "🔒 " + k.grund) : dyn("span", { class: "warn kl" }, k.grund)));
    });
    out.push(abschnitt(tr("Schmieden", "Forging"), ...karten));
    return out;
  }
  function schmiedeAuftrag(g, p, stufe, typ) {
    const r = W.schmieden(zustand, D, g.id, p.nr, stufe, themen, typ);
    if (!r.ok) { toast(r.grund, true); aktualisiere(true); return; }
    toast(tr("⚒️ Der Schmied macht sich an die Arbeit", "⚒️ The smith gets to work"), false, false, undefined, true);
    nachAktion();
  }

  function bilde(g, p, typ) {
    const r = A.ausbilden(zustand, D, E, g.id, p.nr, typ, themen);
    if (!r.ok) { toast(r.grund, true); aktualisiere(true); return; }
    nachAktion();
  }

  // Armee zu einem fremden Gebiet schicken (Info-Fenster). Handy: Fenster zu und zur Gebietsmitte fahren.
  function schickeArmee(g) {
    const ids = A.spielerEinheiten(zustand).map((u) => u.id);
    if (!ids.length) { toast(tr("Keine Einheiten verfügbar", "No units available"), true); return; }
    // über dieselbe Rückfrage wie beim Antippen der Karte (Meldung 18.12.2026: hier fehlte sie)
    marschMitFrage(ids, { art: "gebiet", gid: g.id }, "angriff", g.mitte.x + 0.5, g.mitte.y + 0.5, g, null, () => {
      toast(tr("⚔️ Armee marschiert nach ", "⚔️ Army marches to ") + gname(g));
      if (window.matchMedia("(max-width: 899px)").matches && document.body.classList.contains("info-offen")) {
        ansicht.waehle(null);
        ansicht.hinzoomen(g.id);
      }
      nachAktion();
    });
  }

  // Langhaus/Wohnhaus: wann kommt der nächste Bürger – oder warum gerade keiner?
  function buergerAbschnitt() {
    const w = W.wachstumInfo(zustand, D);
    const platz = el("div", { class: "zeile" }, el("span", {}, tr("👥 Bewohner / Wohnplätze", "👥 Inhabitants / Housing")), dyn("b", {}, w.bev + " / " + w.plaetze));
    if (w.art === "kommt") return abschnitt(tr("👶 Nächster Bürger", "👶 Next citizen"),
      el("div", { class: "balken" }, dyn("div", { class: "fuell", style: "width:" + Math.round(w.fortschritt * 100) + "%" })),
      el("div", { class: "kl" }, tr("Kommt in ", "Arrives in "), dyn("b", {}, dauer(Math.ceil(w.restS)))), platz);
    if (w.art === "voll") return abschnitt(tr("👶 Nächster Bürger", "👶 Next citizen"), platz,
      el("div", { class: "warn kl" }, tr("🏠 Alle Wohnplätze belegt – baue ein Wohnhaus (oder baue aus), damit neue Bürger kommen.", "🏠 All housing is taken – build a House (or upgrade) so new citizens can come.")));
    return abschnitt(tr("👶 Nächster Bürger", "👶 Next citizen"),
      el("div", { class: "balken" }, dyn("div", { class: "fuell", style: "width:" + Math.round(w.fortschritt * 100) + "%;background:#8a7a5a" })),
      el("div", { class: "warn kl" }, w.art === "hunger" ? tr("🍖 Hunger! Ohne Nahrung kommen keine neuen Bürger.", "🍖 Hunger! Without food no new citizens arrive.") : tr("🍖 Zu wenig Nahrung – ab " + w.nahrungMin + " Nahrung geht es weiter (pausiert, noch " + dauer(Math.ceil(w.restS)) + ").", "🍖 Not enough food – continues from " + w.nahrungMin + " food (paused, " + dauer(Math.ceil(w.restS)) + " left).")), platz);
  }

  // Was bringt die nächste Stufe? Zeilen „Wert alt → neu“ (besser = grün)
  function stufenVergleich(typ, von, nach) {
    const d = typDef(typ), alt = d?.stufen[von - 1] || {}, neu = d?.stufen[nach - 1];
    if (!neu) return null;
    const zeilen = [];
    const zahlDe = (n) => zahl(n);
    const zeile = (text, a, b, einheit = "") => { if (a === b) return; zeilen.push(el("div", { class: "zeile" }, el("span", {}, text), el("b", {}, el("span", { class: "dim" }, zahlDe(a) + einheit + " → "), el("span", { style: "color:#93d982" }, zahlDe(b) + einheit)))); };
    const ware = d.rohstoff ? d.ertrag?.[d.rohstoff[0]] || d.rohstoff[0] : d.ertrag_umgebung;
    if (neu.arbeiter != null) zeile(tr("👷 Arbeitsplätze", "👷 Worker slots"), alt.arbeiter || 0, neu.arbeiter);
    if (neu.rate != null && ware) {
      zeile(res(ware).icon + tr(" Ertrag je Arbeiter", " Yield per worker"), alt.rate || 0, neu.rate, "/min");
      zeile(res(ware).icon + tr(" Ertrag voll besetzt", " Yield fully staffed"), (alt.rate || 0) * (alt.arbeiter || 0), neu.rate * (neu.arbeiter || 0), "/min");
    }
    if (neu.wohnplaetze != null) zeile(tr("🏠 Wohnplätze", "🏠 Housing"), alt.wohnplaetze || 0, neu.wohnplaetze);
    if (neu.lager != null) zeile(tr("📦 Lagerplatz je Ware", "📦 Storage per good"), alt.lager || 0, neu.lager);
    if (d.rezepte && neu.rate != null) zeile(tr("🔥 Stück voll besetzt", "🔥 Pieces fully staffed"), (alt.rate || 0) * (alt.arbeiter || 0), neu.rate * (neu.arbeiter || 0), "/min");
    const neuWaren = (neu.stellt_her || []).filter((w) => !(alt.stellt_her || []).includes(w));
    if (neuWaren.length) zeilen.push(el("div", { class: "zeile" }, el("span", {}, tr("🔥 Kann neu", "🔥 Can now make")), el("b", { style: "color:#93d982" }, neuWaren.map((w) => res(w).icon + " " + rn(w)).join(", "))));
    const neuSchmied = (neu.schmiedet || []).filter((st) => !(alt.schmiedet || []).includes(st));
    if (neuSchmied.length) zeilen.push(el("div", { class: "zeile" }, el("span", {}, tr("⚒️ Kann neu", "⚒️ Can now forge")), el("b", { style: "color:#93d982" }, neuSchmied.map((st) => tx(d.auftraege?.[st], "name") || tr("Stufe ", "Level ") + st).join(", "))));
    const neuAus = (neu.ausbildet || []).filter((t) => !(alt.ausbildet || []).includes(t));
    if (neuAus.length) zeilen.push(el("div", { class: "zeile" }, el("span", {}, tr("⚔️ Bildet neu aus", "⚔️ Now trains")), el("b", { style: "color:#93d982" }, neuAus.map((t) => tx(E.einheiten[t], "name") || t).join(", "))));
    if (typ === "wachturm") {   // Turm-Werte aus den Einheiten (Stufe 1 = turm, Stufe 2 = turm2)
      const ta = E.einheiten[von >= 2 ? "turm2" : "turm"], tb = E.einheiten[nach >= 2 ? "turm2" : "turm"];
      if (ta && tb) { zeile(tr("❤ Lebenspunkte", "❤ Hit points"), ta.lp, tb.lp); zeile(tr("⚔ Schaden", "⚔ Damage"), ta.angriff, tb.angriff); zeile(tr("🛡 Rüstung", "🛡 Armor"), ta.ruestung, tb.ruestung); zeile(tr("🎯 Reichweite", "🎯 Range"), ta.reichweite, tb.reichweite, tr(" Felder", " tiles")); }
    }
    if (!zeilen.length) return null;
    return el("div", { class: "vergleich" }, el("div", { class: "dim kl" }, tr("Das wird besser:", "What improves:")), ...zeilen);
  }

  function gebaeudeAnsicht(g, p) {
    const gb = zustand.bebaut[g.id][p.nr];
    const i = W.gebaeudeInfo(karte, zustand, D, g.id, p.nr, themen, { bauAktiv: bew?.amBauen || new Set() });
    const teile = [zurueck(g)];
    teile.push(el("div", { class: "abs" }, sterne(i), el("span", { class: "dim" }, tx(typDef(gb.typ), "text") || i.text)));
    if (i.abriss) {   // Abriss läuft: Fortschritt, Restzeit und Status des Abrissarbeiters
      const ab = i.abriss;
      teile.push(abschnitt(tr("🪓 Wird abgerissen", "🪓 Being demolished"),
        el("div", { class: "balken" }, dyn("div", { class: "fuell", style: "width:" + Math.round(ab.fortschritt * 100) + "%;background:#c8503c" })),
        el("div", { class: "dim kl" }, tr("Noch ", "Remaining: "), dyn("b", {}, dauer(ab.restS))),
        ab.aktiv === false && ab.wartet ? el("div", { class: "dim kl" }, "⏳ " + ab.wartet)
          : ab.aktiv === true ? el("div", { class: "kl", style: "color:#e0866e" }, tr("🔨 Abrissarbeiter am Werk …", "🔨 Demolition worker at work …")) : null));
    }
    if (i.bau) {
      teile.push(abschnitt(i.stufe === 0 ? tr("Wird gebaut", "Under construction") : tr("Ausbau auf Stufe ", "Upgrade to level ") + i.bau.ziel,
        el("div", { class: "balken" }, dyn("div", { class: "fuell", style: "width:" + Math.round(i.bau.fortschritt * 100) + "%" })),
        el("div", { class: "dim kl" }, tr("Noch ", "Remaining: "), dyn("b", {}, dauer(i.bau.restS))),
        // Status: wartet auf Bauarbeiter (⏳, gedämpft) oder wird gerade gebaut (🔨); fehlt das Feld, nichts anzeigen
        i.bau?.aktiv === false && i.bau?.wartet ? el("div", { class: "dim kl" }, "⏳ " + i.bau.wartet)
          : i.bau?.aktiv === true ? el("div", { class: "kl", style: "color:var(--gold)" }, tr("🔨 Wird gebaut …", "🔨 Under construction …")) : null));
    }
    if (i.arbeiterMax > 0 && !i.abriss) {
      const frei = W.freieSiedler(zustand);
      teile.push(abschnitt(tr("Arbeiter", "Workers"),
        el("div", { class: "arb" },
          el("button", { type: "button", "data-bot": "arbeiter-", "aria-label": tr("Ein Arbeiter weniger", "One worker fewer"), disabled: i.arbeiter <= 0, onclick: () => { W.setzeArbeiter(zustand, D, g.id, p.nr, i.arbeiter - 1); nachAktion(); } }, "−"),
          el("span", { class: "zahl" }, i.arbeiter + "/" + i.arbeiterMax),
          el("button", { type: "button", "data-bot": "arbeiter+", "aria-label": tr("Ein Arbeiter mehr", "One worker more"), disabled: i.arbeiter >= i.arbeiterMax || frei <= 0, onclick: () => { W.setzeArbeiter(zustand, D, g.id, p.nr, i.arbeiter + 1); nachAktion(); } }, "+")),
        el("div", { class: "dim kl" }, frei > 0 ? tr(frei + " freie Siedler", frei + (frei === 1 ? " free settler" : " free settlers")) : tr("Keine freien Siedler", "No free settlers"))));
      // Mine: Arbeiter auf die Erze verteilen (z. B. 1 Kupfer + 1 Zinn, 2 Kupfer, 2 Zinn); nicht Zugeteilte arbeiten automatisch
      const ew = i.erzWahl;
      if (ew && ew.erze.length > 1 && i.stufe >= 1) {
        // Zahlen = so viele Arbeiter sind gerade auf dem Erz (automatisch gleich verteilt oder fest eingestellt; ½, ⅓ … = im Wechsel)
        const proMin = (id) => ew.teile.filter((t) => t.ertrag === id && !t.erschoepft).reduce((n, t) => n + t.proMin, 0);
        const halb = (n) => W.anteilText(n);
        const wechselnd = ew.teile.filter((t) => t.auto > 0 && t.auto < 1), wechselArb = Math.round(wechselnd.reduce((n, t) => n + t.auto, 0));
        teile.push(abschnitt(tr("Abbau verteilen", "Distribute mining"),
          ...ew.erze.map((e) => el("div", { class: "zeile erzwahl" },
            erzName(e.id, e.rest > 0 ? tr("noch " + zahl(e.rest), zahl(e.rest) + " left") : null),
            el("div", { class: "arb" },
              el("button", { type: "button", "aria-label": tr("Ein Arbeiter weniger auf ", "One worker fewer on ") + rn(e.id), disabled: e.arbeiter <= 0 || i.arbeiter <= 0, onclick: () => { W.verschiebeErz(zustand, D, g.id, p.nr, e.id, -1); nachAktion(); } }, "−"),
              el("span", { class: "zahl" }, halb(e.arbeiter)),
              el("button", { type: "button", "aria-label": tr("Ein Arbeiter mehr auf ", "One worker more on ") + rn(e.id), disabled: e.rest <= 0 || e.arbeiter >= i.arbeiter, onclick: () => { W.verschiebeErz(zustand, D, g.id, p.nr, e.id, +1); nachAktion(); } }, "+")),
            e.rest <= 0 ? el("span", { class: "dim kl rechts" }, tr("erschöpft", "depleted"))   // rechte Spalte (wie „/min“) – −/+ bleiben untereinander
              : e.arbeiter && proMin(e.id) > 0 ? dyn("b", { class: "kl" }, "+" + eine(proMin(e.id)) + "/min") : el("span", {}))),
          el("div", { class: "dim kl" }, ew.manuell ? tr("Fest eingestellt.", "Fixed.") : ew.wechsel && wechselnd.length ? tr("Automatisch: ", "Automatic: ") + W.wechselText(wechselArb, wechselnd[0].auto) : tr("Automatisch: gleich auf die Erze verteilt.", "Automatic: split evenly across the ores.")),
          ew.manuell ? el("button", { class: "knopf sek", type: "button", onclick: () => { W.erzeAutomatisch(zustand, g.id, p.nr); nachAktion(); } }, tr("↺ Automatisch verteilen", "↺ Distribute automatically")) : null));
      }
    }
    if ((gb.typ === "langhaus" || gb.typ === "haus") && gb.stufe >= 1 && !i.abriss) teile.push(buergerAbschnitt());
    if (gb.typ === "kriegerhalle" && gb.stufe >= 1 && !i.abriss) teile.push(...hallenAbschnitte(g, p, gb));
    if (i.schmelze && !i.abriss) teile.push(...schmelzeAbschnitte(i, g, p));
    if (gb.typ === "handelsposten" && gb.stufe >= 1 && !gb.bau && !i.abriss && !gb.eingefroren) teile.push(...handelsAbschnitte(g, p, gb));
    if (i.schmiede && !i.abriss) teile.push(...schmiedeAbschnitte(g, p, i));
    if (gb.typ === "wachturm" && gb.stufe >= 1 && !gb.bau && !i.abriss) {
      const tu = A.tuerme(zustand).find((u) => u.turm && u.turm.gid === g.id && u.turm.nr === p.nr);
      const td = E.einheiten[gb.stufe >= 2 ? "turm2" : "turm"];
      teile.push(abschnitt(tr("Verteidigung", "Defence"),
        tu ? el("div", { class: "vert" }, el("span", {}, tr("🛡 Lebenspunkte", "🛡 Hit points")), dyn("b", {}, "❤ " + Math.max(1, Math.ceil(tu.lp)) + "/" + (td?.lp ?? "?"))) : el("div", { class: "dim kl" }, tr("Der Turm wird besetzt …", "The tower is being manned …")),
        td ? el("div", { class: "zeile" }, el("span", {}, tr("🎯 Reichweite", "🎯 Range")), el("b", {}, eine(td.reichweite) + tr(" Kacheln", " tiles"))) : null,
        td ? el("div", { class: "zeile" }, el("span", {}, tr("⚔ Schaden", "⚔ Damage")), el("b", {}, String(td.angriff))) : null,
        el("div", { class: "hinweis" }, tr("Schießt selbstständig auf Feinde in Reichweite.", "Fires on enemies in range on its own."))));
    }
    const stat = !i.abriss && bew && bew.status && bew.status.get(g.id + "/" + p.nr);   // Arbeit ruht (Lager voll / Vorrat erschöpft); beim Abriss nicht
    if (stat && !i.bau && stat.art === "leer") {
      teile.push(el("div", { class: "warn" }, tr("💤 Niemand arbeitet hier – mit + Siedler zuteilen.", "💤 Nobody works here – assign settlers with +.")));
      if (stat.voll && stat.ware) teile.push(el("div", { class: "warn" }, tr("📦 Lager für " + rn(stat.ware) + " voll – baue ein Lagerhaus oder verbrauche " + rn(stat.ware) + ".", "📦 " + rn(stat.ware) + " storage full – build a Storehouse or use up " + rn(stat.ware) + ".")));
    }
    else if (stat && !i.bau && stat.art === "platz") teile.push(el("div", { class: "dim kl" }, tr("👷 Noch " + stat.frei + (stat.frei === 1 ? " Arbeitsplatz" : " Arbeitsplätze") + " frei.", "👷 " + stat.frei + (stat.frei === 1 ? " worker slot" : " worker slots") + " still free.")));
    else if (stat && !i.bau && stat.art === "zutaten") {   // Schmelze: Erz fehlt im Lager
      const hilfe = [...new Set((stat.fehlt || []).map(lieferant).filter(Boolean))].join(" ");
      teile.push(el("div", { class: "warn" }, (i.typ === "koehlerei" ? "🪵" : "⛏️") + tr(" Es fehlt " + (stat.fehlt || []).map((id) => rn(id)).join(" und ") + " im Lager – die " + (i.typ === "koehlerei" ? "Köhler" : "Schmelzer") + " ruhen.", " " + (stat.fehlt || []).map((id) => rn(id)).join(" and ") + " missing from storage – the " + (i.typ === "koehlerei" ? "charcoal burners" : "smelters") + " are idle.") + (hilfe ? " " + hilfe : "")));
    }
    else if (stat && !i.bau) {
      const wn = rn(stat.ware);
      teile.push(el("div", { class: "warn" }, stat.art === "erschoepft"
        ? tr("❓ Kein " + wn + " mehr in diesem Gebiet." + (freiWahl ? " Bald taucht anderswo ein neues Vorkommen auf." : ""), "❓ No more " + wn + " in this territory." + (freiWahl ? " A new deposit will soon appear elsewhere." : ""))
        : tr("📦 Lager für " + wn + " voll – die Arbeiter ruhen. Baue ein Lagerhaus oder verbrauche " + wn + ".", "📦 " + wn + " storage full – the workers are idle. Build a Storehouse or use up " + wn + ".")));
    }
    if (i.rohstoff && i.stufe >= 1) {
      const pr = i.produktion;
      const zeilen = [];
      if (pr && !pr.erschoepft) {
        zeilen.push(i.lageBonus > 0
          ? el("div", { class: "kl", style: "color:var(--gold)" }, tr("Standort: +" + Math.round(i.lageBonus * 100) + " % Ertrag", "Site: +" + Math.round(i.lageBonus * 100) + "% yield"))
          : el("div", { class: "kl dim" }, tr("Standort: kein Bonus", "Site: no bonus")));
        if (i.erzWahl && i.erzWahl.erze.length > 1) {   // Mine: jedes Erz für sich (fest oder automatisch aufgeteilt)
          const je = {};
          for (const t of i.erzWahl.teile) if (!t.erschoepft) je[t.ertrag] = (je[t.ertrag] || 0) + t.proMin;
          for (const [w, n] of Object.entries(je)) zeilen.push(el("div", { class: "zeile" }, el("span", {}, res(w).icon + " " + rn(w)), dyn("b", {}, "+" + eine(n) + "/min")));
        } else {
          zeilen.push(el("div", { class: "zeile" }, el("span", {}, res(pr.ertrag).icon + " " + rn(pr.ertrag)),
            dyn("b", {}, "+" + eine(pr.proMin) + "/min")));
          zeilen.push(el("div", { class: "zeile" }, el("span", {}, tr("Restvorrat im Gebiet", "Remaining stock in territory")), dyn("b", {}, zahl(pr.rest) + " " + rn(pr.quelle))));
        }
        if (W.lagerVoll(zustand, D, pr.ertrag)) zeilen.push(el("div", { class: "warn kl" }, tr("Lager für " + rn(pr.ertrag) + " voll – Produktion ruht.", rn(pr.ertrag) + " storage full – production idle.")));
        if (zustand.hunger && !(freiWahl && pr.ertrag === "nahrung")) zeilen.push(el("div", { class: "warn kl" }, tr("Hunger: nur halbe Leistung.", "Hunger: half output only.")));
      } else if (pr && pr.erschoepft) {
        zeilen.push(el("div", { class: "warn" }, tr("⚠ Vorrat erschöpft – hier gibt es nichts mehr zu holen (wächst langsam nach).", "⚠ Stock depleted – nothing left to gather here (slowly regrows).")));
      } else if (i.bau) {
        zeilen.push(el("div", { class: "dim kl" }, tr("Die Produktion ruht während des Ausbaus.", "Production is idle during the upgrade.")));
      } else if (i.arbeiter === 0) zeilen.push(el("div", { class: "warn kl" }, tr("Ohne Arbeiter keine Produktion.", "No production without workers.")));
      teile.push(abschnitt(tr("Produktion", "Production"), ...zeilen));
    }
    if (i.wohnplaetze > 0 || i.lager > 0) {
      teile.push(abschnitt(tr("Leistung", "Output"),
        i.wohnplaetze > 0 ? el("div", { class: "zeile" }, el("span", {}, tr("🏠 Wohnplätze", "🏠 Housing")), el("b", {}, "+" + i.wohnplaetze)) : null,
        i.lager > 0 ? el("div", { class: "zeile" }, el("span", {}, tr("📦 Lagerplatz je Ware", "📦 Storage per good")), el("b", {}, "+" + i.lager)) : null));
    }
    // Ausbau
    const a = i.ausbau;
    if (!i.bau && !i.abriss) {
      if (a.ende) teile.push(el("div", { class: "hinweis" }, tr("★ Höchste Stufe erreicht.", "★ Highest level reached.")));
      else if (a.gesperrt && zustand.aufstieg) teile.push(abschnitt(tr("Ausbau auf Stufe ", "Upgrade to level ") + (gb.stufe + 1), aufstiegHinweis(gb.typ, gb.stufe + 1)));
      else if (a.gesperrt) teile.push(el("div", { class: "hinweis" }, tr("★ Höchste Stufe in dieser Mission erreicht.", "★ Highest level for this mission reached.")));   // spätere Stufen: ausgeblendet
      else if (a.ziel) {
        teile.push(abschnitt(tr("Ausbau auf Stufe ", "Upgrade to level ") + a.ziel, stufenVergleich(gb.typ, gb.stufe, a.ziel), el("div", { class: "unten" }, chipsVon(a.kosten, a.fehlt), el("span", { class: "dim kl" }, "⏱ " + dauer(a.bauzeit))),
          el("button", { class: "knopf", type: "button", "data-bot": "ausbauen", disabled: !a.ok, onclick: () => {
            const r = W.ausbauen(zustand, D, g.id, p.nr, themen);
            if (!r.ok) toast(r.grund, true); else { ui("bauStart"); nachAktion(); }
          } }, tr("Ausbauen auf Stufe ", "Upgrade to level ") + a.ziel),
          a.ok ? null : dyn("div", { class: "warn kl" }, a.grund)));
      }
    }
    // Abreißen
    if (i.abreissbar && !i.abriss) {
      const key = "abriss:" + g.id + ":" + p.nr, wirklich = bestaetigt(key);
      const f = D.regeln.abriss_rueckgabe ?? 0.5, rueck = {};
      for (const [id, n] of Object.entries(gb.bezahlt || {})) { const m = Math.floor(n * f); if (m > 0) rueck[id] = m; }
      teile.push(abschnitt(tr("Abreißen", "Demolish"),
        Object.keys(rueck).length ? el("div", { class: "unten" }, el("span", { class: "dim kl" }, tr("Rückgabe:", "Refund:")), chipsVon(rueck)) : null,
        el("button", { class: "knopf gefahr", type: "button", onclick: () => {
          if (!bestaetigt(key)) { bestaetigung = { key, t: performance.now() }; aktualisiere(true); return; }
          bestaetigung = null;
          const r = W.abreissen(zustand, D, g.id, p.nr);
          if (!r.ok) { toast(r.grund, true); return; }
          if (r.gestartet) {   // fertiges Gebäude: Abrissarbeiter kommt; Meldung „abgerissen“ folgt beim Abschluss
            toast(tr("Abriss begonnen – ein Siedler kommt", "Demolition started – a settler is coming"), false, false, undefined, true);
            if (!aufHandyZumPlatz(g, p)) nachAktion();
            return;
          }
          toast((tx(typDef(gb.typ), "name") || i.name) + tr(" abgerissen", " demolished"), false, false, undefined, true);   // Baustelle: sofort weg
          nachAktion();
        } }, wirklich ? tr("Wirklich abreißen? Nochmal tippen", "Really demolish? Tap again") : tr("Abreißen", "Demolish"))));
    }
    return [kopf(i.icon, tx(typDef(gb.typ), "name") || i.name, tr("Bauplatz " + (p.nr + 1) + " in " + g.name + (i.stufe ? " · Stufe " + i.stufe : ""), "Building plot " + (p.nr + 1) + " in " + gname(g) + (i.stufe ? " · Level " + i.stufe : ""))), el("div", { class: "inhalt" }, teile)];
  }

  function platzInhalt(g, p) {
    const gf = zustand.bebaut[g.id]?.[p.nr];
    if (gf?.eingefroren) {   // Heerfahrt 2: dein Gebäude im Frostland
      const d = D.gebaeude[gf.typ], w = A.verteidiger(zustand, g.id).filter((u) => u.lp > 0).length;
      return [kopf(d?.icon || "🧱", (tx(d, "name") || gf.typ) + " ❄️", tr("Bauplatz " + (p.nr + 1) + " in " + g.name + " · Stufe " + gf.stufe, "Building plot " + (p.nr + 1) + " in " + gname(g) + " · Level " + gf.stufe)),
        el("div", { class: "inhalt" }, zurueck(g),
          el("div", { class: "hinweis" }, tr("❄️ Eingefroren – " + g.name + " ist Frostland. Das Gebäude steht still (keine Arbeit, keine Wohnplätze, kein Lager).", "❄️ Frozen – " + gname(g) + " is Frostland. The building stands idle (no work, no housing, no storage).")),
          el("div", { class: "dim kl" }, w ? tr("Besiege die " + w + " Frost-Wächter dort und erobere das Gebiet zurück – dann taut es auf.", "Defeat the " + w + " Frost guardians there and reconquer the territory – then it thaws.") : tr("Die Wächter sind besiegt – stell dich mit Truppen ins Gebiet, um es zurückzuerobern.", "The guardians are defeated – move your troops into the territory to retake it.")))];
    }
    if (zustand.besitz[g.id] !== "spieler") {
      return [kopf("🧱", tr("Bauplatz Nr. " + (p.nr + 1), "Building plot no. " + (p.nr + 1)), "in " + gname(g)),
        el("div", { class: "inhalt" }, zurueck(g), el("div", { class: "hinweis" }, tr("Dieses Gebiet gehört dir noch nicht – besetze es zuerst, dann kannst du hier bauen.", "This territory is not yours yet – occupy it first, then you can build here.")))];
    }
    return zustand.bebaut[g.id][p.nr] ? gebaeudeAnsicht(g, p) : bauMenue(g, p);
  }

  // ----- Anzeigen / Live-Aktualisierung -----
  function baueInhalt() {
    if (!aktuell) return null;
    return aktuell.typ === "bauplatz" ? platzInhalt(aktuell.gebiet, aktuell.platz) : gebietInhalt(aktuell.gebiet);
  }
  function auswahlSchluessel() { return aktuell ? aktuell.typ + ":" + aktuell.gebiet.id + ":" + (aktuell.platz ? aktuell.platz.nr : "") : ""; }

  // Handy: Griff oben am Fenster. Antippen oder Hochziehen vergrößert es (Klasse „gross“ auf #info und „info-gross“ auf <body>,
  // damit Tempo-/Armee-Knöpfe mitwandern), Antippen oder Runterziehen verkleinert es wieder. Der Griff ist ein eigenes, einmal
  // gebautes Element außerhalb des neu geschriebenen Inhalts; die Größe hängt nur an der Klasse – das laufende Aktualisieren
  // (zeigePanel) ändert sie nie. Am PC/iPad ist der Griff per CSS unsichtbar.
  const setzeGross = (an) => { info.classList.toggle("gross", an); document.body.classList.toggle("info-gross", an); griff.setAttribute("aria-label", an ? tr("Fenster verkleinern", "Shrink panel") : tr("Fenster vergrößern", "Enlarge panel")); };
  const griff = el("div", { class: "p-griff", role: "button", tabindex: "0", "aria-label": tr("Fenster vergrößern", "Enlarge panel") }, el("i", {}));
  { let y0 = null;
    griff.addEventListener("pointerdown", (ev) => { y0 = ev.clientY; try { griff.setPointerCapture(ev.pointerId); } catch (_) { /* egal */ } });
    griff.addEventListener("pointerup", (ev) => {
      if (y0 == null) return;
      const dy = ev.clientY - y0; y0 = null;
      if (dy < -24) setzeGross(true); else if (dy > 24) setzeGross(false); else setzeGross(!info.classList.contains("gross"));
    });
    griff.addEventListener("pointercancel", () => { y0 = null; });
    griff.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setzeGross(!info.classList.contains("gross")); } });
  }
  function zeigePanel(erzwingen) {
    if (!aktuell) return;
    if (gedrueckt && !erzwingen && performance.now() - gedruecktSeit < 1500) return;
    gedrueckt = false;
    const teile = baueInhalt();
    const tmp = symboleErsetzen(el("div", {}, ...teile));
    const klon = tmp.cloneNode(true);
    for (const d of klon.querySelectorAll("[data-dyn]")) { d.textContent = ""; d.removeAttribute("style"); }
    const sig = klon.innerHTML, key = auswahlSchluessel();
    if (key === panelSchluessel && sig === panelSig) {
      // Struktur gleich: nur die dynamischen Teile angleichen
      const alt = info.querySelectorAll("[data-dyn]"), neu = tmp.querySelectorAll("[data-dyn]");
      if (alt.length === neu.length) {
        neu.forEach((n, k) => {
          const a = alt[k];
          if (a.innerHTML !== n.innerHTML) a.innerHTML = n.innerHTML;   // (mit Rohstoff-Bildern)
          if (a.getAttribute("style") !== n.getAttribute("style")) { if (n.hasAttribute("style")) a.setAttribute("style", n.getAttribute("style")); else a.removeAttribute("style"); }
        });
        return;
      }
    }
    const altInhalt = info.querySelector(".inhalt"), scroll = key === panelSchluessel && altInhalt ? altInhalt.scrollTop : 0;
    info.replaceChildren(griff, ...tmp.childNodes);
    const neuInhalt = info.querySelector(".inhalt");
    if (neuInhalt && scroll) neuInhalt.scrollTop = scroll;
    panelSchluessel = key; panelSig = sig;
  }

  function zeigeInfo(a) {
    aktuell = a;
    try {   // Spur: Auswahl auf der Karte
      if (!a) spurEintrag("aktion", "Auswahl aufgehoben");
      else if (a.typ === "bauplatz") { const b = zustand.bebaut?.[a.gebiet.id]?.[a.platz?.nr]; spurEintrag("aktion", "Bauplatz " + ((a.platz?.nr ?? 0) + 1) + " in „" + a.gebiet.name + "“ gewählt" + (b ? " (" + typDef(b.typ).name + ")" : " (frei)")); }
      else spurEintrag("aktion", "Gebiet „" + a.gebiet.name + "“ gewählt");
    } catch (_) { /* nie stören */ }
    document.body.classList.toggle("info-offen", !!a);
    if (!a) { info.classList.remove("offen"); panelSchluessel = ""; panelSig = ""; setzeGross(false); offeneBeschr.clear(); return; }
    zeigePanel(true);
    info.classList.add("offen");
    const inh = info.querySelector(".inhalt"); if (inh) inh.scrollTop = 0;
  }

  // ---------- Warnleiste (Frost, Rabenclan, Gebiet wird gehalten) ----------
  const warnBox = document.getElementById("warnungen");
  let warnSig = "";
  const gebMitte = (gid) => { const g = karte.gebiete.find((x) => x.id === gid); return g ? { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 } : null; };
  function warnungen() {
    const info = zustand.ki ? KI.kiInfo(karte, zustand, E) : null;
    const zeilen = [], punkte = [];   // zeilen: { text, ziel, frost }
    if (info) {
      const f = info.frost;
      if (f.laeuft && f.ziel) {
        zeilen.push({ text: (f.opfer === "raben" ? tr("❄️ Frost greift den Rabenclan an: ", "❄️ The Frost attacks the Raven Clan: ") + gebName(f.ziel) : tr("❄️ Frostkriecher in " + gebName(f.ziel) + "!", "❄️ Frost Crawlers in " + gebName(f.ziel) + "!")), ziel: f.ziel, frost: true });
        const m = gebMitte(f.ziel); if (m) punkte.push({ art: "frost", x: m.x, y: m.y, text: tr("Frostkriecher", "Frost Crawlers") });
      } else if (f.plan) {
        zeilen.push({ text: tr("❄️ Frost-Überfall in " + f.naechsteIn + " s → ", "❄️ Frost raid in " + f.naechsteIn + " s → ") + gebName(f.plan.ziel) + (f.plan.opfer === "raben" ? tr(" (Rabenclan)", " (Raven Clan)") : ""), ziel: f.plan.ziel, frost: true });
        punkte.push({ art: "frost", x: f.plan.spawn.x, y: f.plan.spawn.y, text: tr("Frost-Überfall in " + f.naechsteIn + " s", "Frost raid in " + f.naechsteIn + " s") });
      }
      const vm = info.vormarsch;   // Heerfahrt 2: der Frost erobert
      if (vm?.ziel) { zeilen.push({ text: tr("🧊 Der Frost marschiert auf " + gebName(vm.ziel) + "!", "🧊 The Frost marches on " + gebName(vm.ziel) + "!"), ziel: vm.ziel, frost: true }); const m = gebMitte(vm.ziel); if (m) punkte.push({ art: "frost", x: m.x, y: m.y, text: tr("Frost-Vormarsch", "Frost advance") }); }
      else if (vm?.plan) zeilen.push({ text: tr("🧊 Frost-Vormarsch in " + vm.naechsteIn + " s → ", "🧊 Frost advance in " + vm.naechsteIn + " s → ") + gebName(vm.plan.ziel), ziel: vm.plan.ziel, frost: true });
      const fz = info.raben.feldzug;
      if (fz && fz.art === "angriff") {
        zeilen.push({ text: tr("⚔️ Rabenclan greift " + gebName(fz.gid) + " an", "⚔️ Raven Clan attacks " + gebName(fz.gid)), ziel: fz.gid });
        const m = gebMitte(fz.gid); if (m) punkte.push({ art: "raben", x: m.x, y: m.y, text: tr("Rabenclan", "Raven Clan") });
      }
    }
    // Eroberungen (beide Seiten): Restzeit; gestoppt, solange Gegner im Gebiet sind; ↩ läuft zurück
    const lim = E.regeln.erobern_s || 30;
    for (const [gid, e] of Object.entries(zustand.eroberung || {})) {
      const rest = Math.max(0, Math.ceil(lim - e.t)), zu = e.pause ? tr(" (gestoppt – Kampf im Gebiet)", " (halted – fighting in the territory)") : e.zurueck ? tr(" (läuft zurück)", " (counting back)") : "";
      if (e.von === "spieler") zeilen.push({ text: tr("🚩 " + gebName(gid) + " erobern: noch " + rest + " s halten", "🚩 Conquering " + gebName(gid) + ": hold for " + rest + " s more") + zu, ziel: gid, gut: true });
      else if (zustand.besitz[gid] === "spieler") zeilen.push({ text: tr("⚠ " + gebName(gid) + " wird erobert: " + rest + " s bis verloren", "⚠ " + gebName(gid) + " is being conquered: " + rest + " s until lost") + zu, ziel: gid });
    }
    const sig = zeilen.map((q) => q.text).join("|");
    if (sig === warnSig) return;
    warnSig = sig;
    // Nur der Text ändert sich (Countdown): Knöpfe behalten – sonst ginge ein Tipp verloren, wenn der Knopf genau
    // zwischen Antippen und Loslassen ersetzt wird (am Handy kam man so nie zum Ziel)
    const art = (q) => "wz" + (q.frost ? " frost" : "") + (q.gut ? " gut" : "");
    const alt = [...warnBox.children];
    if (alt.length === zeilen.length && alt.every((b, i) => b.dataset.ziel === zeilen[i].ziel && b.className === art(zeilen[i]))) {
      alt.forEach((b, i) => { if (b.textContent !== zeilen[i].text) b.textContent = zeilen[i].text; });
    } else {
      warnBox.replaceChildren(...zeilen.map((q) => { const b = el("button", { class: art(q), type: "button", onclick: () => ansicht.hinzoomen(b.dataset.ziel) }, q.text); b.dataset.ziel = q.ziel; return b; }));
    }
    ansicht.setzeWarnungen?.(punkte);
  }

  // ---------- Hauptanzeige aktualisieren ----------
  let bauSig = "";
  // ---------- Mission: Ziele, Ruhm, Sieg/Niederlage, Jarl-Fähigkeiten (Etappe 5) ----------
  const zieleBox = document.getElementById("ziele"), faehigBox = document.getElementById("faehig");
  // Zielübersicht (Wunsch 15.12.2026): zu Beginn kurz offen, klappt nach ZIELE_OFFEN_MS selbst zu; geht wieder kurz auf, wenn
  // ein Ziel erreicht ist oder Ruhm auf einen Schlag dazukommt (nicht beim schleichenden „+1/min“). Von Hand aufgeklappt bleibt sie offen.
  const ZIELE_OFFEN_MS = 6000;
  let zieleSig = "", zieleZu = true, zieleHand = false, zieleUhr = 0, zieleN = -1, zieleRuhm = 0, faehigSig = "";
  const bestieLebt = () => (zustand.armee?.einheiten || []).some((u) => u.geweckt && u.lp > 0);
  const zieleZuklappen = () => { clearTimeout(zieleUhr); zieleZu = true; zieleHand = false; zieleSig = ""; zieleAnzeige(); };
  function zieleKurzAuf() {
    if (zieleHand) return;
    clearTimeout(zieleUhr);
    zieleZu = false; zieleSig = "";
    zieleUhr = setTimeout(() => { if (!zieleHand) { zieleZu = true; zieleSig = ""; zieleAnzeige(); } }, ZIELE_OFFEN_MS);
    zieleAnzeige();
  }
  // Handy: kleiner Knopf „🎯 0/3 · ⭐ 0“ in der Titelzeile (#b-ziele); der Tipp öffnet/schließt dieselbe Zielliste wie #ziele
  // (CSS blendet #ziele am Handy nur im zugeklappten Zustand aus; aufgeklappt steht die Liste unter der Kopfzeile).
  const zieleChip = document.getElementById("b-ziele");
  const zieleUmschalten = () => { clearTimeout(zieleUhr); zieleZu = !zieleZu; zieleHand = !zieleZu; zieleSig = ""; zieleAnzeige(); };
  if (zieleBox) zieleBox.onclick = zieleUmschalten;
  if (zieleChip) zieleChip.onclick = zieleUmschalten;
  function zieleAnzeige() {
    if (!zieleBox) return;
    if (efModus && !(ef && ef.schritt() >= 12)) { zieleBox.hidden = true; if (zieleChip) zieleChip.hidden = true; zieleSig = ""; return; }   // Einführung: Zielliste erst in Schritt 12
    if (!mission || !zustand.mission || (hfEintrag && !mission.ziele.length)) { zieleBox.hidden = true; if (zieleChip) zieleChip.hidden = true; return; }   // Herausforderung „Ruhm in Zeit“ hat keine Ziele
    const mz = zustand.mission, n = mz.erfuellt.filter(Boolean).length;
    const neuErreicht = zieleN >= 0 && (n > zieleN || mz.ruhm - zieleRuhm >= 0.5);
    zieleN = n; zieleRuhm = mz.ruhm;
    if (neuErreicht && !zieleHand && !bestieLebt()) { zieleKurzAuf(); return; }   // im Endkampf bleibt die Liste zu, sie verdeckt sonst den Gegner
    const zeilen = mission.ziele.map((z, i) => ({ ok: mz.erfuellt[i], text: tx(z, "text"), stand: mz.erfuellt[i] ? "" : MI.zielStatus(karte, zustand, z).stand,
      fort: mz.erfuellt[i] ? null : MI.zielFortschritt(karte, zustand, z) }));
    const sig = JSON.stringify([zieleZu, n, Math.floor(mz.ruhm), zeilen.map((z) => [z.stand, z.fort]), Object.values(zustand.besitz).join()]);
    if (sig === zieleSig) return;
    zieleSig = sig;
    zieleBox.hidden = false;
    zieleBox.classList.toggle("zu", zieleZu);
    if (zieleChip) {
      zieleChip.hidden = false;
      zieleChip.textContent = "🎯 " + n + "/" + zeilen.length + " · ⭐ " + Math.floor(mz.ruhm);
      zieleChip.classList.toggle("auf", !zieleZu);
      zieleChip.setAttribute("aria-expanded", zieleZu ? "false" : "true");
    }
    // Sterne: wie viele es gerade wären und wie viel Ruhm zum nächsten fehlt; dazu, wofür es Ruhm gibt
    const st = MI.sternStand(mission, mz.ruhm), [s2, s3] = st.schwellen;
    const sterne = el("div", { class: "zs" },
      el("div", { class: "zsz" }, el("span", { class: "zst" }, sterneEl(st.sterne)),
        st.naechster ? el("span", {}, tr("noch ", ""), el("b", {}, st.fehlt + tr(" Ruhm", " Renown")), tr(" bis ", " more for "), sterneEl(st.naechster)) : el("span", {}, tr("Höchste Wertung erreicht!", "Top rating reached!"))),
      el("div", { class: "zsb" }, el("div", { style: "width:" + Math.min(100, Math.round((mz.ruhm / s3) * 100)) + "%" }),
        el("i", { style: "left:" + Math.round((s2 / s3) * 100) + "%" })),
      el("div", { class: "zsl" }, el("span", {}, sterneEl(2), tr(" ab ", " from ") + s2), el("span", {}, sterneEl(3), tr(" ab ", " from ") + s3 + tr(" Ruhm", " Renown"))),
      el("div", { class: "zqt" }, tr("Ruhm bekommst du für:", "You earn Renown for:")),
      el("div", { class: "zq" }, ruhmChips(MI.ruhmQuellen(K, E, karte.gebiete, (g) => zustand.besitz[g.id]), "zc")));
    // Fortschritt der offenen Ziele (Wunsch 14.12.2026): je Teil ein Balken (Ruhm, Eisen, Stein …), ✓ wenn erreicht
    const teilName = (t) => (t.art === "ruhm" ? tr("⭐ Ruhm", "⭐ Renown") : t.art === "buerger" ? tr("👥 Bürger", "👥 Citizens") : res(t.id).icon + " " + rn(t.id));
    const balken = (t) => el("div", { class: "zf" + (t.ist >= t.soll ? " voll" : "") },
      el("span", { class: "zfn" }, teilName(t)), el("span", { class: "zfb" }, el("i", { style: "width:" + Math.min(100, Math.round((t.ist / Math.max(1, t.soll)) * 100)) + "%" })),
      el("span", { class: "zfz" }, Math.min(t.ist, t.soll) + "/" + t.soll + (t.ist >= t.soll ? " ✓" : "")));
    const fortschritt = (z) => !z.fort || !z.fort.teile.length ? [] : [el("div", { class: "zfl" }, ...z.fort.teile.map(balken),
      z.fort.bereit ? el("div", { class: "zfh bereit" }, tr("✨ Bereit! Tippe auf das Siegel-Gebiet und öffne es.", "✨ Ready! Tap the Seal territory and open it."))
        : z.fort.grund && !/^(Zu wenig Ruhm|Not enough Renown|Es fehlen|Missing)/.test(z.fort.grund) ? el("div", { class: "zfh" }, "➜ " + z.fort.grund) : null)];
    if (hfEintrag) {   // Herausforderung: nur die Ziele (keine Sterne – gewertet wird oben in der Leiste „🏆 Herausforderung“)
      if (zieleChip) zieleChip.textContent = "🎯 " + n + "/" + zeilen.length;
      zieleBox.replaceChildren(el("div", { class: "zk" }, el("span", {}, tr("🎯 Ziele ", "🎯 Objectives ") + n + "/" + zeilen.length), el("span", { class: "zp" }, zieleZu ? "▾" : "▴")),
        ...(zieleZu ? [] : [el("ul", {}, zeilen.map((z) => el("li", { class: z.ok ? "ok" : "" }, (z.ok ? "✅ " : "☐ ") + z.text + (z.stand && !z.ok && !(z.fort?.teile.length) ? " (" + z.stand + ")" : ""), ...fortschritt(z))))]));
      return;
    }
    // zugeklappt: Ruhm im Verhältnis zum Ruhm-Ziel (z. B. „⭐ 89/100“) und ein dünner Balken, damit man es immer sieht
    const ruhmZiel = zeilen.map((z) => z.fort?.teile.find((t) => t.art === "ruhm")).find(Boolean);
    zieleBox.replaceChildren(
      el("div", { class: "zk" }, el("span", {}, tr("🎯 Ziele ", "🎯 Objectives ") + n + "/" + zeilen.length),
        el("span", { class: "zr" }, "⭐ " + Math.floor(mz.ruhm) + (ruhmZiel ? "/" + ruhmZiel.soll : "") + " ", sterneEl(st.sterne)), el("span", { class: "zp" }, zieleZu ? "▾" : "▴")),
      ...(zieleZu && ruhmZiel ? [el("div", { class: "zkb" }, el("i", { style: "width:" + Math.min(100, Math.round((ruhmZiel.ist / Math.max(1, ruhmZiel.soll)) * 100)) + "%" }))] : []),
      ...(zieleZu ? [] : [el("ul", {}, zeilen.map((z) => el("li", { class: z.ok ? "ok" : "" }, (z.ok ? "✅ " : "☐ ") + z.text + (z.stand && !z.ok && !(z.fort?.teile.length) ? " (" + z.stand + ")" : ""), ...fortschritt(z)))), sterne]));
  }
  const faehigDefs = () => (K.faehigkeiten || []).filter((f) => (mission ? zustand.mission?.faehigkeiten || [] : MI.faehigkeitenFrei(K, kamp)).includes(f.id));
  function faehigAnzeige() {
    if (!faehigBox) return;
    const fs = faehigDefs(), jarlDa = A.lebend(zustand).some((u) => u.typ === "jarl" && u.lp > 0);
    const efFrei = !efModus || !!(ef && ef.schritt() >= 11);   // Einführung: Schlachtruf und Heilung erst ab Schritt 11
    const sig = JSON.stringify(fs.map((f) => [f.id, Math.ceil(A.faehigkeitRestS(zustand, f))]).concat([jarlDa, efFrei]));
    if (sig === faehigSig) return;
    faehigSig = sig;
    faehigBox.hidden = !fs.length || !efFrei;
    faehigBox.replaceChildren(...fs.map((f) => { const rest = Math.ceil(A.faehigkeitRestS(zustand, f));
      return el("button", { type: "button", class: "fk", disabled: rest > 0 || !jarlDa, title: tx(f, "name") + ": " + tx(f, "text"), "aria-label": tx(f, "name"),
        onclick: () => { const r = A.faehigkeitNutzen(zustand, E, f); if (!r.ok) { toast(r.grund, true); return; }
          toast(f.icon + " " + tx(f, "name") + "! (" + r.anzahl + tr(r.anzahl === 1 ? " Einheit" : " Einheiten", r.anzahl === 1 ? " unit" : " units") + ")"); ansicht.befehlsmarker?.(r.x, r.y, "gehen"); faehigSig = ""; faehigAnzeige(); } },
        f.icon, el("small", {}, rest > 0 ? rest + " s" : tx(f, "name"))); }));
  }
  function missionsSchritt(ev, sek) {
    if (zustand.mission?.ende) return;
    for (const e of MI.missionTakt(karte, zustand, K, ev, sek)) {
      if (e.art === "zielErfuellt") ui("ziel", 0), toast(tr("✅ Ziel erfüllt: ", "✅ Objective complete: ") + e.text, false, true);
      else if (e.art === "ruhm" && e.n >= 5) toast("⭐ +" + e.n + tr(" Ruhm – ", " Renown – ") + e.grund);
      else if (e.art === "sieg" || e.art === "niederlage") {
        if (efModus) { zustand.mission.ende = null; continue; }   // Einführung: endet erst mit Schritt 12 (efAbschluss), nie durch Sieg/Niederlage
        hfProbe(true); missionEnde();
      }
    }
    if (hfEintrag && !zustand.mission?.ende) { hfProbe(false); if (HF.fristPruefen(hfEintrag, zustand)) { hfProbe(true); missionEnde(); } }   // „Ruhm in Zeit“: Zeit um
  }
  // ---------- Wochen-Herausforderung: Ablauf-Spur, Leiste, Ende ----------
  // Spur: alle 30 Spielsekunden [Spielzeit, Siedler, Gebiete, Ruhm, Tempo] (nur diese Zusammenfassung geht an den Server)
  let hfVerlauf = [], hfWand0 = performance.now(), hfLeisteEl = null, hfLeisteText = "";
  function hfProbe(ende) {
    if (!hfEintrag) return;
    const zeit = Math.round((zustand.zeit || 0) * 10) / 10, letzt = hfVerlauf.length ? hfVerlauf[hfVerlauf.length - 1][0] : -1;
    if (!(zeit > letzt) || (!ende && hfVerlauf.length && zeit - letzt < HF.VERLAUF_SCHRITT_S)) return;
    hfVerlauf.push([zeit, zustand.siedler || 0, Object.values(zustand.besitz).filter((b) => b === "spieler").length, Math.floor(zustand.mission?.ruhm || 0), tempoFaktor]);
  }
  function hfLeiste() {
    if (!hfEintrag) return;
    if (!hfLeisteEl) {
      hfLeisteEl = el("div", { id: "hf-leiste", class: "hf-leiste", role: "status" });
      const res = document.getElementById("res"); res?.parentNode?.insertBefore(hfLeisteEl, res);
    }
    const l = HF.laufendWert(hfEintrag, zustand), w = hfEintrag.wertung, mm = (s) => HF.wertText("schnellster_sieg", s);
    const text = "🏆 " + tr("Herausforderung · Es zählt: ", "Challenge · Scored by: ") + wertungKurz(w) + " · " + (w.art === "ruhm_in_zeit" ? "⭐ " + l.wert + " · ⏱ " + mm(l.rest) + tr(" übrig", " left") : "⏱ " + mm(l.wert));
    if (text !== hfLeisteText) { hfLeisteText = text; hfLeisteEl.textContent = text; }
  }
  function hfEinstieg() {   // ohne Film und Einsatzbesprechung: gleich losspielen
    document.getElementById("rl-fenster")?.remove();
    zustand.mission.gesehen = true; hfVerlauf = []; hfWand0 = performance.now(); hfLeisteText = "";
    setzeTempo(1); zieleKurzAuf(); hfLeiste(); hfProbe(false);
    toast("🏆 " + tx(hfEintrag, "titel") + " · " + tr("Es zählt: ", "Scored by: ") + wertungKurz(hfEintrag.wertung), false, true);
  }
  function hfEnde() {
    const ende = zustand.mission.ende;
    setzeTempo(0);
    spiele(ende.art === "niederlage" ? "niederlage" : "sieg", { bus: "ui", hoehe: 1 });
    const erg = HF.ergebnisWert(hfEintrag, zustand), woche = hfEintrag.woche;
    const body = erg ? { woche, wert: erg.wert, dauer_s: Math.round((zustand.zeit || 0) * 10) / 10, wand_s: Math.round((performance.now() - hfWand0) / 100) / 10, verlauf: hfVerlauf, v: VERSION } : null;
    zeigeHfErgebnis({ titel: tx(hfEintrag, "titel"), art: hfEintrag.wertung.art, wert: erg ? erg.wert : null,
      grund: ende.art === "niederlage" ? ende.grund : null,
      sendeFn: () => ergebnisSenden(body),
      onNochmal: () => neustart(),
      onRangliste: () => { location.href = "./?rangliste=1"; } });
  }
  function missionEnde() {
    if (zuschauLauf) return;   // Zuschauer: kein Abschluss, kein Kampagnenfortschritt (das Band oben zeigt „Mission beendet“)
    if (hfEintrag) { hfEnde(); return; }   // Herausforderung: eigenes Ergebnis-Fenster, kein Kampagnenfortschritt
    const mz = zustand.mission, ende = mz.ende;
    setzeTempo(0);
    // wer gerade flieht (Frostherz, Hrafnkel), ist nach der Mission fort – sonst stünde er eingefroren auf der Karte
    if (zustand.armee) zustand.armee.einheiten = zustand.armee.einheiten.filter((u) => !u.flucht);
    if (ende.art === "sieg" && filmszeneModus && !endeSzeneGezeigt) {   // Filmszene: der Gegner flieht, der Jarl spricht – dann erst das Siegfenster
      endeSzeneGezeigt = true;
      filmszeneSpielen("ende").then(() => missionEnde());
      return;
    }
    spiele(ende.art === "sieg" ? "sieg" : "niederlage", { bus: "ui", hoehe: 1 });
    speicher.loesche(SPEICHER);
    MI.zuletztSetzen(kamp, { kampagne: true });   // beendet: die anderen Geräte öffnen die Kampagnenkarte statt dieser Mission
    if (ende.art !== "sieg") speichereKampagne(kamp);
    let neuFrei = [], neueFaehig = [], vor = kamp.clanRuhm, nach = kamp.clanRuhm;
    if (ende.art === "sieg") {
      try { window.skaldenZaehler?.("mission_sieg", { m: mission.id }); } catch (_) { /* Besucher-Statistik */ }
      const fVor = new Set(MI.faehigkeitenFrei(K, kamp));
      MI.missionAbschliessen(K, kamp, mission.id, ende.ruhm);
      speichereKampagne(kamp);
      nach = kamp.clanRuhm;
      neueFaehig = (K.faehigkeiten || []).filter((f) => !fVor.has(f.id) && MI.faehigkeitenFrei(K, kamp).includes(f.id));
      const jetzt = MI.freigeschaltetFuer(K, mission.id), danach = { ...jetzt };
      for (const [t, st] of Object.entries(mission.belohnung || {})) danach[t] = Math.max(danach[t] || 0, st);
      neuFrei = neueFreischaltungen(D, jetzt, danach);
    }
    // Erzählerstimme zum Abschluss: nur beim Sieg (da zeigt das Fenster die story.nachher-Texte) und nur bei genau passendem Text
    let stimme = null, abgeschlossen = false;
    const stimmeStopp = () => { abgeschlossen = true; try { stimme?.stop(); } catch (_) { /* egal */ } stimme = null; };
    if (ende.art === "sieg") erzaehlerKatalog().then((kat) => { if (!abgeschlossen) stimme = erzaehlerNachher(kat, mission.id, tx(mission.story, "nachher")); }).catch(() => {});
    zeigeAbschluss({ m: mission, ende, ruhmLog: mz.ruhmLog, neuFrei, clanRuhmVorher: vor, clanRuhm: nach, neueFaehig,
      onKampagne: () => { stimmeStopp(); location.href = "./?ansicht=kampagne"; },
      onNochmal: () => { stimmeStopp(); speicher.loesche(SPEICHER); MI.zuletztSetzen(kamp, { mission: mission.id }); speichereKampagne(kamp); allesHochladen(); location.href = "./?mission=" + mission.id; } });
  }

  function aktualisiere(hart) {
    ereignisse();
    leiste();
    warnungen();
    armeeAnzeige?.();
    zieleAnzeige();
    hfLeiste();
    faehigAnzeige();
    zeigePanel(!!hart);
    const sig = W.alleGebaeude(zustand).map(({ gid, nr, g }) => gid + nr + g.typ + g.stufe + (g.arbeiter > 0 ? "a" : "") + (g.bau ? "b" + g.bau.ziel : "") + (g.abriss ? "x" : "") + (g.schmelz || Object.values(g.linien || {}).some(Boolean) ? "s" : "") + (g.schmieden ? "w" : "")).join("|");
    if (sig !== bauSig) { bauSig = sig; ansicht.zeichneNeu(); }
  }

  // ---------- Ansicht (Karte) ----------
  const sichtfeld = () => {
    if (!document.body.classList.contains("info-offen")) return { rechts: 0, unten: 0 };
    return window.innerWidth >= 900 ? { rechts: info.offsetWidth + 20, unten: 0 } : { rechts: 0, unten: info.offsetHeight };
  };
  // Bewohner-Takt je Animationsbild (Spielzeit = Echtzeit × Tempo; je Bild höchstens 0,1 s Echtzeit)
  let bewLetzt = performance.now(), tempoFaktor = 1, letztesTempo = 1;
  function bewohnerSchritt(jetzt, maxDt) {
    const dt = Math.min(maxDt, Math.max(0, (jetzt - bewLetzt) / 1000));
    bewLetzt = jetzt;
    if (tempoFaktor > 0 && dt > 0) {
      bewohnerTakt(bew, karte, zustand, D, dt * tempoFaktor);
      if (zustand.ki) bewohnerTakt(bewRaben, karte, zustand, D, dt * tempoFaktor);   // Rabenclan-Leute (reine Anzeige)
      armeeSchritt?.(dt * tempoFaktor);
    }
  }
  const ansicht = new GebietskarteAnsicht(document.getElementById("karte"), karte, zustand, themen, { onAuswahl: zeigeInfo, sichtfeld, daten: D, vorBild: (t) => { bewohnerSchritt(performance.now(), 0.1); karteHoeren(ansicht); } });
  ansicht.kaiSchiffAlsHaendler = mission?.heerfahrt === "hrafnkels_rache";   // Akt 2: keine eigenen Schiffe – das Kai-Schiff ist ein gecharterter Händler
  ansicht.setzeBewohner(bew);
  ansicht.setzeRabenBewohner?.(bewRaben);
  if (probeErlaubt(location.hostname, location.search)) window.__probe = { ansicht, get zustand() { return zustand; } };   // nur zum Aufnehmen von Standbildern (?probe=bilder): Kamera und Zustand von außen setzen
  // Atmosphäre der Mission (rein optisch): ziehender Nebel über Wasser und Küste, dünner, sobald der Spieler das Gebiet duenn_bei besitzt.
  // Nur Overlay (nicht anklickbar, unter den Bedienelementen) – keine Sicht-Mechanik, keine Spielregel. Halbe Auflösung, höchstens ~20 Bilder/s,
  // pausiert im Hintergrund-Tab; prefers-reduced-motion: Nebel steht still und wird nur bei Änderung der Dichte neu gezeichnet.
  {
    const cfg = nebelEinstellung(mission);
    if (cfg && !zuschauLauf) {
      const cv = nebelOverlay(), cx = cv.getContext("2d"), ruhig = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
      document.getElementById("karte").after(cv);
      let dichte = nebelZiel(cfg, zustand), vor = performance.now(), letzte = 0, gezeichnet = -1;
      const groesse = () => { const w = Math.max(2, Math.ceil(window.innerWidth / 2)), h = Math.max(2, Math.ceil(window.innerHeight / 2)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gezeichnet = -1; } };
      const bild = (jetzt) => {
        requestAnimationFrame(bild);
        if (document.hidden || jetzt - letzte < 48) return;
        letzte = jetzt; const dt = Math.min(0.2, (jetzt - vor) / 1000); vor = jetzt;
        groesse();
        const ziel = nebelZiel(cfg, zustand); dichte = nebelAngleichen(dichte, ziel, dt, 6);
        if (ruhig && Math.abs(dichte - gezeichnet) < 0.004) return;
        zeichneNebel(cx, cv.width, cv.height, jetzt / 1000, { dichte, front: 1, rand: null, richtung: cfg.richtung, tempo: cfg.tempo, reduziert: ruhig });
        gezeichnet = dichte; cv.dataset.dichte = dichte.toFixed(3); document.body.dataset.nebel = dichte.toFixed(2);
      };
      requestAnimationFrame(bild);
    }
  }
  const neueBew = () => {
    bew = neueBewohner(karte, themen, karte.saat); bewRaben = neueBewohner(karte, themen, karte.saat, { clan: "raben" });
    bewohnerLaden(bew, karte, zustand.anzeige?.bew); bewohnerLaden(bewRaben, karte, zustand.anzeige?.raben);
    bewLetzt = performance.now(); ansicht.setzeBewohner(bew); ansicht.setzeRabenBewohner?.(bewRaben);
  };
  document.getElementById("b-rein").onclick = () => ansicht.zoomRein();
  document.getElementById("b-raus").onclick = () => ansicht.zoomRaus();
  document.getElementById("b-uebersicht").onclick = () => ansicht.uebersicht();
  info.addEventListener("pointerdown", () => { gedrueckt = true; gedruecktSeit = performance.now(); }, true);
  // Loslassen kann verloren gehen (aus dem Fenster gezogen, App-Wechsel, Screenshot) – dann nicht ewig einfrieren
  for (const ev of ["pointerup", "pointercancel", "blur"]) window.addEventListener(ev, () => { gedrueckt = false; }, true);
  document.addEventListener("visibilitychange", () => { gedrueckt = false; });

  // ---------- Armee: Takt, Meldungen, Befehlsmodus ----------
  // Probe im freien Spiel (?karte=…&probe=hrafnkel): der Boss des Finales von Akt 2 erscheint ein paar Schritte vor deinem Jarl
  if (!mission && q.get("probe") === "hrafnkel" && zustand.armee && !zustand.armee.einheiten.some((u) => u.typ === "gegner_hrafnkel")) {
    const j = A.spielerEinheiten(zustand).find((u) => u.typ === "jarl");
    const ok = (x, y) => karte.gebietVon[y * karte.breite + x] >= 0 && themen.boeden?.[BODEN[karte.boden[y * karte.breite + x]]]?.begehbar !== false;
    const p = j && naechsteBegehbare(karte.breite, karte.hoehe, ok, j.x + 3.5, j.y + 1, 4);
    if (p) { A.einheitErzeugen(zustand, E, "gegner_hrafnkel", p, { clan: "raben" }); setTimeout(() => toast("❄️ Probe: Hrafnkel, der Frostgebundene, steht vor deinem Jarl!", true, true), 600); }
  }
  ansicht.setzeArmee?.(zustand.armee, E);
  let armeeRest = 0;
  let pluenderT = 0;
  const gebName = (gid) => { const x = karte.gebiete.find((y) => y.id === gid); return x ? gname(x) : gid; };
  function armeeEreignisse(ev) {
    if (!ev.length) return;
    ansicht.ereignisse?.(ev);
    const nachId = new Map((zustand.armee?.einheiten || []).map((u) => [u.id, u.typ]));
    ereignisTon(ev, { ansicht, typVon: (id) => nachId.get(id), besitz: zustand.besitz });
    let neuZeichnen = false;
    const eN = (e) => (e.gid && karte.gebiete.some((x) => x.id === e.gid) ? gebName(e.gid) : e.name);   // Gebietsname je Sprache
    const eZ = (e) => (e.ziel && karte.gebiete.some((x) => x.id === e.ziel) ? gebName(e.ziel) : e.zielName);
    const eU = (typ) => tx(E.einheiten[typ], "name") || typ;
    for (const e of ev) {
      toastOrt = e.gid || e.ziel || null;   // Meldungen zu diesem Ereignis führen per Tipp dorthin
      if (e.art === "kiAngriff") toast(tr("⚔️ Der Rabenclan greift " + eN(e) + " an!", "⚔️ The Raven Clan attacks " + eN(e) + "!"), true, true);
      else if (e.art === "verloren") { toast(tr("🏴 " + eN(e) + " verloren – deine Gebäude dort sind zerstört", "🏴 " + eN(e) + " lost – your buildings there are destroyed"), true, true); neuZeichnen = true; }
      else if (e.art === "kiBesetzt") { toast(tr("🏴 Rabenclan besetzt ", "🏴 The Raven Clan occupies ") + eN(e)); neuZeichnen = true; }
      else if (e.art === "kiErobert") { toast(tr("🏴 Rabenclan erobert ", "🏴 The Raven Clan conquers ") + eN(e)); neuZeichnen = true; }
      else if (e.art === "kiRueckzug") { if (e.grund === "geschlagen") toast(tr("Der Rabenclan zieht sich zurück", "The Raven Clan retreats")); }
      else if (e.art === "gegnerRang") toast(tr("⚔️ " + feindName(zustand.gegner.fraktion).name + " wächst: jetzt Rang ", "⚔️ " + feindName(zustand.gegner.fraktion).name + " grows: now rank ") + e.rang + ", " + rangName(e.rang), true, true, zustand.ki.raben.heim);
      else if (e.art === "gegnerBesiegt") { toast(tr("👑 Gegner besiegt: " + feindName(zustand.gegner.fraktion).name + ". Ab jetzt baust du hier in Ruhe weiter.", "👑 Foe defeated: " + feindName(zustand.gegner.fraktion).name + ". From now on you build here in peace."), false, true, null); neuZeichnen = true; }
      else if (e.art === "kiBesiegt") { if (!zustand.gegner) toast(tr("👑 Der Rabenclan ist besiegt!", "👑 The Raven Clan is defeated!"), false, true); neuZeichnen = true; }
      else if ((e.art === "frostWarnung" || e.art === "frostAngriff") && e.opfer === "raben") { if (e.art === "frostAngriff") toast(tr("❄️ Frostkriecher ziehen gegen den Rabenclan – ", "❄️ Frost Crawlers march against the Raven Clan – ") + eZ(e)); }
      else if ((e.art === "gepluendert" || e.art === "ueberfallAbgewehrt" || e.art === "frostAbzug") && e.opfer === "raben") {
        if (e.art === "ueberfallAbgewehrt") toast(tr("❄️ Der Rabenclan hat die Frostkriecher zurückgeschlagen", "❄️ The Raven Clan has driven back the Frost Crawlers"));
        else if (e.art === "frostAbzug") toast(tr("❄️ Die Frostkriecher ziehen mit Beute vom Rabenclan ab", "❄️ The Frost Crawlers withdraw from the Raven Clan with loot"));
      }
      else if (e.art === "frostVormarschWarnung") toast(tr("🧊 Der Frost rückt vor: in " + e.sekunden + " s gegen " + eZ(e) + (e.deins ? " – verteidige es, sonst friert es ein!" : ""), "🧊 The Frost advances: in " + e.sekunden + " s against " + eZ(e) + (e.deins ? " – defend it or it freezes over!" : "")), true, true);
      else if (e.art === "frostVormarsch") toast(tr("🧊 Frost-Vormarsch auf " + eZ(e) + " (" + e.anzahl + " Frostkriecher)", "🧊 Frost advance on " + eZ(e) + " (" + e.anzahl + " Frost Crawlers)"), true, true);
      else if (e.art === "frostBesetzt") { toast(tr("❄️ " + eN(e) + " ist Frostland" + (e.warDeins ? " – " + e.eingefroren + " Gebäude eingefroren" : ""), "❄️ " + eN(e) + " is Frostland" + (e.warDeins ? " – " + e.eingefroren + (e.eingefroren === 1 ? " building frozen" : " buildings frozen") : "")), true, true); neuZeichnen = true; }
      else if (e.art === "frostAufgetaut") { toast(tr("🔥 " + eN(e) + " zurückerobert" + (e.gebaeude ? " – " + e.gebaeude + (e.gebaeude === 1 ? " Gebäude taut" : " Gebäude tauen") + " auf" : ""), "🔥 " + eN(e) + " retaken" + (e.gebaeude ? " – " + e.gebaeude + (e.gebaeude === 1 ? " building thaws" : " buildings thaw") : "")), false, true); neuZeichnen = true; }
      else if (e.art === "frostVormarschGescheitert") toast(tr("🛡 Der Frost-Vormarsch auf " + gebName(e.gid) + " ist gescheitert", "🛡 The Frost advance on " + gebName(e.gid) + " has failed"));
      else if (e.art === "frostWarnung") toast(tr("❄️ Frost-Überfall in " + e.sekunden + " s – Ziel: " + eZ(e) + " (" + e.anzahl + " Frostkriecher)", "❄️ Frost raid in " + e.sekunden + " s – target: " + eZ(e) + " (" + e.anzahl + " Frost Crawlers)"), true, true);
      else if (e.art === "frostAngriff") toast(tr("❄️ Frostkriecher greifen " + eZ(e) + " an!", "❄️ Frost Crawlers attack " + eZ(e) + "!"), true, true);
      else if (e.art === "gepluendert") { const t = performance.now(); if (t - pluenderT >= 5000) { pluenderT = t; toast(tr("💰 Geplündert: −", "💰 Plundered: −") + e.menge, true); } }
      else if (e.art === "ueberfallAbgewehrt") toast(tr("❄️ Überfall abgewehrt!", "❄️ Raid repelled!"), false, true);
      else if (e.art === "eroberungStart" && e.von === "spieler") toast(tr("🚩 " + eN(e) + ": " + e.dauer + " s halten – ohne Gegner im Gebiet!", "🚩 " + eN(e) + ": hold for " + e.dauer + " s – with no enemies in the territory!"), false, true);
      else if (e.art === "eroberungStart" && e.von === "raben" && zustand.besitz[e.gid] === "spieler") { toast(tr("⚠ Der Rabenclan will " + eN(e) + " erobern – " + e.dauer + " s!", "⚠ The Raven Clan wants to conquer " + eN(e) + " – " + e.dauer + " s!"), true, true); neuZeichnen = true; }
      else if (e.art === "eroberungAbgebrochen") toast(e.von === "spieler" ? tr("↩ Eroberung von " + eN(e) + " gescheitert", "↩ Conquest of " + eN(e) + " failed") : tr("🛡 " + eN(e) + " gehalten!", "🛡 " + eN(e) + " held!"), e.von === "spieler");
      else if (e.art === "aufgebot") { toast(tr("🪓 " + e.anzahl + (e.anzahl === 1 ? " Siedler greift" : " Siedler greifen") + " in " + eN(e) + " zu den Werkzeugen!", "🪓 " + e.anzahl + (e.anzahl === 1 ? " settler grabs" : " settlers grab") + " their tools in " + eN(e) + "!"), true, true); neuZeichnen = true; }
      else if (e.art === "langhausVerloren") { toast(tr("🏚 Dein Langhaus-Gebiet ist gefallen" + (e.von === "frost" ? " – der Frost hat es überrannt" : " – der Rabenclan hat es erobert") + ". Mit ↻ Neu beginnst du von vorn.", "🏚 Your Longhouse territory has fallen" + (e.von === "frost" ? " – the Frost has overrun it" : " – the Raven Clan has conquered it") + ". Use ↻ New to start over."), true, true); neuZeichnen = true; }
      else if (e.art === "siedlerGefallen") { toast(tr("💀 Ein Siedler ist im Kampf gefallen", "💀 A settler has fallen in battle"), true); neuZeichnen = true; }
      else if (e.art === "aufgebotZurueck" && e.rest === 0) toast(tr("🏠 Deine Siedler gehen zurück an die Arbeit", "🏠 Your settlers go back to work"));
      else if (e.art === "frostAbzug") toast(tr("❄️ Die Frostkriecher ziehen mit Beute ab (−" + e.beute + ")", "❄️ The Frost Crawlers withdraw with loot (−" + e.beute + ")"), true);
      else if (e.art === "turmZerstoert") { toast(tr("🗼 Wachturm zerstört", "🗼 Watchtower destroyed"), true); neuZeichnen = true; }
      else if (e.art === "eispanzer") toast(tr("❄️ Hrafnkel hüllt sich in einen Eispanzer – kurz kaum zu verwunden!", "❄️ Hrafnkel wraps himself in ice armor – nearly invulnerable for a moment!"), true, true);
      else if (e.art === "beschwoerung") toast(tr("❄️ Hrafnkel ruft Frostkriecher aus dem Eis!", "❄️ Hrafnkel summons Frost Crawlers from the ice!"), true, true);
      else if (e.art === "tot" && E.einheiten[e.typ]?.boss) toast(tr("⚔️ " + eU(e.typ) + " ist gefallen!", "⚔️ " + eU(e.typ) + " has fallen!"), false, true);
      else if (e.art === "erwacht") bestieErwacht(e);
      else if (e.art === "geflohen" && e.typ === "fjordbestie") toast(tr("❄️ Das Frostherz reißt sich los und flieht nach Norden!", "❄️ The Frostheart breaks free and flees north!"), false, true);
      else if (e.art === "geflohen") toast(tr("🏔️ " + eU(e.typ) + " flieht in die Berge! „Das ist nicht das Ende, Glutträger!“", "🏔️ " + eU(e.typ) + " flees into the mountains! “This is not the end, Ember-Bearer!”"), false, true);
      else if (e.art === "zurueckgebildet") { toast(tr("🏠 " + eU(e.typ) + " ist wieder Bürger", "🏠 " + eU(e.typ) + " is a citizen again")); neuZeichnen = true; }
      else if (e.art === "ausgebildet") toast(eU(e.typ) + tr(" ist bereit", " is ready"));
      else if (e.art === "jarlGefallen") toast(tr("Der Jarl ist gefallen – er kehrt in " + Math.round(e.rueckkehr) + " s zurück", "The Jarl has fallen – he returns in " + Math.round(e.rueckkehr) + " s"), true);
      else if (e.art === "jarlZurueck") toast(tr("Der Jarl ist zurück", "The Jarl is back"));
      else if (e.art === "erobert") { toast(tr("⚔️ " + eN(e) + " erobert!", "⚔️ " + eN(e) + " conquered!")); neuZeichnen = true; }
      else if (e.art === "eishoehleZerstoert") toast(tr("🧊 Die Eishöhle in " + eN(e) + " ist zerstört" + (KI.eishoehlen(karte, zustand).length ? "" : " – von hier kommt kein Frost mehr"), "🧊 The ice cave in " + eN(e) + " is destroyed" + (KI.eishoehlen(karte, zustand).length ? "" : " – no more Frost comes from here")), false, true);
      else if (e.art === "frostOhneHoehle") freiWahl || toast(tr("🔥 Keine Eishöhle mehr – die Frost-Überfälle sind vorbei!", "🔥 No ice cave left – the Frost raids are over!"), false, true);
      else if (e.art === "befreit" && zustand.besitz[e.gid] !== "spieler") {
        const g = karte.gebiete.find((x) => x.id === e.gid);
        toast(tr("Wächter besiegt – " + (g ? g.name : "das Gebiet") + " wird dein, sobald es an dein Land grenzt", "Guardians defeated – " + (g ? gname(g) : "the territory") + " will be yours as soon as it borders your land"));
        neuZeichnen = true;
      }
    }
    toastOrt = null;
    if (neuZeichnen) setTimeout(() => { ansicht.setzeZustand(zustand); aktualisiere(true); speichere(); }, 0);
  }
  // Freies Spiel: Ist Stein oder Erz irgendwo aufgebraucht, taucht anderswo ein neues Vorkommen auf (alle 2 s prüfen genügt)
  let fundRest = 0, hafenGesperrt = null;   // neue Vorkommen nie im Hafen (Steg, Stände, Kran, Wege)
  function fundeSchritt(sek) {
    fundRest += sek; if (fundRest < 2) return;
    if (!hafenGesperrt) try { hafenGesperrt = hafenFelder(karte, themen); } catch (_) { hafenGesperrt = new Set(); }
    const neu = fundeTakt(karte, zustand, fundRest, hafenGesperrt); fundRest = 0;
    for (const f of neu) toast(tr("⛏️ Neues Vorkommen: " + rn(f.rohstoff) + " in " + gname(karte.gebiete.find((g) => g.id === f.gid)), "⛏️ New deposit: " + rn(f.rohstoff) + " in " + gname(karte.gebiete.find((g) => g.id === f.gid))), false, true, f.gid);
    if (neu.length) setTimeout(() => { ansicht.setzeZustand(zustand); aktualisiere(true); speichere(); }, 0);
  }
  // Armee rechnet (wie die Bewohner) je Bild mit; ohne Bild im 250-ms-Takt. sek = Spielzeit.
  function armeeSchritt(sek) {
    if (!(sek > 0)) return;
    const ev = A.armeeTakt(karte, zustand, D, E, themen, sek, { rekrutDa: bew ? (bew.rekrutDa ||= new Map()) : undefined });
    const kev = KI.kiTakt(karte, zustand, D, E, themen, sek);
    if (freiWahl) kev.push(...gegnerTakt(karte, zustand, D, E, themen, sek));
    const alle = kev.length ? ev.concat(kev) : ev;
    armeeEreignisse(alle);
    if (freiWahl) { fundeSchritt(sek); aufstiegSchritt(sek); meisterSchritt(sek); }
    if (mission) missionsSchritt(alle, sek);
    bossAnzeige();
    endgegner.schritt(zustand, !!zustand.mission?.ende);   // Endgegner-Balken oben (Eisriese …), höchstens 5× je Sekunde
  }
  // ----- Aufstieg (Freischalt-Baum im Freien Spiel): einmal je Sekunde Spielzeit prüfen, ob ein Ziel erreicht ist -----
  let aufstiegRest = 0, aufstiegSig = "";
  const aufstiegKnoepfe = [document.getElementById("aufstieg-knopf"), document.getElementById("b-aufstieg")];
  function aufstiegSchritt(sek) {
    if (!zustand.aufstieg || (aufstiegRest += sek) < 1) return;
    aufstiegRest = 0;
    const neu = aufstiegTakt(zustand, karte);
    if (neu.length) { toast(tr("⬆️ Bereit zum Freischalten: ", "⬆️ Ready to unlock: ") + neu.map((id) => tx(aufstiegFeld(id), "name")).join(", "), false, true, null); speichere(); }
    aufstiegAnzeige();
  }
  function aufstiegAnzeige() {
    const an = !!(freiWahl && zustand.aufstieg), n = an ? bereiteFelder(zustand, karte).length : 0, R = an ? aufstiegRang(zustand.aufstieg.frei) : 0, sig = an + "|" + n + "|" + R;
    if (sig === aufstiegSig) return;
    aufstiegSig = sig;
    const text = tr("Aufstieg: Rang ", "Rise: rank ") + R + (an ? ", " + rangName(R) : "") + (n ? ", " + n + tr(" bereit", " ready") : "");
    for (const k of aufstiegKnoepfe) if (k) { k.hidden = !an; k.classList.toggle("bereit", n > 0); k.setAttribute("aria-label", text); k.title = text; }
    if (!an) return;
    aufstiegKnoepfe[0]?.replaceChildren(el("span", {}, tr("⬆ Rang ", "⬆ Rank ") + R + " · " + rangName(R)), n ? el("b", {}, n + tr(" bereit", " ready")) : "");
    aufstiegKnoepfe[1]?.replaceChildren("⬆ " + R, n ? el("b", {}, String(n)) : "");
  }
  // „Erz gibt es in: Moorsenke (deins), Steinfeld“ (Frage Sebastian 25.12.2026: wo bekomme ich Kupfer, Zinn und Eisen?)
  function ortText(bedingung) {
    const l = woGibtEs(bedingung, zustand, karte); if (!l) return "";
    const was = bedingung.merkmal === "hafen" ? tr("Häfen", "Harbours") : bedingung.art === "lager" ? rn(bedingung.ware) : tr("Erz", "Ore");
    return l.length ? " " + was + (bedingung.merkmal === "hafen" ? tr(" gibt es in: ", " are in: ") : tr(" gibt es in: ", " is found in: ")) + l.map((x) => gname(karte.gebiete.find((g) => g.id === x.id)) + (x.eigen ? tr(" (deins)", " (yours)") : "")).join(", ") + "." : "";
  }
  function aufstiegOeffnen(wahl) {
    const vorTempo = tempoFaktor, weiter = () => { if (vorTempo > 0 && tempoFaktor === 0) setzeTempo(vorTempo); }; let feier = 0; setzeTempo(0);   // feier: eben erreichter Rang
    aufstiegTakt(zustand, karte);
    zeigeAufstieg({ z: zustand, karte, ware: rn, ort: ortText, wahl: typeof wahl === "string" ? wahl : null,
      onFrei: (id, neuerRang) => { if (neuerRang) { feier = neuerRang; spurEintrag("ereignis", "Rang " + neuerRang + " erreicht"); } else ui("ziel"); bauSig = ""; nachAktion(); aufstiegAnzeige(); meisterAnzeige(); },
      onMerk: () => { speichere(); meisterAnzeige(); },
      onZu: () => { aufstiegAnzeige(); if (feier) zeigeRangfeier({ rang: feier, bild: aufstiegBild, onEnde: weiter }); else weiter(); } });   // während der Feier steht das Spiel
  }
  for (const k of aufstiegKnoepfe) if (k) k.onclick = () => aufstiegOeffnen();
  aufstiegAnzeige();
  // ----- Karte meistern (Wunsch Sebastian 25.12.2026): Zielliste im Freien Spiel; geschafft zählt sie im Kriegsrat mit -----
  let meisterRest = 0, meisterSig = "", meisterZu = kleinesGeraet.matches, meisterUhr = 0, meisterStand = -1;
  // Die Zielliste klappt von selbst wieder zu (Wunsch Sebastian 26.12.2026): zu Beginn und nach jedem Aufklappen; erreicht man ein Ziel, geht sie am großen Bildschirm kurz auf
  const MEISTER_OFFEN_MS = 12000;
  function meisterZuklappen() { clearTimeout(meisterUhr); if (!meisterZu) meisterUhr = setTimeout(() => { meisterZu = true; meisterSig = ""; meisterAnzeige(); }, MEISTER_OFFEN_MS); }
  const meisterBox = document.getElementById("frei-ziele"), meisterChip = document.getElementById("b-frei-ziele");
  function meisterSchritt(sek) {
    if ((meisterRest += sek) < 1) return;
    meisterRest = 0;
    const r = meistern(zustand, karte, kamp);
    if (r.neu) { speichereKampagne(kamp); speichere(); allesHochladen(); ui("ziel"); meisterFenster(r.anzahl); }
    meisterAnzeige();
  }
  // Leichtestes Gebiet, das an dein Land grenzt: das nächste Ziel auf dem Weg
  function naechstesGebiet() {
    const folge = gebietsPlan(roh, freiWahl).folge, rang = (g) => { const i = folge.indexOf(g.id); return i < 0 ? 99 : i; };
    return karte.gebiete.filter((g) => zustand.besitz[g.id] === "neutral" && grenztAnEigenes(karte, zustand, g.id)).sort((a, b) => rang(a) - rang(b))[0] || null;
  }
  // Freies Spiel „1 gegen 1“: wie es um den Gegner steht, oben in der Zielliste (auch zugeklappt; am Handy über 🏆). Ändert nur seinen Text, damit die Liste nicht dauernd neu entsteht
  const feindStand = el("b"), feindAngriff = el("span"), feindBox = el("div", { class: "fz-gegner" }, feindStand, feindAngriff);
  function feindAnzeige() {
    const f = freiWahl ? gegnerZeilen(gegnerInfo(karte, zustand), gebName) : null; if (!f) return false;
    if (feindStand.textContent !== "⚔️ " + f.stand) feindStand.textContent = "⚔️ " + f.stand;
    if (feindAngriff.textContent !== f.angriff) feindAngriff.textContent = f.angriff;
    feindBox.classList.toggle("warnt", f.greiftAn); return true;
  }
  function meisterAnzeige() {
    if (!meisterBox) return;
    const an = !!freiWahl;
    if (!an) { meisterBox.hidden = true; if (meisterChip) meisterChip.hidden = true; return; }
    const ziele = meisterZiele(zustand, karte), k = meisterKurz(zustand, karte), g = naechstesGebiet(), fertig = !!zustand.frei?.gemeistert, feindDa = feindAnzeige();
    const zwischen = zwischenziele(zustand, karte), fn = (id) => tx(aufstiegFeld(id), "name");   // im Baum gesetzte Ziele
    if (meisterStand >= 0 && k.erfuellt > meisterStand && meisterZu && !kleinesGeraet.matches && !fertig) { meisterZu = false; meisterZuklappen(); }
    meisterStand = k.erfuellt;
    const sig = JSON.stringify([meisterZu, ziele.map((x) => [x.ist, x.soll]), g?.id, fertig, zwischen, feindDa]);
    if (sig === meisterSig) return;
    meisterSig = sig; meisterBox.hidden = false; meisterBox.classList.toggle("zu", meisterZu);
    const kopf = fertig ? tr("🏆 Karte gemeistert", "🏆 Map mastered") : tr("🏆 Karte meistern ", "🏆 Master the map ") + k.erfuellt + "/" + k.gesamt;
    meisterBox.setAttribute("aria-expanded", String(!meisterZu));
    if (meisterChip) { meisterChip.hidden = false; meisterChip.textContent = "🏆 " + (fertig ? "✓" : k.erfuellt + "/" + k.gesamt); meisterChip.classList.toggle("auf", !meisterZu); meisterChip.setAttribute("aria-expanded", String(!meisterZu)); meisterChip.setAttribute("aria-label", kopf); }
    meisterBox.replaceChildren(el("div", { class: "zk" }, el("span", {}, kopf), el("span", { class: "zp" }, meisterZu ? "▾" : "▴")), ...(feindDa ? [feindBox] : []),
      ...(meisterZu ? [] : [el("ul", {}, ziele.map((x) => el("li", { class: x.erfuellt ? "ok" : null }, (x.erfuellt ? "✓ " : "• ") + x.text, x.erfuellt || x.id === "gegner" ? null : el("div", { class: "zfl" }, el("div", { class: "zf" }, el("span", { class: "zfz" }, x.ist + " / " + x.soll), el("span", { class: "zfb" }, el("i", { style: "width:" + Math.round((100 * x.ist) / x.soll) + "%" }))))))),
        zwischen.length ? el("div", { class: "fz-zwischen" }, el("div", { class: "fz-titel" }, tr("🎯 Zwischenziele", "🎯 Interim goals")), zwischen.map((x) => el("div", { class: "fz-ziel" + (x.bereit ? " bereit" : ""), "data-feld": x.id },
          el("b", {}, fn(x.id)), el("span", { class: "dim" }, x.offen > 1 ? tr(" · noch " + x.offen + " Felder", " · " + x.offen + " fields left") : ""),
          el("div", {}, x.bereit ? tr("Jetzt freischalten: ", "Unlock now: ") + fn(x.schritt) : (x.schritt !== x.id ? tr("Als Nächstes ", "Next ") + fn(x.schritt) + ": " : "") + aufstiegZielText(aufstiegFeld(x.schritt).bedingung, rn, zustand) + (x.soll > 1 ? " (" + x.ist + "/" + x.soll + ")" : ""))))) : null,
        g ? el("div", { class: "fz-naechstes" }, tr("Nächstes Gebiet: ", "Next territory: "), el("b", {}, gname(g))) : null].filter(Boolean)));
  }
  const meisterUmschalten = (e) => {
    const g = !meisterZu && e?.target?.closest?.(".fz-naechstes") ? naechstesGebiet() : null;   // Tipp auf „Nächstes Gebiet“ führt hin
    const zf = !meisterZu && e?.target?.closest?.(".fz-ziel"); if (zf) { aufstiegOeffnen(zf.dataset.feld); return; }   // Zwischenziel: Baum öffnen
    if (g) { ansicht.waehle({ typ: "gebiet", id: g.id }); ansicht.hinzoomen(g.id); if (!kleinesGeraet.matches) return; }
    meisterZu = !meisterZu; meisterSig = ""; meisterAnzeige(); meisterZuklappen();
  };
  if (meisterBox) meisterBox.onclick = meisterUmschalten;
  if (meisterChip) meisterChip.onclick = () => meisterUmschalten();
  if (freiWahl) meisterZuklappen();
  function meisterFenster(anzahl) {
    const vorTempo = tempoFaktor; setzeTempo(0);
    const zu = () => { document.removeEventListener("keydown", taste, true); box.remove(); if (vorTempo > 0 && tempoFaktor === 0) setzeTempo(vorTempo); };
    const taste = (e) => { if (e.key === "Escape") { e.stopPropagation(); zu(); } };
    const box = el("div", { id: "meister-fenster", class: "k-overlay sieg", role: "dialog", "aria-modal": "true", "aria-label": tr("Karte gemeistert", "Map mastered") },
      el("div", { class: "k-fenster", style: "text-align:center" }, el("div", { style: "font-size:52px;line-height:1.1" }, "🏆"), el("h2", { style: "margin:6px 0;font:800 30px/1.1 'Grenze Gotisch',Georgia,serif;color:var(--gold)" }, gname(karte) + tr(" gemeistert!", " mastered!")),
        el("p", { style: "margin:0 0 14px;font-weight:700" }, tr("Das ganze Land gehört dir. Diese Karte hast du jetzt ", "The whole land is yours. You have now mastered this map ") + anzahl + tr("× gemeistert. Du kannst hier in Ruhe weiterbauen. Beginnst du auf dieser Karte ein neues Dorf, haben die Gebiete neue Bedingungen.", "×. You can keep building here in peace. If you start a new village on this map, the territories will have new conditions.")),
        el("button", { class: "k-knopf", type: "button", onclick: zu }, tr("Weiterbauen", "Keep building"))));
    document.body.append(box); document.addEventListener("keydown", taste, true); box.querySelector("button").focus();
  }
  meisterAnzeige();
  // Hinweis bei gesperrter Ausbaustufe: welches Feld im Baum sie freischaltet
  function aufstiegHinweis(typ, stufe) {
    const f = zustand.aufstieg ? aufstiegFehlt(typ, stufe) : null;
    return f ? el("button", { type: "button", class: "knopf", onclick: () => aufstiegOeffnen(f.id) }, tr("⬆ Freischalten: ", "⬆ Unlock: ") + tx(f, "name")) : null;
  }
  // ----- Boss-Leiste (Wunsch 17.12.2026): sobald deine Truppen in der Nähe eines Bosses sind – Name, große Lebensleiste,
  // Marken an den Phasen (75 / 50 / 25 %), Eispanzer und Wut sichtbar -----
  const bossBox = document.getElementById("boss");
  const endgegner = endgegnerEinrichten({ E, karte, ansicht });
  function bossAnzeige() {
    const a = zustand.armee, meine = A.spielerEinheiten(zustand);
    const boss = a && a.einheiten.find((u) => u.lp > 0 && E.einheiten[u.typ]?.boss && meine.some((v) => Math.hypot(v.x - u.x, v.y - u.y) < 10));
    if (!boss) { if (!bossBox.hidden) { bossBox.hidden = true; bossBox.dataset.sig = ""; } return; }
    const d = E.einheiten[boss.typ], anteil = Math.max(0, Math.min(1, boss.lp / d.lp)), panzer = !!(boss.eispanzer && boss.eispanzer.bis > a.zeit);
    const wut = anteil < (d.boss.eispanzer?.ab ?? 0.5), lp = Math.ceil(boss.lp);
    const sig = boss.id + "|" + lp + "|" + panzer + "|" + wut;
    if (bossBox.dataset.sig === sig) return;
    bossBox.dataset.sig = sig; bossBox.hidden = false;
    bossBox.classList.toggle("panzer", panzer); bossBox.classList.toggle("wut", wut);
    const marken = [...new Set([...(d.boss.beschwoerung?.bei || []), ...(d.boss.eispanzer ? [d.boss.eispanzer.ab] : [])])];
    bossBox.replaceChildren(
      el("div", { class: "boss-kopf" }, el("b", {}, tx(d, "name")), el("span", {}, lp + " / " + d.lp)),
      el("div", { class: "boss-balken" }, el("i", { style: "width:" + (anteil * 100).toFixed(1) + "%" }), ...marken.map((m) => el("span", { class: "marke" + (anteil < m ? " vorbei" : ""), style: "left:" + m * 100 + "%" }))),
      el("small", {}, panzer ? tr("❄️ Eispanzer – kaum zu verwunden", "❄️ Ice armor – nearly invulnerable") : wut ? tr("🔥 Wut – der Frost tobt in ihm", "🔥 Fury – the Frost rages within him") : tr("Jeder dritte Schlag trifft alle um ihn herum", "Every third blow hits everyone around him")));
  }

  const armeeBox = document.getElementById("armee"), armeeKnopf = document.getElementById("b-armee");
  const armeeText = document.getElementById("armee-text"), armeeJarl = document.getElementById("armee-jarl");
  const leisteBefehl = document.getElementById("befehlsleiste"), befehlJarl = document.getElementById("befehl-jarl");
  let modus = null;      // null | { alle: true } | { ids: [..] }
  const meineIds = () => A.spielerEinheiten(zustand).map((u) => u.id);
  const modusIds = () => (modus.alle ? meineIds() : modus.ids.filter((id) => zustand.armee.einheiten.some((u) => u.id === id)));
  function armeeAnzeige() {
    const n = A.spielerEinheiten(zustand).length, rk = zustand.armee?.jarlRueckkehr || 0;
    const hatJarl = A.spielerEinheiten(zustand).some((u) => u.typ === "jarl");
    // Ausrüstung aus der Schmiede je Truppenart, kurz: „· 🪓🟫 🏹🟫“
    const aus = W.ausruestungObjekt(zustand), kurz = W.AUSRUESTUNG_TYPEN.filter((t) => aus[t] > 0).map((t) => einheitIcon(t) + ausruestungName(aus[t]).split(" ")[0]).join(" ");
    const txt = tr("⚔️ Armee (", "⚔️ Army (") + n + ")" + (kurz ? " · " + kurz : "");
    if (armeeText.dataset.text !== txt) { armeeText.dataset.text = txt; armeeText.textContent = txt; symboleErsetzen(armeeText); }
    const jt = !hatJarl && rk > 0 ? tr("Jarl kehrt in " + Math.ceil(rk) + " s zurück", "Jarl returns in " + Math.ceil(rk) + " s") : "";
    for (const e of [armeeJarl, befehlJarl]) { e.hidden = !jt; if (e.textContent !== jt) e.textContent = jt; }
    armeeKnopf.hidden = !!modus; leisteBefehl.hidden = !modus;
    truppenAnzeige();
  }
  // ----- Truppenleiste (Wunsch 14.12.2026): jeder Soldat mit Lebensbalken, getroffen/im Kampf markiert, Jarl zuerst -----
  const truppenBox = document.getElementById("truppen"), tempoBox = document.querySelector(".tempo");
  const truppenChips = new Map();   // id → { el, lp, sig }
  const lpFarbe = (a) => (a > 0.6 ? "#6fcf5a" : a > 0.3 ? "#e6bc52" : "#e0573c");
  function truppenAnzeige() {
    const liste = A.truppenUebersicht(zustand, E);
    truppenBox.hidden = !liste.length;
    if (!liste.length) return;
    const gewaehlt = modus ? new Set(modusIds()) : new Set();
    const els = liste.map((e) => {
      let c = truppenChips.get(e.id);
      if (!c) {
        const lp = el("i"), rk = el("span", { class: "rk" }), aus = el("span", { class: "aus", hidden: true });
        const knopf = el("button", { type: "button", class: "tr", onclick: () => truppeAntippen(e.id) }, el("span", { class: "ti" }, einheitIcon(e.typ)), el("span", { class: "lp" }, lp), rk, aus);
        symboleErsetzen(knopf);
        c = { el: knopf, lp, rk, aus, ausSt: 0, sig: "" }; truppenChips.set(e.id, c);
      }
      const name = tx(E.einheiten[e.typ], "name") || e.typ;
      const sig = [e.typ, Math.round(e.anteil * 100), e.getroffen, e.kampf, e.tot, e.rueckkehr, gewaehlt.has(e.id), e.ausruestung].join("|");
      if (c.sig !== sig) {
        c.sig = sig;
        c.el.className = "tr" + (e.typ === "jarl" ? " jarl" : "") + (e.tot ? " tot" : "") + (e.kampf ? " kampf" : "") + (e.getroffen ? " getroffen" : "") + (gewaehlt.has(e.id) ? " gewaehlt" : "");
        c.lp.style.width = Math.round(e.anteil * 100) + "%"; c.lp.style.background = lpFarbe(e.anteil);
        c.rk.textContent = e.tot ? e.rueckkehr + " s" : "";
        // Ausrüstung aus der Schmiede: kleines Bronze-/Eisen-Abzeichen links oben (dasselbe Symbol wie in der Rohstoffleiste)
        if (c.ausSt !== e.ausruestung) {
          c.ausSt = e.ausruestung; const w = E.ausruestung?.stufen?.[e.ausruestung];
          c.aus.textContent = w ? res(w.name.toLowerCase()).icon : ""; c.aus.hidden = !w; if (w) symboleErsetzen(c.aus);
        }
        const ausW = E.ausruestung?.stufen?.[e.ausruestung];
        c.el.title = name + (ausW ? " (" + tx(ausW, "name") + ")" : "") + (e.tot ? tr(" – kehrt in " + e.rueckkehr + " s zurück", " – returns in " + e.rueckkehr + " s") : " – " + Math.ceil(e.lp) + "/" + e.max + tr(" LP", " HP") + (e.getroffen ? tr(" – wird angegriffen", " – under attack") : e.kampf ? tr(" – im Kampf", " – in combat") : ""));
        c.el.setAttribute("aria-label", c.el.title);
      }
      return c.el;
    });
    for (const id of [...truppenChips.keys()]) if (!liste.some((e) => e.id === id)) truppenChips.delete(id);
    if (els.length !== truppenBox.children.length || els.some((x, i) => truppenBox.children[i] !== x)) truppenBox.replaceChildren(...els);
    truppenLage();
  }
  // Lage: rechts neben dem Tempo-Block (bis vor die Zoom-Knöpfe); ist dort zu wenig Platz (Handy), über der Armee-Zeile
  function truppenLage() {
    const t = tempoBox.getBoundingClientRect(), a = armeeBox.getBoundingClientRect(), vw = window.innerWidth;
    const rechtsFrei = 74 + 10, links = Math.round(t.right + 8), breit = vw - rechtsFrei - links;
    // so breit wie nötig, höchstens bis vor die Zoom-Knöpfe (darüber hinaus waagrecht wischen)
    const stil = breit >= 150
      ? { left: links + "px", bottom: Math.round(window.innerHeight - t.bottom) + "px", maxWidth: breit + "px" }
      : { left: Math.round(a.left) + "px", bottom: Math.round(window.innerHeight - a.top + 6) + "px", maxWidth: Math.round(vw - rechtsFrei - a.left) + "px" };
    for (const [k, v] of Object.entries(stil)) if (truppenBox.style[k] !== v) truppenBox.style[k] = v;
  }
  window.addEventListener("resize", () => truppenLage());
  // Antippen: diesen Soldaten wählen (Befehle wie beim Tipp auf der Karte) und die Kamera zu ihm fahren
  function truppeAntippen(id) {
    const u = A.spielerEinheiten(zustand).find((q) => q.id === id);
    if (!u) return;
    startBefehlsmodus({ ids: [id] });
    ansicht.zoomZuEinheit?.(u.x, u.y);
  }
  function endeBefehlsmodus() {
    modus = null;
    ansicht.setzeBefehlsmodus?.(null);
    ansicht.setzeAuswahl?.(new Set());
    armeeAnzeige();
  }
  function befehlsTipp(t) {
    if (!modus) return;
    const ids = modusIds();
    ansicht.setzeAuswahl?.(new Set(ids));
    if (!ids.length) { toast(tr("Keine Einheiten verfügbar", "No units available"), true); return; }
    const g = t.gebiet && typeof t.gebiet === "object" ? t.gebiet : karte.gebiete.find((x) => x.id === t.gebiet);
    let ziel, marker = "gehen", mx = t.x, my = t.y;
    if (t.einheit && t.einheit.seite === "gegner") { ziel = { art: "angriff", id: t.einheit.id }; marker = "angriff"; mx = t.einheit.x; my = t.einheit.y; }
    else if (g && zustand.besitz[g.id] !== "spieler" && A.verteidiger(zustand, g.id).length) {
      ziel = { art: "gebiet", gid: g.id }; marker = "angriff"; mx = g.mitte.x + 0.5; my = g.mitte.y + 0.5;
    } else ziel = { art: "gehen", x: t.x, y: t.y };
    marschMitFrage(ids, ziel, marker, mx, my, g, t.einheit);
  }
  // Marschbefehl mit Rückfrage – der EINE Weg, über den jeder Befehl des Spielers läuft (Karte antippen, Gegner antippen,
  // „Armee hinschicken“ im Info-Fenster): Kein Weg über dein Land? Erst fragen (Wunsch 14.12.2026): durchziehen, zuerst das
  // Gebiet angreifen oder abbrechen. Mehrere Wege (Wunsch 16.12.2026): je Weg ein Knopf „Über …“ – die Truppen bleiben dann auf
  // diesem Weg (Korridor). fertig(): wird nur aufgerufen, wenn der Befehl wirklich erteilt wurde.
  function marschMitFrage(ids, ziel, marker, mx, my, g, gegner, fertig) {
    const los = (zz, mk, x, y) => {
      if (!A.befehl(karte, zustand, E, themen, ids, zz)) return;
      try {
        const ortName = karte.gebiete[karte.gebietVon[Math.floor(y) * karte.breite + Math.floor(x)]]?.name;
        spurEintrag("aktion", "Armee (" + ids.length + ") → " + (zz.art === "angriff" ? "Gegner " + (E.einheiten[gegner?.typ]?.name || "") + (ortName ? " in " + ortName : "") + " (angreifen)"
          : zz.art === "gebiet" ? (g?.name || ortName || "Gebiet") + " (angreifen)" : (ortName || "Karte") + " (hinlaufen)") + (zz.ueber ? ", Weg über " + zz.ueber : ""));
      } catch (_) { /* nie stören */ }
      ansicht.befehlsmarker?.(x, y, mk);
      fertig?.();
    };
    const wege = A.wegeDurchFremdes(karte, themen, zustand, ids, ziel);
    if (!wege.length) { los(ziel, marker, mx, my); return; }
    const zielName = gname(g || karte.gebiete[karte.gebietVon[Math.floor(my) * karte.breite + Math.floor(mx)]]) || tr("zum Ziel", "the target");
    const mitWeg = (w) => {
      if (!w.ueber) { los(ziel, marker, mx, my); return; }
      const an = ziel.art === "gebiet" && w.ankunft ? w.ankunft : null;
      los({ ...ziel, ueber: w.ueber, ...(an ? { ankunft: an } : {}) }, marker, an ? an.x : mx, an ? an.y : my);
    };
    frageDurchzug(wege, zielName, mitWeg, (v) => {
      const gv = karte.gebiete.find((x) => x.id === v.gid);
      los({ art: "gebiet", gid: v.gid }, "angriff", gv.mitte.x + 0.5, gv.mitte.y + 0.5);
    });
  }
  // Rückfrage-Fenster: der Weg führt durch fremde Gebiete
  function frageDurchzug(wege, zielName, durchziehen, angreifen) {
    document.getElementById("durchzug")?.remove();
    const durch = wege[0].durch, mehrere = wege.length > 1;
    const kampf = durch.filter((v) => v.verteidiger > 0), zuerst = wege.every((w) => w.verteidiger > 0) ? kampf[0] : null;
    const vName = (v) => (v.gid && karte.gebiete.some((x) => x.id === v.gid) ? gebName(v.gid) : v.name);
    const vBesitz = (v) => (v.raben ? tr("Rabenclan", "Raven Clan") : v.besitz === "neutral" ? tr("neutral", "neutral") : v.besitz === "gesperrt" ? tr("gesperrt", "sealed") : v.besitz === "gegner" ? tr("gegner", "hostile") : v.besitz === "spieler" ? tr("dein", "yours") : v.besitz);
    const vWacht = (v) => (v.verteidiger ? tr(", " + v.verteidiger + " Verteidiger", ", " + v.verteidiger + (v.verteidiger === 1 ? " defender" : " defenders")) : tr(", frei", ", undefended"));
    const zeile = (v) => el("li", {}, el("b", {}, vName(v)), " – " + vBesitz(v) + vWacht(v));
    const zu = () => box.remove();
    const knopf = (text, sek, fn) => el("button", { type: "button", class: "k-knopf" + (sek ? " sek" : ""), onclick: () => { zu(); fn?.(); } }, text);
    const box = el("div", { id: "durchzug", class: "k-overlay", onclick: (e) => { if (e.target === box) zu(); } },
      el("div", { class: "k-fenster durchzug", role: "dialog", "aria-label": tr("Weg durch fremdes Land", "Route through foreign land") },
        el("h2", {}, tr("🧭 Kein Weg über dein Land", "🧭 No route over your land")),
        ...(mehrere ? [
          el("p", {}, tr("Nach " + zielName + " gibt es " + wege.length + " Wege durch fremdes Land. Über welches Gebiet sollen deine Truppen ziehen?", "There are " + wege.length + " routes to " + zielName + " through foreign land. Which territory should your troops pass through?")),
          el("div", { class: "durchzug-wege" }, ...wege.map((w, i) => el("button", { type: "button", class: "k-knopf durchzug-weg" + (i ? " sek" : ""), onclick: () => { zu(); durchziehen(w); } },
            el("span", { class: "dw-titel" }, (w.verteidiger ? "⚔️ " : "🚶 ") + tr("Über ", "Via ") + w.durch.map(vName).join(" → ")),
            el("span", { class: "dw-info" }, w.durch.map((v) => vName(v) + ": " + vBesitz(v) + vWacht(v)).join(" · "))))),
          el("p", { class: "dim" }, tr("Unterwegs wird gekämpft, wo Verteidiger stehen. Deine Truppen bleiben auf dem gewählten Weg.", "Fighting breaks out along the way wherever defenders stand. Your troops stay on the chosen route.")),
        ] : [
          el("p", {}, tr("Der Weg nach " + zielName + " führt durch:", "The route to " + zielName + " leads through:")),
          el("ul", { class: "durchzug-liste" }, ...durch.map(zeile)),
          el("p", { class: "dim" }, kampf.length ? tr("Unterwegs wird gekämpft, wo Verteidiger stehen. Sollen deine Truppen durchziehen?", "Fighting breaks out along the way wherever defenders stand. Should your troops march through?") : tr("Sollen deine Truppen durch fremdes Land ziehen?", "Should your troops march through foreign land?")),
        ]),
        el("div", { class: "k-knoepfe" },
          mehrere ? null : knopf(kampf.length ? tr("⚔️ Durchziehen", "⚔️ March through") : tr("🚶 Durchziehen", "🚶 March through"), false, () => durchziehen(wege[0])),
          zuerst ? knopf(tr("🎯 Zuerst " + vName(zuerst) + " angreifen", "🎯 Attack " + vName(zuerst) + " first"), true, () => angreifen(zuerst)) : null,
          knopf(tr("Abbrechen", "Cancel"), true, null))));
    document.body.appendChild(symboleErsetzen(box));
  }
  function startBefehlsmodus(m) {
    if (!A.spielerEinheiten(zustand).length) { toast(tr("Keine Einheiten verfügbar", "No units available"), true); return; }
    modus = m;
    if (document.body.classList.contains("info-offen")) ansicht.waehle(null);
    ansicht.setzeAuswahl?.(new Set(modusIds()));
    ansicht.setzeBefehlsmodus?.(befehlsTipp);
    armeeAnzeige();
  }
  armeeKnopf.onclick = () => startBefehlsmodus({ alle: true });
  document.getElementById("b-fertig").onclick = endeBefehlsmodus;
  // Tipp auf eine EIGENE Einheit (außerhalb des Befehlsmodus): nur diese wählen und Befehlsmodus für sie starten.
  // Die Ansicht hat dafür keinen eigenen Haken, deshalb wird ihr Tipp-Ablauf hier davorgeschaltet.
  if (typeof ansicht._tippe === "function") {
    const ursprung = ansicht._tippe.bind(ansicht);
    ansicht._tippe = (sx, sy) => {
      if (!modus && ansicht.einheitBei) {
        const r = ansicht.cv.getBoundingClientRect(), u = ansicht.einheitBei(r.left + sx, r.top + sy);
        if (u && u.seite === "spieler" && u.rolle !== "landwehr") { startBefehlsmodus({ ids: [u.id] }); return; }
      }
      ursprung(sx, sy);
    };
  }
  function armeeNeu() {
    A.armeeAnlegen(karte, zustand, E, themen);
    KI.kiAnlegen(karte, zustand, D, E, themen, def);
    gegnerAnlegen(karte, zustand, D);
    ansicht.setzeArmee?.(zustand.armee, E);
    endeBefehlsmodus();
  }

  // ---------- Tempo ----------
  const tempoKnoepfe = [...document.querySelectorAll("#tempo button")];
  function setzeTempo(n) {
    if (n !== tempoFaktor) spurEintrag("aktion", n === 0 ? "Pause" : "Tempo " + n + "×");
    tempoFaktor = n;
    if (n > 0) letztesTempo = n;
    for (const b of tempoKnoepfe) b.classList.toggle("an", Number(b.dataset.t) === n);
    document.body.dataset.tempo = String(n);
    bewLetzt = performance.now();
    ansicht.setzeLaeuft(n > 0);   // Pause: einmal zeichnen, Figuren stehen lassen
  }
  for (const b of tempoKnoepfe) b.onclick = () => setzeTempo(Number(b.dataset.t));
  setzeTempo(efModus ? EF.TEMPO : 1);   // Einführung: doppelte Geschwindigkeit, damit Bauen und Ausbilden nicht dauern
  window.addEventListener("keydown", (e) => {
    if (e.code !== "Space" || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "")) return;
    e.preventDefault();
    if (e.repeat) return;
    setzeTempo(tempoFaktor > 0 ? 0 : letztesTempo);
  });
  window.addEventListener("keyup", (e) => { if (e.code === "Space") e.preventDefault(); });

  // ---------- Neustart ----------
  const neuKnopf = document.getElementById("b-neu");
  let neuT = 0;
  function neustart() {
    // Karte inzwischen gemeistert: das nächste Dorf hat neue Anforderungen, dafür wird die Karte neu vorbereitet
    if (freiWahl && anzahlGemeistert(kamp, karte.id) !== (freiWahl.runde || 0)) { setzeTempo(0); efBeendet = true; speicher.loesche(SPEICHER); allesHochladen(); merkeAdresse(); neuLaden(); return; }
    zustand = neuerStand();
    freiAnlegen();
    armeeNeu?.();
    endgegner.zuruecksetzen();
    if (mission) { MI.missionAnlegen(karte, zustand, K, mission.id, kamp); zieleSig = ""; zieleN = -1; efVorbereiten(); }
    speicher.loesche(SPEICHER);
    ansicht.waehle(null);
    ansicht.setzeZustand(zustand);
    neueBew();
    ansicht.startansicht(true);
    merkeAlles(); resSig = ""; bauSig = ""; warnSig = "";
    speichere();
    aktualisiere(true);
    toast(tr("Mission neu gestartet", "Mission restarted"));
    if (efModus) { ef?.vonVorn(); setzeTempo(EF.TEMPO); } else if (mission) einsatzZeigen();
  }
  // Film-Szenen der Mission: Lagekarten bekommen die echten Gebiete (Lage wie im Spiel: Norden = oben);
  // fehlt eine Ziel-Karte, wird sie aus den Missionszielen angehängt
  function filmSzenen() {
    const zielNr = (gid) => { const i = mission.ziele.findIndex((z) => z.gebiet === gid || (z.typ && (karte.gebiete.find((g) => g.id === gid)?.eroberung?.gegner || []).includes(z.typ))); return i >= 0 ? i + 1 : 0; };
    const ICON = { wald: "🌲", weide: "🐄", steinbruch: "🪨", erzberg: "⛏️", kueste: "🐟", hain: "🌳", moor: "🌾", frost: "❄️", glut: "🔥" };
    const gebiete = karte.gebiete.map((g) => {
      const x = g.mitte.x, y = g.mitte.y, b = zustand.besitz[g.id], e = g.eroberung;
      const istRaben = b === "gegner" || (e?.gegner || []).some((t) => t.startsWith("gegner_"));
      const typ = b === "spieler" ? "start" : istRaben ? "raben" : b === "gesperrt" ? "gesperrt" : e && (e.art === "waechter" || e.art === "angriff") ? "waechter" : "neutral";
      const icon = typ === "start" ? "🏠" : typ === "raben" ? "🚩" : typ === "waechter" ? ((e.gegner || []).includes("fjordbestie") ? "🐉" : (e.gegner || []).includes("hoehlenwicht") ? "👹" : "❄️") : typ === "gesperrt" ? "🔒" : ICON[g.thema] || "•";
      return { id: g.id, name: gname(g), sx: x - y, sy: (x + y) / 2, typ, icon, ziel: zielNr(g.id), nachbarn: g.nachbarn };
    });
    const szenen = mission.film.map((sz) => ({ ...sz, text: tx(sz, "text"), ...(sz.motiv === "karte" ? { karte: { gebiete } } : {}) }));
    const zs = zieleSzene(mission);   // gleiche Regel wie das Erzähler-Werkzeug (dann wird sie auch vorgelesen)
    if (zs) szenen.push({ ...zs, karte: { gebiete } });
    return szenen;
  }
  // ---------- Filmszene im Spiel (seit v0.7.160 für alle an; Szenen gibt es für Akt 1 und 2, Mission 1 bis 10) ----------
  // Anfang nach der Einsatzbesprechung, Ende vor dem Siegfenster; jederzeit überspringbar.
  // Abschalten: Adresse ?filmszene=0 oder im Browser localStorage „skaldenfeld-filmszene“ = 0.
  // ?filmszene=anfang / ?filmszene=ende spielt die Szene sofort ab (zum Ansehen). Drehbuch: src/daten/filmszenen.json, Abspieler: filmszene.js.
  let filmszeneModus = ((q.get("filmszene") || "").replace(/[^a-z0-9]/g, "")) || "";
  if (!filmszeneModus) { try { const g = localStorage.getItem("skaldenfeld-filmszene"); if (g === "0" || g === "1") filmszeneModus = g; } catch (_) { /* privater Modus */ } }
  if (!filmszeneModus) filmszeneModus = "1";   // Standard: an
  if (filmszeneModus === "0") filmszeneModus = "";
  let filmszeneDaten = null, endeSzeneGezeigt = false;
  // Das Frostherz bricht aus dem Siegel (M5): Zwischenszene „mitte“ (das Spiel steht so lange), sonst Meldung und Kameraschwenk.
  let bestieSzeneGezeigt = false;
  async function bestieErwacht(e) {
    if (bestieSzeneGezeigt) return;
    bestieSzeneGezeigt = true;
    zieleZuklappen();
    const vorTempo = tempoFaktor;
    if (filmszeneModus && !zuschauLauf) setzeTempo(0);   // sofort anhalten (das Drehbuch wird evtl. erst geladen)
    if (await filmszeneSpielen("mitte")) { bestieZeigen(); if (tempoFaktor === 0 && vorTempo > 0 && !zustand.mission?.ende) setzeTempo(vorTempo); return; }
    if (tempoFaktor === 0 && vorTempo > 0 && !zustand.mission?.ende) setzeTempo(vorTempo);   // Szene gescheitert: weiter wie vorher
    toast(tr("❄️ Das Frostherz bricht aus dem Siegel!", "❄️ The Frostheart bursts from the Seal!"), true, true);
    ansicht.zoomZuEinheit(e.x, e.y);
  }
  // Kamera so, dass man Bestie und eigene Truppe sieht (ist niemand in der Nähe: auf die Bestie)
  function bestieZeigen() {
    const b = zustand.armee?.einheiten?.find((u) => u.geweckt && u.lp > 0);
    if (!b) return;
    const nah = A.spielerEinheiten(zustand).filter((u) => u.lp > 0 && Math.hypot(u.x - b.x, u.y - b.y) <= 14);
    const alle = [b, ...nah], xs = alle.map((u) => u.x), ys = alle.map((u) => u.y);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
    const weite = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    ansicht.kameraSetzen(x - 1.8, y - 1.8, Math.max(1.3, Math.min(2.4, 2.6 - weite * 0.11)));   // etwas nach oben gerückt: oben liegt der Balken
  }
  async function filmszeneSpielen(welche) {
    if (!filmszeneModus || !mission || zuschauLauf || hfEintrag || efModus) return false;
    try {
      if (!filmszeneDaten) filmszeneDaten = await lade("src/daten/filmszenen.json");
      const sz = filmszeneDaten.szenen?.[mission.id]?.[welche];
      if (!sz) return false;
      setzeTempo(0);
      const jarl = () => { const u = zustand.armee?.einheiten?.find((e) => e.typ === "jarl" && e.seite === "spieler" && e.lp > 0); return u ? { x: u.x, y: u.y } : null; };
      const bestie = () => { const u = zustand.armee?.einheiten?.find((e) => e.geweckt && e.lp > 0); return u ? { x: u.x, y: u.y } : null; };
      await spieleFilmszene({ ansicht, karte, szene: sz, titel: mission.nr + ". " + tx(mission, "titel"), jarl, bestie });
      if (welche === "anfang") ansicht.startansicht(true);   // zurück zur normalen Spielansicht
      return true;
    } catch (e) { spurEintrag("fehler", "Filmszene: " + (e?.message || e)); document.body.classList.remove("filmszene-an"); document.getElementById("filmszene")?.remove(); ansicht.szeneAus?.(); return false; }
  }
  // Nur Vorschau (?filmszene=ende): so tun, als wären die Ziel-Gebiete schon erobert (Wächter weg, Jarl dort) – es wird nichts gespeichert
  function filmszeneEndeVorbereiten() {
    efBeendet = true;   // sperrt speichere(): die Vorschau verändert keinen Spielstand
    const gebiete = mission.ziele.filter((z) => (z.art === "besitzen" || z.art === "siegel") && z.gebiet).map((z) => karte.gebiete.find((g) => g.id === z.gebiet)).filter(Boolean);
    for (const g of gebiete) { zustand.besitz[g.id] = "spieler"; zustand.armee.einheiten = zustand.armee.einheiten.filter((u) => u.heim !== g.id); }
    // Ziel „besiege …“ (z. B. Frostherz in Mission 4): Gegner dieser Art samt Wachen in ihrem Gebiet sind weg (das Gebiet bleibt, wie es ist)
    for (const z of mission.ziele.filter((q) => q.art === "besiegen" && q.typ)) {
      const heim = new Set(zustand.armee.einheiten.filter((u) => u.seite === "gegner" && u.typ === z.typ).map((u) => u.heim));
      zustand.armee.einheiten = zustand.armee.einheiten.filter((u) => !(u.seite === "gegner" && (u.typ === z.typ || (u.heim && heim.has(u.heim)))));
    }
    // Ziel „baue …“ (Akt 2: Handelsposten, Köhlerei): so tun, als stünde es schon – der Handelsposten auf dem Kai des Hafens, sonst auf dem ersten freien Bauplatz
    for (const z of mission.ziele.filter((q) => q.art === "gebaeude" && q.typ)) {
      const eigene = karte.gebiete.filter((g) => zustand.besitz[g.id] === "spieler" && Array.isArray(zustand.bebaut?.[g.id]));
      const kaiG = z.typ === "handelsposten" ? eigene.find((g) => g.bauplaetze?.some((p) => p.kai)) : null;
      let platz = kaiG ? { gid: kaiG.id, nr: kaiG.bauplaetze.find((p) => p.kai).nr } : null;
      if (!platz) for (const g of eigene) { const nr = zustand.bebaut[g.id].findIndex((b) => !b); if (nr >= 0) { platz = { gid: g.id, nr }; break; } }
      if (platz && !zustand.bebaut[platz.gid][platz.nr]) zustand.bebaut[platz.gid][platz.nr] = { typ: z.typ, stufe: z.stufe || 1, arbeiter: 0, bezahlt: {}, bau: null };
    }
    const jarl = zustand.armee.einheiten.find((u) => u.typ === "jarl" && u.seite === "spieler"), ziel = gebiete[gebiete.length - 1];
    if (jarl && ziel) { jarl.x = ziel.mitte.x + 1.5; jarl.y = ziel.mitte.y + 2; }
    ansicht.setzeZustand(zustand); ansicht.setzeArmee?.(zustand.armee, E);
  }
  // Nur Vorschau (?filmszene=mitte): Siegel als offen annehmen, die Bestie erwachen lassen – es wird nichts gespeichert
  function filmszeneMitteVorbereiten() {
    const ziel = mission.ziele.find((z) => z.weckt);
    if (!ziel) return false;
    efBeendet = true;
    setzeTempo(0);
    zustand.besitz[ziel.gebiet] = "spieler";
    zustand.mission.weckt = { typ: ziel.weckt, gebiet: ziel.gebiet, versatz: ziel.weckt_versatz };
    const g = karte.gebiete.find((x) => x.id === ziel.gebiet), jarl = zustand.armee.einheiten.find((u) => u.typ === "jarl" && u.seite === "spieler");
    if (jarl && g) { jarl.x = g.mitte.x + 1.5; jarl.y = g.mitte.y + 4.5; }
    A.armeeTakt(karte, zustand, D, E, themen, 0.05);
    ansicht.setzeZustand(zustand); ansicht.setzeArmee?.(zustand.armee, E);
    return true;
  }
  // Einsatzbesprechung vor dem ersten Start einer Mission (Spiel steht so lange)
  function einsatzZeigen() {
    if (hfEintrag) { hfEinstieg(); return; }
    setzeTempo(0);
    // Reihenfolge (Sebastian 21.12.2026): gezeichneter Film → Filmszene im Spiel → Einsatzbesprechung → „Los“
    const besprechung = async () => {
      await filmszeneSpielen("anfang");
      zeigeEinsatz({ m: mission, K, D, ruhm: MI.ruhmQuellen(K, E, karte.gebiete, (g) => zustand.besitz[g.id]), onLos: () => { zustand.mission.gesehen = true; speichere(); setzeTempo(1); zieleKurzAuf(); } });
    };
    // zuerst der Film (Zwischensequenz mit Text), dann die Filmszene, dann die Einsatzbesprechung
    if (mission.film?.length && !zustand.mission.filmGesehen) {
      // Katalog der Erzählerstimme vorab laden (höchstens 1,5 s warten; fehlt er, läuft der Film still wie bisher)
      Promise.race([erzaehlerKatalog(), new Promise((ok) => setTimeout(() => ok(null), 1500))]).catch(() => null)
        .then((katalog) => spieleFilm({ szenen: filmSzenen(), titel: tx(mission, "titel"), untertitel: tx(K.heerfahrten.find((h) => h.id === mission.heerfahrt) || K.heerfahrten[0], "name") + tr(" · Mission ", " · Mission ") + mission.nr, missionId: mission.id, katalog }))
        .then(() => { zustand.mission.filmGesehen = true; speichere(); besprechung(); });
    } else besprechung();
  }
  neuKnopf.onclick = () => {
    if (performance.now() - neuT < BEST_MS) { neuT = 0; neuKnopf.classList.remove("sicher"); neuKnopf.replaceChildren("↻", el("span", { class: "lang" }, tr(" Neu", " New"))); neustart(); return; }
    neuT = performance.now(); neuKnopf.classList.add("sicher"); neuKnopf.textContent = tr("Sicher?", "Sure?");
  };

  // ---------- Freies Spiel: 💾 Speichern und Laden ----------
  if (freiWahl) {
    const k = el("button", { id: "b-staende", class: "neu", type: "button", "aria-label": tr("Speichern und Laden", "Save and load"), title: tr("Speichern und Laden", "Save and load") }, "💾", el("span", { class: "lang" }, tr(" Speichern", " Save")));
    k.onclick = () => {
      const vorTempo = tempoFaktor; setzeTempo(0);
      zeigeSpielstaende({ sp: speicher, karte: karte.id, aktuell: { stand: () => { speichere(); return W.speichern(zustand); }, name: gname(karte) },
        ladeFrage: (p) => speicherName(p) !== SPEICHER && speicher.lies(speicherName(p)) ? tr("Ersetzt dein Dorf dort. Laden?", "Replaces your village there. Load?") : tr("Jetziges Spiel verlassen?", "Leave current game?"),
        onZu: () => { if (vorTempo > 0 && tempoFaktor === 0) setzeTempo(vorTempo); },
        onLaden: (kid, nr) => {
          const l = platzLaden(speicher, kid, nr); if (!l) return;
          setzeTempo(0); efBeendet = true;   // ab hier nichts mehr vom jetzigen Spiel speichern
          speicher.setze(speicherName({ karte: l.karte, ...l.frei }), l.stand); allesHochladen();
          history.replaceState(null, "", freiAdresse({ karte: l.karte, ...l.frei })); merkeAdresse(); neuLaden();
        } });
    };
    document.getElementById("b-neu")?.before(k);
    // ❓ Regeln des Freien Spiels (Wunsch Sebastian 26.12.2026): nur auf Tipp, ein Punkt zeigt „noch nicht gelesen“
    const r = el("button", { id: "b-regeln", class: "neu" + (regelnNeu() ? " punkt" : ""), type: "button", "aria-label": tr("Regeln", "Rules"), title: tr("Regeln des Freien Spiels", "Rules of free play") }, "❓", el("span", { class: "lang" }, tr(" Regeln", " Rules")));
    r.onclick = () => {
      const vorTempo = tempoFaktor; setzeTempo(0); regelnGelesen(); r.classList.remove("punkt"); document.getElementById("b-mehr")?.classList.remove("punkt");
      zeigeRegeln({ onZu: () => { if (vorTempo > 0 && tempoFaktor === 0) setzeTempo(vorTempo); } });
    };
    k.before(r); if (regelnNeu()) document.getElementById("b-mehr")?.classList.add("punkt");
  }

  // ---------- Handy: ⋯-Menü in der Titelzeile ----------
  // Am Handy (kleinesGeraet) sind Vollbild, Ton, Bot (🤖), App (📲) und Neu (↻) aus der Titelzeile ins ⋯-Menü gewandert (CSS
  // blendet die echten Knöpfe dort aus, sie bleiben aber im Dokument). Jeder Eintrag drückt den echten Knopf – so tut er
  // genau dasselbe wie heute (Ton öffnet die Toneinstellungen, Neu fragt erst „Sicher?“, der Bot-Knopf öffnet das Bot-Menü).
  {
    const mehr = document.getElementById("b-mehr");
    let menue = null, uhr = 0;
    const knoepfe = () => [
      { k: document.querySelector(".titel .vollbild-knopf"), name: "vollbild" },
      { k: document.querySelector(".titel .ton-knopf"), name: "ton" },
      { k: document.getElementById("b-bot"), name: "bot" },
      { k: document.getElementById("b-regeln"), name: "regeln" },
      { k: document.getElementById("b-staende"), name: "staende" },
      { k: document.getElementById("b-app"), name: "app" },
      { k: neuKnopf, name: "neu" },
    ].filter((x) => x.k && !x.k.hidden);
    const beschriftung = (x) => {
      const sym = { ton: x.k.textContent.trim() || "🔊", bot: "🤖", app: "📲", neu: "↻", staende: "💾", regeln: "❓" };
      const text = { vollbild: x.k.title || tr("Vollbild", "Fullscreen"), ton: tr("Ton", "Sound"), bot: tr("Zuschau-Bot", "Spectator bot"), app: tr("App installieren", "Install app"), staende: tr("Speichern und Laden", "Save and load"), regeln: tr("Regeln", "Rules"), neu: neuKnopf.classList.contains("sicher") ? tr("Sicher? Nochmal tippen", "Sure? Tap again") : tr("Mission neu starten", "Restart mission") }[x.name];
      const ic = x.name === "vollbild" ? (x.k.querySelector("svg")?.cloneNode(true) || "⛶") : sym[x.name];
      return [el("span", { class: "me-ic" }, ic), el("span", { class: "me-tx" }, text)];
    };
    const zu = () => {
      if (!menue) return;
      menue.remove(); menue = null; clearInterval(uhr);
      mehr.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", ausserhalb, true); document.removeEventListener("keydown", taste, true);
    };
    const ausserhalb = (ev) => { if (menue && !menue.contains(ev.target) && ev.target !== mehr) zu(); };
    const taste = (ev) => { if (ev.key === "Escape") zu(); };
    const fuelle = () => {
      if (!menue) return;
      const liste = knoepfe();
      menue.replaceChildren(...liste.map((x) => el("button", { type: "button", class: "me-eintrag" + (x.name === "neu" && neuKnopf.classList.contains("sicher") ? " sicher" : ""), "data-menue": x.name,
        onclick: () => {
          x.k.click();
          if (x.name === "neu" && neuKnopf.classList.contains("sicher")) { fuelle(); return; }   // erster Tipp: Menü bleibt, Eintrag fragt „Sicher?“
          zu();
        } }, ...beschriftung(x))));
    };
    if (mehr) mehr.onclick = (ev) => {
      ev.stopPropagation();
      if (menue) { zu(); return; }
      menue = el("div", { class: "me-menue", role: "menu", "aria-label": tr("Weitere Funktionen", "More functions") });
      document.body.append(menue); fuelle();
      const r = mehr.getBoundingClientRect();
      menue.style.top = Math.round(r.bottom + 6) + "px";
      menue.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + "px";
      mehr.setAttribute("aria-expanded", "true");
      uhr = setInterval(fuelle, 400);   // „Sicher?“ springt nach 3 s von selbst zurück
      document.addEventListener("pointerdown", ausserhalb, true); document.addEventListener("keydown", taste, true);
    };
    kleinesGeraet.addEventListener?.("change", () => { if (!kleinesGeraet.matches) zu(); });
  }

  // ---------- Spielschleife + Speichern ----------
  merkeAlles();
  let letzt = performance.now();
  setInterval(() => {
    const jetzt = performance.now(), dt = Math.min(2, Math.max(0, (jetzt - letzt) / 1000));
    letzt = jetzt;
    // Baustellen kommen nur voran, an denen gerade ein Siedler baut (Menge aus der Bewohner-Simulation)
    if (tempoFaktor > 0 && dt > 0) W.takt(karte, zustand, D, dt * tempoFaktor, { bauAktiv: bew?.amBauen || new Set() });
    if (jetzt - bewLetzt > 200) bewohnerSchritt(jetzt, 0.25);   // läuft gerade kein Bild (nichts zu sehen): Bewohner trotzdem langsam weiterspielen
    if (neuT && jetzt - neuT >= BEST_MS) { neuT = 0; neuKnopf.classList.remove("sicher"); neuKnopf.replaceChildren("↻", el("span", { class: "lang" }, tr(" Neu", " New"))); }
    aktualisiere(false);
  }, 250);
  setInterval(speichere, 10000);
  // „Was ist davor passiert?“: Momentaufnahme + Spielstand für Meldungen; alle 30 s ein Lage-Eintrag in der Spur
  const lageHolen = () => {
    const v = {}; for (const [id, n] of Object.entries(zustand.lager || {})) if (n > 0) v[id] = Math.round(n);
    return { spielzeit: Math.round(zustand.zeit || 0), tempo: tempoFaktor, vorrat: v, bevoelkerung: W.bevoelkerung(zustand), armee: A.spielerEinheiten(zustand).length,
      gebiete: karte.gebiete.filter((g) => zustand.besitz[g.id] === "spieler").length };
  };
  const abbildText = () => {
    try { if (bew) zustand.anzeige = { bew: bewohnerSichern(bew), raben: bewRaben ? bewohnerSichern(bewRaben) : null }; } catch (_) { /* nur Anzeige */ }
    return W.speichern(zustand);
  };
  melderKontext({ abbild: abbildText, lage: lageHolen });
  setInterval(() => {
    try {
      const l = lageHolen(), mm = Math.floor(l.spielzeit / 60), ss = String(l.spielzeit % 60).padStart(2, "0");
      const top = Object.entries(l.vorrat).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => rn(id) + " " + n).join(", ");
      spurEintrag("lage", "Spielzeit " + mm + ":" + ss + ", Bürger " + zustand.siedler + ", Armee " + l.armee + ", Gebiete " + l.gebiete + (top ? ", " + top : "") + (l.tempo === 0 ? ", Pause" : ""));
    } catch (_) { /* nie stören */ }
  }, 30000);
  abgleichBeiRueckkehr(hfEintrag ? [] : efModus ? [] : [SPEICHER, KAMPAGNE_SPEICHER], speichere, () => setzeTempo(0));   // beim Verlassen speichern + hochladen, beim Zurückkommen abgleichen

  window.heerfahrt = {   // für Tests/Konsole
    ton: tonStatistik,
    karte, ansicht, daten: D, zustand: () => zustand,
    bewohner: () => bew,
    rabenBewohner: () => bewRaben,
    setzeZustand: (z) => { zustand = z; armeeNeu(); ansicht.setzeZustand(z); neueBew(); merkeAlles(); resSig = ""; bauSig = ""; warnSig = ""; aktualisiere(true); },
    tempo: (n) => setzeTempo(Number(n) || 0),
    vorspulen: (sek) => { W.takt(karte, zustand, D, sek); for (let r = sek; r > 1e-9; r -= 5) armeeSchritt(Math.min(5, r)); aktualisiere(true); },   // armeeSchritt rechnet die KI mit
    armee: () => zustand.armee, E,
    ki: () => zustand.ki, kiInfo: () => KI.kiInfo(karte, zustand, E), gegner: () => gegnerInfo(karte, zustand),
    befehl: (ids, ziel) => A.befehl(karte, zustand, E, themen, ids, ziel),
    ausbilden: (gid, nr, typ) => { const r = A.ausbilden(zustand, D, E, gid, nr, typ, themen); aktualisiere(true); return r; },
    schmieden: (gid, nr, stufe) => { const r = W.schmieden(zustand, D, gid, nr, stufe, themen); aktualisiere(true); return r; },
    neu: neustart,
    speichere,
    hf: hfEintrag ? { eintrag: hfEintrag, verlauf: () => hfVerlauf, probe: hfProbe } : null,   // für Tests
    einfuehrung: () => ef,   // für Tests (null, solange das Spiel nicht in der Einführung ist)
  };

  // Mitschauen als Zuschauer (?zuschauen=CODE): rechnet mit dem Tempo des Leiters weiter und übernimmt jeden neuen Schnappschuss
  if (zuschauLauf) window.heerfahrt.zuschauer = zuschauerStart({ karte, ansicht, E, zustand: () => zustand, setzeZustand: (z) => window.heerfahrt.setzeZustand(z), tempo: () => tempoFaktor, setzeTempo, vorspulen: (sek) => window.heerfahrt.vorspulen(sek) }, zuschauLauf);

  // Zuschau-Bot (nur Testkonten bzw. Testserver, nur in einer Mission): Knopf 🤖 in der Kopfleiste, Bot-Leiste, sichtbarer Zeiger
  if (efModus) { /* Einführung: kein Zuschau-Bot */ } else if (mission && !zuschauLauf && !hfEintrag) zuschauBotAn({ mission, karte, ansicht, D, E, T: themen, K, zustand: () => zustand, nachAktion, speichere, abbild: abbildText, tempo: () => tempoFaktor,
    letztesTempo: () => letztesTempo, setzeTempo, sichtfeld })
    .then((h) => { if (h) window.heerfahrt.zuschaubot = h; }).catch((e) => spurEintrag("fehler", "Zuschau-Bot: " + (e?.message || e)));

  // Test-/Teilen-Hilfe: heerfahrt.html#wahl=espenwald[,nah] wählt ein Gebiet (und zoomt hin)
  const m = /wahl=([a-z_]+)(,nah)?/.exec(location.hash);
  if (m && karte.gebiete.some((g) => g.id === m[1])) {
    ansicht.waehle({ typ: "gebiet", id: m[1] });
    if (m[2]) ansicht.hinzoomen(m[1]);
  }

  aktualisiere(true);
  // Gesicherter Stand mit mehr Fortschritt (vom Abgleich ersetzt oder beim Laden nicht lesbar)? Wiederherstellen anbieten
  if (!zuschauLauf) pruefeVorherigen();
  function pruefeVorherigen() {
    const alt = vorherigerStand(SPEICHER);
    if (!alt) return;
    const za = W.laden(alt, karte);
    if (!za) return;   // (noch) nicht lesbar: aufheben, ein späteres Update kann ihn vielleicht laden
    const dauer = (z) => Math.max(z?.ki?.zeit || 0, z?.armee?.zeit || 0);
    if (dauer(za) <= dauer(zustand) + 60) { vorherigenVerwerfen(SPEICHER); return; }
    const info = (z) => Math.round(dauer(z) / 60) + tr(" min gespielt, ", " min played, ") + Object.values(z.besitz).filter((b) => b === "spieler").length + tr(" Gebiete, ", " territories, ")
      + Object.values(z.bebaut).flat().filter(Boolean).length + tr(" Gebäude", " buildings");
    const zu = () => box.remove();
    const box = el("div", { id: "wiederherstellen", class: "k-overlay", style: "z-index:9999" },
      el("div", { class: "k-fenster durchzug", role: "dialog", "aria-label": tr("Spielstand wiederherstellen", "Restore save") },
        el("h2", {}, tr("💾 Spielstand mit mehr Fortschritt gefunden", "💾 Found a save with more progress")),
        el("p", {}, tr("Auf diesem Gerät ist ein früherer Stand " + (mission ? "dieser Mission" : "dieses Spiels") + " gesichert, der weiter war als der jetzige:", "An earlier save of " + (mission ? "this mission" : "this game") + " is stored on this device that was further along than the current one:")),
        el("ul", { class: "durchzug-liste" }, el("li", {}, el("b", {}, tr("Gesichert: ", "Stored: ")), info(za)), el("li", {}, el("b", {}, tr("Jetzt: ", "Current: ")), info(zustand))),
        el("p", { class: "dim" }, tr("Er wurde ersetzt, weil auf einem anderen Gerät neu angefangen wurde (oder er sich nicht laden ließ).", "It was replaced because you started over on another device (or it could not be loaded).")),
        el("div", { class: "k-knoepfe" },
          el("button", { type: "button", class: "k-knopf", onclick: () => { speicher.setze(SPEICHER, alt); vorherigenVerwerfen(SPEICHER); allesHochladen(); zu(); neuLaden(); } }, tr("↩ Wiederherstellen", "↩ Restore")),   // neuLaden: der jetzige Stand wird beim Verlassen nicht mehr gespeichert
          el("button", { type: "button", class: "k-knopf sek", onclick: () => { vorherigenVerwerfen(SPEICHER); zu(); } }, tr("Neuen Stand behalten", "Keep new save")))));
    document.body.appendChild(symboleErsetzen(box));
  }
  // ---------- Geführte Einführung ----------
  // Die Anzeige (Lichtkegel, Blase) kommt aus einfuehrung.js, die Bedingungen je Schritt aus logik/einfuehrung.js. Hier: Anbindung ans Spiel.
  function efStarten() {
    Promise.race([erzaehlerKatalog(), new Promise((ok) => setTimeout(() => ok(null), 1500))]).catch(() => null).then((kat) => {
      efKatalog = kat;
      if (efBeendet) return;
      ef = einfuehrungAn({ daten: EFD, ansicht, start: EF.aktuellerSchritt(zustand), zustand: () => zustand,
        befehlsmodus: () => !!modus,
        zieleOeffnen: () => { if (zieleZu) zieleUmschalten(); },
        aufnahme: (nr, text) => aufnahmeEinfuehrung(efKatalog, nr, text), spiele: (a) => erzaehlerSpiele(a),
        pause: (an) => { if (an) { efVorTempo = tempoFaktor || efVorTempo; setzeTempo(0); } else setzeTempo(efVorTempo || EF.TEMPO); },
        beiSchritt: (nr) => { EF.setzeSchritt(zustand, nr); speichere(); },
        beiFertig: () => efAbschluss(),
        beiUeberspringen: () => { efBeendet = true; speicher.loesche(EF.SPEICHER); allesHochladen(); location.href = "./"; } });
    });
  }
  // Abschluss: Belohnung genau einmal im Kampagnen-Stand (Abzeichen + Clan-Ruhm), sonst bleibt der Kampagnen-Fortschritt unberührt
  function efAbschluss() {
    const r = EF.belohnungVergeben(kamp, EFD);
    efBeendet = true; speicher.loesche(EF.SPEICHER);
    if (r.neu) speicher.setze(KAMPAGNE_SPEICHER, JSON.stringify(kamp));
    allesHochladen();
    spiele("sieg", { bus: "ui", hoehe: 1 });
    const erste = MI.alleMissionen(K0)[0];
    ef.abschluss({ neu: r.neu, ruhm: r.ruhm, abzeichen: EF.abzeichen(EFD),
      onMission: () => { location.href = "./?mission=" + erste.id; }, onStart: () => { location.href = "./"; } });
  }
  if (efModus) efStarten();
  else if (mission && !zuschauLauf && (filmszeneModus === "anfang" || filmszeneModus === "ende")) { if (filmszeneModus === "ende") filmszeneEndeVorbereiten(); filmszeneSpielen(filmszeneModus); }   // Vorschau: sofort abspielen (Film und Besprechung entfallen)
  else if (mission && !zuschauLauf && filmszeneModus === "mitte" && filmszeneMitteVorbereiten()) filmszeneSpielen("mitte").then(bestieZeigen);
  else if (mission && !zuschauLauf && !zustand.mission?.gesehen) einsatzZeigen();
  else if (mission) zieleKurzAuf();   // Spielstand geladen: Ziele kurz zeigen
  if (mission && zustand.mission?.ende) missionEnde();   // (sollte nicht vorkommen – Spielstand wird beim Ende gelöscht)
  document.body.dataset.gebiete = String(karte.gebiete.length);
  document.body.dataset.mission = mission ? mission.id : "";
  const vEl = document.getElementById("version"); if (vEl) vEl.textContent = "v" + VERSION;
  document.body.dataset.version = VERSION;
  document.body.dataset.status = "bereit";
}

// „📲 App“-Knopf (Web-App installieren) – unabhängig vom Spielstart
try { richteInstallierenEin(document.getElementById("b-app"), (t) => { const b = document.getElementById("toasts"); if (b) { const d = document.createElement("div"); d.className = "toast"; d.textContent = t; b.appendChild(d); setTimeout(() => d.remove(), 4000); } }); } catch (_) { /* nie das Spiel blockieren */ }
start().catch((e) => fehler(e?.message || String(e)));
