// Spielwelt - nahtlos abgehbare isometrische Welt (Espenhain, Grauklamm, Mooswehr + Innenraeume).
// 1:1 aus dem Design-Handoff "Spielwelt" portiert, ohne Framework: reine Vanilla-Klasse, die
// in ein <canvas> zeichnet. Menue-Oeffnen und Beute werden per Callback nach aussen gereicht,
// damit die bestehende Schmiede/Schmelzofen- und Inventar-Logik angebunden werden kann.

import {
  HW, HH, CH, PADX, PADO, PADU, CW, CHH, TAU,
  G, WB, FE, WA, WG, HO, ST, MO, SN, AC, VOID,
  h2, GEBIETE, ERZE, GEGNER, QUESTS, BLOCKER, HOCH, NUTZBAR, KOEHLER,
  palTon, poly, Heap,
  malMuehle, malSteg, malHoehle, malWehr, malSchild, malLager, malEsse, malAmboss, malTruhe, malFass,
  eBueschel, eBlume, eKiesel, eSchilf, eBusch, ePilz, eStumpf, eNadel, eEspe, eErz, eFelsKachel,
  eTaverne, eSpeicher, eBackofen, eHolzstapel, eHeuhaufen, eKarren, eKisten, eFeuerstelle, eBeet,
  eLaterne, eBank, eZaunLatte, eStall, eHuehnerstall, eBruecke, eTrog, eKuh, eHuhn, eHaus,
  eSchmiede, eOfen, eWappen, eGegner, eMarkt, eBrunnen, ePalisade, eFigurDetail, eWasserKachel,
  eErzLeer, eLichtschein, LICHT, eEi,
  bodenRGBv, eHolzKachel, eMoorbaum, eSchraeg, eWollgras, eTorfmoos, ePfuetze, eMoorbusch, eMorsch, eUmgefallen,
  eUnke, eIrrlicht, eFischplatz, FISCHE,
  eKoehler, eErzKupfer, eKutsche, eRunenstein, eWerkstatt, eSperrtor, eGlutgeist, eAschling
} from "./weltgrafik.js";

const noop = () => {};

// Kolonie-Gebäude (Stufe 1). kosten = aus Held-Rucksack ODER Kolonie-Lager. bauzeit in ms.
const BAU_DEF = {
  haus:        { name: "Haus",            kosten: { holz: 8 },  bauzeit: 4000, dach: "stroh",   siedler: 1 },
  holzhuette:  { name: "Holzfällerhütte", kosten: { holz: 12 }, bauzeit: 5000, dach: "gras",    job: "holz" },
  // Werkbänke/Produktion, die der Held selbst errichtet (es gibt in der Wildnis keine mehr).
  // sprite = wie das fertige Gebäude gezeichnet wird; menu = Untermenü beim Antippen (öffnet spiel.js).
  feuerstelle: { name: "Lagerfeuer",      kosten: { holz: 4,  stein: 3 },  bauzeit: 2500, dach: "stroh",   sprite: "feuerstelle" },
  koehlerei:   { name: "Köhlerei",        kosten: { holz: 8,  stein: 4 },  bauzeit: 4000, dach: "gras",    sprite: "koehlerei" },
  lagerplatz:  { name: "Lagerplatz",      kosten: { holz: 10, stein: 6 },  bauzeit: 4000, dach: "gras",    sprite: "lager", kapazitaet: 40 },
  werkstatt:   { name: "Handwerkshaus",   kosten: { holz: 14 },            bauzeit: 5000, dach: "schindel", sprite: "werkstatt", menu: "werkstatt" },
  haendler:    { name: "Handelsposten",   kosten: { holz: 12 },            bauzeit: 4500, dach: "stroh",   sprite: "haendler",  menu: "haendler" },
  schmelze:    { name: "Schmelzofen",     kosten: { holz: 10, stein: 12 }, bauzeit: 6000, dach: "schindel", sprite: "schmelze",  menu: "schmelze" },
  schmiede:    { name: "Schmiede",        kosten: { holz: 12, stein: 16 }, bauzeit: 7000, dach: "schindel", sprite: "schmiede",  menu: "schmiede" },
};
// Arbeiter sind langsamer als der Held (Ansporn zum Mithelfen): Zeit pro Ernte-Zyklus (ms).
const ARBEITER_HACK_MS = 5200;
// Kolonie-Lager: kleine Grund-Kapazität + je gebautem Lagerplatz mehr. Ist es voll, sammeln
// die Bewohner nichts mehr (siedlerTakt prüft lagerVoll()).
const LAGER_BASIS = 20;
// Siedler bewegen sich mit einem Drittel der Helden-Geschwindigkeit (Mithelfen des Helden lohnt sich).
const SIEDLER_TEMPO_ANTEIL = 1 / 3;
// Bau-Tempo: eine Baustelle wird nur abgebaut, wenn jemand daran baut. Held schneller als Arbeiter,
// mehrere Bauende stapeln sich. Werte = Bau-„Millisekunden" pro echter Sekunde.
const HELD_BAU_RATE = 1.6, ARBEITER_BAU_RATE = 1.0, BAU_REICH = 1.9;

// Eigener Mauszeiger: goldene Linie mit dunklem Umriss als SVG-Data-URI (kein ;utf8!).
function zeigerBild(inhalt, hx, hy) {
  const svg = "<svg xmlns='http://www.w3.org/2000/svg' width='34' height='34' viewBox='0 0 34 34'>"
    + "<g fill='none' stroke='#0a0907' stroke-width='4.6' stroke-linecap='round' stroke-linejoin='round' opacity='.85'>" + inhalt + "</g>"
    + "<g fill='none' stroke='#f0d68a' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'>" + inhalt + "</g>"
    + "</svg>";
  return "url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\") " + hx + " " + hy + ", pointer";
}
const ZEIGER = {
  pfeil: zeigerBild("<path d='M8 5 L8 24 L13 19.5 L16.5 27 L20 25.5 L16.6 18.5 L23 18 Z'/>", 8, 5),
  hacke: zeigerBild("<path d='M8 27 L21 12'/><path d='M14 8 Q21 4 28 10'/><path d='M17.5 5.5 L24.5 12.5'/>", 8, 27),
  axt: zeigerBild("<path d='M8 27 L20 11'/><path d='M17 6 L28 13 L21 19 Z'/>", 8, 27),
  schwert: zeigerBild("<path d='M7 27 L25 7'/><path d='M21 5 L28 6 L28 12'/><path d='M6 21 L13 28'/>", 7, 27),
  rede: zeigerBild("<path d='M5 8 L29 8 L29 21 L15 21 L10 27 L10 21 L5 21 Z'/>", 5, 8),
  tuer: zeigerBild("<path d='M9 28 L9 11 Q17 5 25 11 L25 28'/><path d='M20 20 L21.5 20'/>", 17, 17),
  hand: zeigerBild("<path d='M13 26 L10 18 Q9 14 13 15 L15 19 L15 7 Q15 4 18 4 Q21 4 21 7 L21 15 Q26 14 26 18 L26 23 Q26 28 21 28 L16 28 Z'/>", 17, 6),
  angel: zeigerBild("<path d='M7 27 L20 8'/><path d='M20 8 Q26 9 26 14'/><path d='M26 14 L26 22'/><path d='M23 22 L29 22 L26 27 Z'/>", 7, 27)
};

// Kontingent: so viel gibt ein Knoten her, dann Stumpf bzw. nackter Stein.
const KONTINGENT = { baum: 4, tanne: 6, fels: 6, kupfer: 5, zinn: 4, eisen: 4, silber: 2 };
const NACHWUCHS = 40000;   // ms bis ein erschoepfter Knoten wieder voll ist
function maxVorrat(o) { return (o.t === "ader" ? KONTINGENT[o.erz] : KONTINGENT[o.t]) || 3; }
const PLAETZE = 24;        // Rucksack: ein Stueck je Platz

// ---- Tag-Nacht-Zyklus (wie im alten Spiel: 5-Minuten-Tag, weiche Himmelstoenung) ----
export const TAG_MS = 300000;
const HIMMEL = [
  [0.00, [10, 20, 44, 0.52]],   // Mitternacht
  [0.20, [30, 40, 72, 0.34]],   // vor Sonnenaufgang
  [0.25, [255, 170, 110, 0.16]],// Sonnenaufgang (warm)
  [0.33, [0, 0, 0, 0]],         // Morgen -> Tag
  [0.66, [0, 0, 0, 0]],         // Tag
  [0.74, [255, 140, 70, 0.18]], // Sonnenuntergang (warm)
  [0.82, [42, 44, 88, 0.34]],   // Abenddaemmerung
  [1.00, [10, 20, 44, 0.52]],   // wieder Mitternacht
];
export function himmelFarbe(p) {
  for (let i = 0; i < HIMMEL.length - 1; i++) {
    const [p0, c0] = HIMMEL[i], [p1, c1] = HIMMEL[i + 1];
    if (p >= p0 && p <= p1) { const t = (p - p0) / (p1 - p0 || 1); return c0.map((v, k) => v + (c1[k] - v) * t); }
  }
  return [0, 0, 0, 0];
}
export function phaseName(p) {
  if (p < 0.22 || p >= 0.86) return "Nacht 🌙";
  if (p < 0.30) return "Morgen 🌅";
  if (p < 0.70) return "Tag ☀️";
  if (p < 0.80) return "Abend 🌇";
  return "Dämmerung 🌆";
}
export class Spielwelt {
  constructor(opts = {}) {
    this.leinwand = opts.leinwand;            // Haupt-Canvas (Pflicht)
    this.minikarte = opts.minikarte || null;  // Minikarten-Canvas (optional)
    this.weltLeinwand = opts.weltLeinwand || null; // Weltkarten-Overlay-Canvas (optional)
    this.laufTempo = opts.laufTempo ?? 4.8;
    this.geraet = opts.geraet || this.geraetAusBreite();
    this.radZoom = opts.radZoom ?? true;   // Mausrad zoomt (Windows); auf macOS aus, weil die
                                           // Magic Mouse/Trackpad staendig Wheel-Events schickt.

    // Callbacks nach aussen
    this.onMenu = opts.onMenu || noop;        // (art) => void  bei Schmiede/Schmelze
    this.onBeute = opts.onBeute || noop;      // (art, ertrag, objekt) => bool  true=angenommen
    this.onHud = opts.onHud || noop;          // (daten) => void  periodisch
    this.onMeldung = opts.onMeldung || noop;  // (text) => void
    this.onKarte = opts.onKarte || noop;      // (an) => void  Weltkarte auf/zu
    this.onBestand = opts.onBestand || (() => 0);   // (id) => number  Menge im echten Inventar
    this.onVerbrauch = opts.onVerbrauch || (() => false); // (id, n) => bool  n<0 = gutschreiben
    this.onKoehler = opts.onKoehler || noop;  // (info|null) => void  Mengen-Dialog auf/zu
    this.onFeuer = opts.onFeuer || noop;      // () => void  Kochen am Feuer öffnen
    this.onGesperrt = opts.onGesperrt || noop; // (gebietId) => void  Sperrtor angeklickt -> Anforderungs-Dialog
    this.onGebaut = opts.onGebaut || noop;    // (ok, typ, grundText) => void  nach Bau-Versuch
    this.onArbeit = opts.onArbeit || noop;    // (job) => void  Siedler hat 1x geerntet -> Held bekommt Bruchteil-XP

    // Zustand
    this.gebiete = new Map();
    this._lru = [];   // globale Zugriffsreihenfolge der Boden-Chunks (begrenzt den Canvas-Speicher, iOS/WebKit)
    this.drinnen = null;
    this.entdeckt = new Set(["espenhain"]);
    this.frei = new Set();                  // freigeschaltete (entsperrte) Gebiete
    // --- Kolonie (Stufe 1): Lager, Gebäude, Siedler (Siedler leben als npcs mit siedler:true) ---
    this.lager = { holz: 0, stein: 0 };   // Kolonie-Lager je Rohstoff (Siedler tragen ein, Bau zieht ab)
    this.bauten = [];                       // { typ, gx, gy, gebiet, ab, fertig, fertigGemeldet }
    this.bauBelegt = new Map();             // "gx,gy" -> bau (Kollision)
    this.bauModus = null;                   // Bau-Typ, solange man eine Kachel zum Platzieren wählt
    this._siedlerNr = 0;
    this.kam = { x: 0, y: 0, zoom: this.startZoom() };
    this.held = { x: 22, y: 16 };
    this.pfad = []; this.ziel = null; this.marke = null; this.knoten = [];
    this.beute = { erz: 0, holz: 0, fleisch: 0, federn: 0, splitter: 0, eier: 0, haut: 0, funke: 0, schleie: 0, hecht: 0, aal: 0 };
    this.leer = new Map();                 // "gx,gy" -> Zeitpunkt der Erschoepfung
    this.vorrat = new Map();               // "gx,gy" -> Restmenge
    this.eier = [];                        // {x, y, ab, gebiet, huhn}
    this.abbau = null;                     // {key, o, gx, gy, ab, bis, dauer}
    this.kampfZiel = null; this.kampfZeit = 0; this.gegnerZeit = 0;
    this.koennen = { bergbau: 0, holzfaellen: 0, kampf: 0, sammeln: 0, fischen: 0, koehlern: 0 };
    this.heldLeben = 40; this.heldMax = 40; this.ep = 0; this.flug = []; this.kraft = 100;
    this.karteZoom = 1; this.zeigerJetzt = null; this.kontextEl = null;
    this.npcs = [];
    this.tasten = new Set();
    this.banner = null; this.meldung = null;
    this.frames = 0; this.fpsZeit = 0; this.fps = 60; this.statZeit = 0; this.scanZeit = 0; this.letzte = 0; this.schritt = 0;
    this.quest = QUESTS[0];
    this.karteAn = false; this.menu = null;
    this.blick = { x: 0, y: 1 };
    this.maus = null;
    this.laeuft = false;
    this.pausiert = false;                 // wahr, solange ein Menue/Weltkarte offen ist
    this.gespeichert = opts.zustand || null; // {held, drinnen, entdeckt, beute}
  }

  // Weltzustand fuer den Spielstand (Position, entdeckte Gebiete, Beute-Zaehler).
  zustandHolen() {
    const siedler = this.npcs.filter((n) => n.siedler).map((n) => ({
      x: n.x, y: n.y, gebiet: n.gebiet, job: n.job, zustand: "suche",
      heim: n.heim ? { gx: n.heim.gx, gy: n.heim.gy } : null,
      rock: n.rock, tuch: n.tuch, haar: n.haar, nr: n.nr,
    }));
    const bauten = this.bauten.map((b) => ({ typ: b.typ, gx: b.gx, gy: b.gy, gebiet: b.gebiet, rest: b.rest, fertigGemeldet: !!b.fertigGemeldet }));
    return { held: { x: this.held.x, y: this.held.y }, drinnen: this.drinnen, entdeckt: [...this.entdeckt], frei: [...this.frei], beute: { ...this.beute }, lager: { ...this.lager }, bauten, siedler };
  }
  zustandLaden(z) {
    if (!z) return;
    if (Array.isArray(z.entdeckt)) this.entdeckt = new Set(z.entdeckt.length ? z.entdeckt : ["espenhain"]);
    if (Array.isArray(z.frei)) this.frei = new Set(z.frei);
    for (const id of this.frei) this.entferneSperrtore(this.gebiete.get(id));   // freigeschaltete Tore weg
    if (z.lager) this.lager = { holz: 0, stein: 0, ...z.lager };
    if (Array.isArray(z.bauten)) {
      this.bauten = []; this.bauBelegt = new Map();
      for (const b of z.bauten) { const bau = { typ: b.typ, gx: b.gx, gy: b.gy, gebiet: b.gebiet, rest: b.rest || 0, fertigGemeldet: !!b.fertigGemeldet }; this.bauten.push(bau); this.bauBelegt.set(b.gx + "," + b.gy, bau); }
    }
    if (Array.isArray(z.siedler)) for (const s of z.siedler) this.siedlerErzeugen(s.gebiet, s.x, s.y, s);
    if (z.beute) Object.assign(this.beute, z.beute);
    if (z.drinnen && this.gebiete.has(z.drinnen)) this.drinnen = z.drinnen;
    if (z.held && Number.isFinite(z.held.x) && Number.isFinite(z.held.y)) this.held = { x: z.held.x, y: z.held.y };
    this.letztesGebiet = null;
    this.zentriere();
    const g = this.gebietBei(Math.round(this.held.x), Math.round(this.held.y));
    if (g) { this.letztesGebiet = g.id; this.zeigeBanner(g.def.name, g.def.art); }
  }

  geraetAusBreite() {
    const w = (typeof window !== "undefined" ? window.innerWidth : 1200);
    return w < 720 ? "handy" : w < 1060 ? "tablet" : "desktop";
  }
  startZoom() { const g = this.geraet; return g === "handy" ? 0.8 : g === "tablet" ? 0.92 : 1; }
  setGeraet(id) { this.geraet = id; this.kam.zoom = this.startZoom(); }

  tempo() { return Math.max(2, Math.min(10, this.laufTempo ?? 4.8)); }

  // ---------- Start / Stop ----------
  start() {
    for (const def of GEBIETE) this.gebiete.set(def.id, this.baueGebiet(def));
    this.npcs = [];
    for (const geb of this.gebiete.values()) {
      const KLEID = [
        { rock: "#48566a", tuch: "#5d6d80", haar: "#2b2118", werkzeug: false },
        { rock: "#6b4a5c", tuch: "#84607a", haar: "#3a2418", werkzeug: false },
        { rock: "#4c5a3a", tuch: "#61724a", haar: "#4a3520", werkzeug: true },
        { rock: "#5a4530", tuch: "#75593a", haar: "#241a12", werkzeug: true }
      ];
      for (const o of geb.objekte) {
        if (o.t === "npc") {
          const k = KLEID[this.npcs.length % KLEID.length];
          this.npcs.push({ gebiet: geb.id, x: geb.ox + o.x, y: geb.oy + o.y, hx: geb.ox + o.x, hy: geb.oy + o.y, name: o.name, rede: o.rede, ziel: null, warte: Math.random() * 3, phase: Math.random() * 6, blick: { x: 0, y: 1 }, ...k });
        } else if (o.t === "gegner" || o.t === "tier") {
          const art = o.art || (o.t === "tier" ? "huhn" : "frostkriecher");
          const Gg = GEGNER[art] || GEGNER.frostkriecher;
          this.npcs.push({
            gebiet: geb.id, gegner: true, art, x: geb.ox + o.x, y: geb.oy + o.y, hx: geb.ox + o.x, hy: geb.oy + o.y,
            name: Gg.name, stufe: Gg.stufe, leben: Gg.leben, maxLeben: Gg.leben, tempo: Gg.tempo, revier: Gg.revier,
            zone: o.zone ? { x0: geb.ox + o.zone.x0, y0: geb.oy + o.zone.y0, x1: geb.ox + o.zone.x1, y1: geb.oy + o.zone.y1 } : null,
            zahm: !Gg.feind, ziel: null, warte: Math.random() * 4, phase: Math.random() * 6, blick: { x: 0, y: 1 }
          });
        }
      }
    }
    const start = this.gebiete.get("espenhain");
    this.held = { x: start.ox + start.def.start.x, y: start.oy + start.def.start.y };
    this.zentriere();
    this.zeigeBanner("Espenhain", "Dorf · Schmiede");
    if (this.gespeichert) this.zustandLaden(this.gespeichert);
    const cv = this.leinwand;
    if (cv) {
      cv.addEventListener("pointerdown", this.zugStart);
      cv.addEventListener("contextmenu", this.kontext);
      cv.addEventListener("wheel", this.rad, { passive: false });
    }
    window.addEventListener("pointermove", this.zugZieh);
    window.addEventListener("pointerup", this.zugEnde);
    window.addEventListener("keydown", this.tasteAb);
    window.addEventListener("keyup", this.tasteAuf);
    this.laeuft = true;
    this.schleife = (t) => { if (!this.laeuft) return; this.zeichne(t); requestAnimationFrame(this.schleife); };
    requestAnimationFrame(this.schleife);
  }
  stop() {
    this.laeuft = false;
    clearTimeout(this._langTimer);
    this.schliesseKontext();
    const cv = this.leinwand;
    if (cv) { cv.removeEventListener("pointerdown", this.zugStart); cv.removeEventListener("wheel", this.rad); cv.removeEventListener("contextmenu", this.kontext); }
    window.removeEventListener("pointermove", this.zugZieh);
    window.removeEventListener("pointerup", this.zugEnde);
    window.removeEventListener("keydown", this.tasteAb);
    window.removeEventListener("keyup", this.tasteAuf);
  }

