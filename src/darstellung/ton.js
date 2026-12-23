// Ton & Musik – alles im Browser erzeugt (Web Audio), keine Audiodateien.
// Busse: Musik, Effekte (Arbeit/Kampf/Tiere), Umgebung (Wind, Schneesturm, Vögel), Oberfläche → Gesamt → Ausgang.
// Die Klänge selbst stehen in tonstimmen.js, die Regeln (welcher Klang wann, wie laut) in ../logik/tonplan.js.
//
// Browser erlauben Ton erst nach einer Berührung/einem Klick (iOS besonders streng): der AudioContext entsteht
// beim ersten Antippen. Einstellungen (Lautstärken, stumm) gelten je Gerät (localStorage, nicht im Konto-Abgleich).

import { erzeugeStimmen } from "./tonstimmen.js";
import * as P from "../logik/tonplan.js";
import * as ER from "../logik/erzaehler.js";
import { naehe } from "../logik/zoomkamera.js";
import { t as tr, SPRACHE } from "../sprache.js";

const SPEICHER = "skaldenfeld-ton";
let einst = { ...P.TON_STANDARD };
try { einst = P.tonEinstellungLaden(localStorage.getItem(SPEICHER)); } catch (_) { /* privater Modus */ }
function sichern() { try { localStorage.setItem(SPEICHER, JSON.stringify({ ...einst, v: P.TON_FASSUNG })); } catch (_) { /* egal */ } }

let ctx = null, gesamt = null, stimmen = null, rauschen = null;
const bus = {};
const dr = P.neueDrossel();
const gespielt = {};                // Zähler je Klang (für Tests/Konsole)
export const tonStatistik = () => ({ bereit: tonBereit(), zustand: ctx?.state || "keiner", einst: { ...einst }, gespielt: { ...gespielt }, takte: taktNr, musikStueck: musikSpielt?.name || null, erzaehler: { ...erzStat, aktiv: sprechend.size, duck } });
let aktiv = [];                     // Endzeiten laufender Klänge (Obergrenze gegen Überlast)
const MAX_GLEICHZEITIG = 22;
const knoepfe = new Set();          // Ton-Knöpfe in der Oberfläche (Symbol aktualisieren)

const jetztMs = () => performance.now();
export const tonBereit = () => !!ctx && ctx.state === "running";
export const tonEinstellungen = () => ({ ...einst });

// ---------- Aufbau (beim ersten Antippen) ----------
function hallImpuls(sek = 2.4) {
  const n = Math.floor(ctx.sampleRate * sek), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let k = 0; k < 2; k++) {
    const d = b.getChannelData(k);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 40 ? i / 40 : 1);
  }
  return b;
}
function aufbauen() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  try { ctx = new AC(); } catch (_) { ctx = null; return false; }
  const komp = ctx.createDynamicsCompressor();
  komp.threshold.value = -14; komp.knee.value = 12; komp.ratio.value = 4; komp.attack.value = 0.004; komp.release.value = 0.25;
  gesamt = ctx.createGain(); gesamt.connect(komp); komp.connect(ctx.destination);
  const hall = ctx.createConvolver(); hall.buffer = hallImpuls();
  const hallPegel = ctx.createGain(); hallPegel.gain.value = 0.5; hall.connect(hallPegel); hallPegel.connect(gesamt);
  for (const [name, h] of [["musik", 0.45], ["effekte", 0.12], ["umgebung", 0], ["ui", 0.08], ["erzaehler", 0]]) {
    const g = ctx.createGain(); g.connect(gesamt);
    if (h) { const s = ctx.createGain(); s.gain.value = h; g.connect(s); s.connect(hall); }
    bus[name] = g;
  }
  rauschen = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = rauschen.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  stimmen = erzeugeStimmen(ctx, rauschen);
  pegelSetzen(true);
  ctx.onstatechange = () => { erzaehlerWartende(); if (ctx?.state === "running") try { sessionStorage.setItem(TON_WAR_AN, "1"); } catch (_) { /* egal */ } };   // Freigabe kommt (resume) → wartende Stimmen starten; merken für den nächsten Seitenwechsel
  musikStart();
  umgebungStart();
  return true;
}
function pegelSetzen(sofort) {
  if (!ctx) return;
  const t = ctx.currentTime, z = (p, v) => { if (sofort) p.setValueAtTime(v, t); else p.setTargetAtTime(v, t, 0.08); };
  z(gesamt.gain, einst.aus ? 0 : 0.9);
  z(bus.musik.gain, einst.musik * 0.9 * duck);   // duck: Musik leiser, solange die Erzählerstimme spricht
  z(bus.effekte.gain, einst.effekte);
  z(bus.ui.gain, Math.max(0.35, einst.effekte) * 0.8);
  z(bus.umgebung.gain, einst.umgebung);
  z(bus.erzaehler.gain, einst.erzaehler);
}
// Erstes Antippen: Ton entsperren (iOS: im selben Ereignis einen stillen Puffer abspielen)
function entsperren() {
  if (!ctx && !aufbauen()) return;
  if (ctx.state === "running") return;
  ctx.resume().catch(() => {});
  try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (_) { /* egal */ }
}

// ---------- Erzählerstimme ----------
// Aufnahmen (MP3) liegen in src/ton/erzaehler/. Der Server liefert .mp3 als application/octet-stream aus,
// darum per fetch + decodeAudioData (nicht <audio>). Eigener Bus „erzaehler“; die Musik wird währenddessen leiser (Ducking).
// Ohne Web Audio, ohne Freigabe (noch kein Tipp), bei „stumm“ oder fehlender Datei bleibt es still – nie ein Fehler.
const ERZ_BASIS = new URL("../ton/erzaehler/", import.meta.url).href;
const erzStat = { geladen: 0, gestartet: 0, gestoppt: 0, fehler: 0, katalog: null };
const puffer = new Map();            // Datei → Promise<AudioBuffer>
const sprechend = new Set();         // laufende Stimmen
const wartend = new Set();           // Stimmen, die auf die Freigabe des Tons warten
let duck = 1, katalogP = null;
// Katalog (erzaehler.json) laden; fehlt er, ergibt das null (und beim nächsten Mal ein neuer Versuch)
export function erzaehlerKatalog() {
  if (!katalogP) katalogP = fetch(ERZ_BASIS + (SPRACHE === "en" ? "en/erzaehler.json" : "erzaehler.json"), { cache: "no-cache" })   // Englisch: eigener Katalog, Dateien unter en/
    .then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((k) => { if (!k) katalogP = null; erzStat.katalog = !!k; return k; });
  return katalogP;
}
function erzaehlerWartende() {
  if (!tonBereit()) return;
  for (const h of [...wartend]) { wartend.delete(h); h._los(); }
}
function ladePuffer(datei) {
  if (!puffer.has(datei)) {
    const p = fetch(ERZ_BASIS + datei).then((r) => { if (!r.ok) throw new Error("fehlt"); return r.arrayBuffer(); })
      .then((roh) => new Promise((ok, nein) => { const r = ctx.decodeAudioData(roh, ok, nein); if (r?.then) r.then(ok, nein); }))
      .then((b) => { erzStat.geladen++; return b; });
    p.catch(() => { puffer.delete(datei); });   // später noch einmal versuchen
    puffer.set(datei, p);
  }
  return puffer.get(datei);
}
// Stimme zu einer Aufnahme { datei, dauer } starten. Ergebnis: Handle { dauer, gestartet, stop() } oder null (still).
// Ist der Ton noch gesperrt, wartet die Stimme auf die Freigabe (und startet dann von vorn); stop() bricht jederzeit ab.
export function erzaehlerSpiele(aufnahme) {
  if (!aufnahme?.datei || !ctx || einst.aus || !(einst.erzaehler > 0)) return null;
  const h = {
    dauer: aufnahme.dauer, gestartet: false, _aus: false, _quelle: null,
    stop() {
      if (h._aus) return;
      h._aus = true; wartend.delete(h);
      if (h._quelle) { try { h._quelle.onended = null; h._quelle.stop(); h._quelle.disconnect(); } catch (_) { /* schon zu Ende */ } h._quelle = null; erzStat.gestoppt++; }
      if (sprechend.delete(h) && !sprechend.size) { duck = 1; pegelSetzen(false); }
    },
    _los() {
      if (h._aus) return;
      if (!tonBereit()) { wartend.add(h); return; }
      ladePuffer(aufnahme.datei).then((b) => {
        if (h._aus || !tonBereit() || einst.aus) { if (!h._aus && !tonBereit()) wartend.add(h); return; }
        const q = ctx.createBufferSource();
        q.buffer = b; q.connect(bus.erzaehler);
        q.onended = () => { if (h._quelle === q) { h._quelle = null; sprechend.delete(h); if (!sprechend.size) { duck = 1; pegelSetzen(false); } } };
        h._quelle = q; h.gestartet = true; erzStat.gestartet++;
        sprechend.add(h); duck = ER.ERZAEHLER_DUCK; pegelSetzen(false);
        q.start(ctx.currentTime + 0.05);
      }).catch(() => { erzStat.fehler++; });
    },
  };
  h._los();
  return h;
}
// Stimme zu Filmszene Nr. index (0-basiert) – nur wenn der Text genau passt
export function erzaehlerFilm(katalog, missionId, index, text) {
  return erzaehlerSpiele(ER.aufnahmeFilm(katalog, missionId, index, text));
}
// Stimme zum Abschluss (story.nachher-Zeilen)
export function erzaehlerNachher(katalog, missionId, zeilen) {
  return erzaehlerSpiele(ER.aufnahmeNachher(katalog, missionId, zeilen));
}