  // ---------- Gebiet aus Handbau-Daten ----------
  baueGebiet(def) {
    const t = new Uint8Array(def.w * def.h).fill(def.grund);
    const setz = (x, y, v) => { if (x >= 0 && y >= 0 && x < def.w && y < def.h) t[y * def.w + x] = v; };
    for (const op of def.mal || []) {
      if (op.f === "rect") {
        // Draussen bekommen Rechtecke eine ausgefranste Kante — drinnen bleiben Raeume exakt
        const weich = !def.innen && !op.hart;
        for (let y = op.y; y < op.y + op.h; y++) for (let x = op.x; x < op.x + op.w; x++) {
          if (weich) {
            const rd = Math.min(x - op.x, op.x + op.w - 1 - x, y - op.y, op.y + op.h - 1 - y);
            if (rd === 0 && h2(x, y, 5) < 0.44) continue;
          }
          setz(x, y, op.t);
        }
        if (weich) {
          for (let y = op.y - 1; y <= op.y + op.h; y++) for (let x = op.x - 1; x <= op.x + op.w; x++) {
            const drin = x >= op.x && x < op.x + op.w && y >= op.y && y < op.y + op.h;
            if (drin || x < 0 || y < 0 || x >= def.w || y >= def.h) continue;
            if (t[y * def.w + x] !== def.grund) continue;
            if (h2(x, y, 6) > 0.7) setz(x, y, op.t);
          }
        }
      }
      else if (op.f === "blob") {
        for (let y = op.y - op.ry - 1; y <= op.y + op.ry + 1; y++) for (let x = op.x - op.rx - 1; x <= op.x + op.rx + 1; x++) {
          const dx = (x - op.x) / op.rx, dy = (y - op.y) / op.ry;
          const rand = 0.82 + h2(x, y, 3) * 0.34;
          if (dx * dx + dy * dy <= rand) setz(x, y, op.t);
        }
      } else if (op.f === "weg") {
        for (let i = 0; i < op.p.length - 1; i++) {
          const [x0, y0] = op.p[i], [x1, y1] = op.p[i + 1];
          const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
          for (let s = 0; s <= n; s++) {
            const cx = x0 + (x1 - x0) * s / n, cy = y0 + (y1 - y0) * s / n;
            const b = op.b / 2;
            for (let dy = -Math.ceil(b); dy <= Math.ceil(b); dy++) for (let dx = -Math.ceil(b); dx <= Math.ceil(b); dx++) {
              const px = Math.round(cx + dx), py = Math.round(cy + dy);
              if (Math.hypot(cx - px, cy - py) <= b + h2(px, py, 8) * 0.5) setz(px, py, op.t);
            }
          }
        }
      } else if (op.f === "streu") {
        for (let y = op.y; y < op.y + op.h; y++) for (let x = op.x; x < op.x + op.w; x++) if (h2(x, y, op.s) < op.d) setz(x, y, op.t);
      }
    }
    const objekte = (def.objekte || []).slice();
    const zonen = objekte.filter(o => o.t === "weide").map(o => ({ x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1 }));
    const zoneVon = (x, y) => {
      const z = zonen.find(z => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1);
      return z ? { x0: z.x0 + 1, y0: z.y0 + 1, x1: z.x1 - 1, y1: z.y1 - 1 } : null;
    };
    const raus = [];
    for (const o of objekte) {
      if (o.t === "zaun") { for (let i = 0; i < o.len; i++) raus.push({ t: "zaunteil", dir: o.dir, x: o.dir === "x" ? o.x + i : o.x, y: o.dir === "x" ? o.y : o.y + i }); }
      else if (o.t === "weide") {
        const frei = new Set((o.tore || []).map(([x, y]) => x + "," + y));
        for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) {
          const wx1 = x === o.x0 || x === o.x1, wy1 = y === o.y0 || y === o.y1;
          if (!wx1 && !wy1) continue;
          if (frei.has(x + "," + y)) continue;
          raus.push({ t: "latte", dir: wy1 ? "x" : "y", x, y });
        }
      }
      else if (o.t === "ring") {
        const frei = new Set((o.tore || []).map(([x, y]) => x + "," + y));
        for (let y = o.y0; y <= o.y1; y++) for (let x = o.x0; x <= o.x1; x++) {
          const wx1 = x === o.x0 || x === o.x1, wy1 = y === o.y0 || y === o.y1;
          if (!wx1 && !wy1) continue;
          if (frei.has(x + "," + y)) continue;
          raus.push({ t: "zaunteil", dir: wy1 ? "x" : "y", x, y });
        }
      }
      else if (o.t === "tier" || o.t === "gegner") {
        const z = zoneVon(o.x, o.y);
        raus.push(z ? { ...o, zone: z } : o);
      }
      else raus.push(o);
    }
    const imGebiet = (x, y) => x >= 0 && y >= 0 && x < def.w && y < def.h;
    const passt = (o, x, y) => {
      if (!imGebiet(x, y)) return false;
      const b = t[y * def.w + x];
      if (b === WA) return o.t === "steg" || o.t === "wehr" || o.t === "bruecke" || o.t === "fischplatz";
      if (o.zone && (x < o.zone.x0 || x > o.zone.x1 || y < o.zone.y0 || y > o.zone.y1)) return false;
      return true;
    };
    const nach = new Map();
    const fest = [];
    for (const o of raus) {
      let x = o.x, y = o.y;
      const frei = (px, py) => !nach.has(px + "," + py);
      if (!passt(o, x, y) || !frei(x, y)) {
        if (o.t === "latte" || o.t === "zaunteil") continue;
        let ziel = null;
        for (let r = 1; r <= 4 && !ziel; r++) {
          for (let dy = -r; dy <= r && !ziel; dy++) for (let dx = -r; dx <= r && !ziel; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            if (passt(o, x + dx, y + dy) && frei(x + dx, y + dy)) ziel = [x + dx, y + dy];
          }
        }
        if (!ziel) { console.warn("[" + def.id + "] " + o.t + " auf " + x + "," + y + " nicht platzierbar"); continue; }
        x = ziel[0]; y = ziel[1];
      }
      const gesetzt = (x !== o.x || y !== o.y) ? { ...o, x, y } : o;
      nach.set(x + "," + y, gesetzt);
      fest.push(gesetzt);
    }
    const belegt = new Map();
    for (const o of fest) if (BLOCKER[o.t] || o.t === "zaunteil") belegt.set(o.x + "," + o.y, o);
    const zaunArt = new Map();
    for (const o of fest) if (o.t === "latte" || o.t === "zaunteil") zaunArt.set(o.x + "," + o.y, o.t);
    for (const o of fest) {
      if (o.t !== "latte" && o.t !== "zaunteil") continue;
      o.verb = {
        ox: zaunArt.get((o.x + 1) + "," + o.y) === o.t,
        mx: zaunArt.get((o.x - 1) + "," + o.y) === o.t,
        oy: zaunArt.get(o.x + "," + (o.y + 1)) === o.t,
        my: zaunArt.get(o.x + "," + (o.y - 1)) === o.t
      };
    }
    const mm = document.createElement("canvas"); mm.width = def.w; mm.height = def.h;
    const mg = mm.getContext("2d");
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      mg.fillStyle = palTon(t[y * def.w + x], 0.4);
      mg.fillRect(x, y, 1, 1);
    }
    for (const o of fest) {
      if (o.t === "huette" || o.t === "schmiede" || o.t === "schmelze" || o.t === "werkstatt" || o.t === "muehle" || o.t === "hoehle" || o.t === "wehr" || o.t === "stall") { mg.fillStyle = "#e6bc52"; mg.fillRect(o.x - 1, o.y - 1, 3, 3); }
      else if (o.t === "ader") { mg.fillStyle = (ERZE[o.erz] || ERZE.kupfer).farbe; mg.fillRect(o.x, o.y, 2, 2); }
      else if (o.t === "gegner") { mg.fillStyle = "#a8483c"; mg.fillRect(o.x, o.y, 2, 2); }
    }
    return { id: def.id, def, ox: def.ox, oy: def.oy, w: def.w, h: def.h, t, objekte: fest, belegt, nach, mm, chunks: new Map(), innen: !!def.innen };
  }

  aktiveGebiete() {
    if (this.drinnen) return [this.gebiete.get(this.drinnen)];
    const aus = [];
    for (const g of this.gebiete.values()) if (!g.innen) aus.push(g);
    return aus;
  }
  gebietBei(wx, wy) {
    for (const g of this.aktiveGebiete()) {
      const lx = wx - g.ox, ly = wy - g.oy;
      if (lx >= 0 && ly >= 0 && lx < g.w && ly < g.h) return g;
    }
    return null;
  }
  bodenAt(wx, wy) {
    const g = this.gebietBei(wx, wy);
    if (!g) return VOID;
    return g.t[(wy - g.oy) * g.w + (wx - g.ox)];
  }
  objektBei(wx, wy) {
    const g = this.gebietBei(wx, wy);
    if (!g) return null;
    const o = g.nach.get((wx - g.ox) + "," + (wy - g.oy));
    return o ? { ...o, gx: wx, gy: wy, gebiet: g } : null;
  }
  // Naechstes Gebaeude mit Untermenue/Tuer um einen Klickpunkt (Sprites ragen nach oben).
  bauNah(px, py) {
    let best = null, bd = 99;
    const pruef = (gx, gy, o) => {
      const tief = (gx + gy) - (px + py);
      const quer = (gx - gy) - (px - py);
      if (tief < -0.4 || tief > 3.6) return;
      if (Math.abs(quer) > 1.4) return;
      const d = Math.hypot(quer, tief);
      if (d < bd) { bd = d; best = o; }
    };
    for (const g of this.aktiveGebiete()) {
      for (const o of g.objekte) {
        if (!o.menu && !o.tuer && o.t !== "sperrtor") continue;
        pruef(g.ox + o.x, g.oy + o.y, { ...o, gx: g.ox + o.x, gy: g.oy + o.y, gebiet: g });
      }
    }
    // Vom Helden errichtete, fertige Werkbänke (Schmiede/Schmelze/Werkstatt/Köhlerei/…) sind
    // ebenso über ihren hohen Sprite antippbar.
    for (const bau of this.fertigeBauten(px, py)) pruef(bau.gx, bau.gy, bau);
    return best;
  }
  // Synthetische Nutz-Objekte aus fertigen Kolonie-Bauten (mit Menü/Funktion) im aktiven Gebiet.
  fertigeBauten(px, py) {
    const raus = [];
    for (const bau of this.bauten) {
      if (!bau.fertigGemeldet) continue;
      const def = BAU_DEF[bau.typ]; if (!def || !def.sprite) continue;
      if (this.drinnen ? bau.gebiet !== this.drinnen : this.gebiete.get(bau.gebiet)?.innen) continue;
      if (px != null && Math.hypot(bau.gx - px, bau.gy - py) > 6) continue;
      raus.push({ t: bau.typ, menu: def.menu || null, gx: bau.gx, gy: bau.gy, gebiet: this.gebiete.get(bau.gebiet), label: def.name });
    }
    return raus;
  }
  begehbar(wx, wy) {
    const g = this.gebietBei(wx, wy);
    if (!g) return false;
    if (g.def.gesperrt && !this.frei.has(g.id)) return false;   // gesperrtes Gebiet: nicht betretbar
    const lk = (wx - g.ox) + "," + (wy - g.oy);
    const tt = g.t[(wy - g.oy) * g.w + (wx - g.ox)];
    if (tt === VOID) return false;
    if (tt === WA) {
      const ob = g.nach.get(lk);
      return !!(ob && (ob.t === "bruecke" || ob.t === "steg"));
    }
    const o = g.belegt.get((wx - g.ox) + "," + (wy - g.oy));
    if (o && BLOCKER[o.t] && !(o.t === "sperrtor" && this.frei.has(g.id))) return false;   // offenes Tor: begehbar
    if (o && o.t === "zaunteil") return false;
    if (this.bauBelegt.has(wx + "," + wy)) return false;   // Kolonie-Gebäude blockieren
    return true;
  }
  // Ist ein Gebiet begehbar/frei? (nicht gesperrt oder bereits freigeschaltet)
  gebietFrei(id) { const g = this.gebiete.get(id); return !(g && g.def.gesperrt) || this.frei.has(id); }
  anforderungVon(id) { const g = this.gebiete.get(id); return g && g.def.anforderung ? g.def.anforderung : null; }
  // Gebiet dauerhaft entsperren (spiel.js prüft die Anforderungen + zieht den Zoll ein).
  freischalten(id) {
    this.frei.add(id); this.entdeckt.add(id);
    const g = this.gebiete.get(id);
    this.entferneSperrtore(g);
    if (g) this.zeigeBanner(g.def.name + " freigeschaltet!", g.def.art);
  }
  // Sperrtore eines freigeschalteten Gebiets vollständig entfernen (kein Sprite, keine Kollision,
  // keine Interaktion) und die betroffenen Boden-Chunks neu backen lassen.
  entferneSperrtore(g) {
    if (!g) return;
    g.objekte = g.objekte.filter((o) => o.t !== "sperrtor");
    for (const [k, o] of g.nach) if (o && o.t === "sperrtor") g.nach.delete(k);
    for (const [k, o] of g.belegt) if (o && o.t === "sperrtor") g.belegt.delete(k);
    g.chunks.clear();                                   // Tor war eingebacken -> neu backen
    this._lru = this._lru.filter((e) => e.geb !== g);
  }

  // ---------- Kolonie (Stufe 1): bauen, Siedler, Holz-Jobs ----------
  freieNachbar(gx, gy) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]])
      if (this.begehbar(gx + dx, gy + dy)) return { x: gx + dx, y: gy + dy };
    return { x: gx, y: gy };
  }
  // Verfügbar = Kolonie-Lager + Held-Rucksack, je Rohstoff.
  vorhanden(id) { return (this.lager[id] || 0) + (this.onBestand(id) || 0); }
  kannBauen(typ) {
    const def = BAU_DEF[typ]; if (!def) return false;
    for (const [id, n] of Object.entries(def.kosten)) if (this.vorhanden(id) < n) return false;
    return true;
  }
  // Welche Rohstoffe fehlen (für die Bau-Meldung).
  fehlt(typ) {
    const def = BAU_DEF[typ]; if (!def) return [];
    return Object.entries(def.kosten).filter(([id, n]) => this.vorhanden(id) < n).map(([id]) => id);
  }
  starteBauModus(typ) { this.bauModus = BAU_DEF[typ] ? typ : null; }
  bauKachelOk(gx, gy) {
    if (!this.begehbar(gx, gy)) return false;
    if (this.bauBelegt.has(gx + "," + gy)) return false;
    if (Math.round(this.held.x) === gx && Math.round(this.held.y) === gy) return false;
    return true;
  }
  baue(typ, gx, gy) {
    const def = BAU_DEF[typ];
    if (!def) { this.onGebaut(false, typ, "Unbekannt"); return false; }
    if (!this.bauKachelOk(gx, gy)) { this.onGebaut(false, typ, "Hier lässt sich nicht bauen."); return false; }
    if (!this.kannBauen(typ)) { this.onGebaut(false, typ, "Nicht genug Baustoff."); return false; }
    // Kosten je Rohstoff abbuchen: erst aus dem Kolonie-Lager, Rest aus dem Held-Rucksack.
    for (const [id, n] of Object.entries(def.kosten)) {
      let rest = n;
      const ausLager = Math.min(rest, this.lager[id] || 0);
      this.lager[id] = (this.lager[id] || 0) - ausLager; rest -= ausLager;
      if (rest > 0) this.onVerbrauch(id, rest);
    }
    const geb = this.gebietBei(gx, gy);
    const bau = { typ, gx, gy, gebiet: geb ? geb.id : null, rest: def.bauzeit, fertigGemeldet: false };
    this.bauten.push(bau); this.bauBelegt.set(gx + "," + gy, bau);
    this.bauModus = null;
    this.onGebaut(true, typ, def.name);
    return true;
  }
  siedlerErzeugen(gebiet, x, y, daten) {
    const s = {
      siedler: true, gebiet, x, y, hx: Math.round(x), hy: Math.round(y),
      name: "Siedler", rede: "Ich schaffe, was du errichtest.",
      job: daten?.job || "idle", zustand: "suche", heim: daten?.heim || null, heimTile: null,
      tragt: 0, phase: Math.random() * 6, blick: { x: 0, y: 1 }, ziel: null, warte: Math.random(),
      tempo: 1.7, rock: daten?.rock || "#5a6a8a", tuch: daten?.tuch || "#8a6a3a", haar: daten?.haar || "#6a5238",
      nr: daten?.nr || (++this._siedlerNr),
    };
    if (s.heim) s.heimTile = this.freieNachbar(s.heim.gx, s.heim.gy);
    this.npcs.push(s);
    return s;
  }
  freierSiedler() { return this.npcs.find((n) => n.siedler && n.job === "idle"); }
  weiseArbeiterZu(bau) {
    const s = this.freierSiedler(); if (!s) return false;
    s.job = "holz"; s.heim = { gx: bau.gx, gy: bau.gy }; s.heimTile = this.freieNachbar(bau.gx, bau.gy); s.zustand = "suche";
    return true;
  }
  // Nächster NICHT erschöpfter Baum + eine Standkachel davor (echtes Fällen, dann weiter zum nächsten).
  naechsterBaum(n) {
    const geb = this.gebiete.get(n.gebiet); if (!geb) return null;
    let best = null, bd = 30 * 30;
    for (const o of geb.objekte) {
      if (o.t !== "baum" && o.t !== "tanne") continue;
      const gx = geb.ox + o.x, gy = geb.oy + o.y;
      if (this.leer.has(gx + "," + gy)) continue;   // schon gefällt -> nur Stumpf
      const d = (gx - n.x) * (gx - n.x) + (gy - n.y) * (gy - n.y);
      if (d < bd) { bd = d; best = { gx, gy, t: o.t }; }
    }
    if (!best) return null;
    const tile = this.freieNachbar(best.gx, best.gy);
    return { gx: best.gx, gy: best.gy, t: best.t, tx: tile.x, ty: tile.y };
  }
  // Ein Siedler schlägt einen Baum: Vorrat -1; ist er leer, bleibt der Stumpf (Chunk auffrischen).
  siedlerFaellt(bz, t) {
    if (!bz) return false;
    const key = bz.gx + "," + bz.gy;
    if (this.leer.has(key)) return false;
    const rest = (this.vorrat.has(key) ? this.vorrat.get(key) : maxVorrat({ t: bz.t })) - 1;
    if (rest <= 0) { this.vorrat.delete(key); this.leer.set(key, t); this.frischeKachel(bz.gx, bz.gy); }
    else this.vorrat.set(key, rest);
    return true;
  }
  bevoelkerung() { let c = 0; for (const n of this.npcs) if (n.siedler) c++; return c; }
  siedlerTempo() { return this.tempo() * SIEDLER_TEMPO_ANTEIL; }
  // Kolonie-Lager
  lagerSumme() { let s = 0; for (const k in this.lager) s += this.lager[k] || 0; return s; }
  lagerKapazitaet() {
    let cap = LAGER_BASIS;
    for (const bau of this.bauten) { if (!bau.fertigGemeldet) continue; const def = BAU_DEF[bau.typ]; if (def && def.kapazitaet) cap += def.kapazitaet; }
    return cap;
  }
  lagerVoll() { return this.lagerSumme() >= this.lagerKapazitaet(); }
  // Abgabestelle: nächster fertiger Lagerplatz (dort legen die Bewohner ab), sonst die Job-Hütte.
  deponierStelle(n) {
    let best = null, bd = Infinity;
    for (const bau of this.bauten) {
      if (!bau.fertigGemeldet || bau.gebiet !== n.gebiet) continue;
      if (!BAU_DEF[bau.typ]?.kapazitaet) continue;
      const d = (bau.gx - n.x) * (bau.gx - n.x) + (bau.gy - n.y) * (bau.gy - n.y);
      if (d < bd) { bd = d; best = bau; }
    }
    if (best) { const tile = this.freieNachbar(best.gx, best.gy); return { x: tile.x, y: tile.y }; }
    return n.heimTile;
  }
  bauTakt(t, dt) {
    for (const bau of this.bauten) {
      if (bau.fertigGemeldet) continue;
      // Der Held baut mit, wenn er nah an der Baustelle steht (und nicht kämpft). Arbeiter tragen
      // ihren Anteil in siedlerTakt bei. Ohne Bauende steht die Baustelle still.
      if (!this.kampfZiel && Math.hypot(bau.gx - this.held.x, bau.gy - this.held.y) <= BAU_REICH) bau.rest -= dt * 1000 * HELD_BAU_RATE;
      if (bau.rest <= 0) {
        bau.rest = 0; bau.fertigGemeldet = true;
        const def = BAU_DEF[bau.typ];
        if (def.siedler) for (let i = 0; i < def.siedler; i++) { const nb = this.freieNachbar(bau.gx, bau.gy); this.siedlerErzeugen(bau.gebiet, nb.x, nb.y, {}); }
        this.sag(def.name + " fertig.");
      }
    }
  }
  // Ein fertiges Job-Gebäude (z. B. Hütte), das noch keinen Arbeiter hat.
  offeneJobHuette(gebiet) {
    for (const bau of this.bauten) {
      if (bau.gebiet !== gebiet || !bau.fertigGemeldet) continue;
      const def = BAU_DEF[bau.typ]; if (!def.job) continue;
      if (!this.npcs.some((s) => s.siedler && s.job === def.job && s.heim && s.heim.gx === bau.gx && s.heim.gy === bau.gy)) return bau;
    }
    return null;
  }
  naechsteBaustelle(gebiet, n) {
    let best = null, bd = 44 * 44;
    for (const bau of this.bauten) {
      if (bau.gebiet !== gebiet || bau.fertigGemeldet) continue;
      const d = (bau.gx - n.x) * (bau.gx - n.x) + (bau.gy - n.y) * (bau.gy - n.y);
      if (d < bd) { bd = d; best = bau; }
    }
    return best;
  }
  siedlerGehZu(n, tx, ty, ankunft, dt) {
    const dist = Math.hypot(tx - n.x, ty - n.y);
    if (dist <= ankunft) { n.pfad = null; n.pfadZiel = null; n.ziel = null; return true; }
    const rx = Math.round(n.x), ry = Math.round(n.y);
    if (!n.pfad || !n.pfad.length || !n.pfadZiel || n.pfadZiel.x !== tx || n.pfadZiel.y !== ty) {
      // Weg neu berechnen; die eigene Kachel (weg liefert sie mit) rausfiltern.
      n.pfad = (this.weg(rx, ry, Math.round(tx), Math.round(ty)) || []).filter((p) => !(p.x === rx && p.y === ry));
      n.pfadZiel = { x: tx, y: ty };
    }
    // bereits erreichte Wegpunkte überspringen -> es wird garantiert bewegt
    while (n.pfad.length && Math.hypot(n.pfad[0].x - n.x, n.pfad[0].y - n.y) < 0.2) n.pfad.shift();
    if (!n.pfad.length) return dist <= ankunft + 1.2;
    const k = n.pfad[0], dx = k.x - n.x, dy = k.y - n.y, d = Math.hypot(dx, dy) || 1;
    n.ziel = k;
    const s = Math.min(d, this.siedlerTempo() * dt);
    n.x += dx / d * s; n.y += dy / d * s;
    n.blick = { x: dx / d, y: dy / d }; n.phase = (n.phase || 0) + s * 3.2;
    return false;
  }
  siedlerTakt(dt, t) {
    for (const n of this.npcs) {
      if (!n.siedler) continue;
      if (this.drinnen ? n.gebiet !== this.drinnen : this.gebiete.get(n.gebiet).innen) continue;

      // Job "bau": zur Baustelle laufen und mitbauen, bis sie fertig ist
      if (n.job === "bau") {
        if (!n.bauZiel || n.bauZiel.fertigGemeldet) { n.job = "idle"; n.bauZiel = null; n.pfad = null; n.ziel = null; continue; }
        if (n.zustand === "bauen") { n.bauZiel.rest -= dt * 1000 * ARBEITER_BAU_RATE; n.ziel = null; continue; }
        if (this.siedlerGehZu(n, n.bauTile.x, n.bauTile.y, 0.7, dt)) { n.zustand = "bauen"; n.ziel = null; }
        continue;
      }

      // Job "holz": nächsten Baum suchen -> hinlaufen -> wirklich fällen -> zum Lagerplatz -> ablegen.
      if (n.job === "holz" && n.heim) {
        n.rolle = "🪓 Holzfäller"; n.werkzeug = true;
        // Am Baum stehen und hacken; Baum fällen, wenn die Zeit um ist (dann geht's zum nächsten).
        if (n.zustand === "arbeit") {
          if (n.baumZiel) n.blick = { x: n.baumZiel.gx - n.x, y: n.baumZiel.gy - n.y };   // zum Baum schauen
          n.hackt = true;
          if (t >= n.arbeitBis) {
            n.hackt = false;
            if (n.baumZiel && this.siedlerFaellt(n.baumZiel, t)) { n.tragt = 1; n.zustand = "zurueck"; }
            else { n.baumZiel = null; n.zustand = "suche"; }   // Baum weg -> neuen suchen
            n.ziel = null;
          }
          continue;
        }
        if (n.zustand === "zurueck") {
          const dep = this.deponierStelle(n);
          if (this.siedlerGehZu(n, dep.x, dep.y, 0.6, dt)) { this.lager.holz += 1; n.tragt = 0; n.zustand = "suche"; this.onArbeit("holz"); }
          continue;
        }
        if (n.zustand === "geh" && n.baumZiel) {
          // Baum unterwegs von jemand anderem gefällt? -> neu suchen
          if (this.leer.has(n.baumZiel.gx + "," + n.baumZiel.gy)) { n.baumZiel = null; n.zustand = "suche"; n.pfad = null; continue; }
          if (this.siedlerGehZu(n, n.baumZiel.tx, n.baumZiel.ty, 0.6, dt)) { n.zustand = "arbeit"; n.arbeitBis = t + ARBEITER_HACK_MS; n.ziel = null; }
          continue;
        }
        // suche: Lager voll -> Pause (nichts mehr sammeln), sonst nächsten Baum ansteuern.
        n.hackt = false;
        if (this.lagerVoll()) { n.ziel = null; n.warte -= dt; if (n.warte <= 0) n.warte = 1.5; continue; }
        const b = this.naechsterBaum(n);
        if (b) { n.baumZiel = b; n.zustand = "geh"; n.pfad = null; }
        else { n.ziel = null; n.warte -= dt; if (n.warte <= 0) n.warte = 2; }   // kein Baum frei -> kurz warten
        continue;
      }

      // Job "idle": erst offene Job-Hütte besetzen, dann eine Baustelle bauen, sonst schlendern
      if (n.job === "idle") {
        n.rolle = "Siedler"; n.werkzeug = false; n.hackt = false;
        const hut = this.offeneJobHuette(n.gebiet);
        if (hut) { n.job = "holz"; n.heim = { gx: hut.gx, gy: hut.gy }; n.heimTile = this.freieNachbar(hut.gx, hut.gy); n.zustand = "suche"; n.pfad = null; continue; }
        const bau = this.naechsteBaustelle(n.gebiet, n);
        if (bau) { n.job = "bau"; n.rolle = "🔨 Bauhelfer"; n.bauZiel = bau; n.bauTile = this.freieNachbar(bau.gx, bau.gy); n.zustand = "geh"; n.pfad = null; continue; }
      }
      // nichts zu tun -> um den Spawnpunkt schlendern
      if (!n.ziel) { n.warte -= dt; if (n.warte > 0) continue; const zx = Math.round(n.hx + (Math.random() * 4 - 2)), zy = Math.round(n.hy + (Math.random() * 4 - 2)); if (this.begehbar(zx, zy)) n.ziel = { x: zx, y: zy }; n.warte = 2 + Math.random() * 3; continue; }
      const dx = n.ziel.x - n.x, dy = n.ziel.y - n.y, d = Math.hypot(dx, dy) || 1;
      if (d < 0.15) { n.ziel = null; continue; }
      const s = Math.min(d, this.siedlerTempo() * dt); n.x += dx / d * s; n.y += dy / d * s;
      n.blick = { x: dx / d, y: dy / d }; n.phase = (n.phase || 0) + s * 3.2;
    }
  }

  // ---------- Chunks ----------
  chunkHolen(geb, ccx, ccy) {
    const k = ccx + "," + ccy;
    let c = geb.chunks.get(k);
    if (c) {
      const i = this._lru.findIndex(e => e.geb === geb && e.k === k);
      if (i >= 0) this._lru.push(this._lru.splice(i, 1)[0]);   // als zuletzt genutzt ans Ende
      return c;
    }
    c = this.backeChunk(geb, ccx, ccy);
    geb.chunks.set(k, c);
    this._lru.push({ geb, k });
    // Nur begrenzt viele Chunk-Canvas behalten, sonst verwirft iOS/WebKit bei Speicherdruck
    // die aeltesten -> sie zeichnen sich leer/dunkel ("abgeschnitten, dann Wasser").
    const CAP = 64;
    while (this._lru.length > CAP) {
      const alt = this._lru.shift();
      alt.geb.chunks.delete(alt.k);
    }
    return c;
  }
  // Farbe einer Kachel inkl. Tonschwankung und Wassertiefe (fuers weiche Farbfeld)
  kachelFarbe(geb, wx, wy) {
    let typ = this.bodenAt(wx, wy);
    if (typ === VOID) {
      const lx = Math.max(0, Math.min(geb.w - 1, wx - geb.ox));
      const ly = Math.max(0, Math.min(geb.h - 1, wy - geb.oy));
      typ = geb.t[ly * geb.w + lx];
    }
    const c = bodenRGBv(typ);
    let d = (h2(wx, wy, 1) - 0.5) * 13 + (h2(wx, wy, 2) - 0.5) * 7;
    if (typ === WA) {
      let w = 0;
      if (this.bodenAt(wx + 1, wy) === WA) w++;
      if (this.bodenAt(wx - 1, wy) === WA) w++;
      if (this.bodenAt(wx, wy + 1) === WA) w++;
      if (this.bodenAt(wx, wy - 1) === WA) w++;
      d = -8 - w * 7 + (h2(wx, wy, 9) - 0.5) * 6;
    }
    if (geb.id === "gluttal") {
      const base = [c[0] + d, c[1] + d, c[2] + d];
      if (typ !== FE && typ !== ST) return base;             // Gras/Moor/Wasser natürlich lassen -> nahtloser Nachbar-Anschluss
      const lf = Math.max(0, Math.min(1, ((wx - geb.ox) - 2) / 18)); // 0 an der Westkante -> 1 tief im Inneren
      return [Math.min(255, base[0] + 30 * lf), base[1] * (1 - 0.3 * lf), base[2] * (1 - 0.42 * lf)];
    }
    return [c[0] + d, c[1] + d, c[2] + d];
  }
  // Glühende Lava-Risse/-Tümpel für den Vulkanboden (statisch in den Chunk gebacken).
  lavaAkzent(g, X, Y, wx, wy, faktor) {
    const f = faktor == null ? 1 : faktor;
    const a = h2(wx, wy, 71);
    if (a > 0.88 - 0.12 * f) {           // Lava-Tümpel: selten am Rand, häufiger tief drinnen
      const rg = g.createRadialGradient(X, Y, 0, X, Y, 20);
      rg.addColorStop(0, "rgba(255,214,120," + (0.95 * f).toFixed(3) + ")");
      rg.addColorStop(0.4, "rgba(240,135,44," + (0.8 * f).toFixed(3) + ")");
      rg.addColorStop(1, "rgba(120,30,10,0)");
      g.save(); g.fillStyle = rg; g.beginPath(); g.ellipse(X, Y, 20, 10, 0, 0, TAU); g.fill(); g.restore();
    } else if (a > 0.55 - 0.25 * f) {    // Glut-Risse
      const jx = (h2(wx, wy, 73) - 0.5) * 20, jy = (h2(wx, wy, 74) - 0.5) * 10;
      g.save(); g.globalAlpha = 0.7 * f; g.strokeStyle = "#e0602a"; g.lineWidth = 1.6; g.lineCap = "round";
      g.beginPath(); g.moveTo(X + jx - 8, Y + jy - 2); g.lineTo(X + jx, Y + jy + 3); g.lineTo(X + jx + 7, Y + jy - 1); g.stroke();
      g.globalAlpha = 0.5 * f; g.strokeStyle = "#ffcf7a"; g.lineWidth = 0.8;
      g.beginPath(); g.moveTo(X + jx - 6, Y + jy - 1); g.lineTo(X + jx + 5, Y + jy); g.stroke();
      g.restore();
    }
  }
  // Weicher Bodenverlauf je Chunk: Gauss-Farbfeld -> bilinear -> in Isoraum, mit Chunk-/Gebietsmaske.
  malGrund(g, geb, ccx, ccy) {
    const S = 2, M = 4;
    const n = (CH + 4) * S, bx0 = geb.ox + ccx * CH, by0 = geb.oy + ccy * CH;
    // Frische Hilfs-Canvas je Chunk (NICHT wiederverwenden!): auf WebKit/iOS zeichnet drawImage
    // verzoegert; geteilte Hilfs-Canvas werden vom naechsten Chunk ueberschrieben, bevor der
    // vorige fertig ist -> einzelne Chunks werden flach/leer gebacken. Frische Canvas = kein Rennen.
    const kl = document.createElement("canvas"); kl.width = kl.height = n;
    const gr = document.createElement("canvas"); gr.width = gr.height = n * M;
    const kc = kl.getContext("2d");
    const img = kc.createImageData(n, n);
    for (let py = 0; py < n; py++) for (let px = 0; px < n; px++) {
      const tx = bx0 - 2.5 + (px + 0.5) / S, ty = by0 - 2.5 + (py + 0.5) / S;
      const bx = Math.round(tx), by = Math.round(ty);
      let rs = 0, gs = 0, bs = 0, ws = 0;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const ix = bx + ox, iy = by + oy;
        const dx = ix - tx, dy = iy - ty;
        const w = Math.exp(-(dx * dx + dy * dy) / 0.4);
        const c = this.kachelFarbe(geb, ix, iy);
        rs += c[0] * w; gs += c[1] * w; bs += c[2] * w; ws += w;
      }
      const i = (py * n + px) * 4;
      img.data[i] = Math.max(0, Math.min(255, rs / ws));
      img.data[i + 1] = Math.max(0, Math.min(255, gs / ws));
      img.data[i + 2] = Math.max(0, Math.min(255, bs / ws));
      img.data[i + 3] = 255;
    }
    kc.putImageData(img, 0, 0);
    const gc = gr.getContext("2d");
    gc.imageSmoothingEnabled = true; gc.imageSmoothingQuality = "high";
    gc.clearRect(0, 0, gr.width, gr.height);
    gc.drawImage(kl, 0, 0, gr.width, gr.height);

    const P = (tx, ty) => [(tx - ty) * HW, (tx + ty) * HH];
    const mx = bx0 + CH / 2 - 0.5, my = by0 + CH / 2 - 0.5, e = 0.04;
    const q = [[bx0 - 0.5, by0 - 0.5], [bx0 + CH - 0.5, by0 - 0.5],
               [bx0 + CH - 0.5, by0 + CH - 0.5], [bx0 - 0.5, by0 + CH - 0.5]]
      .map(p => P(mx + (p[0] - mx) * (1 + e), my + (p[1] - my) * (1 + e)));
    g.save();
    g.beginPath(); g.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i < 4; i++) g.lineTo(q[i][0], q[i][1]);
    g.closePath(); g.clip();
    const ge = 0.08;
    const gq = [[geb.ox - 0.5 - ge, geb.oy - 0.5 - ge], [geb.ox + geb.w - 0.5 + ge, geb.oy - 0.5 - ge],
                [geb.ox + geb.w - 0.5 + ge, geb.oy + geb.h - 0.5 + ge], [geb.ox - 0.5 - ge, geb.oy + geb.h - 0.5 + ge]].map(p => P(p[0], p[1]));
    g.beginPath(); g.moveTo(gq[0][0], gq[0][1]);
    for (let i = 1; i < 4; i++) g.lineTo(gq[i][0], gq[i][1]);
    g.closePath(); g.clip();
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
    const k = 1 / (M * S);
    g.transform(HW * k, HH * k, -HW * k, HH * k, (bx0 - by0) * HW, (bx0 + by0 - 5) * HH);
    g.drawImage(gr, 0, 0);
    g.restore();
  }
  backeChunk(geb, ccx, ccy) {
    const bx0 = geb.ox + ccx * CH, by0 = geb.oy + ccy * CH;
    const ox = (bx0 - by0 - (CH - 1)) * HW - HW - PADX;
    const oy = (bx0 + by0) * HH - HH - PADO;
    const cv = document.createElement("canvas");
    cv.width = CW + PADX * 2; cv.height = CHH + PADO + PADU;
    const g = cv.getContext("2d");
    g.translate(-ox, -oy);
    this.malGrund(g, geb, ccx, ccy);
    for (let d = 0; d <= (CH - 1) * 2; d++) {
      for (let i = 0; i <= d; i++) {
        const lx = i, ly = d - i;
        if (lx >= CH || ly >= CH) continue;
        const gx = ccx * CH + lx, gy = ccy * CH + ly;
        if (gx >= geb.w || gy >= geb.h) continue;
        const wx = geb.ox + gx, wy = geb.oy + gy;
        const typ = geb.t[gy * geb.w + gx];
        const X = (wx - wy) * HW, Y = (wx + wy) * HH;
        const r = h2(wx, wy, 1);
        const o = geb.nach.get(gx + "," + gy);
        const belegt = !!o;
        const nb = { ost: this.bodenAt(wx + 1, wy), sued: this.bodenAt(wx, wy + 1), west: this.bodenAt(wx - 1, wy), nord: this.bodenAt(wx, wy - 1) };

        if (geb.id === "gluttal" && (typ === FE || typ === ST) && !belegt) {
          const lf = Math.max(0, Math.min(1, ((wx - geb.ox) - 3) / 16));   // Lava wächst nach innen
          if (lf > 0.03) this.lavaAkzent(g, X, Y, wx, wy, lf);
        }

        if (typ === WA) {
          eWasserKachel(g, X, Y, wx, wy, nb);
          if (o && o.t !== "fischplatz") this.malObjekt(g, o, X, Y, 0, wx + "," + wy);   // Fischplatz laeuft live
          continue;
        }

        // Boden liegt bereits als weiches Farbfeld (malGrund) — hier nur noch Beiwerk

        if (typ === FE) {
          if (!belegt && r > 0.3) eFelsKachel(g, X, Y, wx, wy);
          if (o) this.malObjekt(g, o, X, Y, 0, wx + "," + wy);
          continue;
        }

        if (typ === WG || typ === ST) {
          const n = r > 0.5 ? 2 : 1;
          for (let i = 0; i < n; i++) {
            const a = h2(wx, wy, 20 + i), b = h2(wx, wy, 40 + i);
            g.save(); g.globalAlpha = 0.55;
            g.fillStyle = b > 0.5 ? "#94866a" : "#6d6047";
            g.beginPath(); g.ellipse(X + (a - 0.5) * 34, Y + (b - 0.5) * 16, 4 + a * 4, 2 + b * 2, 0, 0, TAU); g.fill();
            g.restore();
          }
        }
        if (typ === HO) {
          const isF = (lx, ly) => geb.nach.get(lx + "," + ly)?.t === "fischplatz";
          const fisch = { ost: isF(gx + 1, gy), west: isF(gx - 1, gy), sued: isF(gx, gy + 1), nord: isF(gx, gy - 1) };
          eHolzKachel(g, X, Y, wx, wy, nb, fisch);
        }
        if (typ === AC && r > 0.4) {
          g.save(); g.globalAlpha = 0.45; g.strokeStyle = "#463622"; g.lineWidth = 2.2;
          g.beginPath(); g.moveTo(X - 22, Y - 5); g.lineTo(X + 10, Y + 11); g.stroke(); g.restore();
          g.save(); g.globalAlpha = 0.5; g.strokeStyle = "#7e8e54"; g.lineWidth = 1.6;
          g.beginPath(); g.moveTo(X - 12, Y - 4); g.lineTo(X - 6, Y - 9); g.stroke(); g.restore();
        }
        if (typ === SN && r > 0.7) {
          g.save(); g.globalAlpha = 0.5; g.fillStyle = "#ffffff";
          g.beginPath(); g.ellipse(X + (h2(wx, wy, 11) - 0.5) * 16, Y + (h2(wx, wy, 19) - 0.5) * 8, 6, 3, 0, 0, TAU); g.fill(); g.restore();
        }

        const grasig = typ === G || typ === MO || typ === AC || typ === WB;
        const nass = nb.ost === WA || nb.sued === WA || nb.west === WA || nb.nord === WA;
        if (grasig && nass && h2(wx, wy, 213) > 0.4) eSchilf(g, X + (h2(wx, wy, 214) - 0.5) * 28, Y + (h2(wx, wy, 215) - 0.5) * 12, 0.8 + h2(wx, wy, 216) * 0.5);

        if (grasig && !belegt) {
          if (typ === MO) {                       // Moor: dichter, abwechslungsreicher Bewuchs
            const m = h2(wx, wy, 120), v = h2(wx, wy, 127);
            const jx = X + (h2(wx, wy, 121) - 0.5) * 24, jy = Y + (h2(wx, wy, 122) - 0.5) * 12;
            if (m > 0.94) eMoorbaum(g, jx, jy, v);
            else if (m > 0.88) eSchraeg(g, jx, jy, v);
            else if (m > 0.83) eUmgefallen(g, X + (h2(wx, wy, 121) - 0.5) * 12, Y + (h2(wx, wy, 122) - 0.5) * 7, v);
            else if (m > 0.78) eMorsch(g, jx, jy, v);
            else if (m > 0.70) ePfuetze(g, jx, jy, v);
            else if (m > 0.58) eTorfmoos(g, jx, jy, v);
            else if (m > 0.46) eWollgras(g, jx, jy, v);
            else if (m > 0.36) eMoorbusch(g, jx, jy, v);
            if (m < 0.7 && v > 0.72) eWollgras(g, X - (h2(wx, wy, 128) - 0.5) * 26, Y + (h2(wx, wy, 129) - 0.5) * 13, v);
          } else if (typ === WB) {
            const m = h2(wx, wy, 120);
            if (m > 0.955) eUmgefallen(g, X + (h2(wx, wy, 121) - 0.5) * 14, Y + (h2(wx, wy, 122) - 0.5) * 8, h2(wx, wy, 123));
            else if (m > 0.915) eMorsch(g, X + (h2(wx, wy, 124) - 0.5) * 24, Y + (h2(wx, wy, 125) - 0.5) * 12, h2(wx, wy, 126));
          }
          if (typ !== WB && r > 0.52) {
            const a = h2(wx, wy, 60);
            eBueschel(g, X + (a - 0.5) * 26, Y + (h2(wx, wy, 61) - 0.5) * 12, a);
          }
          const b1 = h2(wx, wy, 80);
          if (b1 > 0.93) eBlume(g, X + (h2(wx, wy, 81) - 0.5) * 30, Y + (h2(wx, wy, 82) - 0.5) * 14, b1, 0.62 + b1 * 0.28);
          if (h2(wx, wy, 83) > 0.9) { const a = h2(wx, wy, 84); eKiesel(g, X + (a - 0.5) * 32, Y + (h2(wx, wy, 85) - 0.5) * 15, a); }
        }

        if (typ === WB && !belegt) {
          const d1 = h2(wx, wy, 86);
          if (d1 > 0.87) eBusch(g, X + (h2(wx, wy, 87) - 0.5) * 26, Y + (h2(wx, wy, 88) - 0.5) * 12, d1, 0.8 + d1 * 0.45);
          else if (d1 > 0.81) ePilz(g, X + (h2(wx, wy, 89) - 0.5) * 28, Y + (h2(wx, wy, 90) - 0.5) * 12, 0.9 + d1 * 0.6);
          else if (d1 > 0.76) eStumpf(g, X + (h2(wx, wy, 91) - 0.5) * 24, Y + (h2(wx, wy, 92) - 0.5) * 12, 0.85 + d1 * 0.4);
          const n = h2(wx, wy, 3) < 0.78 ? (h2(wx, wy, 4) > 0.62 ? 2 : 1) : 0;
          for (let i = 0; i < n; i++) {
            const a = h2(wx, wy, 70 + i), b = h2(wx, wy, 90 + i), sk = 0.72 + a * 0.36;
            const px = X + (a - 0.5) * 30, py = Y + (b - 0.5) * 14;
            if (geb.id === "mooswehr" && b > 0.72) eEspe(g, px, py, sk); else eNadel(g, px, py, b, sk);
          }
        }

        if (o) this.malObjekt(g, o, X, Y, 0, wx + "," + wy);
      }
    }
    return { cv, ox, oy };
  }
  malObjekt(g, o, X, Y, t, key) {
    const r = h2(o.x, o.y, 7);
    const aus = key ? this.leer.has(key) : false;
    switch (o.t) {
      case "baum": if (aus) eStumpf(g, X, Y, 1.15); else eEspe(g, X, Y, 1); break;
      case "tanne": if (aus) eStumpf(g, X, Y, 1.15); else eNadel(g, X, Y, r, 1.05); break;
      case "fels": if (aus) { eKiesel(g, X - 5, Y + 2, 0.7); eKiesel(g, X + 6, Y, 0.5); eKiesel(g, X, Y + 4, 0.4); } else eFelsKachel(g, X, Y, o.x, o.y); break;
      case "ader": { if (aus) { eErzLeer(g, X, Y); break; } if ((o.erz || "kupfer") === "kupfer") { eErzKupfer(g, X, Y); break; } const e = ERZE[o.erz] || ERZE.kupfer; eErz(g, X, Y, e.c1, e.c2); break; }
      case "koehlerei": eKoehler(g, X, Y - 8, key ? this.meilerBrennt(key) : false); break;   // 8px anheben: Schatten sitzt auf der Kachel, Abbau-Ring bleibt unten frei
      case "haendler": eKutsche(g, X, Y); break;
      case "werkstatt": eWerkstatt(g, X, Y, t); break;
      case "sperrtor": eSperrtor(g, X, Y, t, this.frei.has(o.gebiet)); break;
      case "runenstein": eRunenstein(g, X, Y); break;
      case "fischplatz": eFischplatz(g, X, Y, t || 0, h2(o.x, o.y, 44)); break;
      case "huette": eHaus(g, X, Y, o.dach, o.kamin); break;
      case "taverne": eTaverne(g, X, Y, t); break;
      case "speicher": eSpeicher(g, X, Y); break;
      case "backofen": eBackofen(g, X, Y, t); break;
      case "holzstapel": eHolzstapel(g, X, Y); break;
      case "heuhaufen": eHeuhaufen(g, X, Y); break;
      case "karren": eKarren(g, X, Y); break;
      case "kisten": eKisten(g, X, Y, r); break;
      case "feuerstelle": eFeuerstelle(g, X, Y, t); break;
      case "beet": eBeet(g, X, Y, r); break;
      case "laterne": eLaterne(g, X, Y, t); break;
      case "bank": eBank(g, X, Y); break;
      case "schmiede": eSchmiede(g, X, Y, t); break;
      case "schmelze": eOfen(g, X, Y, t); break;
      case "muehle": g.save(); g.translate(X, Y); g.scale(1.28, 1.28); malMuehle(g, 0, 0); g.restore(); break;
      case "brunnen": eBrunnen(g, X, Y); break;
      case "zaunteil": ePalisade(g, X, Y, o.x, o.y, o.dir === "y" ? "y" : "x", o.verb); break;
      case "markt": eMarkt(g, X, Y); break;
      case "latte": eZaunLatte(g, X, Y, o.dir === "y" ? "y" : "x", o.verb); break;
      case "stall": eStall(g, X, Y); break;
      case "huehnerstall": eHuehnerstall(g, X, Y); break;
      case "trog": eTrog(g, X, Y); break;
      case "bruecke": eBruecke(g, X, Y, o.dir === "x" ? "x" : "y"); break;
      case "steg": malSteg(g, X, Y); break;
      case "hoehle": malHoehle(g, X, Y); break;
      case "wehr": malWehr(g, X, Y); break;
      case "schild": malSchild(g, X, Y); break;
      case "lager": malLager(g, X, Y); break;
      case "esse": malEsse(g, X, Y, t || 0); break;
      case "amboss": malAmboss(g, X, Y); break;
      case "truhe": malTruhe(g, X, Y); break;
      case "fass": malFass(g, X, Y); break;
      case "tuerInnen": {
        g.fillStyle = "rgba(255,220,150,.16)";
        g.beginPath(); g.moveTo(X, Y - HH); g.lineTo(X + HW, Y); g.lineTo(X, Y + HH); g.lineTo(X - HW, Y); g.closePath(); g.fill();
        break;
      }
    }
  }

  // ---------- Bewegung ----------
  kachelBei(px, py) { return { x: (px / HW + py / HH) / 2, y: (py / HH - px / HW) / 2 }; }
  zentriere() { this.kam.x = (this.held.x - this.held.y) * HW; this.kam.y = (this.held.x + this.held.y) * HH; }

  // Rechtsklick (Maus) -> "Was tun?"-Menue. Touch nutzt denselben Aufbau per Langdruck (kontextBei).
  kontext = (e) => { e.preventDefault(); this.kontextBei(e.clientX, e.clientY); };
  // Sammelt alle Ziele unter der Bildschirmstelle und bietet sie als "Was tun?"-Menue an.
  kontextBei(clientX, clientY) {
    if (this.pausiert) return;
    const cv = this.leinwand; if (!cv) return;
    const r = cv.getBoundingClientRect();
    const sx = this.kam.x + (clientX - r.left - r.width / 2) / this.kam.zoom;
    const sy = this.kam.y + (clientY - r.top - r.height / 2) / this.kam.zoom;
    const k = this.kachelBei(sx, sy);
    const kx = Math.round(k.x), ky = Math.round(k.y);
    const p = { x: sx, y: sy };
    const eintraege = [];
    for (const n of this.lebendeNpcs()) {
      const X = (n.x - n.y) * HW, Y = (n.x + n.y) * HH;
      const hoch = n.gegner ? (n.art === "huhn" ? 34 : 52) : 58;
      const halb = n.gegner ? (n.art === "huhn" ? 24 : 28) : 24;
      const mx = Math.max(0, Math.max(X - halb - p.x, p.x - (X + halb)));
      const my = Math.max(0, Math.max(Y - hoch - p.y, p.y - (Y + 16)));
      if (Math.hypot(mx, my) > 7) continue;
      eintraege.push({
        text: n.gegner ? (n.zahm ? "Jagen" : "Angreifen") : "Reden",
        name: n.gegner ? n.name + " (Stufe " + n.stufe + ")" : n.name,
        farbe: n.gegner ? "#e8968c" : "#7fb4d4",
        tun: () => { this.klickSchirm = { x: p.x, y: p.y }; this.laufeZu(Math.round(n.x), Math.round(n.y)); }
      });
    }
    for (const ei of this.eier) {
      const X = (ei.x - ei.y) * HW, Y = (ei.x + ei.y) * HH;
      if (Math.hypot(p.x - X, (p.y - (Y - 2)) * 1.8) > 18) continue;
      eintraege.push({ text: "Aufheben", name: "Ei", farbe: "#f3ead6", tun: () => this.zielEi(ei) });
    }
    const bau = this.objektBei(kx, ky) || this.bauNah(k.x, k.y);
    if (bau && NUTZBAR[bau.t]) {
      const nm = bau.t === "ader" ? (ERZE[bau.erz] || ERZE.kupfer).name
        : bau.t === "baum" || bau.t === "tanne" ? "Baum"
        : bau.t === "fels" ? "Fels"
        : bau.t === "fischplatz" ? "Fischgrund"
        : bau.label || (bau.t === "schmiede" ? "Schmiede" : bau.t === "schmelze" ? "Schmelzofen" : "Objekt");
      const tx = bau.t === "koehlerei" ? "Köhlern" : bau.t === "ader" ? "Abbauen" : bau.t === "fels" ? "Stein brechen" : bau.t === "fischplatz" ? "Angeln" : bau.t === "baum" || bau.t === "tanne" ? "Holz schlagen" : bau.menu ? "Öffnen" : bau.tuer ? "Betreten" : "Benutzen";
      eintraege.push({ text: tx, name: nm, farbe: "#e6bc52", tun: () => this.laufeZu(bau.gx != null ? bau.gx : kx, bau.gy != null ? bau.gy : ky) });
    }
    eintraege.push({ text: "Hierher gehen", name: "", farbe: "#a99a82", tun: () => { this.klickWelt = { x: k.x, y: k.y }; this.laufeZu(kx, ky); } });
    if (eintraege.length < 2) { this.schliesseKontext(); return; }
    this.zeigeKontext(eintraege, clientX, clientY);
  }
  zeigeKontext(eintraege, cx, cy) {
    this.schliesseKontext();
    if (typeof document === "undefined") return;
    const box = document.createElement("div");
    box.style.cssText = "position:fixed;z-index:60;left:" + cx + "px;top:" + cy + "px;min-width:150px;max-width:230px;"
      + "border-radius:9px;border:1px solid #4a3a26;background:rgba(12,11,8,.96);box-shadow:0 12px 30px rgba(0,0,0,.6);"
      + "padding:6px;font-family:'Nunito',sans-serif;overflow:hidden";
    const kopf = document.createElement("div");
    kopf.textContent = "WAS TUN?";
    kopf.style.cssText = "font-size:8.5px;font-weight:900;letter-spacing:.08em;color:#7d7263;padding:3px 7px 5px";
    box.appendChild(kopf);
    for (const it of eintraege) {
      const row = document.createElement("button");
      row.style.cssText = "display:flex;gap:8px;align-items:baseline;width:100%;text-align:left;border:0;cursor:pointer;"
        + "background:transparent;border-radius:6px;padding:6px 7px;font-family:'Nunito',sans-serif";
      row.innerHTML = "<span style='font-size:11px;font-weight:900;color:#f0e7d6'>" + it.text + "</span>"
        + (it.name ? "<span style='font-size:10.5px;font-weight:800;color:" + it.farbe + "'>" + it.name + "</span>" : "");
      row.addEventListener("mouseenter", () => row.style.background = "rgba(230,188,82,.14)");
      row.addEventListener("mouseleave", () => row.style.background = "transparent");
      row.addEventListener("click", (ev) => { ev.stopPropagation(); this.schliesseKontext(); it.tun(); });
      box.appendChild(row);
    }
    document.body.appendChild(box);
    // Innerhalb des Sichtfensters halten
    const b = box.getBoundingClientRect();
    if (b.right > window.innerWidth) box.style.left = Math.max(4, window.innerWidth - b.width - 4) + "px";
    if (b.bottom > window.innerHeight) box.style.top = Math.max(4, window.innerHeight - b.height - 4) + "px";
    this.kontextEl = box;
  }
  schliesseKontext() { if (this.kontextEl) { this.kontextEl.remove(); this.kontextEl = null; } }

  tasteAb = (e) => {
    const k = e.key.toLowerCase();
    if (k === "escape") { this.schliesseKontext(); if (this.karteAn) this.schliesseKarte(); if (this.menu) { this.menu = null; this.onMenu(null); } return; }
    if (this.pausiert) return;
    if (k === "m") { this.toggleKarte(); e.preventDefault(); return; }
    if (k === "e") { this.benutzeNah(); e.preventDefault(); return; }
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { this.tasten.add(k); this.pfad = []; this.ziel = null; this.marke = null; e.preventDefault(); }
  };
  tasteAuf = (e) => { this.tasten.delete(e.key.toLowerCase()); };

  zugStart = (e) => {
    if (this.pausiert) return;
    this.schliesseKontext();                 // offenes Menue schliesst beim naechsten Antippen
    this.zug = { sx: e.clientX, sy: e.clientY, kx: this.kam.x, ky: this.kam.y, schieben: e.button !== 0, weit: 0, langAus: false };
    clearTimeout(this._langTimer);
    // Touch/Stift: langes Halten ohne Wischen = Rechtsklick-Ersatz ("Was tun?"-Menue)
    if (e.pointerType === "touch") { this.maus = null; this.mausSchirm = null; }   // Touch: keine Hover-Raute
    if (e.pointerType !== "mouse" && !this.zug.schieben) {
      const sx = e.clientX, sy = e.clientY;
      this._langTimer = setTimeout(() => { if (this.zug && this.zug.weit < 10) { this.zug.langAus = true; this.kontextBei(sx, sy); } }, 430);
    }
  };
  zugZieh = (e) => {
    const cv = this.leinwand;
    // Hover-Markierung nur mit Maus/Stift — Touch hat kein "Schweben"; sonst bleibt die Raute stehen.
    if (cv && e.pointerType !== "touch") {
      const r = cv.getBoundingClientRect();
      const sx = this.kam.x + (e.clientX - r.left - r.width / 2) / this.kam.zoom;
      const sy = this.kam.y + (e.clientY - r.top - r.height / 2) / this.kam.zoom;
      this.mausSchirm = { x: sx, y: sy };
      this.maus = this.kachelBei(sx, sy);
    }
    if (!this.zug) return;
    this.zug.weit = Math.max(this.zug.weit, Math.abs(e.clientX - this.zug.sx) + Math.abs(e.clientY - this.zug.sy));
    if (this.zug.weit > 10) clearTimeout(this._langTimer);   // Wischen bricht den Langdruck ab
    if (!this.zug.schieben || this.zug.weit < 4) return;
    this.frei = true;
    this.kam.x = this.zug.kx - (e.clientX - this.zug.sx) / this.kam.zoom;
    this.kam.y = this.zug.ky - (e.clientY - this.zug.sy) / this.kam.zoom;
  };
  zugEnde = (e) => {
    const z = this.zug; this.zug = null;
    clearTimeout(this._langTimer);
    if (!z || z.schieben || z.weit > 6 || z.langAus) return;   // langAus: Langdruck hat schon das Menue geoeffnet
    const cv = this.leinwand;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    const sx = this.kam.x + (e.clientX - r.left - r.width / 2) / this.kam.zoom;
    const sy = this.kam.y + (e.clientY - r.top - r.height / 2) / this.kam.zoom;
    const k = this.kachelBei(sx, sy);
    if (this.bauModus) { this.schliesseKontext(); this.baue(this.bauModus, Math.round(k.x), Math.round(k.y)); return; }
    this.klickWelt = { x: k.x, y: k.y };   // Fliesskomma-Klickpunkt fuer Wesen-/Gebaeudetreffer
    this.klickSchirm = { x: sx, y: sy };   // Bildschirm-Weltkoordinaten fuer Koerpertreffer
    this.klickSchirmEi = { x: sx, y: sy };
    this.schliesseKontext();
    this.laufeZu(Math.round(k.x), Math.round(k.y));
  };
  rad = (e) => {
    if (this.pausiert) return;
    e.preventDefault();                        // Seiten-/Browserzoom immer unterbinden
    // macOS: nur eine bewusste Pinch-Geste (ctrl+wheel) zoomt; trages Rad-Momentum wird ignoriert.
    if (!this.radZoom && !e.ctrlKey) return;
    this.zoomen(e.deltaY < 0 ? 1.12 : 0.89);
  };
  zoomen(f) { this.kam.zoom = Math.max(0.6, Math.min(3, this.kam.zoom * f)); }

  laufeZu(zx, zy, behalten) {
    this.ziel = null;
    if (!behalten) this.marke = null;
    let tx = zx, ty = zy;
    // Auf der Kachel eines Wesens bleibt der Held nicht stehen -> Nachbarkachel nehmen
    const draufWesen = this.wesenAuf(null, zx, zy);
    // Wesen haben Vorrang: erst Koerpertreffer am Bildschirm, sonst nahestes Wesen um den Klick
    const px = this.klickWelt ? this.klickWelt.x : zx, py = this.klickWelt ? this.klickWelt.y : zy;
    this.klickWelt = null;
    let wesen = this.wesenAmSchirm(this.klickSchirm);
    this.klickSchirm = null;
    const merkEi = this.klickSchirmEi; this.klickSchirmEi = null;
    if (!wesen) {
      let wd = 1.2;
      for (const w of this.lebendeNpcs()) {
        const d = Math.hypot(w.x - px, w.y - py);
        if (d < wd) { wd = d; wesen = w; }
      }
    }
    let o = wesen
      ? (wesen.gegner
        ? { t: "gegner", name: wesen.name, stufe: wesen.stufe, wesen, gx: Math.round(wesen.x), gy: Math.round(wesen.y) }
        : { t: "npc", name: wesen.name, rede: wesen.rede, wesen, gx: Math.round(wesen.x), gy: Math.round(wesen.y) })
      : this.objektBei(zx, zy);
    const eiZiel = wesen ? null : (this.eiAmSchirm(merkEi) || this.eiBei(px, py));
    if (eiZiel) { o = { t: "ei", ei: eiZiel, gx: eiZiel.x, gy: eiZiel.y }; tx = eiZiel.x; ty = eiZiel.y; zx = eiZiel.x; zy = eiZiel.y; }
    // Nur wenn die geklickte Kachel selbst nichts Nutzbares traegt, aber im Gebaeudesprite liegt
    if (!wesen && !eiZiel && (!o || !NUTZBAR[o.t])) {
      const bau = this.bauNah(px, py);
      if (bau) { o = bau; tx = bau.gx; ty = bau.gy; zx = bau.gx; zy = bau.gy; }
    }
    if (wesen) { tx = o.gx; ty = o.gy; zx = o.gx; zy = o.gy; }
    if (!this.begehbar(tx, ty) || draufWesen) {
      let best = null, bd = 99;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        if (!this.begehbar(zx + dx, zy + dy) || this.wesenAuf(null, zx + dx, zy + dy)) continue;
        const d = Math.hypot(this.held.x - (zx + dx), this.held.y - (zy + dy));
        if (d < bd) { bd = d; best = [zx + dx, zy + dy]; }
      }
      if (!best) { this.sag("Da komme ich nicht hin"); return; }
      tx = best[0]; ty = best[1];
    }
    if (o && NUTZBAR[o.t]) this.ziel = o;
    const p = this.weg(Math.round(this.held.x), Math.round(this.held.y), tx, ty);
    if (!p.length && (tx !== Math.round(this.held.x) || ty !== Math.round(this.held.y))) { this.sag("Kein Weg dorthin"); return; }
    this.pfad = p;
    if (!p.length && this.ziel) this.benutze(this.ziel);
  }

  // Reines Laufen zu einer Kachel — ohne Wesen/Objekt-Interaktion (für die Minikarte).
  geheNur(tx, ty) {
    this.ziel = null; this.marke = null; this.kampfZiel = null;
    let zx = tx, zy = ty;
    if (!this.begehbar(zx, zy)) {                 // Ziel blockiert -> nächste begehbare Kachel drumherum
      let best = null, bd = 999;
      for (let r = 1; r <= 5 && !best; r++) {
        for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          if (!this.begehbar(tx + dx, ty + dy)) continue;
          const d = Math.hypot(dx, dy);
          if (d < bd) { bd = d; best = [tx + dx, ty + dy]; }
        }
      }
      if (!best) { this.sag("Dorthin führt kein Weg."); return; }
      zx = best[0]; zy = best[1];
    }
    const hx = Math.round(this.held.x), hy = Math.round(this.held.y);
    const p = this.weg(hx, hy, zx, zy);
    if (!p.length && (zx !== hx || zy !== hy)) { this.sag("Kein Weg dorthin"); return; }
    this.pfad = p;
  }

  weg(sx, sy, zx, zy) {
    if (sx === zx && sy === zy) return [];
    const H = (x, y) => { const dx = Math.abs(x - zx), dy = Math.abs(y - zy); return (dx + dy) - 0.586 * Math.min(dx, dy); };
    const offen = new Heap(), gs = new Map(), von = new Map(), zu = new Set();
    const k0 = sx + "," + sy;
    gs.set(k0, 0); offen.push({ x: sx, y: sy, g: 0, f: H(sx, sy) });
    let n = 0, bestK = k0, bestH = H(sx, sy);
    while (offen.size && n < 9000) {
      const c = offen.pop(), ck = c.x + "," + c.y;
      if (zu.has(ck)) continue;
      zu.add(ck); n++;
      const hh = H(c.x, c.y);
      if (hh < bestH) { bestH = hh; bestK = ck; }
      if (c.x === zx && c.y === zy) { bestK = ck; break; }
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = c.x + dx, ny = c.y + dy;
        if (!this.begehbar(nx, ny)) continue;
        if (dx && dy && (!this.begehbar(c.x + dx, c.y) || !this.begehbar(c.x, c.y + dy))) continue;
        const nk = nx + "," + ny;
        if (zu.has(nk)) continue;
        const tt = this.bodenAt(nx, ny);
        const ng = c.g + (dx && dy ? 1.414 : 1) * (tt === WG || tt === HO || tt === ST ? 0.78 : tt === MO ? 1.4 : tt === WB ? 1.15 : 1);
        if (gs.has(nk) && gs.get(nk) <= ng) continue;
        gs.set(nk, ng); von.set(nk, ck);
        offen.push({ x: nx, y: ny, g: ng, f: ng + H(nx, ny) });
      }
    }
    const aus = []; let k = bestK;
    while (k && k !== k0) { const [x, y] = k.split(",").map(Number); aus.push({ x, y }); k = von.get(k); }
    aus.reverse();
    return aus;
  }

  bewege(dt) {
    const v = this.tempo();
    let dx = 0, dy = 0, T = this.tasten;
    if (T.has("w") || T.has("arrowup")) { dx -= 1; dy -= 1; }
    if (T.has("s") || T.has("arrowdown")) { dx += 1; dy += 1; }
    if (T.has("a") || T.has("arrowleft")) { dx -= 1; dy += 1; }
    if (T.has("d") || T.has("arrowright")) { dx += 1; dy -= 1; }
    if (dx || dy) {
      const l = Math.hypot(dx, dy);
      const nx = this.held.x + (dx / l) * v * dt, ny = this.held.y + (dy / l) * v * dt;
      if (this.begehbar(Math.round(nx), Math.round(this.held.y))) this.held.x = nx;
      if (this.begehbar(Math.round(this.held.x), Math.round(ny))) this.held.y = ny;
      this.blick = { x: dx / l, y: dy / l };
      this.schritt += dt * v;
      this.pruefeGebiet();
      return true;
    }
    // Verfolgung: Wesen laufen weg, also Weg laufend nachrechnen
    const jagd = (this.ziel && this.ziel.wesen && !this.ziel.wesen.tot) ? this.ziel.wesen
      : (this.kampfZiel && !this.kampfZiel.tot ? this.kampfZiel : null);
    if (jagd) {
      const d = Math.hypot(jagd.x - this.held.x, jagd.y - this.held.y);
      if (d <= 2.2) {
        this.pfad = [];
        if (this.ziel && this.ziel.wesen) { const z = this.ziel; this.ziel = null; this.benutze(z); }
      } else {
        const jetzt = performance.now();
        if (!this.jagdZeit || jetzt - this.jagdZeit > 260) {
          this.jagdZeit = jetzt;
          const zx = Math.round(jagd.x), zy = Math.round(jagd.y);
          let tx = zx, ty = zy, bd = 99;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            if (!this.begehbar(zx + dx, zy + dy) || this.wesenAuf(null, zx + dx, zy + dy)) continue;
            const dd = Math.hypot(this.held.x - (zx + dx), this.held.y - (zy + dy));
            if (dd < bd) { bd = dd; tx = zx + dx; ty = zy + dy; }
          }
          const p = this.weg(Math.round(this.held.x), Math.round(this.held.y), tx, ty);
          if (p.length) this.pfad = p;
        }
      }
    }
    if (!this.pfad.length) {
      if (this.ziel) { const z = this.ziel; this.ziel = null; this.benutze(z); return false; }
      if (this.marke) {
        const d = Math.hypot(this.marke.x - this.held.x, this.marke.y - this.held.y);
        if (d > 1.4) {
          const jetzt = performance.now();
          if (!this.pfadZeit || jetzt - this.pfadZeit > 260) {
            this.pfadZeit = jetzt;
            this.pfad = this.weg(Math.round(this.held.x), Math.round(this.held.y), this.marke.x, this.marke.y);
            if (!this.pfad.length) this.marke = null;
          }
        } else { this.sag("Angekommen: " + this.marke.name); this.marke = null; }
      }
      return false;
    }
    let rest = v * dt;
    while (rest > 0 && this.pfad.length) {
      const z = this.pfad[0];
      const ddx = z.x - this.held.x, ddy = z.y - this.held.y, d = Math.hypot(ddx, ddy);
      if (d > 0.001) this.blick = { x: ddx / d, y: ddy / d };
      if (d <= rest) { this.held.x = z.x; this.held.y = z.y; rest -= d; this.pfad.shift(); }
      else { this.held.x += (ddx / d) * rest; this.held.y += (ddy / d) * rest; rest = 0; }
    }
    this.schritt += dt * v;
    this.pruefeGebiet();
    if (!this.pfad.length && this.ziel) { const z = this.ziel; this.ziel = null; this.benutze(z); }
    return true;
  }

  pruefeGebiet() {
    const g = this.gebietBei(Math.round(this.held.x), Math.round(this.held.y));
    if (!g) return;
    if (this.letztesGebiet !== g.id) {
      this.letztesGebiet = g.id;
      if (!this.entdeckt.has(g.id)) this.entdeckt.add(g.id);
      this.zeigeBanner(g.def.name, g.def.art);
    }
  }
  zeigeBanner(name, art) { this.banner = { name, art, bis: performance.now() + 2800, ab: performance.now() }; }
  sag(text) { this.meldung = { text, bis: performance.now() + 2400 }; this.onMeldung(text); }

  // Steht dort schon ein Wesen? (kachelweise fuer Zielwahl, radial fuer den Schritt)
  wesenAuf(selbst, wx, wy) {
    for (const m of this.npcs) {
      if (m === selbst || m.tot) continue;
      const geb = this.gebiete.get(m.gebiet);
      if (this.drinnen ? m.gebiet !== this.drinnen : geb.innen) continue;
      if (Math.round(m.x) === wx && Math.round(m.y) === wy) return true;
    }
    return false;
  }
  wesenNah(selbst, x, y, r) {
    for (const m of this.npcs) {
      if (m === selbst || m.tot) continue;
      const geb = this.gebiete.get(m.gebiet);
      if (this.drinnen ? m.gebiet !== this.drinnen : geb.innen) continue;
      if (Math.abs(m.x - x) < r && Math.abs(m.y - y) < r) return true;
    }
    return false;
  }
  // Wesen werden ueber ihren gezeichneten Koerper getroffen (Bildschirm-Weltkoordinaten), nicht die Kachel.
  wesenAmSchirm(p) {
    if (!p) return null;
    let best = null, bd = 1e9;
    for (const n of this.lebendeNpcs()) {
      const X = (n.x - n.y) * HW, Y = (n.x + n.y) * HH;
      const hoch = n.gegner ? (n.art === "huhn" ? 34 : 52) : 58;
      const halb = n.gegner ? (n.art === "huhn" ? 24 : 28) : 24;
      const oben = Y - hoch, unten = Y + 16;
      const mx = Math.max(0, Math.max(X - halb - p.x, p.x - (X + halb)));
      const my = Math.max(0, Math.max(oben - p.y, p.y - unten));
      if (Math.hypot(mx, my) > 7) continue;
      const d = Math.hypot(mx, my) * 3 + Math.abs(p.x - X) + Math.abs(p.y - (Y - hoch / 2)) * 0.4;
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }
  eiBei(x, y) { return this.eier.find(e => Math.abs(e.x - x) < 0.7 && Math.abs(e.y - y) < 0.7) || null; }
  eiAmSchirm(p) {
    if (!p) return null;
    let best = null, bd = 1e9;
    for (const e of this.eier) {
      const X = (e.x - e.y) * HW, Y = (e.x + e.y) * HH;
      const dx = p.x - X, dy = (p.y - (Y - 2)) * 1.8;
      const d = Math.hypot(dx, dy);
      if (d > 18) continue;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  begehbarFuer(n, wx, wy) {
    if (!this.begehbar(wx, wy)) return false;
    if (this.wesenAuf(n, wx, wy)) return false;
    if (n.zone) return wx >= n.zone.x0 && wx <= n.zone.x1 && wy >= n.zone.y0 && wy <= n.zone.y1;
    if (!n.gegner) return true;
    const tt = this.bodenAt(wx, wy);
    if (tt === FE || tt === ST) return false;
    if (n.art === "frostkriecher" && tt === MO) return false;                       // Moor bleibt den Moorwesen
    if ((n.art === "moorunke" || n.art === "irrlicht") && !(tt === MO || tt === HO || tt === WA)) return false;
    const rev = (n.revier || 4) + 1;
    return Math.abs(wx - n.hx) <= rev && Math.abs(wy - n.hy) <= rev;
  }
  lebendeNpcs() {
    const aus = [];
    for (const n of this.npcs) {
      if (n.tot) continue;
      const geb = this.gebiete.get(n.gebiet);
      if (this.drinnen ? n.gebiet !== this.drinnen : geb.innen) continue;
      aus.push(n);
    }
    return aus;
  }

  plaetzeBelegt() {
    const b = this.beute;
    return (b.erz || 0) + (b.holz || 0) + (b.fleisch || 0) + Math.min(1, b.federn || 0) + (b.splitter || 0) + (b.eier || 0)
      + (b.haut || 0) + (b.funke || 0) + (b.schleie || 0) + (b.hecht || 0) + (b.aal || 0);
  }
  koennenPlus(feld, ep) { this.koennen[feld] = (this.koennen[feld] || 0) + ep; }
  // Essen heilt Leben (auf heldMax gedeckelt), mit aufsteigender Anzeige.
  heile(n) {
    const vor = this.heldLeben;
    this.heldLeben = Math.min(this.heldMax, this.heldLeben + (n || 0));
    const echt = Math.round(this.heldLeben - vor);
    if (echt > 0) { const jetzt = performance.now(); this.flug.push({ text: "+" + echt + " ❤", farbe: "#68c258", ab: jetzt, bis: jetzt + 1500, x: this.held.x, y: this.held.y }); }
    return echt;
  }
  stufeVon(ep) { return 1 + Math.floor(Math.sqrt((ep || 0) / 35)); }
  // Beute buchen: der Host (echtes Spiel) entscheidet ueber Kapazitaet; sonst engine-eigene 24 Plaetze.
  einsammeln(feld, name, obj, x, y, ep, t) {
    const r = this.onBeute(feld, name, obj, ep);
    if (r === false) { this.sag("Rucksack voll — " + name + " liegen geblieben"); return false; }
    if (r === undefined && this.plaetzeBelegt() >= PLAETZE) { this.sag("Rucksack voll — " + name + " liegen geblieben"); return false; }
    this.beute[feld] = (this.beute[feld] || 0) + 1;
    this.ep += ep;
    this.flug.push({ text: "+1 " + name, farbe: "#68c258", ab: t, bis: t + 1600, x, y });
    this.flug.push({ text: "+" + ep + " EP", farbe: "#e6bc52", ab: t + 200, bis: t + 1700, x: this.held.x, y: this.held.y });
    return true;
  }

  // Huehner im Gehege legen im Takt Eier; hoechstens acht liegen gleichzeitig
  eierTakt(t) {
    if (this.eier.length >= 8) return;
    for (const n of this.npcs) {
      if (n.tot || n.art !== "huhn" || !n.zone) continue;
      if (n.hatEi) continue;
      if (n.legt == null) { n.legt = t + 6000 + Math.random() * 14000; continue; }
      if (t < n.legt) continue;
      const ex = Math.round(n.x), ey = Math.round(n.y);
      if (this.eier.some(e => e.x === ex && e.y === ey)) continue;
      n.hatEi = true;
      this.eier.push({ x: ex, y: ey, ab: t, gebiet: n.gebiet, huhn: n });
      if (this.eier.length >= 8) return;
    }
  }
  eiHolen(e, t) {
    if (!this.einsammeln("eier", "Ei", e, e.x, e.y, 8, t)) return;
    this.koennenPlus("sammeln", 8);
    this.eier = this.eier.filter(x => x !== e);
    if (e.huhn) { e.huhn.hatEi = false; e.huhn.legt = t + 16000 + Math.random() * 14000; }
  }
  zielEi(e) {
    if (Math.hypot(e.x - this.held.x, e.y - this.held.y) <= 1.9) { this.eiHolen(e, performance.now()); return; }
    this.ziel = { t: "ei", ei: e, gx: e.x, gy: e.y };
    this.pfad = this.weg(Math.round(this.held.x), Math.round(this.held.y), e.x, e.y);
  }

  // Koehlerei: erst fragen, wie viel gewandelt wird, dann Stapel fuer Stapel schwelen.
  koehlerNutzen(gx, gy) {
    if (this.meilerBrennt(gx + "," + gy)) { this.sag("Der Meiler schwelt — bleib stehen"); return; }
    const holz = this.onBestand("holz");
    const moeglich = Math.floor(holz / KOEHLER.holz);
    if (!moeglich) { this.sag("Der Meiler braucht " + KOEHLER.holz + " Holz — du hast " + holz); return; }
    this.tasten.clear(); this.pfad = [];
    this.onKoehler({ gx, gy, moeglich, holz });
  }
  koehlerStarten(gx, gy, stapel) {
    const jetzt = performance.now();
    this.onKoehler(null);
    if (!this.onVerbrauch("holz", KOEHLER.holz)) { this.sag("Kein Holz mehr"); return; }
    this.kampfZiel = null;
    this.abbau = { key: gx + "," + gy, o: { t: "koehlerei" }, gx, gy, ab: jetzt, bis: jetzt + KOEHLER.dauer, dauer: KOEHLER.dauer, koehler: true, rest: stapel };
    this.frischeKachel(gx, gy);
    this.sag(stapel > 1 ? stapel + " Stapel eingelegt — der Meiler schwelt" : KOEHLER.holz + " Holz eingelegt — der Meiler schwelt");
  }
  meilerBrennt(key) { return !!(this.abbau && this.abbau.koehler && this.abbau.key === key); }
  // Wird der Meiler unterbrochen, kommt das eingelegte Holz zurueck.
  meilerAbbrechen() {
    const a = this.abbau;
    if (!a || !a.koehler) return;
    this.onVerbrauch("holz", -KOEHLER.holz);
    this.abbau = null;
    this.frischeKachel(a.gx, a.gy);
    this.sag("Meiler ausgeräumt — " + KOEHLER.holz + " Holz zurück");
  }
  koehlerText(gx, gy) {
    if (this.meilerBrennt(gx + "," + gy)) return "Köhlerei · schwelt";
    return "Köhlerei · " + KOEHLER.holz + " Holz zu " + KOEHLER.kohle + " Holzkohle";
  }

  // Abbau laeuft von selbst weiter, solange der Held am Knoten steht
  abbauTakt(t) {
    const a = this.abbau;
    if (!a) return;
    if (this.leer.has(a.key)) { this.abbau = null; return; }
    if (Math.hypot(a.gx - this.held.x, a.gy - this.held.y) > 1.9) { a.ab = t; a.bis = t + a.dauer; return; }
    if (t < a.bis) return;
    if (a.fisch) {                                   // Angeln: nicht jeder Wurf beisst an
      const stufe = this.stufeVon(this.koennen.fischen || 0);
      const glueck = Math.random() + Math.min(0.2, stufe * 0.015);
      if (glueck < 0.38) { this.sag("Nichts angebissen …"); a.ab = t; a.bis = t + a.dauer; return; }
      const f = glueck > 0.93 ? FISCHE.aal : glueck > 0.72 ? FISCHE.hecht : FISCHE.schleie;
      if (!this.einsammeln(f.feld, f.name, a.o, a.gx, a.gy, f.ep, t)) { this.abbau = null; return; }
      this.koennenPlus("fischen", f.ep);
      a.ab = t; a.bis = t + a.dauer;
      return;
    }
    if (a.koehler) {                                 // Meiler durch: Holzkohle ernten, ggf. naechster Stapel
      let n = 0;
      for (let i = 0; i < KOEHLER.kohle; i++) if (this.einsammeln("kohle", "Holzkohle", a.o, a.gx, a.gy, KOEHLER.ep, t)) n++;
      if (!n) { this.sag("Rucksack voll — der Meiler bleibt zu"); this.abbau = null; this.frischeKachel(a.gx, a.gy); return; }
      this.koennenPlus("koehlern", KOEHLER.ep);
      a.rest = (a.rest || 1) - 1;
      if (a.rest > 0 && this.onBestand("holz") >= KOEHLER.holz) {
        this.onVerbrauch("holz", KOEHLER.holz);
        a.ab = t; a.bis = t + a.dauer;
        this.sag("Holzkohle geholt — nächster Stapel schwelt (" + a.rest + " übrig)");
        return;
      }
      this.abbau = null;
      this.frischeKachel(a.gx, a.gy);
      this.sag(a.rest > 0 ? "Kein Holz mehr — Meiler aus" : "Der Meiler ist durch");
      return;
    }
    const ader = a.o.t === "ader", fels = a.o.t === "fels";
    const ok = ader
      ? this.einsammeln("erz", (ERZE[a.o.erz] || ERZE.kupfer).ertrag, a.o, a.gx, a.gy, 18, t)
      : fels
      ? this.einsammeln("stein", "Stein", a.o, a.gx, a.gy, 15, t)
      : this.einsammeln("holz", "Holz", a.o, a.gx, a.gy, 15, t);
    if (!ok) { this.abbau = null; return; }
    this.koennenPlus(ader || fels ? "bergbau" : "holzfaellen", ader ? 18 : 15);
    const rest = (this.vorrat.has(a.key) ? this.vorrat.get(a.key) : maxVorrat(a.o)) - 1;
    if (rest <= 0) {
      this.vorrat.delete(a.key);
      this.leer.set(a.key, t);
      this.frischeKachel(a.gx, a.gy);
      this.sag(ader ? "Ader erschöpft — der Stein bleibt." : fels ? "Der Fels ist abgetragen." : "Baum gefällt — nur der Stumpf bleibt.");
      this.abbau = null;
      return;
    }
    this.vorrat.set(a.key, rest);
    a.ab = t; a.bis = t + a.dauer;
  }

  kampfTakt(t) {
    for (const n of this.npcs) {
      if (n.tot && n.wieder && t > n.wieder) { n.tot = false; n.leben = n.maxLeben; n.x = n.hx; n.y = n.hy; n.ziel = null; n.warte = 1; }
    }
    if (this.flug.length) this.flug = this.flug.filter(f => f.bis > t);
    const z = this.kampfZiel;
    if (!z) return;
    if (z.tot) { this.kampfZiel = null; return; }
    if (Math.hypot(z.x - this.held.x, z.y - this.held.y) > 2.6) return;

    // Gegenschlag: nur Wildtiere/Monster, kein Vieh
    if (!z.zahm && t - this.gegnerZeit > 1100) {
      this.gegnerZeit = t;
      const dmg = 2 + Math.floor(Math.random() * 3);
      this.heldLeben = Math.max(0, this.heldLeben - dmg);
      this.heldBlitz = t + 150;
      if (this.heldLeben === 0) {
        this.kampfZiel = null;
        const geb = this.gebiete.get(this.drinnen || "espenhain");
        this.held = { x: geb.ox + geb.def.start.x, y: geb.oy + geb.def.start.y };
        this.pfad = []; this.heldLeben = this.heldMax;
        this.sag("Besiegt — zurück am Startpunkt");
        return;
      }
    }

    if (t - this.kampfZeit < 780) return;
    this.kampfZeit = t;
    this.schlag = t + 180;
    z.leben -= 3 + Math.floor(Math.random() * 5);
    z.blitz = t + 150;
    z.ziel = null; z.warte = 1.2;
    if (z.leben <= 0) {
      const Gg = GEGNER[z.art] || GEGNER.frostkriecher;
      z.tot = true; z.wieder = t + 26000; z.leben = 0;
      this.einsammeln(Gg.gibt, Gg.beute, z, z.x, z.y, z.stufe * 6, t);
      if (z.art === "huhn") this.einsammeln("fleisch", "Hühnerfleisch", z, z.x, z.y, 4, t);
      if (z.art === "kuh") this.einsammeln("rindhaut", "Rohe Haut", z, z.x, z.y, 5, t);
      this.koennenPlus(z.zahm ? "sammeln" : "kampf", z.stufe * 6);
      this.sag(z.name + " erlegt");
      this.kampfZiel = null;
    }
  }
  benutzeNah() {
    let best = null, bd = 2.4;
    const g = this.gebietBei(Math.round(this.held.x), Math.round(this.held.y));
    if (!g) return;
    for (const o of g.objekte) {
      if (!NUTZBAR[o.t] || o.t === "npc") continue;
      const d = Math.hypot(g.ox + o.x - this.held.x, g.oy + o.y - this.held.y);
      if (d < bd) { bd = d; best = { ...o, gx: g.ox + o.x, gy: g.oy + o.y, gebiet: g }; }
    }
    for (const n of this.lebendeNpcs()) {
      const d = Math.hypot(n.x - this.held.x, n.y - this.held.y);
      if (d < bd) { bd = d; best = n.gegner ? { t: "gegner", name: n.name, stufe: n.stufe, wesen: n, gx: n.x, gy: n.y } : { t: "npc", name: n.name, rede: n.rede, gx: n.x, gy: n.y }; }
    }
    if (!best) {
      const e = this.eier.find(e => Math.hypot(e.x - this.held.x, e.y - this.held.y) < 1.9);
      if (e) { this.eiHolen(e, performance.now()); return; }
    }
    if (best) this.benutze(best); else this.sag("Hier ist nichts zu tun");
  }
  benutze(o) {
    if (!o) return;
    if (o.t === "ei") {
      const e = o.ei || this.eiBei(o.gx, o.gy);
      if (!e) return;
      if (Math.hypot(e.x - this.held.x, e.y - this.held.y) > 1.9) return;
      this.eiHolen(e, performance.now());
      return;
    }
    // Bei Wesen zaehlt die lebende Position, nicht die angeklickte Kachel
    const gx = o.wesen ? o.wesen.x : (o.gx != null ? o.gx : o.x);
    const gy = o.wesen ? o.wesen.y : (o.gy != null ? o.gy : o.y);
    const reich = (o.menu || o.tuer || o.t === "sperrtor") ? 3.6 : 2.6;
    if (Math.hypot(this.held.x - gx, this.held.y - gy) > reich) return;
    if (o.t === "sperrtor") { this.tasten.clear(); this.pfad = []; this.onGesperrt((o.gebiet && o.gebiet.id) || o.gebiet); return; }
    if (o.menu) { this.tasten.clear(); this.pfad = []; this.menu = o.menu; this.onMenu(o.menu, o); return; }
    if (o.tuer) { this.betrete(o.tuer); return; }
    if (o.t === "tuerInnen") { this.verlasse(); return; }
    if (o.t === "npc") { this.sag(o.name + ": " + o.rede); return; }
    if (o.t === "gegner") {
      const n = o.wesen || this.lebendeNpcs().find(w => w.gegner && !w.tot && Math.round(w.x) === Math.round(gx) && Math.round(w.y) === Math.round(gy));
      if (n) { this.abbau = null; this.kampfZiel = n; this.sag("Kampf: " + n.name + " · Stufe " + n.stufe); }
      return;
    }
    if (o.t === "runenstein") { this.sag("Ein alter Runenstein — die Zeichen glühen und flüstern von Espenhains Gründung."); return; }
    if (o.t === "brunnen") { this.sag("Kühles Wasser. Ausgeruht."); return; }
    if (o.t === "markt") { this.sag("Markt von Espenhain: " + this.beute.erz + " Erz · " + this.beute.holz + " Holz zu verkaufen"); return; }
    if (o.t === "taverne") { this.sag("Zum Espenkrug — Bett und Eintopf, sobald du Münzen hast"); return; }
    if (o.t === "backofen") { this.sag("Backofen: heiß. Es riecht nach Fladen."); return; }
    if (o.t === "feuerstelle") { this.tasten.clear(); this.pfad = []; this.onFeuer(); return; }
    if (o.t === "wehr") { this.sag("Das Gitter der Wehr ist voll Moos — Auftrag erfüllbar."); return; }
    if (o.t === "truhe") { this.sag("Truhe: ein Bündel Kohle."); return; }
    if (o.t === "koehlerei") { this.koehlerNutzen(gx, gy); return; }
    this.meilerAbbrechen();
    if (o.t === "fischplatz") {
      const jetzt = performance.now();
      this.kampfZiel = null;
      this.abbau = { key: gx + "," + gy, o, gx, gy, ab: jetzt, bis: jetzt + 2400, dauer: 2400, fisch: true };
      this.sag("Du wirfst die Schnur aus");
      return;
    }
    if (o.t === "ader" || o.t === "baum" || o.t === "tanne" || o.t === "fels") {
      const key = gx + "," + gy;
      if (this.leer.has(key)) {
        this.sag(o.t === "ader" ? "Ader ausgebeutet — nur nackter Stein." : o.t === "fels" ? "Der Fels ist abgetragen." : "Nur noch der Stumpf.");
        return;
      }
      const jetzt = performance.now();
      const dauer = o.t === "ader" ? 1600 : o.t === "fels" ? 1800 : 1300;
      this.kampfZiel = null;
      this.abbau = { key, o, gx, gy, ab: jetzt, bis: jetzt + dauer, dauer };
      this.sag(o.t === "ader" ? "Du schlägst auf die Ader ein" : o.t === "fels" ? "Du brichst Stein aus dem Fels" : "Du fällst den Baum");
      return;
    }
    this.sag("Nichts zu holen");
  }

  betrete(id) {
    const g = this.gebiete.get(id);
    if (!g) return;
    this.rueck = { x: this.held.x, y: this.held.y };
    this.drinnen = id;
    this.pfad = []; this.ziel = null; this.marke = null;
    this.held = { x: g.ox + g.def.start.x, y: g.oy + g.def.start.y };
    this.letztesGebiet = id;
    this.entdeckt.add(id);
    this.zentriere();
    this.zeigeBanner(g.def.name, g.def.art);
  }
  verlasse() {
    const g = this.gebiete.get(this.drinnen);
    this.drinnen = null;
    this.pfad = []; this.ziel = null;
    const a = g && g.def.ausgang;
    const ziel = a ? this.gebiete.get(a.gebiet) : this.gebiete.get("espenhain");
    this.held = a ? { x: ziel.ox + a.x, y: ziel.oy + a.y } : { x: this.rueck.x, y: this.rueck.y };
    this.letztesGebiet = null;
    this.zentriere();
    this.pruefeGebiet();
  }
  reise(id) {
    if (!this.entdeckt.has(id)) { this.sag("Ort noch nicht entdeckt"); return; }
    const g = this.gebiete.get(id);
    this.drinnen = g.innen ? id : null;
    this.pfad = []; this.ziel = null; this.marke = null;
    this.held = { x: g.ox + g.def.start.x, y: g.oy + g.def.start.y };
    this.letztesGebiet = null;
    this.zentriere();
    this.schliesseKarte();
    this.pruefeGebiet();
  }

  // Betroffenen Chunk verwerfen, damit der Zustandswechsel (leer/voll) neu gebacken wird.
  frischeKachel(gx, gy) {
    const geb = this.gebietBei(Math.round(gx), Math.round(gy));
    if (!geb) return;
    const cx = Math.floor((Math.round(gx) - geb.ox) / CH), cy = Math.floor((Math.round(gy) - geb.oy) / CH);
    geb.chunks.delete(cx + "," + cy);
  }

  scanKnoten() {
    const aus = [];
    const jetzt = performance.now();
    // Nachwuchs: erschoepfte Knoten nach NACHWUCHS wieder freigeben und Chunk auffrischen.
    for (const [k, t] of this.leer) {
      if (jetzt - t > NACHWUCHS) {
        this.leer.delete(k);
        const p = k.split(",");
        this.frischeKachel(+p[0], +p[1]);
      }
    }
    for (const g of this.aktiveGebiete()) {
      for (const o of g.objekte) {
        if (o.t === "npc") continue;
        if (o.t !== "ader" && o.t !== "baum" && o.t !== "tanne" && o.t !== "schmelze" && !o.tuer) continue;
        const gx = g.ox + o.x, gy = g.oy + o.y;
        const d = Math.hypot(gx - this.held.x, gy - this.held.y);
        if (d > 34) continue;
        const erz = ERZE[o.erz];
        aus.push({
          x: gx, y: gy, d,
          name: o.t === "ader" ? erz.name : o.tuer ? (o.label || "Eingang") : o.t === "schmelze" ? "Schmelzofen" : "Baum",
          farbe: o.t === "ader" ? erz.farbe : o.tuer ? "#f0872c" : o.t === "schmelze" ? "#ff9d3c" : "#5c8f49",
          leer: this.leer.has(gx + "," + gy)
        });
      }
    }
    for (const n of this.lebendeNpcs()) {
      const d = Math.hypot(n.x - this.held.x, n.y - this.held.y);
      if (d > 34) continue;
      aus.push({
        x: Math.round(n.x), y: Math.round(n.y), d, leer: false, npc: n,
        name: n.gegner ? n.name + " · Stufe " + n.stufe : n.name,
        farbe: n.gegner ? ((GEGNER[n.art] || GEGNER.frostkriecher).farbe) : "#7fb4d4"
      });
    }
    aus.sort((a, b) => a.d - b.d);
    this.knoten = aus.slice(0, 40);
  }

  bewegeNpcs(dt) {
    for (const n of this.npcs) {
      if (n.siedler) continue;   // Siedler laufen über siedlerTakt (Jobs), nicht zufällig
      if (this.drinnen ? n.gebiet !== this.drinnen : this.gebiete.get(n.gebiet).innen) continue;
      if (Math.hypot(n.x - this.held.x, n.y - this.held.y) > 30) continue;
      if (!n.ziel) {
        n.warte -= dt;
        if (n.warte > 0) continue;
        const rev = n.revier || 4;
        const zx = Math.round(n.hx + (Math.random() * rev * 2 - rev)), zy = Math.round(n.hy + (Math.random() * rev * 2 - rev));
        if (this.begehbarFuer(n, zx, zy)) n.ziel = { x: zx, y: zy };
        n.warte = 2 + Math.random() * 4;
        continue;
      }
      const dx = n.ziel.x - n.x, dy = n.ziel.y - n.y, d = Math.hypot(dx, dy);
      if (d < 0.1) { n.ziel = null; continue; }
      const s = Math.min(d, (n.tempo || 1.5) * dt);
      const nx = n.x + dx / d * s, ny = n.y + dy / d * s;
      const zielKachel = Math.round(nx) !== Math.round(n.x) || Math.round(ny) !== Math.round(n.y);
      if (zielKachel && !this.begehbarFuer(n, Math.round(nx), Math.round(ny))) { n.ziel = null; n.warte = 0.6 + Math.random(); continue; }
      // Mindestabstand, damit zwei Tiere nicht ineinander schieben
      if (this.wesenNah(n, nx, ny, 0.72)) { n.ziel = null; n.warte = 0.4 + Math.random() * 0.8; continue; }
      n.x = nx; n.y = ny;
      const zx2 = dx / d, zy2 = dy / d, k = Math.min(1, dt * 6);
      const bx = (n.blick ? n.blick.x : zx2) + (zx2 - (n.blick ? n.blick.x : zx2)) * k;
      const by = (n.blick ? n.blick.y : zy2) + (zy2 - (n.blick ? n.blick.y : zy2)) * k;
      const bl = Math.hypot(bx, by) || 1;
      n.blick = { x: bx / bl, y: by / bl };
      n.phase = (n.phase || 0) + s * (n.art === "kuh" ? 2.6 : 3.2);
    }
  }

  zeichne(t) {
    const cv = this.leinwand;
    if (!cv) return;
    const dt = this.letzte ? Math.min(0.05, (t - this.letzte) / 1000) : 0;
    this.letzte = t;
    const dpr = Math.min(2, window.devicePixelRatio || 1);   // wie im Prototyp
    const bw = cv.clientWidth, bh = cv.clientHeight;
    if (cv.width !== Math.round(bw * dpr) || cv.height !== Math.round(bh * dpr)) { cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr); }
    const g = cv.getContext("2d");
    const z = this.kam.zoom;

    const laeuft = this.bewege(dt);
    // Kraft (Þrek): sinkt beim Laufen/Abbauen/Kaempfen, fuellt sich im Stehen wieder auf
    const zehrt = laeuft || !!this.abbau || !!this.kampfZiel;
    this.kraft = Math.max(0, Math.min(100, this.kraft + dt * (zehrt ? -5.5 : 9)));
    this.bewegeNpcs(dt);
    this.bauTakt(t, dt);
    this.siedlerTakt(dt, t);
    this.kampfTakt(t);
    this.abbauTakt(t);
    this.eierTakt(t);
    if (!this.frei || laeuft) this.zentriere();

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = this.drinnen ? "#08070a" : "#07090a"; g.fillRect(0, 0, bw, bh);
    g.setTransform(z * dpr, 0, 0, z * dpr, (bw / 2) * dpr, (bh / 2) * dpr);
    g.translate(-this.kam.x, -this.kam.y);

    const hw = bw / 2 / z, hh = bh / 2 / z;
    const P = (x, y) => [(x - y) * HW, (x + y) * HH];
    // Tageszeit einmal je Frame: steuert Himmelstoenung und Staerke der Nachtlichter.
    const ph = (Date.now() % TAG_MS) / TAG_MS;
    const nacht = this.drinnen ? 0 : Math.max(0, Math.cos(ph * Math.PI * 2));

    const liste = [];
    for (const geb of this.aktiveGebiete()) {
      const cxn = Math.ceil(geb.w / CH), cyn = Math.ceil(geb.h / CH);
      for (let cy = 0; cy < cyn; cy++) for (let cx = 0; cx < cxn; cx++) {
        const mx = geb.ox + cx * CH + CH / 2, my = geb.oy + cy * CH + CH / 2;
        const [X, Y] = P(mx, my);
        if (Math.abs(X - this.kam.x) > hw + 420 || Math.abs(Y - this.kam.y) > hh + 300) continue;
        liste.push({ geb, cx, cy, d: (geb.ox + cx * CH) + (geb.oy + cy * CH) });
      }
    }
    liste.sort((a, b) => a.d - b.d);
    let gezeichnet = 0;
    for (const it of liste) { const c = this.chunkHolen(it.geb, it.cx, it.cy); g.drawImage(c.cv, c.ox, c.oy); gezeichnet++; }

    // Gesperrte Gebiete nur schemenhaft: dunkler Schleier + leichter Glut-Ton über der Silhouette.
    for (const geb of this.aktiveGebiete()) {
      if (!geb.def.gesperrt || this.frei.has(geb.id)) continue;
      const c = [P(geb.ox - 0.5, geb.oy - 0.5), P(geb.ox + geb.w - 0.5, geb.oy - 0.5),
                 P(geb.ox + geb.w - 0.5, geb.oy + geb.h - 0.5), P(geb.ox - 0.5, geb.oy + geb.h - 0.5)];
      g.save();
      g.beginPath(); g.moveTo(c[0][0], c[0][1]); for (let i = 1; i < 4; i++) g.lineTo(c[i][0], c[i][1]); g.closePath();
      g.fillStyle = "rgba(10,7,10,0.66)"; g.fill();
      g.fillStyle = "rgba(240,135,44,0.05)"; g.fill();
      g.restore();
      // gut sichtbare Plakette über JEDEM Tor (über dem Schleier)
      for (const tor of geb.objekte) {
        if (tor.t !== "sperrtor") continue;
        const [tx, ty] = P(geb.ox + tor.x, geb.oy + tor.y);
        if (Math.abs(tx - this.kam.x) > hw + 260 || Math.abs(ty - this.kam.y) > hh + 260) continue;
        const by = ty - 70 + Math.sin(t / 500) * 4;
        g.save();
        g.font = "900 13px 'Nunito',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
        const label = "🔒 Gesperrt · tippen";
        const bw2 = g.measureText(label).width + 20;
        g.fillStyle = "rgba(12,10,8,.92)";
        if (g.roundRect) { g.beginPath(); g.roundRect(tx - bw2 / 2, by - 14, bw2, 28, 9); g.fill(); } else g.fillRect(tx - bw2 / 2, by - 14, bw2, 28);
        g.strokeStyle = "#e6bc52"; g.lineWidth = 1.6; g.stroke();
        g.fillStyle = "#f2e6cf"; g.fillText(label, tx, by);
        g.restore();
      }
    }

    const puls = 0.55 + 0.45 * Math.sin(t / 380);

    // Abbau-Fortschritt: Ring fuellt sich rund um den Knoten
    if (this.abbau) {
      const a = this.abbau;
      const [aX, aY] = P(a.gx, a.gy);
      const nah = Math.hypot(a.gx - this.held.x, a.gy - this.held.y) <= 1.9;
      const p = nah ? Math.min(1, (t - a.ab) / a.dauer) : 0;
      const rx = 22, ry = 11;
      g.save();
      g.translate(aX, aY); g.scale(1, ry / rx);
      g.lineWidth = 3.5 / z; g.lineCap = "round";
      g.strokeStyle = "rgba(12,10,7,.55)";
      g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.stroke();
      g.strokeStyle = a.o.t === "ader" ? "#7fb4d4" : "#68c258";
      g.beginPath(); g.arc(0, 0, rx, -Math.PI / 2, -Math.PI / 2 + TAU * p); g.stroke();
      g.restore();
      const wa = -Math.PI / 2 + TAU * p;
      g.fillStyle = "#fff6dd";
      g.beginPath(); g.ellipse(aX + Math.cos(wa) * rx, aY + Math.sin(wa) * ry, 3 / z, 3 / z, 0, 0, TAU); g.fill();
    }

    // Keine ambienten Interaktionsringe (1:1 Prototyp v3): Ziele werden ueber Zeiger,
    // Hover-Markierung und den Abbau-Ring angezeigt, nicht ueber Dauerringe.

    // Nachtlichter der Gebaeude/Feuer (grafik.js lichtschein), Staerke nach Tageszeit
    if (nacht > 0.05) {
      g.save(); g.globalAlpha = 0.25 + 0.75 * nacht;
      for (const geb of this.aktiveGebiete()) {
        for (const o of geb.objekte) {
          if (!LICHT[o.t]) continue;
          const gx = geb.ox + o.x, gy = geb.oy + o.y;
          if (Math.abs(gx - this.held.x) > 22 || Math.abs(gy - this.held.y) > 22) continue;
          const [X, Y] = P(gx, gy);
          eLichtschein(g, X, Y, o.t, t, o.t === "schmiede" || o.t === "schmelze");
        }
      }
      g.restore();
    }

    for (const geb of this.aktiveGebiete()) {
      for (const o of geb.objekte) {
        if (o.t !== "schmiede" && o.t !== "schmelze" && o.t !== "koehlerei" && o.t !== "haendler" && o.t !== "werkstatt") continue;
        const gx = geb.ox + o.x, gy = geb.oy + o.y;
        if (Math.abs(gx - this.held.x) > 26 || Math.abs(gy - this.held.y) > 26) continue;
        const [X, Y] = P(gx, gy);
        eWappen(g, X, Y, t, o.t);
      }
    }

    if (this.pfad.length) {
      g.strokeStyle = "rgba(230,188,82,.5)"; g.lineWidth = 2 / z; g.setLineDash([5 / z, 5 / z]);
      g.beginPath();
      const [hx0, hy0] = P(this.held.x, this.held.y); g.moveTo(hx0, hy0);
      for (const p of this.pfad) { const [X, Y] = P(p.x, p.y); g.lineTo(X, Y); }
      g.stroke(); g.setLineDash([]);
      const l = this.pfad[this.pfad.length - 1], [zx, zy] = P(l.x, l.y);
      g.strokeStyle = "#e6bc52"; g.lineWidth = 2 / z;
      g.beginPath(); g.ellipse(zx, zy, 14 * (0.7 + 0.3 * puls), 7 * (0.7 + 0.3 * puls), 0, 0, TAU); g.stroke();
    }

    // Hover: eigener Zeiger + Markierung, die am fliessenden Ziel klebt
    if (!this.maus && this.zeigerJetzt !== ZEIGER.pfeil) {
      this.zeigerJetzt = ZEIGER.pfeil;
      if (this.leinwand) this.leinwand.style.cursor = ZEIGER.pfeil;
    }
    if (this.maus) {
      let mx = Math.round(this.maus.x), my = Math.round(this.maus.y);
      let o = this.objektBei(mx, my);
      let wesenUnterZeiger = null;
      if (!o || o.t === "npc" || o.t === "gegner") {
        const n = this.wesenAmSchirm(this.mausSchirm) || this.lebendeNpcs().find(n => Math.hypot(n.x - this.maus.x, n.y - this.maus.y) < 1.2);
        if (n) { wesenUnterZeiger = n; o = n.gegner ? { t: "gegner", name: n.name, stufe: n.stufe } : { t: "npc", name: n.name, rede: n.rede }; }
      }
      const eiHov = this.eiAmSchirm(this.mausSchirm) || this.eiBei(this.maus.x, this.maus.y);
      if (eiHov && !wesenUnterZeiger) o = { t: "ei", name: "Ei", ei: eiHov, gx: eiHov.x, gy: eiHov.y };
      if (!eiHov && !wesenUnterZeiger && (!o || !NUTZBAR[o.t])) {
        const bau = this.bauNah(this.maus.x, this.maus.y);
        if (bau) o = bau;
      }
      let fx = mx, fy = my, amWesen = false;
      if (wesenUnterZeiger) { fx = wesenUnterZeiger.x; fy = wesenUnterZeiger.y; mx = Math.round(fx); my = Math.round(fy); amWesen = true; }
      else if (eiHov) { fx = mx = eiHov.x; fy = my = eiHov.y; amWesen = true; }
      else if (o && o.gx != null && NUTZBAR[o.t]) { fx = mx = o.gx; fy = my = o.gy; }
      const [X, Y] = P(fx, fy);
      const zg = this.zeigerFuer(o && NUTZBAR[o.t] ? o : null, wesenUnterZeiger);
      if (zg !== this.zeigerJetzt) { this.zeigerJetzt = zg; if (this.leinwand) this.leinwand.style.cursor = zg; }
      g.lineWidth = 1.4 / z;
      if (amWesen) {
        g.strokeStyle = o && o.t === "gegner" ? "rgba(224,87,74,.8)" : "rgba(240,231,214,.7)";
        g.beginPath(); g.ellipse(X, Y, 20, 10, 0, 0, TAU); g.stroke();
      } else {
        g.strokeStyle = this.begehbar(mx, my) ? "rgba(240,231,214,.45)" : "rgba(224,87,74,.55)";
        g.beginPath(); g.moveTo(X, Y - HH); g.lineTo(X + HW, Y); g.lineTo(X, Y + HH); g.lineTo(X - HW, Y); g.closePath(); g.stroke();
      }
      if (o && NUTZBAR[o.t]) {
        const s = 12 / z;
        g.font = "900 " + s + "px 'Nunito',sans-serif";
        const txt = o.t === "koehlerei" ? this.koehlerText(o.gx != null ? o.gx : o.x, o.gy != null ? o.gy : o.y) : o.t === "ei" ? "Ei aufheben" : o.t === "fischplatz" ? "Angeln" : o.t === "runenstein" ? "Runenstein lesen" : o.t === "gegner" ? o.name + " · Stufe " + o.stufe + " angreifen" : o.t === "npc" ? "Mit " + o.name + " reden" : o.tuer ? (o.label || "Betreten") : o.t === "ader" ? (ERZE[o.erz] || ERZE.kupfer).name + " abbauen" : o.t === "fels" ? "Stein brechen" : o.t === "tuerInnen" ? "Hinaus" : o.menu ? (o.label || "Benutzen") + " öffnen" : o.t === "baum" || o.t === "tanne" ? "Holz schlagen" : "Benutzen";
        const b = g.measureText(txt).width + 14 / z;
        g.fillStyle = "rgba(12,11,8,.9)"; g.fillRect(X - b / 2, Y - 70 / z - s, b, s + 9 / z);
        g.fillStyle = "#e6bc52"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillText(txt, X, Y - 70 / z - s / 2 + 4 / z);
        g.textAlign = "start"; g.textBaseline = "alphabetic";
        this.malWerkzeugKnopf(g, X, Y - 44 / z, o, z, t);
      }
    }

    // Kampfziel bleibt markiert, auch waehrend es flieht
    if (this.kampfZiel && !this.kampfZiel.tot) {
      const kz = this.kampfZiel, [KX, KY] = P(kz.x, kz.y);
      g.save();
      g.strokeStyle = "rgba(224,87,74," + (0.5 + 0.35 * puls) + ")"; g.lineWidth = 2 / z;
      g.beginPath(); g.ellipse(KX, KY, 21, 10.5, 0, 0, TAU); g.stroke();
      g.restore();
    }

    // Fischgruende leben (Ringe, Blasen, Flossenschlag)
    for (const geb of this.aktiveGebiete()) {
      for (const o of geb.objekte) {
        if (o.t !== "fischplatz") continue;
        const gx = geb.ox + o.x, gy = geb.oy + o.y;
        if (Math.hypot(gx - this.held.x, gy - this.held.y) > 30) continue;
        const [X, Y] = P(gx, gy);
        eFischplatz(g, X, Y, t, h2(o.x, o.y, 44));
      }
    }

    // Eier am Boden
    for (const e of this.eier) {
      if (this.drinnen ? e.gebiet !== this.drinnen : this.gebiete.get(e.gebiet).innen) continue;
      if (Math.hypot(e.x - this.held.x, e.y - this.held.y) > 30) continue;
      const [EX, EY] = P(e.x, e.y);
      eEi(g, EX, EY, t);
    }

    const figuren = [];
    for (const n of this.npcs) {
      if (n.tot) continue;   // Erlegte Wesen sind weg bis zum Respawn
      if (this.drinnen ? n.gebiet !== this.drinnen : this.gebiete.get(n.gebiet).innen) continue;
      if (Math.hypot(n.x - this.held.x, n.y - this.held.y) > 34) continue;
      figuren.push({ x: n.x, y: n.y, npc: n });
    }
    for (const bau of this.bauten) {
      if (this.drinnen ? bau.gebiet !== this.drinnen : this.gebiete.get(bau.gebiet)?.innen) continue;
      if (Math.hypot(bau.gx - this.held.x, bau.gy - this.held.y) > 34) continue;
      figuren.push({ x: bau.gx, y: bau.gy, bau });
    }
    figuren.push({ x: this.held.x, y: this.held.y, held: true });
    figuren.sort((a, b) => (a.x + a.y) - (b.x + b.y));
    for (const f of figuren) {
      const [X, Y] = P(f.x, f.y);
      if (f.held) {
        const pul = 0.6 + 0.4 * Math.sin(t / 420);
        g.save();
        const gl = g.createRadialGradient(X, Y - 6, 2, X, Y - 6, 34);
        gl.addColorStop(0, "rgba(230,188,82,.30)"); gl.addColorStop(1, "rgba(230,188,82,0)");
        g.fillStyle = gl; g.beginPath(); g.ellipse(X, Y - 6, 34, 17, 0, 0, TAU); g.fill();
        g.globalAlpha = 0.85; g.strokeStyle = "#e6bc52"; g.lineWidth = 2.2;
        g.beginPath(); g.ellipse(X, Y - 4, 20, 10, 0, 0, TAU); g.stroke();
        g.globalAlpha = 0.35 + 0.3 * pul; g.lineWidth = 1.6; g.setLineDash([3, 6]);
        g.beginPath(); g.ellipse(X, Y - 12, 30, 15, 0, 0, TAU); g.stroke(); g.setLineDash([]);
        g.restore();
        const b = this.blick || { x: 0, y: 1 };
        // Kampfbalken ueber dem Helden: eigenes Leben + Leben des Gegners
        if (this.kampfZiel && !this.kampfZiel.tot) {
          const z2 = this.kampfZiel, bw3 = 76, oy3 = Y - 74;
          g.font = "900 9.5px 'Nunito',sans-serif"; g.textAlign = "center";
          g.fillStyle = "rgba(10,9,7,.86)";
          g.fillRect(X - bw3 / 2 - 3, oy3 - 12, bw3 + 6, 34);
          g.strokeStyle = "#4a3a26"; g.lineWidth = 1; g.strokeRect(X - bw3 / 2 - 3, oy3 - 12, bw3 + 6, 34);
          g.fillStyle = "#a99a82"; g.fillText("HELD", X - bw3 / 2 + 14, oy3 - 4);
          g.fillStyle = "rgba(255,255,255,.09)"; g.fillRect(X - bw3 / 2, oy3, bw3, 5);
          g.fillStyle = this.heldLeben / this.heldMax > 0.35 ? "#68c258" : "#e0574a";
          g.fillRect(X - bw3 / 2, oy3, bw3 * this.heldLeben / this.heldMax, 5);
          g.fillStyle = "#a99a82"; g.fillText(z2.name.toUpperCase(), X, oy3 + 15);
          g.fillStyle = "rgba(255,255,255,.09)"; g.fillRect(X - bw3 / 2, oy3 + 18, bw3, 5);
          g.fillStyle = z2.zahm ? "#c9a24a" : "#a8483c";
          g.fillRect(X - bw3 / 2, oy3 + 18, bw3 * Math.max(0, z2.leben) / z2.maxLeben, 5);
          g.textAlign = "start";
        }
        if (this.heldBlitz && this.heldBlitz > t) {
          g.save(); g.globalAlpha = 0.5; g.fillStyle = "#e0574a";
          g.beginPath(); g.ellipse(X, Y - 20, 16, 22, 0, 0, TAU); g.fill(); g.restore();
        }
        eFigurDetail(g, X, Y, {
          phase: laeuft ? this.schritt : t / 900, laeuft,
          sx: b.x - b.y, sy: b.x + b.y,
          rock: "#6b4a2c", tuch: "#8a6a3a", haar: "#9a8256", haut: "#e0b487",
          umhang: "#54391f", waffe: true
        });
      } else if (f.bau) {
        const bau = f.bau, def = BAU_DEF[bau.typ];
        if (!bau.fertigGemeldet) {
          const p = 1 - Math.max(0, Math.min(1, bau.rest / def.bauzeit));
          g.save(); g.globalAlpha = 0.4 + 0.45 * p; eHaus(g, X, Y, def.dach, 0); g.restore();
          g.fillStyle = "rgba(10,9,7,.8)"; g.fillRect(X - 20, Y - 54, 40, 6);
          g.fillStyle = "#f0872c"; g.fillRect(X - 19, Y - 53, 38 * p, 4);
          g.fillStyle = "#e6bc52"; g.font = "900 9px 'Nunito',sans-serif"; g.textAlign = "center"; g.fillText("Bau", X, Y - 58); g.textAlign = "start";
        } else if (def.sprite === "schmiede") { eSchmiede(g, X, Y, t); }
        else if (def.sprite === "schmelze") { eOfen(g, X, Y, t); }
        else if (def.sprite === "werkstatt") { eWerkstatt(g, X, Y, t); }
        else if (def.sprite === "haendler") { eKutsche(g, X, Y); }
        else if (def.sprite === "koehlerei") { eKoehler(g, X, Y - 8, this.meilerBrennt(bau.gx + "," + bau.gy)); }
        else if (def.sprite === "feuerstelle") { eFeuerstelle(g, X, Y, t); }
        else if (def.sprite === "lager") { eSpeicher(g, X, Y); }
        else {
          eHaus(g, X, Y, def.dach, def.job ? 0 : 1);
          if (def.job === "holz") { g.save(); g.strokeStyle = "#6a5238"; g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath(); g.moveTo(X + 13, Y + 4); g.lineTo(X + 9, Y - 10); g.stroke(); g.fillStyle = "#9aa0a6"; g.beginPath(); g.moveTo(X + 6, Y - 10); g.lineTo(X + 13, Y - 12); g.lineTo(X + 11, Y - 6); g.closePath(); g.fill(); g.restore(); }
        }
      } else if (f.npc.gegner) {
        const n = f.npc, blitz = n.blitz && n.blitz > t;
        const sp = (n.blick && n.blick.x - n.blick.y) < 0 ? -1 : 1;
        if (n.art === "huhn") eHuhn(g, X, Y, n.ziel ? n.phase : t / 700, sp, !!n.ziel);
        else if (n.art === "kuh") eKuh(g, X, Y, n.ziel ? n.phase : t / 900, sp, blitz, !!n.ziel);
        else if (n.art === "moorunke") eUnke(g, X, Y, t, sp, blitz, !!n.ziel);
        else if (n.art === "irrlicht") eIrrlicht(g, X, Y, t, blitz);
        else if (n.art === "glutgeist") eGlutgeist(g, X, Y, t, blitz);
        else if (n.art === "aschling") eAschling(g, X, Y, t, blitz);
        else eGegner(g, X, Y, t);
        const hoehe = n.art === "huhn" ? 26 : n.art === "kuh" ? 44 : 44;
        if (n === this.kampfZiel || n.leben < n.maxLeben) {
          const bw2 = n.art === "huhn" ? 22 : 34;
          g.fillStyle = "rgba(10,9,7,.8)"; g.fillRect(X - bw2 / 2, Y - hoehe - 8, bw2, 4.6);
          g.fillStyle = n.zahm ? "#c9a24a" : "#a8483c";
          g.fillRect(X - bw2 / 2 + 0.6, Y - hoehe - 7.4, (bw2 - 1.2) * Math.max(0, n.leben) / n.maxLeben, 3.4);
        }
        if (blitz) {
          g.save(); g.globalAlpha = 0.7; g.strokeStyle = "#f0e7d6"; g.lineWidth = 2.6; g.lineCap = "round";
          g.beginPath(); g.moveTo(X - 12, Y - hoehe * 0.6); g.lineTo(X + 12, Y - hoehe * 0.3); g.stroke(); g.restore();
        }
      } else {
        const n = f.npc, b = n.blick || { x: 0, y: 1 };
        // Beim Hacken schwingt die Figur im Takt (kleine Auf-/Ab-Bewegung wie beim Baumfällen).
        const hackHub = n.hackt ? Math.abs(Math.sin(t / 130)) * 3 : 0;
        eFigurDetail(g, X, Y - hackHub, {
          phase: n.hackt ? t / 130 : n.ziel ? n.phase : t / 1100, laeuft: !!n.ziel && !n.hackt,
          sx: b.x - b.y, sy: b.x + b.y,
          rock: n.rock, tuch: n.tuch, haar: n.haar, haut: "#d8ab80", werkzeug: n.werkzeug
        });
        // Rollen-Schild über dem Siedler (z. B. „🪓 Holzfäller"), damit man die Aufgabe sieht.
        if (n.siedler && n.rolle) {
          g.save();
          g.font = "900 9px 'Nunito',sans-serif"; g.textAlign = "center";
          const bw = g.measureText(n.rolle).width + 10;
          g.fillStyle = "rgba(12,11,8,.82)";
          g.fillRect(X - bw / 2, Y - 62, bw, 13);
          g.fillStyle = "#e6bc52"; g.fillText(n.rolle, X, Y - 52.6);
          g.restore(); g.textAlign = "start";
        }
      }
    }

    const hd = this.held.x + this.held.y;
    for (const geb of this.aktiveGebiete()) {
      for (const o of geb.objekte) {
        if (!HOCH[o.t] || o.t === "npc") continue;
        const gx = geb.ox + o.x, gy = geb.oy + o.y;
        if (gx + gy <= hd) continue;
        if (Math.abs(gx - this.held.x) > 6 || Math.abs(gy - this.held.y) > 6) continue;
        const [X, Y] = P(gx, gy);
        this.malObjekt(g, o, X, Y, t, gx + "," + gy);
      }
    }

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vg = g.createRadialGradient(bw * 0.46, bh * 0.34, 0, bw * 0.5, bh * 0.5, Math.max(bw, bh) * (this.drinnen ? 0.5 : 0.74));
    if (this.drinnen) { vg.addColorStop(0, "rgba(255,190,110,.10)"); vg.addColorStop(0.5, "rgba(0,0,0,.32)"); vg.addColorStop(1, "rgba(0,0,0,.86)"); }
    else { vg.addColorStop(0, "rgba(255,217,160,.10)"); vg.addColorStop(0.62, "rgba(0,0,0,.10)"); vg.addColorStop(1, "rgba(0,0,0,.6)"); }
    g.fillStyle = vg; g.fillRect(0, 0, bw, bh);

    // Tag-Nacht: Himmelstoenung (Bildschirmraum). Innenraeume behalten ihr eigenes Licht.
    if (this.drinnen) {
      this._tageszeit = "Innenraum";
    } else {
      const [hr, hg, hb, ha] = himmelFarbe(ph);
      if (ha > 0.01) { g.fillStyle = "rgba(" + (hr | 0) + "," + (hg | 0) + "," + (hb | 0) + "," + ha + ")"; g.fillRect(0, 0, bw, bh); }
      this._tageszeit = phaseName(ph);
    }

    // Flugtexte: +EP und Beute steigen auf und verblassen (Bildschirmraum)
    for (const fl of this.flug) {
      if (fl.ab > t) continue;
      const p2 = Math.min(1, (t - fl.ab) / (fl.bis - fl.ab));
      const FX = ((fl.x - fl.y) * HW - this.kam.x) * z + bw / 2;
      const FY = ((fl.x + fl.y) * HH - this.kam.y) * z + bh / 2 - 56 - p2 * 42;
      g.save();
      g.globalAlpha = p2 < 0.12 ? p2 / 0.12 : 1 - Math.max(0, (p2 - 0.6) / 0.4);
      g.font = "900 " + (13 + (1 - p2) * 2).toFixed(1) + "px 'Nunito',sans-serif";
      g.textAlign = "center";
      g.fillStyle = "rgba(8,7,6,.7)"; g.fillText(fl.text, FX + 1, FY + 1);
      g.fillStyle = fl.farbe; g.fillText(fl.text, FX, FY);
      g.textAlign = "start"; g.restore();
    }

    const marke = this.drinnen ? null : (this.marke || (this.quest ? this.questMarke() : null));
    if (marke) {
      const [MX, MY] = P(marke.x, marke.y);
      const sx = (MX - this.kam.x) * z + bw / 2, sy = (MY - this.kam.y) * z + bh / 2;
      const dist = Math.round(Math.hypot(marke.x - this.held.x, marke.y - this.held.y));
      if (!(sx > 40 && sx < bw - 40 && sy > 40 && sy < bh - 40)) {
        const a = Math.atan2(sy - bh / 2, sx - bw / 2);
        const mx = bw / 2 - 46, my = bh / 2 - 46;
        const ca = Math.cos(a), sa = Math.sin(a);
        const tf = Math.min(Math.abs(ca) > 1e-4 ? mx / Math.abs(ca) : 1e9, Math.abs(sa) > 1e-4 ? my / Math.abs(sa) : 1e9);
        const ax = bw / 2 + ca * tf, ay = bh / 2 + sa * tf;
        g.save(); g.translate(ax, ay); g.rotate(a);
        g.fillStyle = "rgba(12,11,8,.85)"; g.beginPath(); g.arc(0, 0, 16, 0, TAU); g.fill();
        g.strokeStyle = marke.farbe || "#e6bc52"; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 16, 0, TAU); g.stroke();
        g.fillStyle = marke.farbe || "#e6bc52"; g.beginPath(); g.moveTo(9, 0); g.lineTo(-5, -7); g.lineTo(-2, 0); g.lineTo(-5, 7); g.closePath(); g.fill();
        g.restore();
        g.font = "900 11px 'Nunito',sans-serif"; g.textAlign = "center"; g.fillStyle = "#f0e7d6";
        g.fillText(dist + " Ka", ax, ay + 29); g.textAlign = "start";
      }
    }

    if (this.banner && this.banner.bis > t) {
      const p = Math.min(1, (t - this.banner.ab) / 400) * Math.min(1, (this.banner.bis - t) / 600);
      // Banner sitzt oben unter der Chipzeile, nicht mittig auf der Buehne
      const bg1 = Math.max(26, Math.min(46, bh * 0.085));
      const by1 = Math.max(72, Math.min(bh * 0.16, 130));
      g.globalAlpha = p;
      g.textAlign = "center";
      g.font = "400 " + bg1 + "px 'Jersey 15', sans-serif";
      g.fillStyle = "rgba(0,0,0,.5)"; g.fillText(this.banner.name, bw / 2 + 2, by1 + 2);
      g.fillStyle = "#e6bc52"; g.fillText(this.banner.name, bw / 2, by1);
      g.font = "800 12px 'Nunito',sans-serif"; g.fillStyle = "#a99a82";
      g.fillText(this.banner.art.toUpperCase(), bw / 2, by1 + 20);
      g.textAlign = "start"; g.globalAlpha = 1;
    }

    if (this.minikarte) this.zeichneMini();
    if (this.karteAn && this.weltLeinwand) this.zeichneWelt();

    this.frames++;
    if (!this.fpsZeit) this.fpsZeit = t;
    if (t - this.fpsZeit > 500) { this.fps = Math.round(this.frames * 1000 / (t - this.fpsZeit)); this.frames = 0; this.fpsZeit = t; }
    if (t - this.scanZeit > 500) { this.scanZeit = t; this.scanKnoten(); }
    if (t - this.statZeit > 350) {
      this.statZeit = t;
      const geb = this.gebietBei(Math.round(this.held.x), Math.round(this.held.y));
      let chunks = 0;
      for (const gg of this.gebiete.values()) chunks += gg.chunks.size;
      const m = this.meldung && this.meldung.bis > t ? this.meldung.text : "";
      const qm = this.drinnen ? null : this.questMarke();
      this.onHud({
        gebiet: geb ? geb.def.name : "Niemandsland",
        gebietArt: geb ? geb.def.art : "",
        tageszeit: this._tageszeit || "",
        kachel: geb ? (Math.round(this.held.x) - geb.ox) + " · " + (Math.round(this.held.y) - geb.oy) : "—",
        fps: this.fps, chunks: gezeichnet,
        mb: (chunks * (CW + PADX * 2) * (CHH + PADO + PADU) * 4 / 1048576).toFixed(1),
        ziel: this.marke ? this.marke.name : "—",
        beute: { ...this.beute },
        leben: this.heldLeben, maxLeben: this.heldMax, kraft: Math.round(this.kraft), ep: this.ep, koennen: { ...this.koennen },
        kolonie: { holz: this.lager.holz || 0, stein: this.lager.stein || 0, lager: this.lagerSumme(), kapazitaet: this.lagerKapazitaet(), bevoelkerung: this.bevoelkerung(), bauModus: this.bauModus },
        knoten: this.knoten.filter(k => !k.leer).slice(0, 6),
        meldung: m,
        questTitel: this.quest ? this.quest.titel : "—",
        questWeit: qm ? Math.round(Math.hypot(qm.x - this.held.x, qm.y - this.held.y)) + " Ka" : "—",
        orte: Array.from(this.gebiete.values()).filter(geb => !geb.innen).map(geb => ({
          id: geb.id, entdeckt: this.entdeckt.has(geb.id), name: geb.def.name, art: geb.def.art, farbe: geb.def.farbe
        })),
        quests: QUESTS.map(q => ({ id: q.id, titel: q.titel, text: q.text }))
      });
    }
  }

  // Kleiner Werkzeug-Kreis im Hover-Label (Hacke/Axt/Schwert/Rede/Tuer)
  malWerkzeugKnopf(g, X, Y, o, z, t) {
    const art = o.t === "ader" || o.t === "fels" ? "hacke"
      : (o.t === "baum" || o.t === "tanne") ? "axt"
      : o.t === "gegner" ? "schwert"
      : o.t === "npc" ? "rede"
      : o.t === "koehlerei" ? "meiler"
      : (o.tuer || o.menu || o.t === "tuerInnen") ? "tuer" : null;
    if (!art) return;
    const pul = 0.6 + 0.4 * Math.sin(t / 340);
    g.save();
    g.translate(X, Y); g.scale(1 / z, 1 / z);
    const R2 = 13;
    g.fillStyle = "rgba(12,11,8,.92)";
    g.beginPath(); g.arc(0, 0, R2, 0, TAU); g.fill();
    g.strokeStyle = "rgba(230,188,82," + (0.55 + 0.4 * pul) + ")"; g.lineWidth = 1.8;
    g.beginPath(); g.arc(0, 0, R2, 0, TAU); g.stroke();
    g.strokeStyle = "#e6bc52"; g.lineWidth = 1.9; g.lineCap = "round"; g.lineJoin = "round";
    g.fillStyle = "#e6bc52";
    if (art === "hacke") {
      g.beginPath(); g.moveTo(-4, 5); g.lineTo(4, -4); g.stroke();
      g.beginPath(); g.moveTo(-1, -6); g.quadraticCurveTo(4, -8, 8, -3); g.stroke();
    } else if (art === "axt") {
      g.beginPath(); g.moveTo(-4, 6); g.lineTo(3, -5); g.stroke();
      g.beginPath(); g.moveTo(1, -7); g.lineTo(7, -3); g.lineTo(3, 1); g.closePath(); g.fill();
    } else if (art === "schwert") {
      g.beginPath(); g.moveTo(-3, 6); g.lineTo(5, -6); g.stroke();
      g.beginPath(); g.moveTo(-5, 2); g.lineTo(0, 6); g.stroke();
    } else if (art === "meiler") {
      g.beginPath(); g.moveTo(-7, 6); g.lineTo(0, -6); g.lineTo(7, 6); g.closePath(); g.stroke();
      g.beginPath(); g.arc(0, 2, 1.6, 0, TAU); g.fill();
    } else if (art === "rede") {
      g.beginPath();
      g.moveTo(-7, -5); g.lineTo(7, -5); g.lineTo(7, 3); g.lineTo(-1, 3); g.lineTo(-4, 7); g.lineTo(-4, 3); g.lineTo(-7, 3);
      g.closePath(); g.stroke();
    } else {
      g.beginPath(); g.moveTo(-5, 7); g.lineTo(-5, -4); g.quadraticCurveTo(0, -8, 5, -4); g.lineTo(5, 7); g.stroke();
    }
    g.restore();
  }
  zeigerFuer(o, wesen) {
    if (wesen) return wesen.gegner ? (wesen.zahm ? ZEIGER.hand : ZEIGER.schwert) : ZEIGER.rede;
    if (!o) return ZEIGER.pfeil;
    if (o.t === "npc") return ZEIGER.rede;
    if (o.t === "gegner") return ZEIGER.schwert;
    if (o.menu || o.tuer || o.t === "tuerInnen") return ZEIGER.tuer;
    if (o.t === "fischplatz") return ZEIGER.angel;
    if (o.t === "ei") return ZEIGER.hand;
    if (o.t === "ader" || o.t === "fels") return ZEIGER.hacke;
    if (o.t === "baum" || o.t === "tanne") return ZEIGER.axt;
    return ZEIGER.hand;
  }
  karteZoomEin() { this.karteZoom = Math.min(5, (this.karteZoom || 1) * 1.35); }
  karteZoomAus() { this.karteZoom = Math.max(1, (this.karteZoom || 1) / 1.35); }
  karteZoomWeg() { this.karteZoom = 1; }

  questMarke() {
    if (!this.quest) return null;
    const g = this.gebiete.get(this.quest.gebiet);
    if (!g) return null;
    return { x: g.ox + this.quest.x, y: g.oy + this.quest.y, name: this.quest.titel, farbe: "#7fb4d4" };
  }

  // ---------- Host-Aktionen ----------
  toggleKarte() { this.karteAn ? this.schliesseKarte() : this.oeffneKarte(); }
  oeffneKarte() { this.karteAn = true; this.onKarte(true); }
  schliesseKarte() { if (this.karteAn) { this.karteAn = false; this.onKarte(false); } }
  waehleQuest(id) {
    const q = QUESTS.find(q => q.id === id); if (!q) return;
    this.quest = q;
    const geb = this.gebiete.get(q.gebiet);
    this.marke = { x: geb.ox + q.x, y: geb.oy + q.y, name: q.titel, farbe: "#7fb4d4" };
    this.schliesseKarte();
  }
  menuGeschlossen() { this.menu = null; }

  zeichneMini() {
    const cv = this.minikarte;
    if (!cv) return;
    if (cv.width !== 300 || cv.height !== 300) { cv.width = 300; cv.height = 300; }
    const g = cv.getContext("2d");
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#0a0d0c"; g.fillRect(0, 0, cv.width, cv.height);
    const s = 3.2, cxp = cv.width / 2, cyp = cv.height / 2;
    for (const geb of this.aktiveGebiete()) {
      const X = cxp + (geb.ox - this.held.x) * s, Y = cyp + (geb.oy - this.held.y) * s;
      g.drawImage(geb.mm, X, Y, geb.w * s, geb.h * s);   // ohne Gebietsrahmen — Gebiete laufen ineinander
    }
    for (const k of this.knoten) {
      if (k.leer) continue;
      g.fillStyle = k.farbe;
      g.fillRect(cxp + (k.x - this.held.x) * s - 1, cyp + (k.y - this.held.y) * s - 1, 3, 3);
    }
    const qm = this.questMarke();
    if (qm) { g.fillStyle = "#7fb4d4"; g.fillRect(cxp + (qm.x - this.held.x) * s - 2, cyp + (qm.y - this.held.y) * s - 2, 5, 5); }
    // Laufziel-Markierung (Ende des aktuellen Pfads)
    if (this.pfad.length) {
      const z = this.pfad[this.pfad.length - 1];
      const mx = cxp + (z.x - this.held.x) * s, my = cyp + (z.y - this.held.y) * s;
      const pul = 3 + Math.sin(performance.now() / 260) * 1.2;
      g.strokeStyle = "#ffd88a"; g.lineWidth = 1.6;
      g.beginPath(); g.arc(mx, my, pul + 2.5, 0, TAU); g.stroke();
      g.fillStyle = "#ffd88a"; g.beginPath(); g.arc(mx, my, 2, 0, TAU); g.fill();
    }
    g.fillStyle = "#e6bc52"; g.beginPath(); g.arc(cxp, cyp, 3.4, 0, TAU); g.fill();
  }

  // Klick auf die Minikarte (Canvas-Pixel 0..300) -> Weltkachel -> dorthin laufen.
  miniGeheZu(px, py) {
    if (this.pausiert) return;
    const s = 3.2, cxp = 150, cyp = 150;   // gleiche Werte wie in zeichneMini
    const wx = Math.round(this.held.x + (px - cxp) / s);
    const wy = Math.round(this.held.y + (py - cyp) / s);
    if (this.bodenAt(wx, wy) === VOID) { this.sag("Dorthin führt kein Weg."); return; }
    this.schliesseKontext();
    this.geheNur(wx, wy);   // nur laufen, keine Monster/Objekt-Aktion von der Minikarte
  }

  // Scharfe Kartenmerkmale eines Gebiets (einmalig gebacken, ohne Tiere und Leute)
  kartenMerkmale(geb, K) {
    if (geb._merk && geb._merk.k === K) return geb._merk.cv;
    const cv = document.createElement("canvas");
    cv.width = geb.w * K; cv.height = geb.h * K;
    const g = cv.getContext("2d");
    const punkt = (x, y, r, fuell, rand) => {
      g.fillStyle = fuell;
      g.beginPath(); g.arc((x + 0.5) * K, (y + 0.5) * K, r, 0, TAU); g.fill();
      if (rand) { g.strokeStyle = rand; g.lineWidth = 1; g.stroke(); }
    };
    const haus = (x, y, w, fuell) => {
      g.fillStyle = fuell;
      g.fillRect((x + 0.5) * K - w / 2, (y + 0.5) * K - w / 2, w, w);
      g.strokeStyle = "rgba(10,9,7,.75)"; g.lineWidth = 1;
      g.strokeRect((x + 0.5) * K - w / 2, (y + 0.5) * K - w / 2, w, w);
    };
    for (const o of geb.objekte) {
      switch (o.t) {
        case "baum": punkt(o.x, o.y, 2.6, "#c9a24a"); break;
        case "tanne": punkt(o.x, o.y, 2.6, "#3f6a35"); break;
        case "ader": punkt(o.x, o.y, 2.4, (ERZE[o.erz] || ERZE.kupfer).farbe, "rgba(10,9,7,.7)"); break;
        case "fischplatz": punkt(o.x, o.y, 2.2, "#7fb4d4", "rgba(10,9,7,.7)"); break;
        case "fels": punkt(o.x, o.y, 2.2, "#7b7d78"); break;
        case "hoehle": haus(o.x, o.y, K * 1.5, "#2b2b31"); break;
        case "schmiede": haus(o.x, o.y, K * 1.8, "#d8863a"); break;
        case "schmelze": haus(o.x, o.y, K * 1.7, "#c96a3a"); break;
        case "muehle": case "markt": case "taverne": case "speicher":
          haus(o.x, o.y, K * 1.6, "#b9905a"); break;
        case "haus": case "huette": haus(o.x, o.y, K * 1.4, "#a07c4c"); break;
        case "brunnen": punkt(o.x, o.y, 2, "#8fb6bd"); break;
        case "wehr": haus(o.x, o.y, K * 1.5, "#6b5a3a"); break;
        default: break;
      }
    }
    geb._merk = { k: K, cv };
    return cv;
  }

  weltRahmen() {
    const aussen = [];
    for (const g of this.gebiete.values()) if (!g.innen) aussen.push(g);
    const geplant = [
      { name: "?", ox: 52, oy: -30, w: 34, h: 30 }, { name: "?", ox: -42, oy: 36, w: 38, h: 26 },
      { name: "?", ox: 12, oy: 36, w: 36, h: 28 }, { name: "?", ox: -84, oy: 4, w: 40, h: 28 },
      { name: "?", ox: 52, oy: 8, w: 30, h: 26 }, { name: "?", ox: 14, oy: -74, w: 34, h: 34 }
    ];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const g of aussen) {                       // Rahmen = echte Landmasse, kein Platzhalterraster
      x0 = Math.min(x0, g.ox); y0 = Math.min(y0, g.oy);
      x1 = Math.max(x1, g.ox + g.w); y1 = Math.max(y1, g.oy + g.h);
    }
    return { aussen, geplant, x0: x0 - 4, y0: y0 - 4, x1: x1 + 4, y1: y1 + 4 };
  }

  zeichneWelt() {
    const cv = this.weltLeinwand;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.max(200, cv.clientWidth), bh = Math.max(90, cv.clientHeight);
    if (cv.width !== Math.round(bw * dpr) || cv.height !== Math.round(bh * dpr)) { cv.width = Math.round(bw * dpr); cv.height = Math.round(bh * dpr); }
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const R = this.weltRahmen();
    const sFit = Math.min(bw / (R.x1 - R.x0), bh / (R.y1 - R.y0));
    const s = sFit * (this.karteZoom || 1);
    const W = (R.x1 - R.x0) * s, H = (R.y1 - R.y0) * s;
    const kl = (v, a, b) => Math.max(a, Math.min(b, v));
    let ox = (bw - W) / 2, oy = (bh - H) / 2;
    if (W > bw) ox = kl(bw / 2 - (this.held.x - R.x0) * s, bw - W, 0);
    if (H > bh) oy = kl(bh / 2 - (this.held.y - R.y0) * s, bh - H, 0);
    const PX = (x) => ox + (x - R.x0) * s, PY = (y) => oy + (y - R.y0) * s;
    this.weltMap = { PX, PY, s, R, bw, bh, ox, oy };
    g.fillStyle = "#05070a"; g.fillRect(0, 0, bw, bh);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";

    // Ein einziges Kartenbild: weicher Bodenverlauf plus scharfe Merkmale. Keine Tiere, keine Leute.
    const K = 6;
    const KW = Math.max(1, R.x1 - R.x0), KH = Math.max(1, R.y1 - R.y0);
    if (!this._welt) { this._welt = document.createElement("canvas"); this._weltMaske = document.createElement("canvas"); }
    const wc = this._welt, mc = this._weltMaske;
    if (wc.width !== KW * K) { wc.width = mc.width = KW * K; wc.height = mc.height = KH * K; }
    const wg = wc.getContext("2d"), mg = mc.getContext("2d");
    wg.clearRect(0, 0, wc.width, wc.height); mg.clearRect(0, 0, mc.width, mc.height);
    wg.imageSmoothingEnabled = true; wg.imageSmoothingQuality = "high";
    let etwas = false;
    for (const geb of R.aussen) {
      etwas = true;
      const lx = (geb.ox - R.x0) * K, ly = (geb.oy - R.y0) * K;
      wg.drawImage(geb.mm, lx, ly, geb.w * K, geb.h * K);
      wg.drawImage(this.kartenMerkmale(geb, K), lx, ly);
      if (!this.entdeckt.has(geb.id)) {
        wg.save(); wg.globalAlpha = 0.84; wg.fillStyle = "#0b0e14";
        wg.fillRect(lx, ly, geb.w * K, geb.h * K); wg.restore();
      }
      mg.fillStyle = "#fff";
      mg.fillRect(lx, ly, geb.w * K, geb.h * K);
    }
    if (etwas) {
      const mg2 = mc.getContext("2d");
      mg2.globalCompositeOperation = "source-in";
      mg2.filter = "blur(" + (K * 2.2) + "px)";
      mg2.drawImage(mc, 0, 0);
      mg2.filter = "none"; mg2.globalCompositeOperation = "source-over";
      wg.globalCompositeOperation = "destination-in";
      wg.drawImage(mc, 0, 0);
      wg.globalCompositeOperation = "source-over";
      g.drawImage(wc, PX(R.x0), PY(R.y0), KW * s, KH * s);
    }

    for (const geb of R.aussen) {
      if (this.entdeckt.has(geb.id)) continue;
      const cx = PX(geb.ox + geb.w / 2), cy = PY(geb.oy + geb.h / 2);
      g.fillStyle = "rgba(240,231,214,.28)";
      g.font = "900 11px 'Nunito',sans-serif"; g.textAlign = "center";
      g.fillText("unerforscht", cx, cy); g.textAlign = "start";
    }
    for (const geb of R.aussen) {
      if (!this.entdeckt.has(geb.id)) continue;
      const cx = PX(geb.ox + geb.w / 2), cy = PY(geb.oy + geb.h * 0.3);
      const gr = Math.max(14, Math.min(34, geb.w * s * 0.13));
      g.save();
      g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "400 " + gr + "px 'Jersey 15',sans-serif";
      g.shadowColor = "rgba(4,6,9,.95)"; g.shadowBlur = 12;
      g.fillStyle = "rgba(8,9,12,.85)";
      g.fillText(geb.def.name, cx + 1.5, cy + 1.5);
      g.shadowBlur = 6;
      g.fillStyle = geb.def.farbe;
      g.fillText(geb.def.name, cx, cy);
      g.shadowBlur = 0;
      g.font = "900 " + Math.max(8, gr * 0.34) + "px 'Nunito',sans-serif";
      g.fillStyle = "rgba(240,231,214,.55)";
      g.fillText((geb.def.art || "").toUpperCase(), cx, cy + gr * 0.82);
      g.restore();
    }
    g.textBaseline = "alphabetic";
    for (const q of QUESTS) {
      const geb = this.gebiete.get(q.gebiet);
      if (!geb || !this.entdeckt.has(geb.id)) continue;
      const X = PX(geb.ox + q.x), Y = PY(geb.oy + q.y);
      g.fillStyle = "#7fb4d4"; g.beginPath(); g.moveTo(X, Y - 9); g.lineTo(X + 6.5, Y); g.lineTo(X, Y + 9); g.lineTo(X - 6.5, Y); g.closePath(); g.fill();
      g.fillStyle = "#0b1620"; g.font = "900 9px 'Nunito',sans-serif"; g.textAlign = "center";
      g.fillText("!", X, Y + 3); g.textAlign = "start";
    }
    if (this.marke) {
      const X = PX(this.marke.x), Y = PY(this.marke.y);
      g.strokeStyle = "#f0e7d6"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(X - 8, Y - 8); g.lineTo(X + 8, Y + 8); g.moveTo(X + 8, Y - 8); g.lineTo(X - 8, Y + 8); g.stroke();
    }
    const HXp = PX(this.held.x), HYp = PY(this.held.y);
    g.fillStyle = "#e6bc52"; g.beginPath(); g.arc(HXp, HYp, 5.5, 0, TAU); g.fill();
    g.strokeStyle = "#12100b"; g.lineWidth = 2; g.stroke();
  }

  weltKlick(e) {
    if (!this.weltMap) return;
    const r = e.currentTarget.getBoundingClientRect();
    const { R, s, ox, oy, bw, bh } = this.weltMap;
    const cx = (e.clientX - r.left) / r.width * bw, cy = (e.clientY - r.top) / r.height * bh;
    const tx = Math.round((cx - ox) / s + R.x0);
    const ty = Math.round((cy - oy) / s + R.y0);
    const treffer = R.aussen.find(g => tx >= g.ox && ty >= g.oy && tx < g.ox + g.w && ty < g.oy + g.h);
    if (e.shiftKey) {
      if (treffer && this.entdeckt.has(treffer.id)) { this.marke = { x: tx, y: ty, name: "Wegmarke", farbe: "#f0e7d6" }; this.schliesseKarte(); }
      else this.sag("Wegmarke nur in entdecktem Gebiet");
      return;
    }
    if (treffer) this.reise(treffer.id);
    else this.sag("Dieses Gebiet ist noch nicht erforscht");
  }
}