// ---------- Abspielen ----------
// o: { laut 0..1, pan -1..1, hoehe (Tonhöhenfaktor), bus: "effekte"|"ui"|"umgebung"|"musik" }
export function spiele(name, o = {}) {
  if (!ctx || einst.aus || ctx.state !== "running" || !stimmen?.[name]) return false;
  const t = ctx.currentTime;
  aktiv = aktiv.filter((e) => e > t);
  if (aktiv.length >= MAX_GLEICHZEITIG) return false;
  let ziel = bus[o.bus || "effekte"];
  if (o.pan && Math.abs(o.pan) > 0.05 && ctx.createStereoPanner) {
    const p = ctx.createStereoPanner(); p.pan.value = o.pan; p.connect(ziel); ziel = p;
  }
  try {
    const dauer = stimmen[name](t + 0.005, { ziel, laut: o.laut ?? 1, hoehe: o.hoehe ?? (0.93 + Math.random() * 0.14) });
    aktiv.push(t + (dauer || 1));
    gespielt[name] = (gespielt[name] || 0) + 1;
    return true;
  } catch (_) { return false; }
}
// Oberflächen-Klänge: höchstens einer je 250 ms (ein besonderer Klang vor der Meldung verdrängt den Meldungston)
export function ui(name, abstand = 250) {
  if (!P.darf(dr, "ui", jetztMs(), abstand)) return false;
  return spiele(name, { bus: "ui", hoehe: 1 });
}
export const meldungsTon = (warn) => ui(warn ? "warnung" : "meldung");

// ---------- Ereignisse aus Armee/KI ----------
// ansicht: GebietskarteAnsicht (Ort → Bildschirm), typVon(id) → Einheitentyp, besitz: zustand.besitz
let kampfZeiten = [];
export function ereignisTon(liste, { ansicht, typVon, besitz } = {}) {
  if (!tonBereit() || !liste?.length) return;
  const jetzt = jetztMs(), n = ansicht ? naehe(ansicht.kamera) : 0;
  for (const e of liste) for (const k of P.ereignisKlaenge(e, typVon, besitz)) {
    if (k.schluessel && !P.darf(dr, k.schluessel, jetzt, k.abstand || 0)) continue;
    if (k.art === "global") { P.darf(dr, "ui", jetzt, 0); spiele(k.stimme, { bus: "effekte", laut: 0.85, hoehe: 1 }); continue; }   // Horn ersetzt den Meldungston
    if (k.art === "ui") { ui(k.stimme); continue; }
    if (!ansicht || ansicht._inNebel?.(k.x, k.y)) continue;
    const s = ansicht.pixelVonKachel(k.x, k.y), lo = P.lautAmOrt(s.x, s.y, ansicht.vw, ansicht.vh, n, k.art);
    if (!lo || lo.laut < 0.05) continue;
    kampfZeiten.push(jetzt);
    if (!P.imBudget(dr, "kampf", jetzt, 250, 5)) continue;
    spiele(k.stimme, { laut: lo.laut * 0.8, pan: lo.pan });
  }
}

// ---------- Karte hören: Arbeit, Tiere, Feuer, Umgebung (je Bild aufrufen) ----------
let vorT = null, vorEcht = 0, umgebungT = 0;
const TIERSTIMME = { kuh: "muh", schaf: "maeh", ziege: "meck", schwein: "grunz" };
export function karteHoeren(ansicht) {
  if (!tonBereit() || !ansicht?.kamera) return;
  const echt = jetztMs(), dtEcht = Math.min(0.25, Math.max(0, (echt - vorEcht) / 1000)); vorEcht = echt;
  const t = ansicht._spielT || 0, n = naehe(ansicht.kamera), vw = ansicht.vw, vh = ansicht.vh;
  if (echt - umgebungT > 500) { umgebungT = echt; umgebungAnpassen(ansicht, n); }
  const laeuft = ansicht._laeuft && vorT != null && t > vorT && t - vorT < 400;
  const tVor = vorT; vorT = t;
  if (!laeuft || einst.effekte <= 0) return;
  const listen = ansicht._bewListe?.() || [];
  listen.forEach((B, bi) => {
    const fremd = B !== ansicht.bew;
    for (const f of B.figuren || []) {
      if (f.drin) continue;
      const a = P.ARBEIT[f.pose];
      if (!a) continue;
      const stimme = P.arbeitsStimme(f.pose, f.werkzeug);
      if (!stimme || !P.schlagFaellig(tVor + f.id * 173, t + f.id * 173, a.per, a.schlag)) continue;
      if (fremd && ansicht._inNebel?.(f.x, f.y)) continue;
      const s = ansicht.pixelVonKachel(f.x, f.y), lo = P.lautAmOrt(s.x, s.y, vw, vh, n, "arbeit");
      if (!lo || lo.laut < 0.06 || !P.imBudget(dr, "arbeit", echt, 300, 4)) continue;
      spiele(stimme, { laut: lo.laut * 0.5, pan: lo.pan });
    }
    // Vieh ruft ab und zu (je Tier etwa alle 40 s), höchstens ein Tier alle 3 s
    for (const v of B.vieh || []) {
      const st = TIERSTIMME[v.art];
      if (!st || Math.random() > dtEcht / 40) continue;
      const s = ansicht.pixelVonKachel(v.x, v.y), lo = P.lautAmOrt(s.x, s.y, vw, vh, n, "tier");
      if (!lo || lo.laut < 0.12 || !P.darf(dr, "tier", echt, 3000)) continue;
      spiele(st, { laut: lo.laut * 0.45, pan: lo.pan });
    }
    // Feuer knistern (Lagerfeuer, Öfen): je sichtbarem Feuer ein paar Knacker je Sekunde
    if (bi === 0 || !fremd) for (const fe of B.feuer || []) {
      if (Math.random() > dtEcht * 2.5) continue;
      const s = ansicht.pixelVonKachel(fe.x, fe.y), lo = P.lautAmOrt(s.x, s.y, vw, vh, n, "arbeit");
      if (!lo || lo.laut < 0.2 || !P.imBudget(dr, "feuer", echt, 200, 1)) continue;
      spiele("knistern", { laut: lo.laut * 0.3, pan: lo.pan });
    }
  });
}

// ---------- Umgebung: Wind, Schneesturm, Vögel ----------
let wind = null, sturm = null, vogelZeit = 0, voegelJeMinute = 0;
function rauschSchleife() {
  const s = ctx.createBufferSource(); s.buffer = rauschen; s.loop = true; s.start(ctx.currentTime, Math.random() * 1.5);
  return s;
}
function lfo(hz, tiefe, ziel) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.value = hz; g.gain.value = tiefe; o.connect(g); g.connect(ziel); o.start();
  return o;
}
function umgebungStart() {
  // Wind: tiefes, wogendes Rauschen
  const w = rauschSchleife(), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
  wf.type = "bandpass"; wf.frequency.value = 420; wf.Q.value = 0.8; wg.gain.value = 0;
  lfo(0.07, 180, wf.frequency); lfo(0.13, 0.25, wg.gain);
  w.connect(wf); wf.connect(wg); wg.connect(bus.umgebung);
  wind = { pegel: wg };
  // Schneesturm: heller, heulender Wind mit Pfeifen
  const s = rauschSchleife(), sh = ctx.createBiquadFilter(), sf = ctx.createBiquadFilter(), sg = ctx.createGain();
  sh.type = "highpass"; sh.frequency.value = 700; sf.type = "bandpass"; sf.frequency.value = 1500; sf.Q.value = 2.2; sg.gain.value = 0;
  lfo(0.11, 700, sf.frequency); lfo(0.31, 0.2, sg.gain);
  s.connect(sh); sh.connect(sf); sf.connect(sg); sg.connect(bus.umgebung);
  sturm = { pegel: sg };
  setInterval(vogelTakt, 400);
}
// Anteil der sichtbaren Fläche in Frost-Gebieten (3 × 3 Stichproben)
function frostAnteil(a) {
  const K = a.karte; let frost = 0, alle = 0;
  if (!K || !a.praegung) return 0;
  for (let i = 1; i <= 3; i++) for (let j = 1; j <= 3; j++) {
    const k = a._kachelVon?.(a.vw * i / 4, a.vh * j / 4);
    if (!k) continue;
    const x = Math.floor(k.x), y = Math.floor(k.y);
    if (x < 0 || y < 0 || x >= K.breite || y >= K.hoehe) continue;
    alle++; if (a.praegung[K.gebietVon[y * K.breite + x]] === "frost") frost++;
  }
  return alle ? frost / alle : 0;
}
function umgebungAnpassen(a, n) {
  if (!wind) return;
  frostLetzt = frostAnteil(a);
  const m = P.umgebungsMix({ anteilFrost: frostLetzt, naehe: n }), t = ctx.currentTime;
  wind.pegel.gain.setTargetAtTime(m.wind * 0.5, t, 1.2);
  sturm.pegel.gain.setTargetAtTime(m.sturm * 0.35, t, 1.2);
  voegelJeMinute = m.voegelJeMinute;
  stimmung = kampfStimmung();
}
function vogelTakt() {
  if (!tonBereit() || einst.umgebung <= 0 || document.hidden) return;
  const jetzt = jetztMs();
  if (jetzt < vogelZeit) return;
  if (voegelJeMinute > 0 && Math.random() < voegelJeMinute * 0.4 / 60) {
    vogelZeit = jetzt + 1500;
    spiele("vogel", { bus: "umgebung", laut: 0.25 + Math.random() * 0.25, pan: Math.random() * 1.4 - 0.7, hoehe: 0.85 + Math.random() * 0.3 });
  }
}

// ---------- Musik ----------
let stimmung = "ruhe", taktNr = 0, naechsterTakt = 0;
// MP3-Musikstücke (src/ton/musik/): laden erst bei Bedarf, höchstens 2 im Speicher, nahtlose Runden, 2,5 s überblenden.
// Solange ein Stück läuft, bleibt die Taktschleife stumm; schlägt das Laden fehl, spielt sie als Rückfall weiter.
const MUSIK_BASIS = new URL("../ton/musik/", import.meta.url).href;
const MUSIK_BLENDE = 2.5, MUSIK_MIN_ABSTAND = 8000;
let musikOrtJetzt = "mission", frostLetzt = 0;
const musikPuffer = new Map();       // Name → AudioBuffer
const musikFehler = new Set();       // Namen, die nicht ladbar waren
let musikSpielt = null, musikLaedt = false, musikWechselMs = -1e9;   // musikSpielt: { name, buf, gain, quellen, naechste }
// ort: "start" | "kampagne" | "mission" (Standard: mission, da Missionen ohne Startseite direkt öffnen)
export function musikOrt(ort) { musikOrtJetzt = ort; }
function musikLade(name) {
  if (musikPuffer.has(name)) return Promise.resolve(musikPuffer.get(name));
  return fetch(MUSIK_BASIS + name + ".mp3").then((r) => { if (!r.ok) throw new Error("fehlt"); return r.arrayBuffer(); })
    .then((roh) => new Promise((ok, nein) => { const r = ctx.decodeAudioData(roh, ok, nein); if (r?.then) r.then(ok, nein); }))
    .then((b) => {
      musikPuffer.set(name, b);
      for (const k of [...musikPuffer.keys()]) { if (musikPuffer.size <= 2) break; if (k !== name && k !== musikSpielt?.name) musikPuffer.delete(k); }
      return b;
    });
}
function musikWechseln(name, buf) {
  const t = ctx.currentTime, alt = musikSpielt;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + MUSIK_BLENDE);
  g.connect(bus.musik);
  musikSpielt = { name, buf, gain: g, quellen: [], naechste: 0 };
  musikQuelle(musikSpielt, t);
  musikWechselMs = jetztMs();
  if (alt) {
    alt.gain.gain.cancelScheduledValues(t); alt.gain.gain.setValueAtTime(alt.gain.gain.value, t); alt.gain.gain.linearRampToValueAtTime(0, t + MUSIK_BLENDE);
    for (const q of alt.quellen) { try { q.stop(t + MUSIK_BLENDE + 0.1); } catch (_) { /* egal */ } }
    setTimeout(() => { try { alt.gain.disconnect(); } catch (_) { /* egal */ } }, (MUSIK_BLENDE + 0.5) * 1000);
  }
}
// Die Stücke sind an den Rändern weich ein- und ausgeblendet: statt loop=true (Loch alle 45 s) die nächste
// Runde um MUSIK_BLENDE überlappend starten – so gehen Ende und Anfang ineinander über.
function musikQuelle(m, t) {
  const q = ctx.createBufferSource();
  q.buffer = m.buf; q.connect(m.gain); q.start(t);
  q.onended = () => { m.quellen = m.quellen.filter((x) => x !== q); };
  m.quellen.push(q);
  m.naechste = t + Math.max(1, m.buf.duration - MUSIK_BLENDE);
}
function musikSchleife() {
  if (musikSpielt && ctx.currentTime > musikSpielt.naechste - 1) musikQuelle(musikSpielt, Math.max(ctx.currentTime + 0.05, musikSpielt.naechste));
}
function musikPruefen() {
  musikSchleife();
  if (einst.aus || !(einst.musik > 0) || document.hidden || !bus.musik) return;
  const name = P.musikStueck({ ort: musikOrtJetzt, stimmung, frostAnteil: frostLetzt });
  if (name === musikSpielt?.name || musikLaedt || musikFehler.has(name)) return;
  if (musikSpielt && name !== "kampf" && jetztMs() - musikWechselMs < MUSIK_MIN_ABSTAND) return;   // nicht flattern; Kampf darf sofort
  musikLaedt = true;
  musikLade(name).then((b) => { musikLaedt = false; if (ctx) musikWechseln(name, b); }, () => { musikLaedt = false; musikFehler.add(name); });
}
const saat = Math.floor(Math.random() * 1e6);
function kampfStimmung() {
  const j = jetztMs();
  kampfZeiten = kampfZeiten.filter((t) => j - t < 8000);
  return kampfZeiten.length > 8 ? "kampf" : "ruhe";
}
function bordun() {
  const f = ctx.createBiquadFilter(), g = ctx.createGain();
  f.type = "lowpass"; f.frequency.value = 420; f.Q.value = 0.9; g.gain.value = 0.05;
  lfo(0.05, 140, f.frequency); lfo(0.031, 0.018, g.gain);
  for (const [hz, typ, v] of [[73.42, "sawtooth", 1], [110, "sawtooth", 0.7], [73.7, "triangle", 0.8]]) {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = typ; o.frequency.value = hz; og.gain.value = v; o.connect(og); og.connect(f); o.start();
  }
  f.connect(g); g.connect(bus.musik);
}
function trommel(t, tief, laut) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  const f0 = tief ? 105 : 160, f1 = tief ? 52 : 88;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.22);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.42 * laut, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + (tief ? 0.55 : 0.3));
  o.connect(g); g.connect(bus.musik); o.start(t); o.stop(t + 0.6);
  const r = ctx.createBufferSource(), rf = ctx.createBiquadFilter(), rg = ctx.createGain();
  r.buffer = rauschen; rf.type = "lowpass"; rf.frequency.value = 1100;
  rg.gain.setValueAtTime(0.09 * laut, t); rg.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
  r.connect(rf); rf.connect(rg); rg.connect(bus.musik); r.start(t, Math.random()); r.stop(t + 0.08);
}
function harfe(t, hz, dauer) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter();
  f.type = "lowpass"; f.frequency.setValueAtTime(3200, t); f.frequency.exponentialRampToValueAtTime(900, t + 1.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.075, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
  for (const [k, typ, v] of [[1, "triangle", 1], [2, "sine", 0.35], [3.01, "sine", 0.12]]) {
    const o = ctx.createOscillator(), og = ctx.createGain();
    o.type = typ; o.frequency.value = hz * k; og.gain.value = v; o.connect(og); og.connect(f); o.start(t); o.stop(t + dauer + 0.05);
  }
  f.connect(g); g.connect(bus.musik);
}
function floete(t, hz, dauer) {
  const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), g2 = ctx.createGain();
  o.type = "sine"; o2.type = "triangle"; o.frequency.value = hz; o2.frequency.value = hz; g2.gain.value = 0.18;
  const vib = ctx.createOscillator(), vg = ctx.createGain();
  vib.frequency.value = 5.2; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(hz * 0.007, t + Math.min(0.5, dauer * 0.6));
  vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
  const ende = t + dauer;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.09); g.gain.setValueAtTime(0.06, Math.max(t + 0.1, ende - 0.18)); g.gain.exponentialRampToValueAtTime(0.0001, ende);
  o.connect(g); o2.connect(g2); g2.connect(g); g.connect(bus.musik);
  // Atemgeräusch
  const r = ctx.createBufferSource(), rf = ctx.createBiquadFilter(), rg = ctx.createGain();
  r.buffer = rauschen; rf.type = "bandpass"; rf.frequency.value = hz * 2; rf.Q.value = 1.5;
  rg.gain.setValueAtTime(0.0001, t); rg.gain.exponentialRampToValueAtTime(0.012, t + 0.06); rg.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  r.connect(rf); rf.connect(rg); rg.connect(bus.musik);
  for (const q of [o, o2, vib]) { q.start(t); q.stop(ende + 0.05); }
  r.start(t, Math.random()); r.stop(t + 0.32);
}
function musikStart() {
  bordun();
  naechsterTakt = ctx.currentTime + 0.3;
  setInterval(musikTakten, 200);
}
function musikTakten() {
  if (!ctx || ctx.state !== "running") return;
  try { musikPruefen(); } catch (_) { /* dann Taktschleife */ }
  const t = ctx.currentTime;
  if (naechsterTakt < t - 0.1) naechsterTakt = t + 0.1;   // nach Pause/Hintergrund nicht nachholen
  while (naechsterTakt < t + 0.6) {
    if (einst.musik > 0 && !einst.aus && !musikSpielt) for (const e of P.musikTakt(taktNr, saat, stimmung)) {
      const s = naechsterTakt + e.schritt * P.ACHTEL;
      if (e.art === "trommel") trommel(s, e.tief, e.laut);
      else if (e.art === "harfe") harfe(s, P.midiHz(e.ton), e.dauer * P.ACHTEL * 1.6);
      else if (e.art === "floete") floete(s, P.midiHz(e.ton), e.dauer * P.ACHTEL * 0.95);
    }
    taktNr++; naechsterTakt += 8 * P.ACHTEL;
  }
}

// ---------- Einstellungen & Knopf ----------
export function setzeEinstellung(teil) {
  einst = { ...einst, ...teil };
  sichern(); pegelSetzen(false);
  for (const k of knoepfe) knopfSymbol(k);
}
const knopfSymbol = (k) => { k.textContent = einst.aus ? "🔇" : "🔊"; k.setAttribute("aria-label", einst.aus ? tr("Ton aus – Toneinstellungen", "Sound off – sound settings") : tr("Ton an – Toneinstellungen", "Sound on – sound settings")); };
function regler(name, text) {
  const l = document.createElement("label"), i = document.createElement("input");
  i.type = "range"; i.min = 0; i.max = 100; i.step = 5; i.value = Math.round(einst[name] * 100);
  i.oninput = () => setzeEinstellung({ [name]: i.value / 100 });
  l.append(document.createTextNode(text), i);
  return l;
}
function zeigeFeld(knopf) {
  const alt = document.getElementById("ton-feld");
  if (alt) { alt.remove(); return; }
  const f = document.createElement("div");
  f.id = "ton-feld"; f.className = "ton-feld"; f.setAttribute("role", "dialog"); f.setAttribute("aria-label", tr("Ton", "Sound"));
  const stumm = document.createElement("button");
  stumm.type = "button"; stumm.className = "ton-stumm";
  const sSym = () => { stumm.textContent = einst.aus ? tr("🔇 Ton aus – antippen zum Einschalten", "🔇 Sound off – tap to switch on") : tr("🔊 Ton an – antippen für stumm", "🔊 Sound on – tap to mute"); };
  stumm.onclick = () => { setzeEinstellung({ aus: !einst.aus }); sSym(); };
  sSym();
  f.append(stumm, regler("musik", tr("🎵 Musik", "🎵 Music")), regler("effekte", tr("⚒️ Geräusche", "⚒️ Effects")), regler("umgebung", tr("🌬️ Umgebung", "🌬️ Ambience")), regler("erzaehler", tr("📜 Erzähler", "📜 Narrator")));
  document.body.appendChild(f);
  const r = knopf.getBoundingClientRect();
  f.style.top = Math.round(r.bottom + 8) + "px";
  f.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + "px";
  const zu = (ev) => { if (!f.contains(ev.target) && ev.target !== knopf) { f.remove(); document.removeEventListener("pointerdown", zu, true); } };
  setTimeout(() => document.addEventListener("pointerdown", zu, true), 0);
}
// Ton-Knopf (🔊/🔇) für eine Leiste: antippen öffnet Stumm-Schalter und Lautstärke-Regler
export function tonKnopf(klasse = "neu") {
  const k = document.createElement("button");
  k.type = "button"; k.className = klasse + " ton-knopf"; k.title = tr("Ton: stumm schalten, Lautstärke", "Sound: mute, volume");
  k.onclick = (ev) => { ev.stopPropagation(); entsperren(); zeigeFeld(k); };
  knopfSymbol(k); knoepfe.add(k);
  return k;
}

// ---------- Einrichten: Entsperren, Klick-Geräusch, Hintergrund ----------
let eingerichtet = false;
// Lief der Ton in diesem Tab schon (z. B. in der Mission), versucht die nächste Seite (Kampagnenkarte) ihn sofort wieder zu starten –
// gemeldet 18.12.2026: „wenn ich auf Kampagnenübersicht gehe, bleibt die Musik weg“. Erlaubt der Browser es nicht (iPhone/iPad: erst nach
// einem Tipp), bleibt es wie bisher beim ersten Antippen.
const TON_WAR_AN = "skaldenfeld-ton-war-an";
export function tonEinrichten() {
  if (eingerichtet) return;
  eingerichtet = true;
  let warAn = false; try { warAn = sessionStorage.getItem(TON_WAR_AN) === "1"; } catch (_) { /* egal */ }
  if (warAn) { try { if (ctx || aufbauen()) ctx.resume().catch(() => {}); } catch (_) { /* dann beim ersten Tipp */ } }
  // Safari (iPad mit Trackpad/Maus, Mac) gibt Ton erst bei einem echten Klick/Loslassen frei – nicht schon beim Drücken.
  // Darum auf alle Gesten hören; ist der Ton einmal an, kehrt entsperren() sofort zurück.
  for (const ev of ["pointerdown", "pointerup", "mouseup", "touchend", "click", "keydown"]) document.addEventListener(ev, entsperren, { capture: true, passive: true });
  // Klick auf Knöpfe: weicher Holz-Tick (nicht auf der Karte, nicht im Ton-Feld)
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest?.("button, a, [role=button]");
    if (!b || b.disabled || b.closest("#ton-feld")) return;
    if (P.darf(dr, "klick", jetztMs(), 60)) spiele("klick", { bus: "ui", laut: 0.7, hoehe: 1 });
  }, true);
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
  });
}
