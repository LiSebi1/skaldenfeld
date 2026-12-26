// Darstellung der Gebietskarte (Heerfahrt, Etappe 1): Renderer + Eingabe.
// Boden und Zierobjekte werden in Chunks (8×8 Kacheln) in Offscreen-Canvas vorgebacken,
// der Rest (Grenzen, Auswahl, Bauplätze, Beschriftung) wird je Bild dynamisch darübergelegt.
// Gezeichnet wird nur bei Änderung (dirty); nur die pulsierende Auswahl hält die Schleife am Laufen.

import {
  HW, HH, BODEN, iso, kachelAus, isoRahmen, gebietBei, bauplatzBei,
  sichtbarkeit, bauplaetzeFrei, hash2, rauschen, erkundet, gebietsRahmen,
} from "../logik/gebietskarte.js";
import {
  neueKamera, anpassen, zoomUm, verschiebe, zentriereAuf, schirmZuWelt, weltZuSchirm,
  detailStufe, naehe, begrenze, kameraAufRahmen, ZOOM_BASIS_MIN,
} from "../logik/zoomkamera.js";
import { kannBesetzen, nutzbareRohstoffe, ausruestungsStufe } from "../logik/wirtschaft.js";
import { dynamischeBaumSchluessel } from "../logik/bewohner.js";
import { zeichneEinheit, zeichneLebensbalken, einheitHoehe, zeichneAuswahlring, zeichneBefehlsmarker, zeichneTreffer, zeichneSchaden, zeichneFahne, zeichneWarnpfeil, zeichnePluendern, zeichneAusruestungsZeichen, zeichneFrostschlag, zeichneEispanzerBlitz, zeichneEisausbruch, zeichneFaehigkeitBoden, zeichneFaehigkeitOben, zeichneFaehigkeitWelle, faehigStaerke, faehigBlitz, FAEHIG_DAUER, WELLE_S } from "./einheitengrafik.js";
import { istTurm } from "../logik/armee.js";
import { zeichneFrostherz, zeichneFrostNest, zeichneKeule, zeichneStaub, zeichneTruemmerHaufen, zeichneRieseStueck, zeichneSplitter, zeichneGlitzer } from "./frostherz.js";
import { zeichneEisriese, RiesenGang, RIESE_FILM_H } from "./eisriese.js";
import { BESTIE_FILM_H, BESTIE_HOEHE, LOCH_VERSATZ, zeichneFrostbestie, zeichneAuftauchen, zeichneLoch } from "./frostbestie.js";
import { BestienGang } from "./bestiegang.js";
import { Gehbewegung } from "./gehbewegung.js";
import { zeichneErzBrocken, bodenSchatten, bodenFuss, schneeSchatten, schneeStein, schneeKappe, schneeFuss, KALT_STEIN } from "./erzgrafik.js";
import { zeichneFelsKachel, FELS_RGB } from "./felsgrafik.js";
import { trefferWahl } from "./treffer.js";
import { t as tr, tx } from "../sprache.js";
import { hafenAnlage, schiffZustand, arbeiterZustand } from "../logik/hafen.js";
import { stilFuer, zeichneStegKachel, zeichneStand, zeichneKran, zeichneKram, zeichneHandelsschiff } from "./hafengrafik.js";
import { zeichneSiedler, zeichneTier, zeichneFeuer, zeichneBaum, zeichnePfeil, zeichneZzz, zeichneStatusBlase, zeichnePlatzAbzeichen, baumVariante } from "./figurengrafik.js";

// Prägung eines Gebiets nach seinem Herrn: "frost" (Frostland), "raben" (Rabenclan), "rabenfrost" (Rabenland, solange
// der Pakt Rabenclan/Frost gilt: zwei Drittel Rabenland, ein Drittel Eis), sonst null (eigenes/freies Land).
export function praegungFuer(zustand, g) {
  const be = zustand.besitz?.[g.id], kb = zustand.ki?.bebaut?.[g.id] || [];
  if (be === "spieler") return null;
  if (kb.some((b) => b?.clan === "frost") || zustand.ki?.frost?.land?.includes(g.id)) return "frost";   // Frostland (Heerfahrt 2): vom Frost erobert
  if (be === "gegner" || kb.some((b) => b?.clan === "raben")) return zustand.ki?.frost?.cfg?.pakt_raben === true ? "rabenfrost" : "raben";
  return null;
}
const istRaben = (pr) => pr === "raben" || pr === "rabenfrost";

const CH = 8;                         // Kacheln je Chunk-Kante
const STUFEN = [0.5, 1, 2, 3.2];      // Zoom-Stufen der vorgebackenen Chunks
const MARG = { l: 14, r: 14, o: 42, u: 8 };   // Rand um den Chunk (hohe Zierobjekte ragen nach oben)
const PIXEL_BUDGET = 22e6;            // Summe der Chunk-Pixel im Cache (LRU)
const MEER = "#1f4560";
const T_TREFFER = 300, T_SCHADEN = 800, T_PFEIL = 350, T_LEICHE = 3000, T_MARKER = 1000, T_PLUENDERN = 1500, T_SCHUSS = 380, T_FROSTSCHLAG = 800, T_EISPANZER = 1000, T_EISAUSBRUCH = 1200;   // Dauer der kurzen Effekte (ms)
const FELD_ZYKLUS = 60;               // Getreidefeld: Sekunden von frisch bis reif
const ZOOM_FIGUREN = 0.7;             // Figuren, Rehe, Pfeile erst ab diesem Zoom (darunter nur Pixel)

const BODEN_RGB = {
  gras: [100, 142, 72], wald: [64, 108, 60], fels: FELS_RGB, wasser: [56, 102, 134],
  erde: [138, 108, 74], sand: [202, 180, 122], moor: [82, 98, 72], glut: [152, 62, 36], schnee: [228, 236, 242],
};
const GRENZ_FARBE = { gold: "#e6bc52", rot: "#c8503c", neutral: "#c2b295", dim: "rgba(194,178,149,0.45)" };

// Wie bekommt man ein Gebiet? Gemeinsam für Karte und Info-Fenster.
export function gebietsArt(g, besitz, frostland = false) {
  const art = g.eroberung?.art;
  if (frostland) return { art: "kampf", icon: "❄️", text: tr("Frostland – besiege die Frost-Wächter, dann erobere es", "Frostland – defeat the Frost guardians, then conquer it"), farbe: "#8fc4e8" };   // Heerfahrt 2
  if (besitz === "spieler") return { art: "eigen", icon: "👑", text: tr("Dein Gebiet", "Your territory"), farbe: "#e6bc52" };
  if (besitz === "gesperrt" || art === "story") return { art: "story", icon: "🔒", text: tr("Durch die Geschichte", "Through the story"), farbe: "#9a90a8" };
  if (besitz === "gegner") return { art: "kampf", icon: "🏴", text: tr("Rabenclan – besiege die Besatzung", "Raven Clan – defeat the garrison"), farbe: "#c8503c" };   // vom Rabenclan besetzt
  if (art === "waechter" || art === "angriff") return { art: "kampf", icon: "⚔️", text: tr("Nur durch Angriff", "Attack only"), farbe: "#c8503c" };
  if (art === "besetzen") return { art: "guete", icon: g.eroberung.braucht?.length ? "📜" : "💰", text: g.eroberung.braucht?.length ? tr("Hat eigene Bedingungen", "Has its own conditions") : tr("Mit Gütern holbar", "Obtainable with goods"), farbe: "#d9a441" };
  return null;
}

const klammer = (v, a, b) => Math.max(a, Math.min(b, v));

// Gebäudegrafik (eigene Datei) wird dynamisch geladen; fehlt sie, gibt es ein einfaches Häuschen.
let grafikFn = null, lagerBodenFn = null;
// Abbaubare Brocken (Steinbruch/Mine): Logik in vorkommen.js; fehlt sie, bleiben es gewöhnliche Deko-Felsen.
let vorkommen = null;
const vorkommenGeladen = import("../logik/vorkommen.js").then((m) => { if (m.alleBrocken && m.brockenSchluessel) vorkommen = m; }).catch(() => {});
const ERZ_FARBE = { kupfer: "#d98a4e", zinn: "#d3dde2", eisen: "#9a5a44", glut: "#ff7a30" };
// Getreidefeld (figurengrafik.js, wird von anderer Seite ergänzt): fehlt es, werden keine Felder gezeichnet
let feldFn = null;
const feldGeladen = import("./figurengrafik.js").then((m) => { if (typeof m.zeichneFeld === "function") feldFn = m.zeichneFeld; }).catch(() => {});
const grafikGeladen = import("./gebaeudegrafik.js").then((m) => { grafikFn = m.zeichneGebaeude; lagerBodenFn = m.zeichneLagerBoden; }).catch(() => {});
function einfachesHaus(ctx, typ, stufe, cx, cy) {
  const h = 8 + stufe * 3;
  ctx.fillStyle = "#6b4a2a"; ctx.fillRect(cx - 8, cy - h, 16, h);
  ctx.fillStyle = "#a8432e"; ctx.beginPath(); ctx.moveTo(cx - 11, cy - h); ctx.lineTo(cx, cy - h - 9); ctx.lineTo(cx + 11, cy - h); ctx.closePath(); ctx.fill();
}

// Eigene Rohstoff-Symbole für die Gebietsschilder (wie in der Oberfläche); fehlt eins, bleibt das Emoji
const ROH_BILD = {};
if (typeof Image !== "undefined") for (const id of ["kupfererz", "zinnerz", "eisenerz", "gluterz", "bronze", "eisen", "kohle", "stahl"]) { const i = new Image(); i.src = "icons/rohstoffe/" + id + ".svg"; ROH_BILD[id] = i; }

// Tablet-Startansicht: so viel Karte (Breite × Höhe in Karteneinheiten) ist zu sehen
const TABLET_SICHT = [470, 350];
export class GebietskarteAnsicht {
  constructor(canvas, karte, zustand, themen, opts = {}) {
    this.cv = canvas;
    this.ctx = canvas.getContext("2d");
    this.karte = karte;
    this.themen = themen;
    this.daten = opts.daten || null;   // Spieldaten (für die Brocken-Restmengen)
    this._brSet = new Set();           // "x,y" der abbaubaren Brocken (nicht vorgebacken, sondern dynamisch gezeichnet)
    this._brInit = false;
    this._brListe = null; this._brZeit = 0;
    this._plaketten = [];
    this.onAuswahl = opts.onAuswahl || (() => {});
    this.sichtfeld = opts.sichtfeld || (() => ({ rechts: 0, unten: 0 }));   // vom Info-Fenster verdeckter Teil (Pixel)
    this._dekoVorn = new Map();
    this.bew = null;                   // Bewohner-Zustand (Logik, bewohner.js)
    this.bewRaben = null;              // Bewohner des Rabenclans (bewohner.js mit clan "raben"; nur Anzeige)
    this._bestien = new BestienGang();   // Frostherz: Tatzen stehen fest, Rückenansicht, Spuren
    this._gehen = new Gehbewegung();   // Schritte nach dem Weg, ruhiges Umdrehen (nur Darstellung)
    this._riesen = new RiesenGang();   // Gang, Auftritte und Fußspuren des Eisriesen (nur Darstellung)
    this._dynSet = new Set();          // Deko-Bäume, die dynamisch gezeichnet werden (nicht vorgebacken)
    this._dynVer = -1;
    this._laeuft = true;               // false bei Pause: Figuren einfrieren, kein Dauerbild
    this._spielT = 0;                  // Animationszeit (ms): läuft nur, solange das Spiel läuft – bei Pause steht alles still
    this._echtLetzt = null;
    this._echtT = 0;
    this.vorBild = opts.vorBild || null;   // vor jedem gezeichneten Bild (Bewohner-Takt)
    this._dekoKachel = null;           // "x,y" -> Zierobjekte der Kachel
    this._dekoDavorFigur = new Map();  // "tx,ty" -> Zierobjekte vor einer Figur
    this._hatBau = false;
    this._hatAnim = false;
    this.rahmen = isoRahmen(karte);
    this.cache = new Map();            // "stufe:cx:cy" -> { canvas, ox, oy, w, h, px }
    this.cachePx = 0;
    this.auswahl = null;               // { typ:'gebiet'|'bauplatz', id, nr? }
    this.tw = null;                    // laufende Kamerafahrt
    this.zeiger = new Map();
    this._plan = 0;
    this._letzteZeit = 0;
    this._tot = false;
    this.armee = null; this.E = null;  // Armee (Etappe 3): Referenz auf z.armee + Einheiten-Daten
    this._auswahlIds = new Set();      // ausgewählte Einheiten
    this._fx = [];                     // kurzlebige Effekte (Treffer, Schaden, Pfeil, Leiche, Marker)
    this._befehlFn = null;             // Befehlsmodus: Tipp ruft diese Funktion statt der Gebietsauswahl
    this._feldCache = new Map();       // "gid:nr" -> Kacheln der Getreidefelder
    this._warn = [];                   // Warnungen der Oberfläche [{art, x, y, text}] (Etappe 4)
    this._warnTreffer = [];            // Warnpfeile am Rand (Bildschirmpunkte) für die Tipp-Prüfung
    this._schuss = new Map();          // Turm-Einheit-Id -> Zeit des letzten Schusses (ms)
    this._turmMap = new Map();         // "gid/nr" -> Turm-Einheit (je Bild neu)
    this._hatKi = false;               // KI-Anzeige (Halten/Warnung) läuft: Schleife mit ~20 Bildern/s
    this._bauplatzKacheln = null;
    this._tm = 0;
    this._hafen = null;                // Hafen-Anlagen (hafen.js): Steg, Stände, Kran, Handelsschiffe – nur Dekoration
    try { const h = hafenAnlage(karte, themen); this._hafen = Object.keys(h).length ? h : null; } catch (_) { this._hafen = null; }
    this._baueGeometrie();
    this._baueChunkListen();
    this._messen();
    this.kamera = neueKamera(this.vw, this.vh, this.rahmen, { rand: 24 });
    this.setzeZustand(zustand);
    this.startansicht(false);
    this._eingabe();
    grafikGeladen.then(() => { if (!this._tot) this.zeichneNeu(); });
    vorkommenGeladen.then(() => { if (!this._tot) this.zeichneNeu(); });
    feldGeladen.then(() => { if (!this._tot) this.zeichneNeu(); });
  }

  // ---------- Öffentliche Methoden ----------
  setzeDaten(daten) { this.daten = daten; this._brListe = null; this.zeichneNeu(); }
  setzeZustand(zustand) {
    this.zustand = zustand;
    this._brListe = null;
    const k = this.karte;
    this.sicht = k.gebiete.map((g) => sichtbarkeit(k, zustand, g.id));
    if (this._szene?.offen) this.sicht = this.sicht.map((s) => (s === "nebel" ? "erkundet" : s));   // Filmszene: der Nebel ist weg, die Kamera zeigt das ganze Land
    this.besitzDe = k.gebiete.map((g) => zustand.besitz[g.id]);
    // in dieser Mission gewinnbare Rohstoffe (Erz-Felsen ohne nutzbares Erz werden als gewöhnliche Felsen gezeichnet)
    this._nutzbar = this.daten ? nutzbareRohstoffe(zustand, this.daten) : null;
    // Prägung je Gebiet nach seinem Herrn: "frost" (Lager der Frostwesen → verschneit, weiß), "raben" (Rabenclan →
    // rot verbranntes Land, kahle Bäume), sonst null. Erobert jemand das Gebiet, ändert sich die Prägung mit.
    this.praegung = k.gebiete.map((g) => praegungFuer(zustand, g));   // "rabenfrost" = Rabenland im Pakt mit dem Frost
    // Grenzlinien nach Besitz in Pfade sortieren
    const P = { gold: new Path2D(), rot: new Path2D(), neutral: new Path2D(), dim: new Path2D(), dunkel: new Path2D() };
    for (const gr of k.grenzen) {
      const sa = this.besitzDe[gr.a], sb = this.besitzDe[gr.b];
      let kl;
      if (sa === "spieler" || sb === "spieler") kl = "gold";
      else if (sa === "gegner" || sb === "gegner") kl = "rot";
      else if (sa === "gesperrt" || sb === "gesperrt") kl = "dunkel";
      else if (this.sicht[gr.a] === "nebel" && this.sicht[gr.b] === "nebel") kl = "dim";
      else kl = "neutral";
      const [ax, ay] = gr.seite === "o" ? iso(gr.x + 1, gr.y) : iso(gr.x, gr.y + 1);
      const [bx, by] = iso(gr.x + 1, gr.y + 1);
      P[kl].moveTo(ax, ay); P[kl].lineTo(bx, by);
    }
    this.grenzPfade = P;
    this._leereCache();
    this.zeichneNeu();
  }

  // Bewohner (Figuren, Rehe, Feuer, dynamische Bäume) anschließen
  setzeBewohner(bew) {
    this.bew = bew || null;
    this._dynVer = -1;
    this._syncDyn();
    this.zeichneNeu();
  }
  // Bewohner des Rabenclans (eigene Simulation, gleiche Darstellung, dunkle Kleidung)
  setzeRabenBewohner(bew) {
    this.bewRaben = bew || null;
    this._dynVer = -1;
    this._syncDyn();
    this.zeichneNeu();
  }
  _bewListe() { return this.bewRaben ? (this.bew ? [this.bew, this.bewRaben] : [this.bewRaben]) : this.bew ? [this.bew] : []; }
  _dynVersion() { let v = 0; for (const B of this._bewListe()) v += B.dynVersion; return this._bewListe().length ? v : -1; }
  setzeLaeuft(an) { this._laeuft = !!an; this.zeichneNeu(); }

  // ---------- Filmszene (Prototyp, src/darstellung/filmszene.js) ----------
  // Während der Szene: Kamera wird von außen gesetzt, zusätzliche Figuren (Jarl, Siedler, Gegner) kommen aus dem Drehbuch,
  // der Nebel ist weg (offen) und der echte Jarl wird nicht gezeichnet (verberge – die Szene zeichnet ihn selbst).
  szeneAn(o = {}) {
    this._szene = { figuren: [], offen: !!o.offen, verberge: !!o.verberge, verbergeTypen: o.verbergeTypen || [], verbergeLager: o.verbergeLager || [], kameraMax: this.kamera.max };
    this.kamera = { ...this.kamera, max: Math.max(this.kamera.max, 7) };   // Filmszene darf näher heranfahren als der Spieler (z. B. Frostherz)
    this.tw = null;
    this.setzeZustand(this.zustand);   // Nebel/Grenzen neu, Chunks neu backen
  }
  szeneAus() {
    if (!this._szene) return;
    if (this._szene.kameraMax) this.kamera = { ...this.kamera, max: this._szene.kameraMax };
    this._szene = null;
    this.setzeZustand(this.zustand);
  }
  setzeSzene(figuren) { if (this._szene) { this._szene.figuren = figuren || []; this.zeichneNeu(); } }
  // Kamera auf eine Kachel-Koordinate; zoom = Vielfaches der Basis (wie bei hinzoomen: 2.4 = nah), ohne Fahrt
  kameraSetzen(x, y, zoom) {
    const k = this.kamera, [wx, wy] = iso(x, y), z = klammer(zoom * Math.max(k.fit, ZOOM_BASIS_MIN), k.min, k.max);
    this.tw = null;
    this.kamera = zentriereAuf(k, wx, wy, this.vw, this.vh, this.rahmen, z);
    this.zeichneNeu();
  }
  // aktuelle Kamera als { x, y (Kachel-Koordinate), zoom (Vielfaches der Basis) }
  kameraKachel() {
    const k = this.kamera, p = kachelAus(k.x, k.y);
    return { x: p.x, y: p.y, zoom: k.zoom / Math.max(k.fit, ZOOM_BASIS_MIN) };
  }

  // ---------- Armee (Etappe 3: Kampf) ----------
  setzeArmee(armee, E) {
    this.armee = armee || null;
    this.E = E || null;
    this._fx = this._fx.filter((f) => f.art === "marker");   // nach Laden/Neustart keine alten Leichen/Treffer mehr
    this.zeichneNeu();
  }
  setzeAuswahl(ids) { this._auswahlIds = ids instanceof Set ? ids : new Set(ids || []); this.zeichneNeu(); }
  setzeBefehlsmodus(fn) { this._befehlFn = typeof fn === "function" ? fn : null; }
  befehlsmarker(x, y, art = "gehen") {
    this._fx.push({ art: "marker", x, y, marker: art === "angriff" ? "angriff" : "gehen", t0: performance.now(), dauer: T_MARKER });
    this.zeichneNeu();
  }
  // Warnungen der Oberfläche: [{ art: "frost"|"raben", x, y (Kachel), text }]
  setzeWarnungen(liste) {
    this._warn = Array.isArray(liste) ? liste.filter((w) => w && Number.isFinite(w.x) && Number.isFinite(w.y)).map((w) => ({ art: w.art === "raben" ? "raben" : "frost", x: w.x, y: w.y, text: w.text || "" })) : [];
    if (!this._warn.length) this._warnTreffer = [];
    this.zeichneNeu();
  }
  // Ereignisse aus armeeTakt → kurzlebige Effekte
  ereignisse(liste) {
    if (!liste || !liste.length) return;
    const jetzt = performance.now(), nachId = new Map((this.armee?.einheiten || []).map((u) => [u.id, u]));
    const typVon = (id) => nachId.get(id)?.typ || "krieger", seiteVon = (id) => nachId.get(id)?.seite || null;
    for (const e of liste) {
      switch (e.art) {
        case "treffer": {
          if (e.vonId != null && istTurm(nachId.get(e.vonId) || {})) this._schuss.set(e.vonId, jetzt);
          const typ = typVon(e.zielId), h = einheitHoehe(typ), seite = seiteVon(e.zielId);
          this._fx.push({ art: "treffer", x: e.x, y: e.y, h, seite, t0: jetzt, dauer: T_TREFFER });
          this._fx.push({ art: "schaden", x: e.x, y: e.y, h, seite, zahl: Math.round(e.schaden), t0: jetzt, dauer: T_SCHADEN });
          break;
        }
        case "pfeil":
          this._fx.push({ art: "pfeil", x0: e.x0, y0: e.y0, x1: e.x1, y1: e.y1, h0: istTurm(nachId.get(e.vonId) || {}) ? 40 : 8, h: einheitHoehe(typVon(e.zielId)), seite: seiteVon(e.zielId), t0: jetzt, dauer: T_PFEIL });
          break;
        case "gepluendert": {
          const g = this.karte.gebiete.find((q) => q.id === e.gid);
          let x = e.x, y = e.y;
          if (g) {   // über dem nächsten Gebäude im Gebiet, sonst über der Gebietsmitte
            let best = 1e9; x = g.mitte.x; y = g.mitte.y;
            g.bauplaetze.forEach((p, nr) => {
              if (!this.zustand.bebaut[g.id]?.[nr]) return;
              const d = (p.x - (e.x ?? x)) ** 2 + (p.y - (e.y ?? y)) ** 2;
              if (d < best) { best = d; x = p.x; y = p.y; }
            });
          }
          this._fx.push({ art: "pluendern", x: x + 0.5, y: y + 0.5, t0: jetzt, dauer: T_PLUENDERN });
          break;
        }
        case "frostschlag":   // Boss: Eiswelle um ihn herum bis zum Radius (Kacheln)
          this._fx.push({ art: "frostschlag", x: e.x, y: e.y, radius: e.radius || 1.3, t0: jetzt, dauer: T_FROSTSCHLAG });
          break;
        case "eispanzer":   // Boss: Eisblitz, der Panzer schließt sich
          this._fx.push({ art: "eispanzer", x: e.x, y: e.y, h: einheitHoehe(typVon(e.id)), t0: jetzt, dauer: T_EISPANZER });
          break;
        case "beschwoerung":   // Boss: an jedem Punkt bricht ein Frostkriecher aus dem Boden
          (e.punkte || []).forEach((q, i) => this._fx.push({ art: "eisausbruch", x: q.x, y: q.y, seed: i * 7 + 1, t0: jetzt + i * 90, dauer: T_EISAUSBRUCH }));
          break;
        case "tot":
          this._fx.push({ art: "leiche", typ: e.typ, seite: e.seite, x: e.x, y: e.y, blick: e.blick, t0: jetzt, dauer: T_LEICHE });
          break;
        case "siedlerGefallen":   // Siedler aus dem Aufgebot: liegt als Siedler da, nicht als Krieger
          this._fx.push({ art: "leiche", siedler: true, kleid: e.kleid, werkzeug: e.werkzeug, typ: "landwehr", seite: "spieler", x: e.x, y: e.y, blick: e.blick, t0: jetzt, dauer: T_LEICHE });
          break;
        default: break;
      }
    }
    this.zeichneNeu();
  }
  // Bildschirmpunkt (CSS-Pixel relativ zur Karte) einer Kachelkoordinate
  pixelVonKachel(x, y) {
    const [wx, wy] = iso(x, y);
    return weltZuSchirm(this.kamera, this.vw, this.vh, wx, wy);
  }
  // Kachelkoordinate (Kommazahl) unter einem Bildschirmpunkt
  _kachelVon(sx, sy) {
    const w = schirmZuWelt(this.kamera, this.vw, this.vh, sx, sy);
    return kachelAus(w.x, w.y);
  }
  _inNebel(x, y) {
    const K = this.karte, tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= K.breite || ty >= K.hoehe) return false;
    return this.sicht[K.gebietVon[ty * K.breite + tx]] === "nebel";
  }
  // Gegner in Nebel-Gebieten sind unsichtbar, eigene Einheiten immer sichtbar
  _einheitSichtbar(u) { return u.seite === "spieler" || !this._inNebel(u.x, u.y); }
  // Einheit unter einem Zeigerpunkt (clientX/clientY); großzügig für Finger, vorderste zuerst
  einheitBei(clientX, clientY) {
    const a = this.armee;
    if (!a || !a.einheiten.length) return null;
    const r = this.cv.getBoundingClientRect(), z = this.kamera.zoom;
    const w = schirmZuWelt(this.kamera, this.vw, this.vh, clientX - r.left, clientY - r.top);
    const fern = z < ZOOM_FIGUREN;
    let best = null, bestY = -Infinity, bestR = -1;
    for (const u of a.einheiten) {
      if (!this._einheitSichtbar(u)) continue;
      const [mx, my] = iso(u.x, u.y);
      const riese = u.typ === "eisriese" || u.typ === "fjordbestie";
      const halb = Math.max(fern ? 10 / z : 6, 11 / z, riese ? einheitHoehe(u.typ) * 0.56 : 0);   // mind. 22 Bildschirmpixel breit; der Riese ist so breit wie er aussieht
      const hoch = fern ? 12 / z : Math.max(einheitHoehe(u.typ) * (riese ? 1.1 : 1) + 2, 28 / z);  // mind. 28 Bildschirmpixel hoch
      const unten = fern ? 12 / z : 4 / z;
      if (Math.abs(w.x - mx) <= halb && w.y >= my - hoch && w.y <= my + unten) {
        // Der Riese verdeckt deine Einheiten nur halb durchsichtig: sie bleiben vor ihm antippbar. Wer auf eine Einheit hinter ihm tippt, trifft sie, nicht den Riesen.
        const rang = riese ? 0 : 1;
        if (rang > bestR || (rang === bestR && my > bestY)) { best = u; bestY = my; bestR = rang; }
      }
    }
    return best;
  }

  // Dynamische Deko-Bäume neu abgleichen; nur die betroffenen Chunks neu backen lassen
  _syncDyn() {
    const neu = this.bew ? dynamischeBaumSchluessel(this.bew) : new Set();
    if (this.bewRaben) for (const k of dynamischeBaumSchluessel(this.bewRaben)) neu.add(k);
    const betroffen = new Set();
    for (const k of neu) if (!this._dynSet.has(k)) betroffen.add(k);
    for (const k of this._dynSet) if (!neu.has(k)) betroffen.add(k);
    this._dynSet = neu;
    this._dynVer = this._dynVersion();
    if (!betroffen.size) return;
    const chunks = new Set();
    for (const k of betroffen) {
      const [x, y] = k.split(",").map(Number);
      chunks.add(Math.floor(y / CH) * this.cxN + Math.floor(x / CH));
    }
    for (const ci of chunks) {
      const cy = Math.floor(ci / this.cxN), cx = ci % this.cxN;
      for (const st of STUFEN) {
        const key = st + ":" + cx + ":" + cy, e = this.cache.get(key);
        if (!e) continue;
        this.cache.delete(key); this.cachePx -= e.px; e.canvas.width = e.canvas.height = 0;
      }
    }
  }

  // Wie Northgard: Start auf eigenem Land + erkundeten Nachbarn
  startansicht(fahren = true) {
    // Handy/schmal: nah an deine Siedlung (Zoom wie „Hinzoomen“ auf ein Gebiet, Mitte = Gebiet mit dem Langhaus) –
    // Siedler, Gebäude und Jarl sind gleich gut zu sehen. Tablet (Touch, ab 700 px): Langhaus-Gebiet mit den
    // Nachbarn ringsum (Ausschnitt nach Sebastians Wunsch-Bild, ~470 × 350 Karteneinheiten, Mitte etwas nach oben
    // versetzt). Desktop: eigenes Land samt erkundeter Nachbarn.
    let ziel;
    const lh = this.karte.gebiete.find((g) => (this.zustand.bebaut[g.id] || []).some((b) => b?.typ === "langhaus"))
      || this.karte.gebiete.find((g) => this.zustand.besitz[g.id] === "spieler");
    if (this.vw < 700 && lh) {
      // Mitte zwischen Langhaus und Gebietsmitte: die Siedlung liegt mittig, das Gebiet drumherum ist zu sehen
      const nr = (this.zustand.bebaut[lh.id] || []).findIndex((b) => b?.typ === "langhaus"), p = lh.bauplaetze[nr] || lh.mitte;
      const [wx, wy] = iso((lh.mitte.x + p.x) / 2 + 0.5, (lh.mitte.y + p.y) / 2 + 0.5);
      ziel = this._zentrum(wx, wy, Math.max(this.kamera.fit, ZOOM_BASIS_MIN) * 2.4);
    } else if (lh && this.vw >= 700 && typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches) {
      const [wx, wy] = iso(lh.mitte.x + 0.5, lh.mitte.y + 0.5);
      const zoom = Math.min(this.vw / TABLET_SICHT[0], this.vh / TABLET_SICHT[1]);
      ziel = this._zentrum(wx, wy - 0.13 * (this.vh / zoom), zoom);
    } else {
      const box = gebietsRahmen(this.karte, [...erkundet(this.karte, this.zustand)]);
      ziel = kameraAufRahmen(this.kamera, box, this.vw, this.vh, this.rahmen, { rand: 24 });
    }
    if (fahren) this._fahre(ziel); else { this.kamera = ziel; this.zeichneNeu(); }
  }
  zoomRein() { this._zoomMitte(1.7); }
  zoomRaus() { this._zoomMitte(1 / 1.7); }
  uebersicht() {
    const k = this.kamera;
    this._fahre({ ...k, x: (this.rahmen.x0 + this.rahmen.x1) / 2, y: (this.rahmen.y0 + this.rahmen.y1) / 2, zoom: k.fit });
  }
  hinzoomen(id) {
    const g = this.karte.gebiete.find((q) => q.id === id);
    if (!g) return;
    const [wx, wy] = iso(g.mitte.x + 0.5, g.mitte.y + 0.5);
    const k = this.kamera;
    this._fahre(this._zentrum(wx, wy, Math.max(k.fit, ZOOM_BASIS_MIN) * 2.4));
  }
  // Hinzoomen auf einen Bauplatz (Gebäude/Bauplatz-Auswahl per Liste)
  zoomZuPlatz(id, nr) {
    const g = this.karte.gebiete.find((q) => q.id === id), p = g?.bauplaetze[nr];
    if (!p) return;
    const [wx, wy] = iso(p.x + 0.5, p.y + 0.5), k = this.kamera;
    this._fahre(this._zentrum(wx, wy, Math.max(k.zoom, Math.max(k.fit, ZOOM_BASIS_MIN) * 2.4)));
  }
  // Kamera zu einer Einheit (Truppenleiste: Antippen eines Soldaten)
  zoomZuEinheit(x, y) {
    const [wx, wy] = iso(x, y), k = this.kamera;
    this._fahre(this._zentrum(wx, wy, Math.max(k.zoom, Math.max(k.fit, ZOOM_BASIS_MIN) * 2)));
  }
  // Kamera so, dass der Weltpunkt in der Mitte des SICHTBAREN Bereichs liegt (nicht unter Sheet/Panel)
  _zentrum(wx, wy, zoom) {
    const k = this.kamera, z = klammer(zoom, k.min, k.max), s = this.sichtfeld() || {};
    return zentriereAuf(k, wx + (s.rechts || 0) / 2 / z, wy + (s.unten || 0) / 2 / z, this.vw, this.vh, this.rahmen, z);
  }
  waehle(a) {
    this.auswahl = a;
    this.zeichneNeu();
    const g = a ? this.karte.gebiete.find((q) => q.id === a.id) : null;
    this.onAuswahl(g ? { typ: a.typ, gebiet: g, platz: a.typ === "bauplatz" ? g.bauplaetze[a.nr] : null } : null);
  }
  anpassen() {
    const alt = this.dpr;
    this._messen();
    if (alt !== this.dpr) this._leereCache();
    this.kamera = anpassen(this.kamera, this.vw, this.vh, this.rahmen, { rand: 24 });
    this.zeichneNeu();
  }
  zerstoere() {
    this._tot = true;
    if (this._plan) cancelAnimationFrame(this._plan);
    if (this._tm) clearTimeout(this._tm);
    for (const f of this._abmelden || []) f();
    this._leereCache();
  }
  zeichneNeu() { this._dirty = true; this._plane(); }

  // ---------- Aufbau ----------
  _messen() {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.vw = Math.max(1, this.cv.clientWidth || window.innerWidth);
    this.vh = Math.max(1, this.cv.clientHeight || window.innerHeight);
    this.cv.width = Math.round(this.vw * this.dpr);
    this.cv.height = Math.round(this.vh * this.dpr);
  }

  _baueGeometrie() {
    const k = this.karte, W = k.breite, H = k.hoehe;
    const seg = k.gebiete.map(() => new Path2D());
    const kueste = new Path2D();
    const von = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : k.gebietVon[y * W + x]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const g = k.gebietVon[y * W + x];
      if (g < 0) continue;
      const seiten = [[-1, 0, x, y, x, y + 1], [1, 0, x + 1, y, x + 1, y + 1], [0, -1, x, y, x + 1, y], [0, 1, x, y + 1, x + 1, y + 1]];
      for (const [dx, dy, ax, ay, bx, by] of seiten) {
        const n = von(x + dx, y + dy);
        if (n === g) continue;
        const [px, py] = iso(ax, ay), [qx, qy] = iso(bx, by);
        seg[g].moveTo(px, py); seg[g].lineTo(qx, qy);
        if (n < 0) { kueste.moveTo(px, py); kueste.lineTo(qx, qy); }
      }
    }
    this.umriss = seg;
    this.kueste = kueste;
  }

  _baueChunkListen() {
    const k = this.karte;
    this.cxN = Math.ceil(k.breite / CH); this.cyN = Math.ceil(k.hoehe / CH);
    this.chunks = [];
    this.dekoVon = new Map();
    for (let cy = 0; cy < this.cyN; cy++) for (let cx = 0; cx < this.cxN; cx++) {
      const x0 = cx * CH, y0 = cy * CH, x1 = Math.min(k.breite, x0 + CH), y1 = Math.min(k.hoehe, y0 + CH);
      const ox = (x0 - y1) * HW - MARG.l, oy = (x0 + y0) * HH - MARG.o;
      this.chunks.push({ cx, cy, x0, y0, x1, y1, ox, oy, w: (x1 - y0) * HW + MARG.r - ox, h: (x1 + y1) * HH + MARG.u - oy });
    }
    for (const d of k.deko) {
      const key = Math.floor(d.y / CH) * this.cxN + Math.floor(d.x / CH);
      let l = this.dekoVon.get(key);
      if (!l) this.dekoVon.set(key, (l = []));
      l.push(d);
    }
    for (const l of this.dekoVon.values()) l.sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.y - b.y);
  }

  // ---------- Chunk-Cache ----------
  _leereCache() { this.cache.clear(); this.cachePx = 0; }
  _stufe(zoom) { for (const s of STUFEN) if (zoom <= s * 1.05) return s; return STUFEN[STUFEN.length - 1]; }

  _hole(c, stufe, bake) {
    const key = stufe + ":" + c.cx + ":" + c.cy;
    let e = this.cache.get(key);
    if (e) { this.cache.delete(key); this.cache.set(key, e); return e; }   // LRU: nach hinten
    if (!bake) return null;
    e = this._bake(c, stufe);
    this.cache.set(key, e); this.cachePx += e.px;
    while (this.cachePx > Math.max(PIXEL_BUDGET, this._budgetSicht || 0) && this.cache.size > 1) {
      const [ak, av] = this.cache.entries().next().value;
      if (ak === key) break;
      this.cache.delete(ak); this.cachePx -= av.px; av.canvas.width = av.canvas.height = 0;
    }
    return e;
  }

  _farbe(b, x, y, k, sicht) {
    const saat = this.karte.saat;
    const bn = BODEN[b];
    let [r, g, bl] = BODEN_RGB[bn];
    const v = (hash2(saat + 11, x, y) - 0.5) * (bn === "fels" ? 4 : 14) + (rauschen(saat + 21, x, y, 4) - 0.5) * 16;   // Fels: kaum Kachel-Rauschen, damit die Fläche verschmilzt
    r += v; g += v; bl += v;
    if (k < 0) { r = 40 + v * 0.5; g = 82 + v * 0.5; bl = 112 + v * 0.5; return [r, g, bl]; }
    if (sicht === "nebel") {
      const m = (r + g + bl) / 3;
      r = (r * 0.3 + m * 0.7) * 0.5 + 6; g = (g * 0.3 + m * 0.7) * 0.5 + 8; bl = (bl * 0.3 + m * 0.7) * 0.55 + 12;
      return [r, g, bl];
    }
    const be = this.besitzDe[k], pr = this.praegung?.[k];
    const mischen = (t, a) => { r += (t[0] - r) * a; g += (t[1] - g) * a; bl += (t[2] - bl) * a; };
    if (pr === "frost") { if (bn === "wasser") mischen([196, 222, 236], 0.62); else mischen([236, 242, 247], bn === "fels" ? 0.5 : 0.8); }   // Fels bleibt als Stein erkennbar   // verschneit / vereist
    else if (pr === "raben") { if (bn === "wasser") mischen([92, 52, 50], 0.3); else mischen([128, 56, 42], 0.45); }   // verbranntes, rotes Land
    else if (pr === "rabenfrost") {   // Rabenland im Pakt: rot verbrannt, aber kühler; dazu unregelmäßige Schnee-/Reifflecken (etwa jede dritte Kachel)
      if (bn === "wasser") { mischen([92, 52, 50], 0.22); mischen([180, 208, 224], 0.16); }
      else {
        mischen([128, 56, 42], 0.4); mischen([92, 82, 96], 0.14);   // rot, etwas entsättigt/kühl
        const f = hash2(saat + 41, x, y), cl = rauschen(saat + 43, x, y, 3);   // Flecken zu Gruppen neigen lassen
        if (f * 0.5 + cl * 0.5 > 0.64 || f > 0.9) mischen(bn === "fels" ? [200, 212, 224] : [226, 234, 242], bn === "fels" ? 0.32 : (f > 0.9 ? 0.6 : 0.5));
        else if (f > 0.5) mischen([176, 200, 222], 0.16);   // Reif
      }
    }
    if (be === "spieler") mischen([230, 188, 82], 0.2);
    else if (be === "gesperrt") mischen([30, 20, 42], 0.5);
    return [r, g, bl];
  }

  _bake(c, stufe) {
    const kt = this.karte, W = kt.breite, saat = kt.saat;
    const sc = stufe * this.dpr;
    // IMMER eine frische Canvas (WebKit/iPad: Wiederverwendung führt zu leeren Chunks)
    const cv = document.createElement("canvas");
    cv.width = Math.max(1, Math.ceil(c.w * sc)); cv.height = Math.max(1, Math.ceil(c.h * sc));
    const g = cv.getContext("2d");
    g.setTransform(sc, 0, 0, sc, -c.ox * sc, -c.oy * sc);
    const fein = stufe >= 1;
    for (let y = c.y0; y < c.y1; y++) for (let x = c.x0; x < c.x1; x++) {
      const k = kt.gebietVon[y * W + x];
      const b = kt.boden[y * W + x];
      const sicht = k >= 0 ? this.sicht[k] : "meer";
      const [r, gr, bl] = this._farbe(b, x, y, k, sicht);
      g.fillStyle = `rgb(${r | 0},${gr | 0},${bl | 0})`;
      const px = (x - y) * HW, py = (x + y) * HH;
      g.beginPath();
      g.moveTo(px, py - 0.6); g.lineTo(px + HW + 0.9, py + HH); g.lineTo(px, py + 2 * HH + 0.6); g.lineTo(px - HW - 0.9, py + HH);
      g.closePath(); g.fill();
      if (k >= 0 && sicht !== "nebel" && BODEN[b] === "fels") {   // unbegehbarer Fels: Platten, Risse, Abbruchkanten (felsgrafik.js)
        const H = kt.hoehe, pr = this.praegung?.[k];
        const offen = (nx, ny) => nx >= 0 && ny >= 0 && nx < W && ny < H && (kt.gebietVon[ny * W + nx] < 0 || BODEN[kt.boden[ny * W + nx]] !== "fels");
        zeichneFelsKachel(g, { mx: px, my: py + HH, hw: HW, hh: HH, offen: { nw: offen(x - 1, y), no: offen(x, y - 1), so: offen(x + 1, y), sw: offen(x, y + 1) },
          h1: hash2(saat + 31, x, y), h2: hash2(saat + 32, x, y), h3: hash2(saat + 33, x, y), kalt: pr === "frost" || (!pr && kt.gebiete[k].thema === "frost"), raben: istRaben(pr), reif: pr === "rabenfrost", fein });
      } else if (fein && sicht !== "nebel") this._bodenDetail(g, BODEN[b], x, y, px, py + HH, k < 0, k >= 0 ? this.praegung?.[k] : null);
    }
    if (fein) {
      const l = this.dekoVon.get(c.cy * this.cxN + c.cx);
      if (l) for (const d of l) {
        const k = kt.gebietVon[d.y * W + d.x];
        if (this.sicht[k] === "nebel") continue;
        if (this._dynSet.size && (d.art === "baum" || d.art === "tanne") && this._dynSet.has(d.x + "," + d.y)) continue;   // wird dynamisch gezeichnet
        if (this._brSet.size && this._brSet.has(d.x + "," + d.y)) continue;   // abbaubarer Brocken: dynamisch
        this._deko(g, d, BODEN[kt.boden[d.y * W + d.x]], saat);
      }
    }
    return { canvas: cv, ox: c.ox, oy: c.oy, w: c.w, h: c.h, px: cv.width * cv.height };
  }

  _bodenDetail(g, bn, x, y, mx, my, meer, pr = null) {
    const saat = this.karte.saat, h = hash2(saat + 31, x, y), h2 = hash2(saat + 32, x, y);
    if (pr === "frost" && !meer) {   // Schnee: Verwehungen und Glitzern statt Grasbüscheln
      if (h > 0.55) { g.fillStyle = "rgba(255,255,255,0.55)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.8) * 5, 4.2, 1.3, 0, 0, 7); g.fill(); }
      else if (h < 0.18) { g.fillStyle = "rgba(150,180,205,0.35)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 12, my + (h - 0.1) * 6, 3, 0.9, 0, 0, 7); g.fill(); }
      return;
    }
    if (istRaben(pr) && !meer && bn !== "wasser") {   // verbrannt: Asche und glimmende Risse
      if (h > 0.8) {   // unregelmäßiger Glutriss mit Glimmpunkt
        const h3 = hash2(saat + 33, x, y), x0 = mx + (h2 - 0.5) * 12, y0 = my + (h3 - 0.5) * 4;
        g.strokeStyle = "rgba(255,112,40,0.5)"; g.lineWidth = 0.9;
        g.beginPath(); g.moveTo(x0 - 5, y0 + h3 * 1.5); g.lineTo(x0 - 2 + h * 1.5, y0 - 0.8); g.lineTo(x0 + 0.5, y0 + 0.6 + h2); g.lineTo(x0 + 3 + h3 * 2, y0 - 0.4); g.stroke();
        g.fillStyle = "rgba(255,170,70,0.6)"; g.beginPath(); g.arc(x0 + 0.5, y0 + 0.6 + h2, 0.9, 0, 7); g.fill();
      } else if (h > 0.45) { g.fillStyle = "rgba(40,30,28,0.32)"; g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.6) * 5, 2.6, 1.1, 0, 0, 7); g.fill(); }
      if (pr === "rabenfrost") {   // Frost im Bund: Schneeflecken, Reifkristalle, Eisglitzer
        const h4 = hash2(saat + 34, x, y), h5 = hash2(saat + 35, x, y);
        if (h4 > 0.62) { g.fillStyle = "rgba(246,250,253,0.78)"; g.beginPath(); g.ellipse(mx + (h5 - 0.5) * 12, my + (h4 - 0.8) * 5, 3.8 + h5 * 1.8, 1.3 + h4 * 0.5, 0, 0, 7); g.fill(); g.fillStyle = "rgba(120,150,190,0.3)"; g.beginPath(); g.ellipse(mx + (h5 - 0.5) * 12 + 0.8, my + (h4 - 0.8) * 5 + 0.9, 3.2, 0.8, 0, 0, 7); g.fill(); }
        if (h4 < 0.14) {   // Reif-Fleck flach am Boden (Variante C, gewählt 18.12.2026 – die stehenden Eisnadeln passten nicht zum Stil)
          const kx = mx + (h5 - 0.5) * 14, ky = my + (h4 - 0.05) * 18 - 1, s = 0.75 + h5 * 0.5;
          g.fillStyle = "rgba(120,150,190,0.28)"; g.beginPath(); g.ellipse(kx + 0.6, ky + 0.7, 5.2 * s, 1.9 * s, 0, 0, 7); g.fill();
          g.fillStyle = "rgba(236,244,250,0.82)"; g.beginPath();
          for (let k = 0; k < 10; k++) {   // leicht gezackter Rand
            const w = (k / 10) * Math.PI * 2, r = 1 + (hash2(saat + 36 + k, x, y) - 0.5) * 0.35;
            g.lineTo(kx + Math.cos(w) * 5 * s * r, ky + Math.sin(w) * 1.8 * s * r);
          }
          g.closePath(); g.fill();
          g.fillStyle = "rgba(255,255,255,0.7)"; g.beginPath(); g.ellipse(kx - 1.2 * s, ky - 0.4 * s, 2 * s, 0.6 * s, 0, 0, 7); g.fill();
        }
      }
      return;
    }
    if (meer || bn === "wasser") {
      if (h > 0.62) {
        g.strokeStyle = "rgba(200,230,245,0.22)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(mx - 7 + h2 * 6, my - 1); g.lineTo(mx + 1 + h2 * 6, my - 1); g.stroke();
      }
    } else if (bn === "gras" || bn === "wald") {
      if (h > 0.45) {
        g.strokeStyle = "rgba(30,70,30,0.35)"; g.lineWidth = 1;
        const tx = mx + (h2 - 0.5) * 16, ty = my + (h - 0.7) * 6;
        g.beginPath(); g.moveTo(tx - 1.5, ty); g.lineTo(tx - 2.5, ty - 3); g.moveTo(tx, ty); g.lineTo(tx, ty - 4); g.moveTo(tx + 1.5, ty); g.lineTo(tx + 2.5, ty - 3); g.stroke();
      }
    } else if (bn === "fels" || bn === "erde") {
      if (h > 0.6) {
        g.fillStyle = "rgba(0,0,0,0.14)";
        g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.8) * 5, 2.4, 1.2, 0, 0, 7); g.fill();
      }
    } else if (bn === "glut") {
      if (h > 0.5) {
        g.strokeStyle = "rgba(255,150,50,0.55)"; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(mx - 6 + h2 * 5, my - 2); g.lineTo(mx - 1 + h2 * 5, my + 1); g.lineTo(mx + 4 + h2 * 3, my - 1); g.stroke();
      }
    } else if (bn === "schnee" || bn === "sand") {
      if (h > 0.7) {
        g.fillStyle = bn === "schnee" ? "rgba(150,180,205,0.28)" : "rgba(120,95,50,0.22)";
        g.beginPath(); g.ellipse(mx + (h2 - 0.5) * 14, my + (h - 0.85) * 5, 3, 1.1, 0, 0, 7); g.fill();
      }
    }
  }

  // Bodenfarbe der Kachel (inkl. Rabenland-Färbung) + Zufall für Brocken-Fuß (Bodenband, Kiesel); siehe erzgrafik.js bodenFuss
  _bodenFuss(bn, pr, r, r2, stein) {
    let [cr, cg, cb] = BODEN_RGB[bn] || BODEN_RGB.gras;
    const mischen = (t, a) => { cr += (t[0] - cr) * a; cg += (t[1] - cg) * a; cb += (t[2] - cb) * a; };
    if (pr === "raben") mischen([128, 56, 42], 0.45);
    else if (pr === "rabenfrost") { mischen([128, 56, 42], 0.4); mischen([92, 82, 96], 0.14); }
    return { bn, rgb: [cr, cg, cb], r, r2, stein };
  }

  // ---------- Zierobjekte (klein, im Code gezeichnet) ----------
  _deko(g, d, bn, saat, skala = 1) {
    const r = hash2(saat + 77, d.x, d.y), r2 = hash2(saat + 78, d.x, d.y);
    const [mx, my] = iso(d.x + 0.5, d.y + 0.5);
    const cx = mx + (r - 0.5) * 14, cy = my + (r2 - 0.5) * 6 + 2;
    const pr = this.praegung?.[this.karte.gebietVon[d.y * this.karte.breite + d.x]];
    if (pr && (d.art === "baum" || d.art === "tanne") && skala === 1) {   // geprägtes Gebiet: verschneite bzw. kahle Bäume
      zeichneBaum(g, cx, cy, { art: d.art, variante: r, variante2: r2, boden: bn, stil: pr === "frost" ? "frost" : pr === "rabenfrost" ? "kahlfrost" : "kahl" });
      return;
    }
    if (pr === "frost" || (!pr && bn === "fels" && this.karte.gebiete[this.karte.gebietVon[d.y * this.karte.breite + d.x]]?.thema === "frost")) bn = "schnee";   // Felsen/Tannen kalt; Erz im Schneegebiet liegt auf Fels und ist trotzdem verschneit (Schneekamm)
    if (d.art === "erz" && this._nutzbar && !this._nutzbar.has(d.erz + "erz")) d = { ...d, art: "felsen" };   // Erz hier (noch) nicht abbaubar
    const s = (0.85 + r * 0.3) * skala;
    g.save(); g.translate(cx, cy); g.scale(s, s);
    const schatten = (rx) => { g.fillStyle = "rgba(0,0,0,0.25)"; g.beginPath(); g.ellipse(1, 1, rx, rx * 0.42, 0, 0, 7); g.fill(); };
    const kreis = (x, y, rr, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); };
    const dreieck = (x, y, w, hh, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x, y - hh); g.lineTo(x + w, y); g.lineTo(x - w, y); g.closePath(); g.fill(); };
    switch (d.art) {
      case "baum": {
        schatten(8);
        g.fillStyle = "#5a3f26"; g.fillRect(-1.5, -9, 3, 10);
        const dunkel = bn === "moor" ? "#3d5a35" : r2 > 0.5 ? "#3f7a3c" : "#4a8442";
        kreis(0, -15, 8.5, dunkel); kreis(-5, -11.5, 6, dunkel); kreis(5, -11.5, 6, dunkel);
        kreis(-2, -18, 4.6, "rgba(190,230,130,0.35)");
        break;
      }
      case "tanne": {
        schatten(7);
        g.fillStyle = "#4a3320"; g.fillRect(-1.2, -5, 2.4, 6);
        const c = r2 > 0.5 ? "#2c5a3a" : "#356644";
        dreieck(0, -5, 9, 12, c); dreieck(0, -13, 7.2, 12, c); dreieck(0, -21, 5, 11, c);
        g.fillStyle = "rgba(255,255,255,0.1)"; g.beginPath(); g.moveTo(0, -32); g.lineTo(5, -21); g.lineTo(0, -21); g.fill();
        if (bn === "schnee") { g.fillStyle = "rgba(240,246,250,0.85)"; g.beginPath(); g.moveTo(0, -32); g.lineTo(3.4, -25); g.lineTo(-3.4, -25); g.fill(); }
        break;
      }
      case "busch": {
        schatten(6);
        if (istRaben(pr)) {   // verdorrt (im Pakt mit etwas Reif obenauf)
          kreis(-3, -3, 4.4, "#6b4a30"); kreis(3, -3.5, 4.8, "#7a5534"); kreis(0, -6, 4, "#8a6038");
          if (pr === "rabenfrost" && r > 0.35) { g.fillStyle = "rgba(240,246,251,0.9)"; g.beginPath(); g.ellipse(0, -8.6, 4, 1.8, 0, Math.PI, 0); g.ellipse(-3.2, -6, 2.6, 1.3, 0, Math.PI, 0); g.fill(); }
          break;
        }
        kreis(-3, -3, 4.4, "#4d7d3c"); kreis(3, -3.5, 4.8, "#5c8f46"); kreis(0, -6, 4, "#68a050");
        if (pr === "frost") { g.fillStyle = "rgba(242,247,251,0.95)"; g.beginPath(); g.ellipse(0, -8.5, 5, 2.4, 0, Math.PI, 0); g.ellipse(-3.5, -6, 3.5, 1.8, 0, Math.PI, 0); g.ellipse(3.5, -6.5, 3.6, 1.8, 0, Math.PI, 0); g.fill(); break; }
        if (r > 0.6) { kreis(2, -6, 0.9, "#e65c5c"); kreis(-3, -4, 0.9, "#e65c5c"); }
        break;
      }
      case "felsen": {
        const kalt = bn === "schnee";
        if (kalt) {   // eingeschneit: bläulicher Fels, Schneekappe, Schneewehe am Fuß (statt hartem Schattenoval)
          schneeSchatten(g, 9);
          schneeStein(g, -2, 8, 10 + r * 4, KALT_STEIN.fels); schneeKappe(g, -2, 8, 10 + r * 4, r, r2);
          schneeFuss(g, -2, 8, r2);
          if (r2 > 0.4) { g.translate(0, 2); schneeStein(g, 7, 4.5, 6, KALT_STEIN.nebenfels); schneeKappe(g, 7, 4.5, 6, r2, r, 0.8); schneeFuss(g, 7, 4.5, r); }
          break;
        }
        const fu = this._bodenFuss(bn, pr, r, r2, istRaben(pr) ? ["#5f524c", "#7d706a", "#4a3f3a"] : ["#77716a", "#9a948c", "#5f5a54"]);
        bodenSchatten(g, -2, 8); if (r2 > 0.4) bodenSchatten(g, 7, 4.5);   // enger Kontaktschatten statt versetztem Oval
        const st = (ox, oy, w, hh, f, hl) => {
          g.fillStyle = f; g.beginPath(); g.moveTo(ox - w, oy); g.lineTo(ox - w * 0.7, oy - hh * 0.7); g.lineTo(ox - w * 0.1, oy - hh); g.lineTo(ox + w * 0.7, oy - hh * 0.8); g.lineTo(ox + w, oy); g.closePath(); g.fill();
          g.fillStyle = hl; g.beginPath(); g.moveTo(ox - w * 0.7, oy - hh * 0.7); g.lineTo(ox - w * 0.1, oy - hh); g.lineTo(ox + w * 0.7, oy - hh * 0.8); g.lineTo(ox + w * 0.1, oy - hh * 0.4); g.closePath(); g.fill();
        };
        st(-2, 0, 8, 10 + r * 4, istRaben(pr) ? "#5f524c" : "#77716a", "rgba(255,255,255,0.22)");
        bodenFuss(g, -2, 8, { ...fu, big: true });   // Bodenband, Kiesel, Begleitsteine
        if (pr === "rabenfrost" && r > 0.4) schneeKappe(g, -2, 8, 10 + r * 4, r, r2, 0.85);   // Schneekappe
        if (r2 > 0.4) { st(7, 2, 4.5, 6, istRaben(pr) ? "#54483f" : "#69645d", "rgba(255,255,255,0.18)"); g.save(); g.translate(0, 2); bodenFuss(g, 7, 4.5, { ...fu, r: r2, r2: r, big: false }); g.restore(); }
        break;
      }
      case "erz": {   // Zeichnung in erzgrafik.js
        zeichneErzBrocken(g, { erz: d.erz, v: r, v2: r2, kalt: bn === "schnee", raben: istRaben(pr), kappe: pr === "rabenfrost" && r > 0.4, fuss: bn === "schnee" ? null : this._bodenFuss(bn, pr, r, r2, istRaben(pr) ? ["#5f524c", "#7d706a", "#4a3f3a"] : ["#77716a", "#9a948c", "#5f5a54"]) });
        break;
      }
      case "schilf": {
        g.strokeStyle = "#8c9a56"; g.lineWidth = 1.3; g.lineCap = "round";
        for (let i = 0; i < 5; i++) {
          const ox = (i - 2) * 2.2, hh = 9 + hash2(saat + 90 + i, d.x, d.y) * 8, bg = (i - 2) * 1.2;
          g.beginPath(); g.moveTo(ox, 1); g.lineTo(ox + bg, -hh); g.stroke();
          if (i % 2 === 0) { g.fillStyle = "#6b4a2a"; g.beginPath(); g.ellipse(ox + bg, -hh - 1.5, 1.1, 2.6, 0, 0, 7); g.fill(); }
        }
        break;
      }
      case "runenstein": {
        schatten(8);
        kreis(0, -9, 14, "rgba(230,188,82,0.12)");
        g.fillStyle = "#8a8a90"; g.beginPath(); g.moveTo(-5, 1); g.lineTo(-4.5, -16); g.quadraticCurveTo(0, -21, 4.5, -16); g.lineTo(5, 1); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(-4.5, -16, 2.4, 16);
        g.strokeStyle = "#e6bc52"; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(-1, -14); g.lineTo(-1, -5); g.moveTo(-1, -14); g.lineTo(3, -11); g.lineTo(-1, -8.5); g.lineTo(3, -5); g.stroke();
        break;
      }
    }
    g.restore();
  }

  // ---------- Kamera ----------
  _zoomMitte(f) {
    const k = this.kamera;
    this._fahre(zoomUm(k, f, this.vw / 2, this.vh / 2, this.vw, this.vh, this.rahmen));
  }
  _fahre(ziel, ms = 300) {
    this.tw = { von: { ...this.kamera }, zu: ziel, t0: performance.now(), ms };
    this.zeichneNeu();
  }

  // ---------- Eingabe ----------
  _eingabe() {
    const cv = this.cv, ab = (this._abmelden = []);
    const an = (ziel, ev, fn, o) => { ziel.addEventListener(ev, fn, o); ab.push(() => ziel.removeEventListener(ev, fn, o)); };
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    let mehrfach = false, bewegt = 0, pinch = null, letzterTipp = null;

    an(cv, "pointerdown", (e) => {
      this.tw = null;
      try { cv.setPointerCapture(e.pointerId); } catch (_) { /* egal */ }
      const p = pos(e);
      this.zeiger.set(e.pointerId, { x: p.x, y: p.y });
      if (this.zeiger.size === 1) { bewegt = 0; mehrfach = false; }
      else { mehrfach = true; pinch = this._pinchWerte(); }
    });
    an(cv, "pointermove", (e) => {
      const z = this.zeiger.get(e.pointerId);
      if (!z) return;
      const p = pos(e);
      if (this.zeiger.size === 1) {
        const dx = p.x - z.x, dy = p.y - z.y;
        bewegt += Math.abs(dx) + Math.abs(dy);
        z.x = p.x; z.y = p.y;
        if (bewegt >= 8) {
          this.kamera = verschiebe(this.kamera, dx, dy, this.vw, this.vh, this.rahmen);
          this.zeichneNeu();
        }
      } else {
        z.x = p.x; z.y = p.y;
        const n = this._pinchWerte();
        if (pinch && pinch.d > 0 && n.d > 0) {
          let k = zoomUm(this.kamera, n.d / pinch.d, n.cx, n.cy, this.vw, this.vh, this.rahmen);
          k = verschiebe(k, n.cx - pinch.cx, n.cy - pinch.cy, this.vw, this.vh, this.rahmen);
          this.kamera = k; this.zeichneNeu();
        }
        pinch = n;
      }
    });
    const ende = (e, abbruch) => {
      const z = this.zeiger.get(e.pointerId);
      if (!z) return;
      const einzeln = this.zeiger.size === 1;
      this.zeiger.delete(e.pointerId);
      if (this.zeiger.size === 1) { pinch = null; }
      if (!einzeln || abbruch || mehrfach || bewegt >= 8) { if (!this.zeiger.size) mehrfach = false; return; }
      // Tippen
      const p = pos(e), jetzt = performance.now();
      const wt = this._warnTreffer.find((q) => Math.hypot(p.x - q.sx, p.y - q.sy) <= 26);
      if (wt) {   // Warnpfeil am Rand: Kamera fährt zum Gefahrenpunkt
        letzterTipp = null;
        const [wx, wy] = iso(wt.x, wt.y);
        this._fahre(this._zentrum(wx, wy, Math.max(this.kamera.zoom, Math.max(this.kamera.fit, ZOOM_BASIS_MIN) * 1.6)));
        return;
      }
      if (this._befehlFn) {   // Befehlsmodus: kein Doppeltipp-Zoom, der Tipp geht an die Oberfläche
        letzterTipp = null;
        const kt = this._kachelVon(p.x, p.y);
        try { this._befehlFn({ x: kt.x, y: kt.y, einheit: this.einheitBei(e.clientX, e.clientY), gebiet: gebietBei(this.karte, kt.x, kt.y) }); }
        catch (err) { console.error(err); }
        return;
      }
      if (letzterTipp && jetzt - letzterTipp.t < 350 && Math.hypot(p.x - letzterTipp.x, p.y - letzterTipp.y) < 30) {
        letzterTipp = null;
        this._fahre(zoomUm(this.kamera, 2, p.x, p.y, this.vw, this.vh, this.rahmen));
        return;
      }
      letzterTipp = { t: jetzt, x: p.x, y: p.y };
      this._tippe(p.x, p.y);
    };
    an(cv, "pointerup", (e) => ende(e, false));
    an(cv, "pointercancel", (e) => ende(e, true));
    an(cv, "wheel", (e) => {
      e.preventDefault();
      this.tw = null;
      const p = pos(e);
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      this.kamera = zoomUm(this.kamera, Math.exp(-dy * 0.0016), p.x, p.y, this.vw, this.vh, this.rahmen);
      this.zeichneNeu();
    }, { passive: false });
    an(cv, "contextmenu", (e) => e.preventDefault());

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => this.anpassen());
      ro.observe(cv); ab.push(() => ro.disconnect());
    } else {
      an(window, "resize", () => this.anpassen());
    }
    an(window, "orientationchange", () => setTimeout(() => this.anpassen(), 250));
    an(document, "visibilitychange", () => { if (!document.hidden) this.zeichneNeu(); });
  }

  _pinchWerte() {
    const [a, b] = [...this.zeiger.values()];
    return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }

  _tippe(sx, sy) {
    const k = this.kamera, w = schirmZuWelt(k, this.vw, this.vh, sx, sy), t = kachelAus(w.x, w.y);
    const g = gebietBei(this.karte, t.x, t.y);
    if (detailStufe(k) === "nah") {   // auch außerhalb der Gebiete: am Rand ragt ein Dach über die Karte hinaus
      // Gebäude ragen über ihr Bodenquadrat hinaus: der ganze sichtbare Umriss zählt (das nächste gewinnt, noch ein Tipp nimmt das dahinter);
      // ein leerer Bauplatz wird über seine Kachel getroffen – liegt er weiter vorn, hat er Vorrang
      const kand = [];
      const bp = g && this.sicht[g.index] !== "nebel" ? bauplatzBei(this.karte, t.x, t.y) : null;
      if (bp) { const [cx, cy] = iso(bp.platz.x + 0.5, bp.platz.y + 0.5); kand.push({ cx, cy: cy + 1e-3, typ: "_kachel", id: bp.gebiet.id, nr: bp.platz.nr, kachel: true, leer: !(this.zustand.bebaut[bp.gebiet.id]?.[bp.platz.nr] || this.zustand.ki?.bebaut?.[bp.gebiet.id]?.[bp.platz.nr]) }); }
      for (const q of this.karte.gebiete) {
        if (this.sicht[q.index] === "nebel") continue;
        q.bauplaetze.forEach((p, nr) => {
          const geb = this.zustand.bebaut[q.id]?.[nr] || this.zustand.ki?.bebaut?.[q.id]?.[nr];
          if (!geb) return;
          const [cx, cy] = iso(p.x + 0.5, p.y + 0.5);
          if (Math.abs(cx - w.x) < 40 && Math.abs(cy - w.y) < 80) kand.push({ cx, cy, typ: geb.typ, id: q.id, nr });
        });
      }
      const wahl = trefferWahl(kand, w.x, w.y, this.auswahl?.typ === "bauplatz" ? this.auswahl : null);
      if (wahl) { this.waehle({ typ: "bauplatz", id: wahl.id, nr: wahl.nr }); return; }
    }
    if (g) this.waehle({ typ: "gebiet", id: g.id }); else if (this.auswahl) this.waehle(null);
  }

  // ---------- Zeichnen ----------
  _plane() { if (!this._plan && !this._tot) this._plan = requestAnimationFrame((t) => this._bild(t)); }

  _bild(t) {
    this._plan = 0;
    if (this._tot) return;
    const pulsOnly = !this._dirty && !this.tw;   // nur Animation (Puls/Figuren): ~30 Bilder/s
    if (pulsOnly && t - this._letzteZeit < (this._hatKi && !this._hatAnim ? 50 : 33)) { this._plane(); return; }   // Puls-Animation: ~30 Bilder/s
    this._letzteZeit = t;
    this._dirty = false;
    if (this.vorBild) { try { this.vorBild(t); } catch (_) { /* Takt darf das Zeichnen nicht stoppen */ } }
    if (this.tw) {
      const w = this.tw, p = klammer((performance.now() - w.t0) / w.ms, 0, 1), e = 1 - Math.pow(1 - p, 3);
      const zoom = Math.exp(Math.log(w.von.zoom) + (Math.log(w.zu.zoom) - Math.log(w.von.zoom)) * e);
      this.kamera = begrenze({ ...this.kamera, x: w.von.x + (w.zu.x - w.von.x) * e, y: w.von.y + (w.zu.y - w.von.y) * e, zoom }, this.vw, this.vh, this.rahmen);
      if (p >= 1) this.tw = null;
    }
    // Animationszeit nur bei laufendem Spiel vorrücken (Pause: Figuren, Tiere, Feuer, Felder stehen still)
    if (this._echtLetzt != null && this._laeuft) this._spielT += klammer(t - this._echtLetzt, 0, 200);
    this._echtLetzt = t;
    const fehlt = this._zeichne(this._spielT, t);
    if (this.tw || fehlt) this._dirty = true;
    if (this._dirty || this.auswahl || this._hatKi || ((this._hatBau || this._hatAnim) && this._laeuft)) this._plane();   // Pause: nur noch die Auswahl pulsiert
  }

  _zeichne(t, echt = t) {
    this._echtT = echt;   // echte Zeit: Auswahl-Puls und Warnungen laufen auch in der Pause
    const ctx = this.ctx, k = this.kamera, dpr = this.dpr, vw = this.vw, vh = this.vh, zoom = k.zoom;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = MEER; ctx.fillRect(0, 0, this.cv.width, this.cv.height);
    const sx = dpr * zoom;
    ctx.setTransform(sx, 0, 0, sx, dpr * (vw / 2 - k.x * zoom), dpr * (vh / 2 - k.y * zoom));
    const wx0 = k.x - vw / 2 / zoom, wx1 = k.x + vw / 2 / zoom, wy0 = k.y - vh / 2 / zoom, wy1 = k.y + vh / 2 / zoom;

    if (!this._brInit && vorkommen) {   // Brocken-Schlüssel einmalig holen; schon gebackene Chunks neu backen
      this._brInit = true;
      try { this._brSet = vorkommen.brockenSchluessel(this.karte) || new Set(); } catch (_) { this._brSet = new Set(); }
      if (this._brSet.size) this._leereCache();
    }
    if ((this.bew || this.bewRaben) && this._dynVersion() !== this._dynVer) this._syncDyn();   // vor dem Chunk-Zeichnen: nur betroffene Chunks neu backen
    // 1) vorgebackene Chunks (von oben nach unten)
    const stufe = this._stufe(zoom);
    let fehlt = false, gebacken = 0;
    const t0 = performance.now();
    // Cache-Budget mindestens so groß, dass alle sichtbaren Chunks hineinpassen (sonst backt jedes Bild neu: Ruckeln/Akku)
    let sichtPx = 0;
    for (const c of this.chunks) if (!(c.ox > wx1 || c.ox + c.w < wx0 || c.oy > wy1 || c.oy + c.h < wy0)) sichtPx += c.w * c.h * stufe * stufe * dpr * dpr;
    this._budgetSicht = sichtPx * 1.25;
    for (const c of this.chunks) {
      if (c.ox > wx1 || c.ox + c.w < wx0 || c.oy > wy1 || c.oy + c.h < wy0) continue;
      let e = this._hole(c, stufe, false);
      if (!e) {
        if (gebacken === 0 || performance.now() - t0 < 12) { e = this._hole(c, stufe, true); gebacken++; }
        else {
          fehlt = true;
          for (const s of STUFEN) { if (s !== stufe && (e = this._hole(c, s, false))) break; }   // Ersatz aus anderer Stufe
        }
      }
      if (e) ctx.drawImage(e.canvas, e.ox, e.oy, e.w, e.h);
    }

    const px = (n) => n / zoom;      // Bildschirm-Pixel in Welteinheiten
    const nae = naehe(k);

    // 2) Küstenlinie
    ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(235,248,255,0.4)"; ctx.lineWidth = px(2.2); ctx.stroke(this.kueste);

    // 3) Gebietsgrenzen (fern dicker, nah dünner)
    const lb = 3.4 - 1.7 * nae;
    const P = this.grenzPfade;
    ctx.strokeStyle = "rgba(10,8,6,0.5)"; ctx.lineWidth = px(lb + 2);
    ctx.stroke(P.gold); ctx.stroke(P.rot); ctx.stroke(P.neutral);
    ctx.lineWidth = px(lb);
    ctx.strokeStyle = GRENZ_FARBE.dim; ctx.stroke(P.dim);
    ctx.strokeStyle = GRENZ_FARBE.neutral; ctx.stroke(P.neutral);
    ctx.strokeStyle = GRENZ_FARBE.rot; ctx.stroke(P.rot);
    ctx.strokeStyle = GRENZ_FARBE.gold; ctx.stroke(P.gold);
    ctx.save();
    ctx.setLineDash([px(7), px(5)]); ctx.lineCap = "butt";
    ctx.strokeStyle = "rgba(8,5,12,0.95)"; ctx.lineWidth = px(lb + 0.6); ctx.stroke(P.dunkel);
    ctx.restore();

    // 4) Auswahl: leuchtender Umriss
    const puls = 0.5 + 0.5 * Math.sin(echt / 340);
    const a = this.auswahl;
    const sg = a ? this.karte.gebiete.find((q) => q.id === a.id) : null;
    if (sg) {
      const u = this.umriss[sg.index];
      ctx.strokeStyle = `rgba(255,222,120,${0.18 + 0.2 * puls})`; ctx.lineWidth = px(9); ctx.stroke(u);
      ctx.strokeStyle = `rgba(255,236,160,${0.75 + 0.25 * puls})`; ctx.lineWidth = px(3); ctx.stroke(u);
    }

    // 4a) Eroberung läuft (beide Seiten): pulsierender Umriss – rot = der Rabenclan erobert dein/ein Gebiet,
    //     gold = du eroberst; Zähler im Bildschirmraum (_zeichneHalten)
    this._halten = [];
    const ero = this.zustand.eroberung || {}, lim = this.E?.regeln?.erobern_s || 30;
    for (const gid of Object.keys(ero)) {
      const hg = this.karte.gebiete.find((q) => q.id === gid), e = ero[gid];
      if (!hg || this.sicht[hg.index] === "nebel") continue;
      const u = this.umriss[hg.index], ph = e.pause ? 0.3 : 0.5 + 0.5 * Math.sin(echt / 180), rot = e.von !== "spieler";
      ctx.strokeStyle = rot ? `rgba(230,40,30,${0.2 + 0.25 * ph})` : `rgba(240,200,90,${0.2 + 0.25 * ph})`; ctx.lineWidth = px(10); ctx.stroke(u);
      ctx.strokeStyle = rot ? `rgba(255,90,70,${0.7 + 0.3 * ph})` : `rgba(255,226,140,${0.7 + 0.3 * ph})`; ctx.lineWidth = px(3); ctx.stroke(u);
      this._halten.push({ g: hg, rest: Math.max(0, lim - e.t), q: Math.max(0, Math.min(1, e.t / lim)), rot, pause: !!e.pause, zurueck: !!e.zurueck });
    }

    // 4b) Getreidefelder (auf dem Boden, unter Bauplätzen, Gebäuden und Figuren)
    const felder = this._zeichneFelder(ctx, t, zoom, wx0, wx1, wy0, wy1);

    // 5) Bauplätze (nur nah, weich eingeblendet), dann Gebäude (in allen Zoomstufen, tiefensortiert)
    const sichtbar = [];
    const ki = this.zustand.ki || null;
    for (const g of this.karte.gebiete) {
      if (this.sicht[g.index] === "nebel") continue;
      for (const p of g.bauplaetze) {
        const [cx, cy] = iso(p.x + 0.5, p.y + 0.5);
        if (cx < wx0 - 60 || cx > wx1 + 60 || cy < wy0 - 40 || cy > wy1 + 110) continue;
        let geb = this.zustand.bebaut[g.id]?.[p.nr] || null;
        const kb = !geb && ki ? ki.bebaut?.[g.id]?.[p.nr] : null;
        if (kb) geb = { ...kb, clan: kb.clan || "raben", bau: kb.bau ? { rest: kb.bau.rest, dauer: kb.bau.dauer, ziel: kb.stufe } : null };
        if (this._szene?.verbergeLager?.some((v) => v.gebiet === g.id && v.nr === p.nr)) continue;   // Filmszene: das Lager ist das Frost-Nest bzw. Frostherz der Szene – nicht doppelt zeichnen
        sichtbar.push({ g, p, cx, cy, geb });
      }
    }
    if (nae > 0.03) {
      ctx.save(); ctx.globalAlpha = nae;
      // Lager der Frostwesen stehen ohne Bauplatz-Fundament – ihr eigener Schnee-/Geröllfleck deckt die Fläche ab
      for (const e of sichtbar) if (e.geb?.clan !== "frost") this._bauplatz(ctx, e.cx, e.cy, !e.geb, e.p.kai);
      ctx.restore();
    }
    this._hatBau = false; this._hatAnim = false;
    const gebs = sichtbar.filter((e) => e.geb);
    // Schneefleck der Frost-Lager als Boden (unter allen Figuren): Gegner laufen darüber statt dahinter zu verschwinden
    if (lagerBodenFn) for (const e of gebs) if (e.geb.clan === "frost" && !e.geb.bau && lagerBodenFn(ctx, e.geb.typ, e.cx, e.cy)) e.ohneBoden = true;
    const items = [];
    for (const e of gebs) items.push({ y: e.cy + 6, x: -e.cx, a: 0, e });
    this._plaketten = [];
    this._figRects = [];   // Umrisse von Figuren/Tieren dieses Bildes (für durchsichtige Bäume davor)
    const lebt = this._sammleBewohner(items, wx0, wx1, wy0, wy1, zoom, stufe);
    const arm = this._sammleArmee(items, wx0, wx1, wy0, wy1, zoom, t);
    if (this._szene?.figuren.length) {   // Filmszene: Figuren aus dem Drehbuch (immer als volle Figur, Animation mit echter Zeit)
      for (const f of this._szene.figuren) {
        const [mx, my] = iso(f.x, f.y);
        if (mx > wx0 - 40 && mx < wx1 + 40 && my > wy0 - 30 && my < wy1 + 70) items.push({ y: my + (f.groesse ? (f.bruch || f.art === "splitter" || f.art === "glitzer" ? 24 * f.groesse : (f.groesse - 1) * 10) : 0), x: mx, a: 18, f, mx, my });   // große Figuren (Frostherz, Eisriese) und ihre Splitter vor das Lager zeichnen
      }
      arm.leben = true;
    }
    if (this._bestien.hatEffekte(this._echtT)) { arm.leben = true; items.push({ y: -1e9 + 2, x: 0, a: 20 }); }
    this._lochMerken(items);
    if (this._riesen.hatEffekte()) { arm.leben = true; items.push({ y: -1e9 + 2, x: 0, a: 19 }); }   // Fußspuren des Riesen (liegen am Boden, unter allen Figuren)
    if (arm.leben) lebt.leben = true;
    if (this._hafen && this._sammleHafen(items, wx0, wx1, wy0, wy1, zoom, t) && this._laeuft) this._hatAnim = true;   // Handelsschiffe fahren
    items.sort((u, v) => u.y - v.y || u.x - v.x);
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      this._zeichneItem(ctx, it, t, nae);
      if (it.a === 6 && (it.o.typ === "eisriese" || it.o.typ === "fjordbestie")) this._ueberRiese(ctx, items, i, t, nae);
    }
    if (this._plaketten.length) this._zeichnePlaketten(ctx, zoom);
    if (lebt.pfeile) for (const B of this._bewListe()) for (const p of B.pfeile) {
      // Start auf Bogenhöhe auf der Seite, in die der Schütze schaut; Ziel am Körper des Tiers
      if (B !== this.bew && (this._inNebel(p.x0, p.y0) || this._inNebel(p.x1, p.y1))) continue;   // Raben-Jagd im Nebel: unsichtbar
      const [ax, ay] = iso(p.x0, p.y0), [bx, by] = iso(p.x1, p.y1);
      let art = "reh", best = 2.25;
      for (const r of B.rehe) { const d = (r.x - p.x1) ** 2 + (r.y - p.y1) ** 2; if (d < best) { best = d; art = r.art || "reh"; } }
      const zh = art === "hase" ? 2 : 4;
      zeichnePfeil(ctx, ax + (bx >= ax ? 3 : -3), ay - 8.5, bx, by - zh, p.p, ay, by);
    }
    if (lebt.leben && this._laeuft) this._hatAnim = true;
    this._zeichneEffekte(ctx, performance.now());
    if (arm.fx || (this._laeuft && (arm.leben || arm.ring || arm.heilt))) this._hatAnim = true;   // Effekte laufen immer zu Ende
    // Selten neu zeichnen, wenn sonst nichts animiert: Lebensbalken (Heilung) und wachsende Felder
    if ((arm.verletzt || felder) && this._laeuft && !this._hatAnim && !this._tm) {
      this._tm = setTimeout(() => { this._tm = 0; if (!this._tot) this.zeichneNeu(); }, arm.verletzt ? 500 : 1500);
    }
    // Statusblasen (Lager voll / Vorrat erschöpft) ganz oben, in allen Zoomstufen
    const stat = this.bew && this.bew.status;
    if (stat && stat.size) {
      const skala = klammer(1.1 / zoom, 0.5, 2.2);   // Bildschirmgröße etwa gleich halten
      for (const [key, st] of stat) {
        const [gid, nr] = key.split("/");
        const e = sichtbar.find((q) => q.g.id === gid && String(q.p.nr) === nr);
        if (!e || !e.geb) continue;
        if (st.art === "platz") zeichnePlatzAbzeichen(ctx, e.cx, e.cy - 26 * Math.max(0.6, Math.min(1, 1.2 / zoom)) - 4, { frei: st.frei, skala: klammer(1.1 / zoom, 0.5, 1.8) });
        else {
          zeichneStatusBlase(ctx, e.cx, e.cy - 32, { art: st.art, t, skala });
          if (st.art === "leer" && st.voll) this._miniKiste(ctx, e.cx + 15 * skala, e.cy - 32 - 28 * skala, skala);   // zusätzlich: Lager für die Ware ist voll
          if (this._laeuft) this._hatAnim = true;
        }
      }
    }
    if (a && a.typ === "bauplatz") {
      const e = sichtbar.find((q) => q.g.id === a.id && q.p.nr === a.nr);
      if (e && nae > 0.03) { ctx.save(); ctx.globalAlpha = nae; this._platzMarke(ctx, e.cx, e.cy, puls); ctx.restore(); }
    }

    // 6) Beschriftungen (Bildschirmraum)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (nae < 0.97) this._labels(ctx, k, 1 - nae, sg);
    if (this._punkte.length) this._zeichnePunkte(ctx, k);   // Fernsicht-Punkte über den Beschriftungen
    this._hatKi = false;
    if (this._halten.length) { this._zeichneHalten(ctx, k); this._hatKi = true; }
    this._zeichneWarnungen(ctx, k, echt);
    if (this._warn.length) this._hatKi = true;
    return fehlt;
  }

  // Sichtbare Bewohner-Objekte in die Tiefenliste (Schlüssel = Boden-y in Weltkoordinaten)
  _sammleBewohner(items, wx0, wx1, wy0, wy1, zoom, stufe) {
    const K = this.karte, res = { leben: false, pfeile: false };
    const liste = this._bewListe();
    if (!liste.length) return res;
    const BR = K.breite, nebel = (x, y) => { const tx = Math.floor(x), ty = Math.floor(y); return tx >= 0 && ty >= 0 && tx < BR && ty < K.hoehe && this.sicht[K.gebietVon[ty * BR + tx]] === "nebel"; };
    const innen = (mx, my) => mx > wx0 - 40 && mx < wx1 + 40 && my > wy0 - 30 && my < wy1 + 70;
    const detail = zoom >= ZOOM_FIGUREN;
    if (stufe >= 1) this._sammleBrocken(items, innen, nebel, zoom, detail);
    // deine Bewohner und (falls angeschlossen) die des Rabenclans; Figuren im Nebel bleiben unsichtbar
    for (const B of liste) this._sammleEineBewohner(B, items, innen, nebel, detail, stufe, res, B !== this.bew && this.bew ? this.bew.baeume : null);
    return res;
  }

  _sammleEineBewohner(B, items, innen, nebel, detail, stufe, res, schonBaeume) {
    const K = this.karte;
    for (const f of B.feuer) {
      const [mx, my] = iso(f.x, f.y);
      if (!innen(mx, my) || nebel(f.x, f.y)) continue;
      items.push({ y: my, x: mx, a: 1, o: f, mx, my });
      if (detail) res.leben = true;
    }
    if (stufe >= 1) {   // bei der Fernsicht (Stufe 0.5) sind auch die vorgebackenen Bäume weggelassen
      for (const [bk, b] of B.baeume) {
        if (b.zustand === "keim" || (schonBaeume && schonBaeume.has(bk))) continue;   // derselbe Baum nicht doppelt (Gebietswechsel)
        const [mx, my] = iso(b.x + 0.5, b.y + 0.5);
        if (!innen(mx, my) || nebel(b.x, b.y)) continue;
        const v = baumVariante(hash2, K.saat, b.x, b.y);
        const sx = mx + (v.variante - 0.5) * 14, sy = my + (v.variante2 - 0.5) * 6 + 2;
        items.push({ y: sy, x: sx, a: 2, o: b, mx: sx, my: sy, v });
        if (detail && (b.zustand === "faellt" || b.zustand === "jung")) res.leben = true;
      }
    }
    if (detail) {
      for (const r of (B.vieh && B.vieh.length ? B.rehe.concat(B.vieh) : B.rehe)) {   // Wild + zahmes Vieh (Kühe, Schafe)
        const [mx, my] = iso(r.x, r.y);
        if (!innen(mx, my) || nebel(r.x, r.y)) continue;
        items.push({ y: my, x: mx, a: 3, o: r, mx, my });
        this._figRects.push({ x0: mx - 6, x1: mx + 6, y0: my - 11, y1: my, sy: my });
        res.leben = true;
      }
      for (const f of B.figuren) {
        if (f.drin) continue;   // Rekrut ist in der Kriegerhalle
        const [mx, my] = iso(f.x, f.y);
        if (!innen(mx, my) || nebel(f.x, f.y)) continue;
        items.push({ y: my, x: mx, a: 4, o: f, mx, my });
        this._figRects.push({ x0: mx - 5.5, x1: mx + 5.5, y0: my - 15, y1: my, sy: my });
        res.leben = true;
      }
      if (B.pfeile.length) { res.pfeile = true; res.leben = true; }
    }
  }

  // Abbaubare Brocken (Restmenge höchstens alle 250 ms neu aus der Logik holen)
  _brockenListe() {
    const jetzt = performance.now();
    if (this._brListe && jetzt - this._brZeit < 250) return this._brListe;
    this._brZeit = jetzt;
    let roh = null;
    if (vorkommen && this.daten && this.zustand) { try { roh = vorkommen.alleBrocken(this.karte, this.zustand, this.daten); } catch (_) { roh = null; } }
    if (!roh) { this._brListe = this._brListe || []; return this._brListe; }
    const K = this.karte, alt = new Map((this._brListe || []).map((e) => [e.b.schluessel, e]));
    this._brListe = roh.map((b) => {
      const o = alt.get(b.schluessel);
      if (o) { o.b = b; return o; }   // Lage und Grundwerte bleiben, nur die Menge ändert sich
      const r = hash2(K.saat + 77, b.x, b.y), r2 = hash2(K.saat + 78, b.x, b.y), [mx, my] = iso(b.x + 0.5, b.y + 0.5);
      return { b, cx: mx + (r - 0.5) * 14, cy: my + (r2 - 0.5) * 6 + 2, s0: 0.85 + r * 0.3, bn: BODEN[K.boden[b.y * K.breite + b.x]], d: { x: b.x, y: b.y, art: b.art, erz: b.erz }, gi: K.gebietVon[b.y * K.breite + b.x] };
    });
    return this._brListe;
  }

  _sammleBrocken(items, innen, nebel, zoom, detail) {
    const liste = this._brockenListe();
    // Rohstoff in dieser Mission nicht abbaubar (z. B. Stein/Erz in Mission 1): ein gewöhnlicher Felsen, ohne Zahl und Erzpunkte
    const nutzbar = this.daten && this.zustand ? nutzbareRohstoffe(this.zustand, this.daten) : null;
    for (const e of liste) {
      const b = e.b;
      if (nutzbar && !nutzbar.has(b.rohstoff)) {
        if (!innen(e.cx, e.cy) || this.sicht[e.gi] === "nebel") continue;
        e.fels ||= { x: b.x, y: b.y, art: "felsen" };
        items.push({ y: e.cy, x: e.cx, a: 5, e, sk: 1, hoch: 14 * e.s0, mx: e.cx, my: e.cy, d: e.fels });
        continue;
      }
      if (!(b.rest > 0) || !innen(e.cx, e.cy) || this.sicht[e.gi] === "nebel") continue;
      const sk = 0.35 + 0.65 * Math.sqrt(Math.max(0, Math.min(1, b.rest / Math.max(1e-9, b.max))));
      const hoch = (b.art === "erz" ? 13 : 12 + 2) * e.s0 * sk;
      items.push({ y: e.cy, x: e.cx, a: 5, e, sk, hoch, mx: e.cx, my: e.cy });
      if (detail && !this._szene) this._plaketten.push({ e, sk, hoch, rest: b.rest });   // Filmszene: keine Zahlen an Erz/Stein
    }
  }

  // Zahl-Plaketten (Bildschirmgröße etwa konstant), große Brocken zuerst; Überlappungen werden hochgesetzt oder weggelassen
  _zeichnePlaketten(ctx, zoom) {
    const l = this._plaketten.sort((a, b) => b.rest - a.rest || a.e.cy - b.e.cy);
    const px = 1 / zoom, hh = 7 * px, fs = 10.5, belegt = [];
    ctx.save(); ctx.font = `bold ${fs * px}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const p of l) {
      const txt = String(Math.ceil(p.rest - 1e-9));
      const hw = (4 + 3.2 * txt.length + 3) * px;
      const x = p.e.cx;
      let y = p.e.cy - p.hoch - 8 * px, ok = false;
      for (let v = 0; v < 3 && !ok; v++, y -= 2 * hh + 1 * px) {
        ok = !belegt.some((q) => x - hw < q.x1 && x + hw > q.x0 && y - hh < q.y1 && y + hh > q.y0);
        if (ok) break;
      }
      if (!ok) continue;
      belegt.push({ x0: x - hw, x1: x + hw, y0: y - hh, y1: y + hh });
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x - hw, y - hh, 2 * hw, 2 * hh, hh); else ctx.rect(x - hw, y - hh, 2 * hw, 2 * hh);
      ctx.fillStyle = "rgba(24,18,14,0.82)"; ctx.fill();
      ctx.lineWidth = 1.3 * px; ctx.strokeStyle = p.e.b.art === "erz" ? (ERZ_FARBE[p.e.b.erz] || "#d98a4e") : "rgba(220,212,198,0.75)"; ctx.stroke();
      ctx.fillStyle = "#f6efe0"; ctx.fillText(txt, x, y + 0.4 * px);
    }
    ctx.restore();
  }

  // Nach der Szene bleibt das Loch auf der Karte, solange die Mission läuft (auch nach dem Laden, solange das Frostherz lebt)
  _lochMerken(items) {
    const b = this.armee?.einheiten?.find((u) => u.geweckt && u.wache);
    if (b) this._loch = { x: b.wache.x, y: b.wache.y };
    if (!this._loch || this._szene?.figuren.some((f) => f.art === "fjordbestie" && f.auf != null)) return;
    if (this._szene && !this._szene.figuren.some((f) => f.bruch || f.art === "truemmer") && b && this._szene.verbergeTypen.includes("fjordbestie")) return;   // Szene „mitte“ vor dem Auftauchen
    const [mx, my] = iso(this._loch.x, this._loch.y);
    items.push({ y: -1e9 + 3, x: 0, a: 21, mx, my: my - LOCH_VERSATZ * BESTIE_HOEHE / 100, h: BESTIE_HOEHE });
  }
  _zeichneItem(ctx, it, t, nae) {
    const echtT = this._echtT;   // echte Zeit (Filmszene läuft auch bei Pause)
    switch (it.a) {
      case 5: {
        const e = it.e, durch = this._verdecktFigur(e.cx, e.cy, 9 * e.s0 * it.sk + 2, it.hoch);
        if (durch) ctx.globalAlpha = 0.4;
        this._deko(ctx, it.d || e.d, e.bn, this.karte.saat, it.sk);
        if (durch) ctx.globalAlpha = 1;
        break;
      }
      case 6: {   // Einheit
        const u = it.o, sel = this._auswahlIds.has(u.id), E = this.E, max = E?.einheiten?.[u.typ]?.lp;
        if (sel) zeichneAuswahlring(ctx, it.mx, it.my, this._echtT);
        const fk = u.seite === "spieler" && (u.schlachtruf || u.heilen) ? this._faehigFx(u) : null;   // Jarl-Fähigkeiten (nur eigene Einheiten)
        if (fk) zeichneFaehigkeitBoden(ctx, it.mx, it.my, { typ: u.typ, id: u.id, t, ruf: fk.ruf, heil: fk.heil });
        const gt = Math.max(0, 1 - (this.armee.zeit - u.getroffen) / 0.25);
        const gw = this._gehen.schritt(u.id, it.mx, it.my, u.blick, u.pose === "gehen", t, einheitHoehe(u.typ) / 15), ta = gw.t;   // Schritte nach dem Weg: kein Rutschen, kein Trippeln
        const riese = u.typ === "eisriese", bestie = u.typ === "fjordbestie";
        let gang, schlag, takt, riesenWut = 0;
        if (riese) {   // Schritt nach der echten Strecke (Füße rutschen nicht), Hieb nach dem Angriffstakt der Logik (nur lesen)
          const K = this.karte, ix = Math.floor(u.y) * K.breite + Math.floor(u.x), bn = BODEN[K.boden[ix]], pr = this.praegung?.[K.gebietVon[ix]];
          gang = this._riesen.schritt(u.id, it.mx, it.my, einheitHoehe("eisriese"), u.blick, this._echtT, bn === "schnee" || pr === "frost" || pr === "rabenfrost");
          const rd = E?.einheiten?.eisriese;
          takt = (rd?.takt || 1.8) * (u.wut && rd?.wut ? 1 - (rd.wut.takt || 0) : 1);   // in Wut schlägt er schneller (gleicher Takt wie in der Logik)
          { const m = this._wutW || (this._wutW = new Map()), w = m.get(u.id) || { v: 0, t: this._echtT }, dtw = Math.min(0.25, Math.max(0, (this._echtT - w.t) / 1000)), ziel = u.wut && rd?.wut ? 1 : 0;   // Wut blendet in ~1 s ein/aus (nur Darstellung)
            w.v += Math.sign(ziel - w.v) * Math.min(Math.abs(ziel - w.v), dtw); w.t = this._echtT; m.set(u.id, w); riesenWut = w.v; }
          if (u.pose === "angriff") schlag = Math.max(0, Math.min(1, 1 - (u.cd || 0) / takt));
        }
        if (bestie && u.pose === "angriff") schlag = Math.max(0, Math.min(1, 1 - (u.cd || 0) / (E?.einheiten?.fjordbestie?.takt || 1.5)));   // Hieb im Takt der Logik
        if (!riese && !bestie && u.pose === "angriff") {   // Menschen: Stich, Hieb und Schuss im Takt der Logik statt als eigene Schleife
          const ud = E?.einheiten?.[u.typ], tk = (u.nah && ud?.nah?.takt) || ud?.takt;
          if (tk) schlag = Math.max(0, Math.min(1, 1 - (u.cd || 0) / (tk * (u.wut && ud.wut ? 1 - (ud.wut.takt || 0) : 1))));
        }
        if (u.rolle === "landwehr") this._landwehr(ctx, it.mx, it.my, u, ta, gt);
        else zeichneEinheit(ctx, it.mx, it.my, { typ: u.typ, pose: u.pose, blick: riese ? u.blick : gw.blick, t: riese ? this._echtT : ta, getroffen: gt, seite: u.seite, ausruestung: ausruestungsStufe({ armee: this.armee }, u.typ),
          lauf: bestie ? this._bestien.schritt(u.id, it.mx, it.my, BESTIE_HOEHE, this._echtT) : null, nah: !!u.nah, wut: !!(max && u.lp / max < 0.5), riesenWut, eispanzer: !!(u.eispanzer && u.eispanzer.bis > this.armee.zeit), gang, schlag, takt });   // wut/eispanzer: nur Boss Hrafnkel (Akt 2) wertet es aus
        if (riese) this._riesen.zeichneStaub(ctx, this._echtT, u.id);
        if (bestie) this._bestien.zeichneStaub(ctx, this._echtT);
        this._dekoVorFigur(ctx, u.x, u.y, it.mx, it.my, riese ? 40 : bestie ? 26 : 14, !riese);
        if (fk) zeichneFaehigkeitOben(ctx, it.mx, it.my, { typ: u.typ, id: u.id, t, ruf: fk.ruf, heil: fk.heil, blitzRuf: fk.blitzRuf, blitzHeil: fk.blitzHeil });
        if (!u.flucht && u.typ !== "eisriese") zeichneLebensbalken(ctx, it.mx, it.my, max ? u.lp / max : 1, { typ: u.typ, seite: u.seite, immer: sel, heilt: this._heilt(u), t: this._echtT, faehigHeil: fk ? fk.heil : 0 });
        if (u.seite === "spieler" && u.rolle !== "landwehr") { const st = ausruestungsStufe({ armee: this.armee }, u.typ); if (st > 0) zeichneAusruestungsZeichen(ctx, it.mx, it.my - einheitHoehe(u.typ) - 9.5, st); }
        break;
      }
      case 9: {   // Lebensbalken über einem Wachturm
        const u = it.o, max = this.E?.einheiten?.[u.typ]?.lp;
        if (max && u.lp < max) this._turmBalken(ctx, it.mx, it.my - 56, u.lp / max);
        break;
      }
      case 7: zeichneFahne(ctx, it.mx, it.my, { seite: it.fs, t }); break;
      case 16: zeichneFaehigkeitWelle(ctx, it.mx, it.my, { art: it.art, alter: it.alter, teil: "boden" }); break;   // Welle am Boden (unter allen Figuren)
      case 19: this._riesen.zeichneSpuren(ctx, this._echtT); break;
      case 20: this._bestien.zeichneSpuren(ctx, this._echtT); break;
      case 21: zeichneLoch(ctx, it.mx, it.my, it.h, 1, "alles", 0); break;   // Loch, aus dem das Frostherz gekrochen ist
      case 17: zeichneFaehigkeitWelle(ctx, it.mx, it.my, { art: "ruf", alter: it.alter, teil: "horn", hoehe: einheitHoehe("jarl") }); break;   // Schall-Bögen über dem Jarl
      case 10: zeichneStegKachel(ctx, it.mx, it.my, it.ax, it.rolle, it.stil, t); break;
      case 11: zeichneStand(ctx, it.mx, it.my, it.v, it.stil, t, it.einfach); break;
      case 12: zeichneKran(ctx, it.mx, it.my, it.dx, it.dy, it.stil, t); break;
      case 13: zeichneKram(ctx, it.mx, it.my, it.art, it.stil); break;
      case 14: { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (it.alpha ?? 1);
        zeichneHandelsschiff(ctx, it.mx, it.my, { kurs: it.z.kurs, var: it.v, stil: it.stil, t, fahrt: it.z.phase !== "liegt", einfach: it.einfach, eigen: it.eigen, merk: it.merk });
        ctx.globalAlpha = ga; break; }
      case 18: {   // Figur der Filmszene
        const f = it.f, ta = echtT + f.id * 173;
        ctx.globalAlpha = Math.max(0, Math.min(1, f.alpha));
        const grp = f.groesse || 1;
        const SPIELER = ["jarl", "krieger", "speertraeger", "berserker"];
        const fw = this._gehen.schritt(1e6 + (f.id || 0), it.mx, it.my, f.blick, f.pose === "gehen", ta, grp);
        const einheit = (c, x, y) => c === null ? null : zeichneEinheit(ctx, x, y, { typ: f.art, pose: f.pose, blick: fw.blick, t: fw.t, getroffen: 0, seite: SPIELER.includes(f.art) ? "spieler" : "gegner", ausruestung: f.ausruestung || 0 });
        if (f.art === "splitter") zeichneSplitter(ctx, it.mx, it.my, (f.z || 0) * grp, { gr: f.gr, drehung: f.drehung, skala: grp * 0.5 });
        else if (f.art === "glitzer") zeichneGlitzer(ctx, it.mx, it.my, (f.z || 0) * grp, { gr: f.gr, skala: grp * 0.5 });
        else if (f.art === "staub") zeichneStaub(ctx, it.mx, it.my - (f.z || 0) * grp, (f.gr || 1) * grp, f.alpha);   // Schnee- und Eisstaub beim Aufschlag
        else if (f.art === "keule") zeichneKeule(ctx, it.mx, it.my - (f.z || 0) * grp, RIESE_FILM_H * grp, f.drehung || 0);
        else if (f.art === "stueck") zeichneRieseStueck(ctx, it.mx, it.my - (f.z || 0) * grp, RIESE_FILM_H * grp, f.stueck, f.saat, f.drehung || 0, f.skala || 1);   // Bruchstück des Riesen (aus seinem eigenen Bild geschnitten)
        else if (f.art === "truemmer") zeichneTruemmerHaufen(ctx, it.mx, it.my, (f.art2 === "frostnest" ? einheitHoehe("frostnest") : BESTIE_FILM_H) * grp, f.saat, f.art2);
        else if (f.art === "eisriese") {   // Eisriese aus Körperteilen: im Fall mit Wanken, Knien, Rissen – sonst stehend (Augen flackern leicht), nie gestaucht
          const b = f.bruch || {}, flim = 0.75 + 0.25 * Math.sin(ta / 90) * Math.sin(ta / 280);
          zeichneEisriese(ctx, it.mx, it.my, RIESE_FILM_H * grp, f.bruch ? { ...b, blick: "rechts", t: ta } : { pose: f.pose, blick: f.blick, wank: Math.sin(ta / 1600) * 0.012, augen: flim, ring: true, t: ta });
        }
        else if (f.bruch && f.art === "frostnest") zeichneFrostNest(ctx, it.mx, it.my, einheitHoehe(f.art) * grp, f.bruch);   // Frost-Nest der Filmszene (Eisstachel-Hügel, bricht wie das Frostherz)
        else if (f.bruch) zeichneFrostherz(ctx, it.mx, it.my, BESTIE_FILM_H * grp, { ...f.bruch, t: ta });   // Frostherz der Filmszene (groß, pulsierend, zerbricht)
        else if (f.art === "rabenschiff") {   // Feindschiff des Rabenclans: schlankes Kriegsschiff, schwarz-rotes Segel mit Rabe, dunkle Schilde
          const mk = ((this._szeneMerk ||= {})[f.id] ||= {});
          ctx.save(); ctx.translate(it.mx, it.my); ctx.scale(grp, grp);   // größer gezeichnet, damit man es gut sieht
          zeichneHandelsschiff(ctx, 0, 0, { kurs: f.kurs || 0, var: 0, stil: "raben", krieg: true, t: ta, fahrt: !!f.fahrt, einfach: false, eigen: false, merk: mk }); ctx.restore();
        }
        else if (f.art === "fjordbestie" && f.groesse) {   // Frostherz groß und lebendig: flieht verwundet (M4) bzw. bricht aus dem Siegel (M5)
          const h = BESTIE_FILM_H * grp;
          if (f.auf < 1) zeichneAuftauchen(ctx, it.mx, it.my, h, f.auf, { t: ta, blick: "rechts" });   // kriecht aus dem Boden
          else {
            if (f.auf != null) zeichneLoch(ctx, it.mx, it.my - LOCH_VERSATZ * h / 100, h, 1, "alles", ta);
            const L = this._bestien.schritt(1e6 + (f.id || 0), it.mx, it.my, h, echtT);
            if (L.ruecken) this._bestien.zeichneStaub(ctx, echtT);   // von hinten gesehen liegt der Staub vor ihm, also hinter dem Körper
            zeichneFrostbestie(ctx, it.mx, it.my, h, { pose: f.pose, blick: fw.blick, t: ta, schlag: f.schlag, risse: f.wunde || 0, ring: !f.flucht, lauf: L });
            if (!L.ruecken) this._bestien.zeichneStaub(ctx, echtT);
          }
        }
        else if (f.art === "haendlerschiff") {   // gecharterter Händler (neutrale Segel, nie ein eigenes Kriegsschiff)
          const mk = ((this._szeneMerk ||= {})[f.id] ||= {});
          zeichneHandelsschiff(ctx, it.mx, it.my, { kurs: f.kurs || 0, var: 1, stil: "frei", t: ta, fahrt: !!f.fahrt, einfach: false, eigen: false, merk: mk });
        } else {
          const gross = grp !== 1;   // vergrößerte Figur (Eisriese im Grab): um den Fußpunkt skalieren
          if (gross) { ctx.save(); ctx.translate(it.mx, it.my); ctx.scale(grp, grp); }
          const x0 = gross ? 0 : it.mx, y0 = gross ? 0 : it.my;
          if (f.schatten) {   // abgedunkelte Figur (Hrafnkel im Schatten): Helligkeit runter, wo der Canvas es kann
            const alt = ctx.filter; try { if ("filter" in ctx) ctx.filter = "brightness(0.38)"; } catch (_) { /* ältere WebKit-Canvas */ }
            ctx.globalAlpha *= 0.85;
            zeichneEinheit(ctx, x0, y0, { typ: f.art, pose: f.pose, blick: f.blick, t: ta, getroffen: 0, seite: "gegner" });
            try { if ("filter" in ctx) ctx.filter = alt || "none"; } catch (_) { /* nichts */ }
          } else if (f.art === "siedler") zeichneSiedler(ctx, x0, y0, { pose: f.pose, blick: fw.blick, kleid: f.kleid, t: fw.t });
          else einheit(true, x0, y0);
          if (f.glanz) {   // Stahlglanz: heller blau-weißer Lichtstreif zieht einmal schräg über die Figur, dazu Funkel-Sterne an Helm und Klinge
            const hh = einheitHoehe(f.art) * 1.1, ga = ctx.globalAlpha;
            if (f.glanz.streif != null) {
              const cx = -9 + 18 * f.glanz.streif, brt = 2.6, vorher = ctx.globalCompositeOperation;
              ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = ga * 0.75;
              ctx.fillStyle = "rgba(170,215,255,0.8)"; ctx.beginPath(); ctx.moveTo(x0 + cx - brt, y0); ctx.lineTo(x0 + cx + brt, y0); ctx.lineTo(x0 + cx + brt + 5, y0 - hh); ctx.lineTo(x0 + cx - brt + 5, y0 - hh); ctx.closePath(); ctx.fill();
              ctx.fillStyle = "rgba(255,255,255,0.9)"; ctx.beginPath(); ctx.moveTo(x0 + cx - 0.7, y0); ctx.lineTo(x0 + cx + 0.7, y0); ctx.lineTo(x0 + cx + 5.7, y0 - hh); ctx.lineTo(x0 + cx + 4.3, y0 - hh); ctx.closePath(); ctx.fill();
              ctx.globalCompositeOperation = vorher; ctx.globalAlpha = ga;
            }
            for (const q of f.glanz.sterne) { ctx.globalAlpha = ga * q.alpha; zeichneGlitzer(ctx, x0 + q.dx * 3, y0, hh * q.hoehe, { gr: q.gr * 1.8, skala: 1 }); }
            ctx.globalAlpha = ga;
          }
          if (gross) ctx.restore();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 15: zeichneSiedler(ctx, it.mx, it.my, { pose: it.pose, blick: it.blick, hinten: it.hinten, kleid: it.kleid, traegt: it.traegt, clan: it.clan, t: t + it.id * 173 }); break;
      case 8: {   // Leiche, verblasst in der letzten Sekunde
        const f = it.f, alter = performance.now() - f.t0, al = alter < f.dauer - 1000 ? 1 : Math.max(0, 1 - (alter - (f.dauer - 1000)) / 1000);
        if (f.seite === "gegner" && this._szene?.verbergeTypen.includes(f.typ)) break;   // Filmszene zeigt diese Figur selbst (sonst lägen zwei Frostherzen da)
        ctx.globalAlpha = al;
        if (f.siedler) {   // gefallener Siedler: liegend
          ctx.save(); ctx.translate(it.mx, it.my - 1); ctx.rotate(f.blick === "links" ? -1.45 : 1.45); ctx.translate(0, 4);
          zeichneSiedler(ctx, 0, 0, { pose: "stehen", blick: f.blick, kleid: f.kleid, t: 0 });
          ctx.restore();
        } else zeichneEinheit(ctx, it.mx, it.my, { typ: f.typ, pose: "tot", blick: f.blick, t, getroffen: 0, seite: f.seite, ausruestung: ausruestungsStufe({ armee: this.armee }, f.typ) });
        ctx.globalAlpha = 1;
        break;
      }
      case 0: this._gebaeude(ctx, it.e, t, nae); this._dekoDavor(ctx, it.e); break;
      case 1: zeichneFeuer(ctx, it.mx, it.my, { t, gross: !!it.o.gross }); this._dekoVorFigur(ctx, it.o.x, it.o.y, it.mx, it.my, 24, false); break;
      case 2: {
        const b = it.o, K = this.karte;
        const dicht = b.zustand === "steht" || b.zustand === "jung";
        const durch = dicht && this._verdecktFigur(it.mx, it.my, 11, 34 * (0.85 + it.v.variante * 0.3));
        if (durch) ctx.globalAlpha = 0.4;
        const pr = this.praegung?.[K.gebietVon[b.y * K.breite + b.x]];
        zeichneBaum(ctx, it.mx, it.my, { art: b.art, zustand: b.zustand, p: b.p, richtung: b.fallRichtung, variante: it.v.variante, variante2: it.v.variante2, boden: BODEN[K.boden[b.y * K.breite + b.x]], stil: pr === "frost" ? "frost" : pr === "rabenfrost" ? "kahlfrost" : pr === "raben" ? "kahl" : null });
        if (durch) ctx.globalAlpha = 1;
        break;
      }
      case 3: zeichneTier(ctx, it.mx, it.my, { art: it.o.art || "reh", pose: it.o.pose, blick: it.o.blick, var: it.o.var, t: t + it.o.id * 211 }); this._dekoVorFigur(ctx, it.o.x, it.o.y, it.mx, it.my); break;
      case 4: {
        const f = it.o;
        zeichneSiedler(ctx, it.mx, it.my, { pose: f.pose, blick: f.blick, hinten: f.hinten, kleid: f.kleid, werkzeug: f.werkzeug, traegt: f.traegt, t: t + f.id * 173, clan: f.clan, boot: !!f.boot || BODEN[this.karte.boden[Math.floor(f.y) * this.karte.breite + Math.floor(f.x)]] === "wasser" });
        this._dekoVorFigur(ctx, f.x, f.y, it.mx, it.my);
        if (f.zzz) zeichneZzz(ctx, it.mx, it.my - 14, t + f.id * 397);
        break;
      }
    }
  }

  // Hafen-Gebiete: Steg, Stände, Kran, Kisten und Handelsschiffe in die Tiefenliste (rein dekorativ, keine Bauplätze).
  // Der Stil folgt dem Besitzer: frei (neutral), spieler, raben (Rabenclan) oder frost (eingefroren, keine Schiffe).
  // Liefert true, wenn etwas Bewegtes zu sehen ist.
  _sammleHafen(items, wx0, wx1, wy0, wy1, zoom, t) {
    const detail = zoom >= ZOOM_FIGUREN;
    const innen = (mx, my) => mx > wx0 - 50 && mx < wx1 + 50 && my > wy0 - 70 && my < wy1 + 80;
    let bewegt = false;
    for (const gid of Object.keys(this._hafen)) {
      const a = this._hafen[gid];
      if (this.sicht[a.index] === "nebel") continue;
      const be = this.zustand.besitz?.[gid], pr = this.praegung?.[a.index];
      const stil = pr === "frost" ? "frost" : be === "spieler" ? "spieler" : be === "gegner" || istRaben(pr) ? "raben" : stilFuer(be, false);
      const kaiFertig = this._kaiFertig(gid);   // Handelsposten steht fertig auf dem Kai (Kai-Hafen sichtbar, Kai-Arbeiter da)
      if (this._hafenTeil(items, a, gid, "", stil, zoom, t, innen, detail, kaiFertig, true)) bewegt = true;
      if (a.kai && kaiFertig && this._hafenTeil(items, a.kai, gid, "/kai", stil, zoom, t, innen, detail, true, false)) bewegt = true;
    }
    return bewegt;
  }

  // Steht auf dem Kai-Bauplatz des Hafen-Gebiets ein fertiger Handelsposten (nicht im Bau)?
  _kaiFertig(gid) {
    const g = this.karte.gebiete[this.karte.index.get(gid)];
    const kai = g?.bauplaetze?.find((p) => p.kai);
    const b = kai && this.zustand.bebaut?.[gid]?.[kai.nr];
    return !!(b && b.typ === "handelsposten" && b.stufe >= 1 && !b.bau);
  }

  // Ein Hafenteil (Steg, Schiffe, Arbeiter; beim Händler-Hafen auch Stände, Kran, Kleinkram). Liefert true, wenn etwas Bewegtes zu sehen ist.
  _hafenTeil(items, a, gid, tag, stil, zoom, t, innen, detail, kaiFertig, mitDeko) {
    let bewegt = false;
    {
      const ax = a.steg.richtung.dx !== 0 ? 0 : 1, n = a.steg.kacheln.length;
      a.steg.kacheln.forEach((k, i) => {
        const [mx, my] = iso(k.x + 0.5, k.y + 0.5);
        if (innen(mx, my)) items.push({ y: my - 2, x: mx, a: 10, mx, my, ax, rolle: i === 0 ? "wurzel" : i === n - 1 ? "ende" : "mitte", stil });
      });
      for (const s of a.staende) {
        const [mx, my] = iso(s.x + 0.5, s.y + 0.5);
        if (innen(mx, my)) items.push({ y: my + 4, x: mx, a: 11, mx, my, v: s.variante, stil, einfach: !detail });
      }
      if (a.kran) { const [mx, my] = iso(a.kran.x + 0.5, a.kran.y + 0.5); if (innen(mx, my)) items.push({ y: my + 3, x: mx, a: 12, mx, my, dx: a.kran.dx, dy: a.kran.dy, stil }); }
      if (detail) for (const k of a.kram) {
        const [mx, my] = iso(k.x, k.y);
        if (innen(mx, my)) items.push({ y: my + 1, x: mx, a: 13, mx, my, art: k.art, stil });
      }
      if (stil === "frost") return bewegt;   // Frostland: verlassen, keine Schiffe, niemand arbeitet
      for (const sh of a.schiffe) {
        const z = schiffZustand(a, sh.nr, t / 1000);
        if (this._inNebel(z.x, z.y)) continue;
        const [mx, my] = iso(z.x, z.y);
        if (!innen(mx, my)) continue;
        const mk = (this._schiffMerk ||= new Map()), key = gid + tag + "/" + sh.nr;   // je Schiff dauerhaft (gegen Flackern)
        if (!mk.has(key)) mk.set(key, {});
        // Fernfahrer verblassen weit draußen im Dunst (kommen „aus der Ferne“, Wunsch 16.12.2026)
        const K = this.karte, draussen = Math.max(-z.x, -z.y, z.x - K.breite, z.y - K.hoehe);
        const alpha = 1 - Math.max(0, Math.min(1, draussen / 6));   // Verblassen ab dem Kartenrand, nach 6 Kacheln unsichtbar
        bewegt = true;   // läuft weiter, auch wenn das Schiff gerade unsichtbar auf See ist (sonst bliebe das Bild stehen)
        if (alpha <= 0.02) continue;
        const haendlerKai = tag === "/kai" && !!this.kaiSchiffAlsHaendler;   // Akt 2: das Kai-Schiff ist ein gecharterter Händler (Knarr, erdige Segel, keine Schilde), erst ab Akt 3 ein eigenes Schiff
        items.push({ y: my + 2, x: mx, a: 14, mx, my, z, v: sh.variante, stil: haendlerKai ? "frei" : stil, einfach: zoom < 0.45, merk: mk.get(key), alpha, eigen: tag === "/kai" && !haendlerKai });
        bewegt = true;
      }
      // Hafenarbeiter (Wunsch 16.12.2026): Händler-Arbeiter immer, Kai-Arbeiter (zumKai) nur bei fertigem Handelsposten
      if (detail) (a.arbeiter || []).forEach((A, i) => {
        if (A.zumKai && !kaiFertig) return;
        const w = arbeiterZustand(a, i, t / 1000);
        if (!w || this._inNebel(w.x, w.y)) return;
        const [mx, my] = iso(w.x, w.y);
        if (!innen(mx, my)) return;
        const dx = Math.cos(w.blick), dy = Math.sin(w.blick);
        // Auf dem Steg: Füße auf den Planken (Deckhöhe) und immer vor dem nächsten Brett gezeichnet – sonst versinkt der Arbeiter darin (Meldung 26.12.2026)
        let sy = my + 2, hoch = 0;
        a.steg.kacheln.forEach((k, j) => {
          const ex = Math.abs(k.x + 0.5 - w.x), ey = Math.abs(k.y + 0.5 - w.y);
          if (ex < 1.05 && ey < 1.05) sy = Math.max(sy, iso(k.x + 0.5, k.y + 0.5)[1] - 1.5);
          if (ex <= 0.5 && ey <= 0.5) hoch = j ? 3.4 : 1.2;
        });
        items.push({ y: sy, x: mx, a: 15, mx, my: my - hoch, pose: w.pose, traegt: w.traegt, blick: dx - dy >= 0 ? "rechts" : "links", hinten: dx + dy < -1e-6,
          kleid: [0, 1, 2, 4, 5, 6][(gid.length + i + (A.zumKai ? 3 : 0)) % 6], clan: A.zumKai ? (stil === "raben" ? "raben" : null) : "haendler", id: (tag ? 40 : 0) + i });
        bewegt = true;
      });
    }
    return bewegt;
  }

  _turmBalken(ctx, sx, sy, q) {
    const w = 22, hh = 3, x = sx - w / 2;
    ctx.save();
    ctx.fillStyle = "rgba(14,10,8,0.9)"; ctx.fillRect(x - 1, sy - 1, w + 2, hh + 2);
    ctx.strokeStyle = "#e6bc52"; ctx.lineWidth = 0.6; ctx.strokeRect(x - 1, sy - 1, w + 2, hh + 2);
    ctx.fillStyle = "#3a2420"; ctx.fillRect(x, sy, w, hh);
    ctx.fillStyle = q > 0.6 ? "#6fc24a" : q > 0.3 ? "#e8c23c" : "#e04030"; ctx.fillRect(x, sy, w * q, hh);
    ctx.fillStyle = "rgba(255,255,255,0.28)"; ctx.fillRect(x, sy, w * q, hh * 0.38);
    ctx.restore();
  }

  // Mini-Plakette "Kiste" an der Ecke einer Statusblase (leer + Lager voll)
  _miniKiste(ctx, cx, cy, k) {
    const r = 6.2 * k;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fillStyle = "rgba(34,26,20,0.95)"; ctx.fill();
    ctx.lineWidth = 1.3 * k; ctx.strokeStyle = "#ffd36a"; ctx.stroke();
    const w = 7.6 * k, h = 6 * k, x = cx - w / 2, y = cy - h / 2;
    ctx.fillStyle = "#b98a4e"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = "#8a6232"; ctx.fillRect(x, y + h * 0.42, w, h * 0.16); ctx.fillRect(x + w * 0.42, y, w * 0.16, h);
    ctx.lineWidth = 0.7 * k; ctx.strokeStyle = "#3a2612"; ctx.strokeRect(x, y, w, h);
    ctx.restore();
  }

  // Einheiten, Lager-Fahnen und Leichen in die Tiefenliste; in der Fernsicht stattdessen Punkte
  // Siedler im Aufgebot: Siedlerfigur mit ihrem Werkzeug als Waffe, goldener Ring wie deine Einheiten
  _landwehr(ctx, mx, my, u, t, gt) {
    const bogen = u.werkzeug === "bogen";
    const pose = u.pose === "angriff" ? (bogen ? "schiessen" : "hacken") : u.pose === "gehen" ? "gehen" : "stehen";
    ctx.save();
    ctx.strokeStyle = "rgba(255,228,140,0.9)"; ctx.lineWidth = 0.75;
    ctx.beginPath(); ctx.ellipse(mx, my + 0.6, 5.4, 2.1, 0, 0, 7); ctx.stroke();
    if (gt > 0.02) ctx.translate(Math.sin(t / 23) * 0.9 * gt, 0);
    zeichneSiedler(ctx, mx, my, { pose, blick: u.blick, kleid: u.kleid, werkzeug: u.werkzeug, t });
    if (gt > 0.3) { ctx.globalAlpha = (gt - 0.3) * 0.6; ctx.fillStyle = "#ff4a3a"; ctx.beginPath(); ctx.ellipse(mx, my - 7, 4, 7, 0, 0, 7); ctx.fill(); }
    ctx.restore();
  }

  // Jarl-Fähigkeiten an einer Einheit: Stärke 0..1 (ruf/heil) und Aufblitzen (blitzRuf/blitzHeil); Zeit = Armee-Sekunden
  _faehigFx(u) {
    const z = this.armee.zeit, r = { ruf: 0, heil: 0, blitzRuf: 0, blitzHeil: 0 }, j = this._jarlPos;
    const d = j ? Math.hypot(u.x - j.x, u.y - j.y) : 0;
    if (u.schlachtruf && u.schlachtruf.bis > z) { const rest = u.schlachtruf.bis - z, al = FAEHIG_DAUER.schlachtruf - rest; r.ruf = faehigStaerke(al, rest); r.blitzRuf = faehigBlitz(al, d); }
    if (u.heilen && u.heilen.bis > z) { const rest = u.heilen.bis - z, al = FAEHIG_DAUER.heilung - rest; r.heil = faehigStaerke(al, rest); r.blitzHeil = faehigBlitz(al, d); }
    return r;
  }

  _heilt(u) { return !!(u.heiltBis && this.armee && u.heiltBis > this.armee.zeit); }   // Logik setzt heiltBis, solange wirklich Lebenspunkte dazukommen

  _sammleArmee(items, wx0, wx1, wy0, wy1, zoom, t) {
    const res = { leben: false, fx: false, ring: false, verletzt: false };
    this._punkte = [];
    const jetzt = performance.now();
    this._fx = this._fx.filter((f) => jetzt - f.t0 < f.dauer);
    const innen = (mx, my, hr = 0) => mx > wx0 - 40 - hr * 1.3 && mx < wx1 + 40 + hr * 1.3 && my > wy0 - 30 && my < wy1 + 70 + hr * 1.15;   // hr: Höhe einer Riesenfigur (ragt weit über ihren Fußpunkt hinaus)
    const detail = zoom >= ZOOM_FIGUREN, a = this.armee, E = this.E, K = this.karte;
    this._turmMap = new Map();
    this._jarlPos = null;
    if (a) {
      const lager = new Map();
      let jarl = null, ruf0 = -1, heil0 = -1;   // Jarl + jüngster Einsatz (Alter in Armee-Sekunden) für die Welle
      for (const u of a.einheiten) {
        if (this._szene?.verberge && u.typ === "jarl" && u.seite === "spieler") continue;   // Filmszene zeichnet den Jarl selbst
        if (this._szene?.verbergeTypen.length && u.seite === "gegner" && this._szene.verbergeTypen.includes(u.typ)) continue;   // … und z. B. Hrafnkel
        if (u.seite === "gegner" && u.heim) {   // Verteidiger-Lager: Fahne im Mittel der Wachpunkte
          let l = lager.get(u.heim);
          if (!l) lager.set(u.heim, (l = { x: 0, y: 0, n: 0, seite: u.typ.indexOf("gegner_") === 0 ? "gegner" : "monster" }));
          const w = u.wache || u; l.x += w.x; l.y += w.y; l.n++;
        }
        if (!this._einheitSichtbar(u)) continue;
        const [mx, my] = iso(u.x, u.y);
        if (istTurm(u)) {   // Turm: das Gebäude zeichnet sich selbst; hier nur Lebensbalken und Zustand
          if (u.turm) this._turmMap.set(u.turm.gid + "/" + u.turm.nr, u);
          const tmax = E?.einheiten?.[u.typ]?.lp;
          if (tmax && u.lp < tmax) { res.verletzt = true; if (detail && innen(mx, my)) items.push({ y: my + 0.4, x: mx, a: 9, o: u, mx, my }); }
          continue;
        }
        if (u.seite === "spieler") {
          if (u.typ === "jarl" && u.lp > 0) jarl = u;
          if (u.schlachtruf && u.schlachtruf.bis > a.zeit) { const al = FAEHIG_DAUER.schlachtruf - (u.schlachtruf.bis - a.zeit); if (ruf0 < 0 || al < ruf0) ruf0 = al; }
          if (u.heilen && u.heilen.bis > a.zeit) { const al = FAEHIG_DAUER.heilung - (u.heilen.bis - a.zeit); if (heil0 < 0 || al < heil0) heil0 = al; }
        }
        const riese = u.typ === "eisriese", bestie = u.typ === "fjordbestie", hr = riese || bestie ? einheitHoehe(u.typ) : 0;
        if (!innen(mx, my, hr)) continue;   // der Riese bleibt im Bild, solange irgendein Teil von ihm sichtbar ist
        const max = E?.einheiten?.[u.typ]?.lp, sel = this._auswahlIds.has(u.id);
        if (!detail) { this._punkte.push({ u, mx, my, sel }); if (u.pose !== "stehen") res.leben = true; continue; }
        items.push({ y: my, x: mx, a: 6, o: u, mx, my });
        const h = einheitHoehe(u.typ);
        if (!riese) this._figRects.push({ x0: mx - (bestie ? 15 : 6), x1: mx + (bestie ? 15 : 6), y0: my - h, y1: my, sy: my });   // Bäume vor dem Riesen verdecken ihn ganz (kein Durchscheinen)
        if (u.pose !== "stehen" || u.typ === "gegner_hrafnkel" || riese || bestie) res.leben = true;   // der Frostgebundene wabert, der Riese atmet auch im Stehen   // der Frostgebundene wabert (Aura, Kristalle) auch im Stehen
        if (sel) res.ring = true;
        if (max && u.lp < max) res.verletzt = true;
        if (max && u.lp < max && this._heilt(u)) res.heilt = true;
      }
      if (jarl) {
        this._jarlPos = { x: jarl.x, y: jarl.y };
        if (ruf0 >= 0 || heil0 >= 0) res.ring = true;   // Effekte laufen (Pausen: nur Puls) – Bild bleibt im Takt
        if (detail) {
          const [jx, jy] = iso(jarl.x, jarl.y), wa = WELLE_S + 0.5;
          if (innen(jx, jy)) {
            if (ruf0 >= 0 && ruf0 < wa) { items.push({ y: -1e9, x: 0, a: 16, art: "ruf", alter: ruf0, mx: jx, my: jy }); items.push({ y: jy + 0.2, x: jx, a: 17, alter: ruf0, mx: jx, my: jy }); }
            if (heil0 >= 0 && heil0 < wa) items.push({ y: -1e9 + 1, x: 0, a: 16, art: "heil", alter: heil0, mx: jx, my: jy });
          }
        }
      }
      if (detail) for (const [gid, l] of lager) {
        const gi = K.index.get(gid);
        if (gi == null || this.sicht[gi] === "nebel") continue;
        const [mx, my] = iso(l.x / l.n, l.y / l.n);
        if (innen(mx, my)) items.push({ y: my - 0.5, x: mx, a: 7, mx, my, fs: l.seite });
      }
    }
    for (const f of this._fx) {
      if (f.art === "pluendern" || f.art === "pfeil") res.ring = true;
      if (f.art === "leiche") {
        if (f.seite === "gegner" && this._inNebel(f.x, f.y)) continue;
        const [mx, my] = iso(f.x, f.y);
        if (detail && innen(mx, my)) items.push({ y: my - 0.5, x: mx, a: 8, f, mx, my });
      }
      res.fx = true;
    }
    return res;
  }

  // „⚠ X s“-Anzeige an der Mitte eines gehaltenen Gebiets (Bildschirmraum)
  _zeichneHalten(ctx, k) {
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const h of this._halten) {
      const [wx, wy] = iso(h.g.mitte.x + 0.5, h.g.mitte.y + 0.5), s = weltZuSchirm(k, this.vw, this.vh, wx, wy);
      if (s.x < -80 || s.x > this.vw + 80 || s.y < -40 || s.y > this.vh + 40) continue;
      const txt = (h.pause ? "⏸ " : h.zurueck ? "↩ " : h.rot ? "⚠ " : "🚩 ") + Math.ceil(h.rest) + " s";
      ctx.font = "800 13px Nunito, sans-serif";
      const bw = ctx.measureText(txt).width + 18, bh = 22, x0 = s.x - bw / 2, y0 = s.y - 34;
      ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x0, y0, bw, bh, 8); else ctx.rect(x0, y0, bw, bh);
      ctx.fillStyle = h.rot ? "rgba(60,10,8,0.88)" : "rgba(40,30,8,0.88)"; ctx.fill(); ctx.strokeStyle = h.pause ? "#a0a0a0" : h.rot ? "#ff5a46" : "#f0c960"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = h.pause ? "rgba(180,180,180,0.6)" : h.rot ? "rgba(255,90,70,0.55)" : "rgba(240,200,90,0.7)"; ctx.fillRect(x0 + 4, y0 + bh - 5, (bw - 8) * h.q, 2.5);
      ctx.fillStyle = h.rot ? "#ffd6cc" : "#fff1c8"; ctx.fillText(txt, s.x, y0 + bh / 2 - 1);
    }
    ctx.restore();
  }

  // Warnungen: im Bild = pulsierender Ring + Text, außerhalb = Warnpfeil am Rand (antippbar)
  _zeichneWarnungen(ctx, k, t) {
    this._warnTreffer = [];
    if (!this._warn.length) return;
    const vw = this.vw, vh = this.vh, s = this.sichtfeld() || {};
    // Sichere Fläche: Rand ~50 px, oben Platz für Kopfzeile (Handy: samt Vorratsleiste), rechts für Zoomknöpfe, unten für Armee-/Tempoknöpfe
    const klein = vw < 600, R = 50, oben = klein ? 235 : 80, rechts = R + 22, unten = klein ? 100 : R;
    const x0 = R, x1 = Math.max(x0 + 10, vw - rechts - (s.rechts || 0)), y0 = oben, y1 = Math.max(y0 + 10, vh - unten - (s.unten || 0));
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    for (const w of this._warn) {
      const [wx, wy] = iso(w.x, w.y), p = weltZuSchirm(k, vw, vh, wx, wy);
      const sichtbarBild = p.x >= x0 - 20 && p.x <= x1 + 20 && p.y >= y0 - 20 && p.y <= y1 + 20;   // innerhalb der sicheren Fläche (nicht unter Kopfzeile/Knöpfen)
      const farbe = w.art === "raben" ? "255,90,70" : "140,210,245";
      if (sichtbarBild) {
        const ph = ((t / 900) % 1);
        ctx.save();
        for (const d of [0, 0.5]) {
          const q = (ph + d) % 1;
          ctx.beginPath(); ctx.ellipse(p.x, p.y, 14 + q * 34, (14 + q * 34) * 0.5, 0, 0, 7);
          ctx.strokeStyle = `rgba(${farbe},${0.85 * (1 - q)})`; ctx.lineWidth = 3; ctx.stroke();
        }
        if (w.text) {
          ctx.font = "800 13px Nunito, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          const bw = ctx.measureText(w.text).width + 16, bh = 21;
          ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(p.x - bw / 2, p.y - 46, bw, bh, 8); else ctx.rect(p.x - bw / 2, p.y - 46, bw, bh);
          ctx.fillStyle = "rgba(20,15,11,0.85)"; ctx.fill(); ctx.strokeStyle = `rgb(${farbe})`; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.fillStyle = "#f6ece0"; ctx.fillText(w.text, p.x, p.y - 46 + bh / 2);
        }
        ctx.restore();
        continue;
      }
      // Strahl von der Mitte der sicheren Fläche zum Punkt, am Rechteck geklemmt
      let dx = p.x - mx, dy = p.y - my;
      if (Math.abs(dx) < 1e-3 && Math.abs(dy) < 1e-3) dy = -1;
      const f = Math.min(dx ? ((dx > 0 ? x1 : x0) - mx) / dx : Infinity, dy ? ((dy > 0 ? y1 : y0) - my) / dy : Infinity);
      const ax = mx + dx * f, ay = my + dy * f;
      zeichneWarnpfeil(ctx, ax, ay, { winkel: Math.atan2(dy, dx), art: w.art, text: w.text, t });
      this._warnTreffer.push({ sx: ax, sy: ay, x: w.x, y: w.y });
    }
  }

  // Punkte statt Figuren in der Fernsicht (eigene gold, Gegner rot, Jarl größer)
  _zeichnePunkte(ctx, k) {   // Bildschirmraum (nach den Beschriftungen)
    ctx.save();
    for (const p of this._punkte) {
      const jarl = p.u.typ === "jarl" || p.u.typ === "gegner_jarl" || p.u.typ === "gegner_hrafnkel", r = p.u.typ === "gegner_hrafnkel" ? 7.4 : jarl ? 5.6 : 3.7, eigen = p.u.seite === "spieler";
      const sp = weltZuSchirm(k, this.vw, this.vh, p.mx, p.my);
      ctx.beginPath(); ctx.arc(sp.x, sp.y - r, r, 0, 7);
      ctx.fillStyle = eigen ? "#e6bc52" : "#d8503c"; ctx.fill();
      ctx.strokeStyle = p.sel ? "#ffffff" : "rgba(20,12,8,0.9)"; ctx.lineWidth = p.sel ? 2 : 1.3; ctx.stroke();
    }
    ctx.restore();
  }

  // Kurzlebige Effekte über allem: Funken, Schadenszahlen, Pfeile, Befehlsmarker
  _zeichneEffekte(ctx, jetzt) {
    for (const f of this._fx) {
      if (f.art === "leiche") continue;
      const p = Math.max(0, (jetzt - f.t0) / f.dauer);
      if (p >= 1) continue;
      if (f.art === "pfeil") {
        if (f.seite === "gegner" && this._inNebel(f.x1, f.y1)) continue;
        const [ax, ay] = iso(f.x0, f.y0), [bx, by] = iso(f.x1, f.y1);
        zeichnePfeil(ctx, ax + (bx >= ax ? 3 : -3), ay - (f.h0 || 8), bx, by - f.h * 0.5, p, ay, by);
        continue;
      }
      if (f.art === "pluendern") {
        const [mx, my] = iso(f.x, f.y);
        zeichnePluendern(ctx, mx, my - 26, p);
        continue;
      }
      if (f.art === "frostschlag" || f.art === "eispanzer" || f.art === "eisausbruch") {
        if (jetzt < f.t0 || this._inNebel(f.x, f.y)) continue;
        const [mx, my] = iso(f.x, f.y);
        if (f.art === "frostschlag") zeichneFrostschlag(ctx, mx, my, f.radius * HW * Math.SQRT2, p);
        else if (f.art === "eispanzer") zeichneEispanzerBlitz(ctx, mx, my, f.h, p);
        else zeichneEisausbruch(ctx, mx, my, p, f.seed);
        continue;
      }
      if (f.seite === "gegner" && this._inNebel(f.x, f.y)) continue;
      const [mx, my] = iso(f.x, f.y);
      if (f.art === "treffer") zeichneTreffer(ctx, mx, my - f.h * 0.5, p);
      else if (f.art === "schaden") zeichneSchaden(ctx, mx, my - f.h - 2, f.zahl, p);
      else if (f.art === "marker") zeichneBefehlsmarker(ctx, mx, my, { art: f.marker, p });
    }
  }

  // Freie Kacheln um eine Getreidefarm (Regel wie standort.eignung: Radius 2, Gras/Erde, keine Deko, kein Bauplatz)
  _feldKacheln(g, p) {
    const K = this.karte, W = K.breite, H = K.hoehe, key = g.id + ":" + p.nr;
    let l = this._feldCache.get(key);
    if (l) return l;
    if (!this._bauplatzKacheln) {
      this._bauplatzKacheln = new Set();
      for (const q of K.gebiete) for (const b of q.bauplaetze) this._bauplatzKacheln.add(b.y * W + b.x);
      this._dekoKacheln = new Set(K.deko.map((d) => d.y * W + d.x));
    }
    l = [];
    for (let y = p.y - 2; y <= p.y + 2; y++) for (let x = p.x - 2; x <= p.x + 2; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || (x - p.x) ** 2 + (y - p.y) ** 2 > 4) continue;
      const i = y * W + x;
      if (K.gebietVon[i] < 0 || !["gras", "erde"].includes(BODEN[K.boden[i]]) || this._dekoKacheln.has(i) || this._bauplatzKacheln.has(i)) continue;
      const [cx, cy] = iso(x + 0.5, y + 0.5);
      l.push({ x, y, cx, cy, v: hash2(K.saat + 55, x, y), gi: K.gebietVon[i] });
    }
    this._feldCache.set(key, l);
    return l;
  }

  // Getreidefelder fertiger Getreidefarmen: mehr als 1 Arbeiter = ganzer Ring, sonst jede zweite Kachel. Gibt zurück, ob welche sichtbar sind.
  // Auch die Höfe des Rabenclans (zustand.ki.bebaut) haben Felder – auf ihrem verbrannten Land dürr und abgestorben.
  _zeichneFelder(ctx, t, zoom, wx0, wx1, wy0, wy1) {
    if (!feldFn || zoom < ZOOM_FIGUREN * 0.8) return false;
    // Feld-Kreislauf aus der Logik (bewohner.js W.felder): je Kachel Phase und Wachstum – die Bauern säen, düngen, mähen
    const bews = this._bewListe().filter((B) => B.felder && B.felder.size);
    if (bews.length) return this._zeichneFelderKreislauf(ctx, t, bews, wx0, wx1, wy0, wy1);
    const Z = this.zustand, liste = [], doppelt = new Set(), W = this.karte.breite;
    for (const g of this.karte.gebiete) {
      for (const [bl, raben] of [[Z.bebaut[g.id], false], [Z.ki?.bebaut?.[g.id], true]]) {
        if (!bl) continue;
        bl.forEach((b, nr) => {
          if (!b || b.typ !== "getreidefarm" || !(b.stufe >= 1) || (raben && (b.bau || b.clan !== "raben"))) return;
          const p = g.bauplaetze[nr];
          if (!p) return;
          const voll = raben || (b.arbeiter || 0) > 1;
          for (const f of this._feldKacheln(g, p)) {
            if (!voll && (f.x + f.y) % 2 !== 0) continue;
            if (this.sicht[f.gi] === "nebel" || doppelt.has(f.y * W + f.x)) continue;
            if (f.cx < wx0 - 40 || f.cx > wx1 + 40 || f.cy < wy0 - 30 || f.cy > wy1 + 40) continue;
            doppelt.add(f.y * W + f.x); liste.push(raben ? { ...f, duerr: true } : f);
          }
        });
      }
    }
    liste.sort((u, v) => u.cy - v.cy || u.cx - v.cx);
    for (const f of liste) {
      const ph = (t / 1000 / FELD_ZYKLUS + f.v * 0.3) % 1;
      try { feldFn(ctx, f.cx, f.cy, { reife: Math.min(1, ph / 0.85), t, stil: f.duerr ? "duerr" : undefined }); } catch (_) { /* Feld darf das Bild nicht stoppen */ }
    }
    return liste.length > 0;
  }

  _zeichneFelderKreislauf(ctx, t, bews, wx0, wx1, wy0, wy1) {
    const K = this.karte, W = K.breite, liste = [], doppelt = new Set();
    for (const B of bews) for (const fd of B.felder.values()) for (const k of fd.kacheln) {
      if (!k.aktiv) continue;
      const i = k.y * W + k.x;
      if (this.sicht[K.gebietVon[i]] === "nebel" || doppelt.has(i)) continue;
      const [cx, cy] = iso(k.x + 0.5, k.y + 0.5);
      if (cx < wx0 - 40 || cx > wx1 + 40 || cy < wy0 - 30 || cy > wy1 + 40) continue;
      doppelt.add(i); liste.push({ cx, cy, phase: k.phase, reife: k.phase === "waechst" ? k.wachs || 0 : k.phase === "reif" ? 1 : 0, duerr: !!B.clan });
    }
    liste.sort((u, v) => u.cy - v.cy || u.cx - v.cx);
    for (const f of liste) {
      try { feldFn(ctx, f.cx, f.cy, { phase: f.phase, reife: f.reife, t, stil: f.duerr ? "duerr" : undefined }); } catch (_) { /* Feld darf das Bild nicht stoppen */ }
    }
    return liste.length > 0;
  }

  // Steht eine Figur/ein Tier HINTER dem Baum (kleineres Boden-y) und überlappt die Krone (Rechteck hoch × breit über Fußpunkt)?
  _verdecktFigur(bx, by, halb, hoch) {
    const l = this._figRects;
    if (!l) return false;
    for (const r of l) if (r.sy < by && r.x1 > bx - halb && r.x0 < bx + halb && r.y1 > by - hoch && r.y0 < by - 3) return true;
    return false;
  }

  // Vorgebackene Zierobjekte (Bäume, Büsche …) direkt vor einer Figur noch einmal darüberzeichnen.
  // Bäume, die die Figur überdecken würden, werden nur zu ~40 % gezeichnet (durchsichtig); mit `durchsichtig = false` (Feuer) deckend.
  _dekoVorFigur(ctx, fx, fy, sx, sy, breite = 14, durchsichtig = true) {
    const tx = Math.floor(fx), ty = Math.floor(fy), key = tx + "," + ty, K = this.karte;
    let l = this._dekoDavorFigur.get(key);
    if (!l) {
      if (!this._dekoKachel) {
        this._dekoKachel = new Map();
        for (const d of K.deko) { const k = d.x + "," + d.y; const a = this._dekoKachel.get(k); if (a) a.push(d); else this._dekoKachel.set(k, [d]); }
      }
      l = [];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = this._dekoKachel.get((tx + dx) + "," + (ty + dy));
        if (!a) continue;
        for (const d of a) {
          const r = hash2(K.saat + 77, d.x, d.y), r2 = hash2(K.saat + 78, d.x, d.y), [mx, my] = iso(d.x + 0.5, d.y + 0.5);
          l.push({ d, cx: mx + (r - 0.5) * 14, cy: my + (r2 - 0.5) * 6 + 2, dyn: d.art === "baum" || d.art === "tanne" });
        }
      }
      this._dekoDavorFigur.set(key, l);
    }
    const BR = K.breite;
    for (const e of l) {
      if (e.cy <= sy || e.cy - sy > 36 || Math.abs(e.cx - sx) > breite) continue;
      if (e.dyn && this._dynSet.size && this._dynSet.has(e.d.x + "," + e.d.y)) continue;
      if (this._brSet.size && this._brSet.has(e.d.x + "," + e.d.y)) continue;   // Brocken sind dynamisch
      if (this.sicht[K.gebietVon[e.d.y * BR + e.d.x]] === "nebel") continue;
      const baum = e.d.art === "baum" || e.d.art === "tanne";
      const durch = durchsichtig && baum && e.cx + 11 > sx - 6 && e.cx - 11 < sx + 6 && e.cy - 34 < sy && e.cy - 3 > sy - 15;
      if (durch) ctx.globalAlpha = 0.4;
      this._deko(ctx, e.d, BODEN[K.boden[e.d.y * BR + e.d.x]], K.saat);
      if (durch) ctx.globalAlpha = 1;
    }
  }

  // Verdeckt der Riese deine Einheiten, die hinter ihm stehen, zeichnen wir sie noch einmal halb durchsichtig über ihn – wie die Bäume, damit man sie findet und antippt.
  _ueberRiese(ctx, items, i, t, nae) {
    const r = items[i], h = einheitHoehe(r.o.typ), ga = ctx.globalAlpha;
    for (let j = 0; j < i; j++) {
      const q = items[j];
      if (q.a !== 6 || q.o.seite !== "spieler" || Math.abs(q.mx - r.mx) > h * 0.55 || q.my > r.my || q.my < r.my - h * 1.05) continue;
      ctx.globalAlpha = ga * 0.42;
      this._zeichneItem(ctx, q, t, nae);
    }
    ctx.globalAlpha = ga;
  }

  _raute(ctx, cx, cy, f) { ctx.beginPath(); ctx.moveTo(cx, cy - HH * f); ctx.lineTo(cx + HW * f, cy); ctx.lineTo(cx, cy + HH * f); ctx.lineTo(cx - HW * f, cy); ctx.closePath(); }

  _bauplatz(ctx, cx, cy, frei, kai = false) {
    const raute = (f) => this._raute(ctx, cx, cy, f);
    raute(0.84); ctx.fillStyle = "rgba(95,88,78,0.82)"; ctx.fill();
    ctx.strokeStyle = "rgba(20,16,12,0.9)"; ctx.lineWidth = 1.4; ctx.stroke();
    raute(0.58); ctx.fillStyle = "rgba(168,158,140,0.95)"; ctx.fill();
    ctx.strokeStyle = "rgba(40,32,24,0.7)"; ctx.lineWidth = 0.9; ctx.stroke();
    ctx.fillStyle = "#b9ad96";
    for (const [dx, dy] of [[0, -0.84 * HH], [0.84 * HW, 0], [0, 0.84 * HH], [-0.84 * HW, 0]]) { ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 1.9, 0, 7); ctx.fill(); }
    if (frei) {
      ctx.save(); ctx.setLineDash([3, 2.5]); raute(0.97);
      ctx.strokeStyle = "rgba(230,188,82,0.95)"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
    }
    // Kai (Hafen-Gebiet, nur Handelsposten): kleiner Anker auf dem freien Platz
    if (kai && frei) {
      ctx.save(); ctx.translate(cx, cy); ctx.strokeStyle = "rgba(40,30,20,0.9)"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
      const anker = () => { ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(0, 5); ctx.moveTo(-3.5, -3); ctx.lineTo(3.5, -3);
        ctx.moveTo(-6, 1); ctx.quadraticCurveTo(-5, 6, 0, 6); ctx.quadraticCurveTo(5, 6, 6, 1); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -7.5, 1.8, 0, 7); ctx.stroke(); };
      anker(); ctx.strokeStyle = "#e6bc52"; ctx.lineWidth = 1.6; anker(); ctx.restore();
    }
  }

  _platzMarke(ctx, cx, cy, puls) {
    const f = 1.02 + 0.16 * puls;
    this._raute(ctx, cx, cy, f); ctx.strokeStyle = `rgba(255,232,150,${0.7 + 0.3 * puls})`; ctx.lineWidth = 2.6; ctx.stroke();
    this._raute(ctx, cx, cy, f * 1.18); ctx.strokeStyle = `rgba(255,210,90,${0.25 + 0.3 * puls})`; ctx.lineWidth = 1.4; ctx.stroke();
  }

  // Gebäude auf einem Bauplatz. Neubau: Stufe 1 im Bau; Ausbau: Zielstufe im Bau.
  _gebaeude(ctx, e, t, nae) {
    // Abriss (g.abriss): wie ein Bau rückwärts – das Gebäude wird von 100 % auf 0 abgetragen
    const g = e.geb, abr = !!g.abriss;
    const fort = g.bau ? (g.bau.dauer > 0 ? klammer(1 - g.bau.rest / g.bau.dauer, 0, 1) : 1)
      : abr ? (g.abriss.dauer > 0 ? klammer(1 - g.abriss.rest / g.abriss.dauer, 0, 1) : 1) : null;
    const bau = abr ? 1 - fort : fort;   // Grafik: Höhe/Gerüst; bei Abriss rückwärts
    const stufe = g.bau ? g.bau.ziel : Math.max(1, g.stufe);
    const eis = !g.bau && !abr && !!g.eingefroren;   // Frostland: Gebäude eingefroren (steht still)
    let aktiv = !eis && !g.bau && !abr && g.stufe >= 1 && (g.arbeiter || 0) > 0;
    // Erz-Kette: Schmelze glüht nur, wenn Erz im Ofen ist und sie nicht ruht; Schmiede nur bei laufendem Auftrag
    if (g.typ === "schmelze" || g.typ === "schmiede" || g.typ === "koehlerei") {
      const st = this.bew?.status?.get(e.g.id + "/" + e.p.nr);
      aktiv = aktiv && (g.arbeiter || 0) - (g.weg || 0) > 0 && !(st && st.art !== "platz") && !!(g.typ === "schmiede" ? g.schmieden : g.schmelz || Object.values(g.linien || {}).some(Boolean));
    }
    const anim = nae > 0.15;
    let schuss = 0;
    if (g.typ === "wachturm" && !g.bau && !abr) {   // Turm-Einheit: spannt beim Kämpfen, blitzt kurz nach dem eigenen Treffer
      const tu = this._turmMap.get(e.g.id + "/" + e.p.nr);
      if (tu) {
        aktiv = tu.pose === "angriff";
        const s0 = this._schuss.get(tu.id);
        if (s0 != null) { const q = 1 - (performance.now() - s0) / T_SCHUSS; if (q > 0) { schuss = q; this._hatAnim = true; } else this._schuss.delete(tu.id); }
      }
    }
    if (g.bau || abr) this._hatBau = true;
    if (anim && (aktiv || g.bau || abr)) this._hatAnim = true;
    try {
      if (grafikFn) grafikFn(ctx, g.typ, stufe, e.cx, e.cy, g.clan ? { bau, t, aktiv, anim, clan: g.clan, schuss, eingefroren: eis, rabenfrost: g.clan === "raben" && this.praegung?.[e.g.index] === "rabenfrost", ohneBoden: !!e.ohneBoden } : { bau, t, aktiv, anim, schuss, eingefroren: eis });
      else einfachesHaus(ctx, g.typ, stufe, e.cx, e.cy);
    } catch (_) { einfachesHaus(ctx, g.typ, stufe, e.cx, e.cy); }
    if (g.bau || abr) {   // Fortschrittsring über der Baustelle (beim Abriss rötlich)
      const r = 5 + 3 / Math.max(0.5, this.kamera.zoom), ry = e.cy - 46 - 10 / Math.max(0.5, this.kamera.zoom);
      ctx.save(); ctx.lineWidth = Math.max(2, 2.4 / Math.sqrt(this.kamera.zoom));
      ctx.fillStyle = "rgba(20,15,11,0.7)"; ctx.beginPath(); ctx.arc(e.cx, ry, r + 1.5, 0, 7); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.beginPath(); ctx.arc(e.cx, ry, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = abr ? "rgba(235,112,92,0.95)" : "rgba(255,236,160,0.95)";
      ctx.beginPath(); ctx.arc(e.cx, ry, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fort); ctx.stroke();
      ctx.restore();
    }
  }

  // Zierobjekte, die vor dem Gebäude stehen (größere Tiefe), nach dem Gebäude noch einmal darüberzeichnen
  _dekoDavor(ctx, e) {
    const key = e.g.id + ":" + e.p.nr;
    let l = this._dekoVorn.get(key);
    if (!l) {
      l = [];
      const tiefe = e.p.x + e.p.y;
      for (const d of this.karte.deko) {
        if (d.x + d.y < tiefe || (d.x + d.y === tiefe && d.y <= e.p.y) || (d.x === e.p.x && d.y === e.p.y)) continue;
        const [mx, my] = iso(d.x + 0.5, d.y + 0.5);
        if (Math.abs(mx - e.cx) < 52 && my > e.cy - 4 && my < e.cy + 46) l.push(d);
      }
      l.sort((a, b) => (a.x + a.y) - (b.x + b.y) || a.y - b.y);
      this._dekoVorn.set(key, l);
    }
    const W = this.karte.breite;
    for (const d of l) {
      if (this.sicht[this.karte.gebietVon[d.y * W + d.x]] === "nebel") continue;
      if (this._dynSet.size && (d.art === "baum" || d.art === "tanne") && this._dynSet.has(d.x + "," + d.y)) continue;
      if (this._brSet.size && this._brSet.has(d.x + "," + d.y)) continue;   // Brocken sind dynamisch
      this._deko(ctx, d, BODEN[this.karte.boden[d.y * W + d.x]], this.karte.saat);
    }
  }

  _labels(ctx, k, alpha, gewaehlt) {
    const vw = this.vw, vh = this.vh, klein = vw < 600;
    const fs = klein ? 10.5 : 13, fs2 = klein ? 9 : 11, fs3 = klein ? 10 : 12, br = klein ? 9 : 10.5;
    const resDef = this.themen?.ressourcen || {};
    ctx.save();
    ctx.globalAlpha = alpha; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    // Reihenfolge = Wichtigkeit: Auswahl, eigene, erkundete, Nebel. Überlappt eine Beschriftung
    // eine schon gesetzte, wird erst ohne Rohstoffzeile, dann nur als Symbol-Plakette gezeigt.
    const rang = (g) => (gewaehlt === g ? 0 : this.besitzDe[g.index] === "spieler" ? 1 : this.sicht[g.index] === "nebel" ? 3 : 2);
    const reihe = [...this.karte.gebiete].sort((a, b) => rang(a) - rang(b) || a.index - b.index);
    const belegt = [];
    const platzFrei = (x0, y0, w, h) => !belegt.some((b) => x0 < b.x1 + 3 && x0 + w > b.x0 - 3 && y0 < b.y1 + 3 && y0 + h > b.y0 - 3);
    const nimm = (x0, y0, w, h) => belegt.push({ x0, y0, x1: x0 + w, y1: y0 + h });
    const rahmenFarbe = (art, besitz) => art?.art === "eigen" ? "#e6bc52" : art?.art === "kampf" ? "#c8503c" : art?.art === "guete" ? "#c9a24e" : besitz === "gesperrt" ? "rgba(154,144,168,0.8)" : "rgba(160,145,120,0.7)";
    const abzeichen = (cx, cy, r, art, hell) => {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7);
      ctx.fillStyle = art.art === "kampf" ? "#4a1a14" : art.art === "story" ? "#2c2736" : art.art === "eigen" ? "#6b4a10" : "#5a4310";
      ctx.fill();
      ctx.strokeStyle = hell ? "#fff1b8" : art.farbe; ctx.lineWidth = hell ? 2.4 : 1.5; ctx.stroke();
      if (hell) { ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, 7); ctx.strokeStyle = "rgba(255,225,120,0.55)"; ctx.lineWidth = 1.5; ctx.stroke(); }
      ctx.font = `${Math.round(r * 1.25)}px Nunito, sans-serif`; ctx.fillStyle = "#f0e7d6"; ctx.fillText(art.icon, cx, cy + 1);
    };
    for (const g of reihe) {
      const [wx, wy] = iso(g.mitte.x + 0.5, g.mitte.y + 0.5);
      const s = weltZuSchirm(k, vw, vh, wx, wy);
      if (s.x < -120 || s.x > vw + 120 || s.y < -40 || s.y > vh + 40) continue;
      const sicht = this.sicht[g.index], besitz = this.besitzDe[g.index];
      const sel = gewaehlt === g;
      if (sicht === "nebel") {
        if (!platzFrei(s.x - 14, s.y - 14, 28, 28)) continue;
        nimm(s.x - 14, s.y - 14, 28, 28);
        ctx.fillStyle = "rgba(16,13,11,0.6)"; ctx.beginPath(); ctx.arc(s.x, s.y, 13, 0, 7); ctx.fill();
        ctx.strokeStyle = sel ? "#ffe9a0" : "rgba(169,154,130,0.7)"; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = "#cdbfa6"; ctx.font = `800 17px Nunito, sans-serif`; ctx.fillText("?", s.x, s.y + 1);
        continue;
      }
      const art = gebietsArt(g, besitz, !!this.zustand?.ki?.frost?.land?.includes(g.id));
      const eigen = besitz === "spieler";
      let hell = false;
      if (art?.art === "guete") { try { hell = kannBesetzen(this.karte, this.zustand, g.id, this.themen).ok; } catch (_) { hell = false; } }
      const kopf = (g.themaDef.icon ? g.themaDef.icon + " " : "") + tx(g, "name");
      const gesamt = g.bauplaetze.length;
      let zeile2 = "", voll = false;
      if (gesamt && besitz !== "gesperrt") {
        if (eigen) {
          const bel = (this.zustand.bebaut[g.id] || []).filter((b) => b != null).length;
          voll = bel >= gesamt;
          zeile2 = tr(`Bauplätze ${bel}/${gesamt}`, `Building plots ${bel}/${gesamt}`) + (voll ? tr(" · voll", " · full") : "");
        } else zeile2 = tr(`Bauplätze ${gesamt}`, `Building plots ${gesamt}`);
      }
      const clanZeile = besitz === "gegner" && this.zustand.ki ? tr("Rabenclan", "Raven Clan") : art?.icon === "❄️" ? "Frostland" : "";
      if (clanZeile && gesamt) {
        const bel = (this.zustand.ki.bebaut?.[g.id] || []).filter((b) => b != null).length;
        zeile2 = tr(`Bauplätze ${bel}/${gesamt}`, `Building plots ${bel}/${gesamt}`);
      }
      const nutzbar = this.daten ? nutzbareRohstoffe(this.zustand, this.daten) : null;
      const rIcons = Object.keys(g.ressourcen || {}).filter((id) => resDef[id] && (!nutzbar || nutzbar.has(id)));
      const bez = (id) => (this.zustand.vorrat?.[g.id]?.[id] ?? 1) > 0;
      ctx.font = `800 ${fs}px Nunito, sans-serif`;
      const w1 = ctx.measureText(kopf).width;
      ctx.font = `700 ${fs2}px Nunito, sans-serif`;
      const w2 = zeile2 ? ctx.measureText(zeile2).width : 0;
      const w2b = clanZeile ? ctx.measureText(clanZeile).width : 0;
      const w3 = rIcons.length * (fs3 + 3);
      const ragt = art ? br + 4 : 0;   // das Abzeichen ragt über den Rahmen
      const bauen = (mitRes) => {
        const bw = Math.max(w1, w2, w2b, mitRes ? w3 : 0) + 16;
        const bh = (art ? br - 2 : 0) + fs + 10 + (zeile2 ? fs2 + 3 : 0) + (clanZeile ? fs2 + 2 : 0) + (mitRes ? fs3 + 3 : 0);
        return { bw, bh, x0: s.x - bw / 2, y0: s.y - bh / 2 };
      };
      let m = null;
      for (const mitRes of rIcons.length ? [true, false] : [false]) {
        const c = bauen(mitRes);
        if (platzFrei(c.x0, c.y0 - ragt, c.bw, c.bh + ragt)) { m = { ...c, mitRes }; break; }
      }
      if (!m) {
        // kein Platz: nur Symbol-Plakette mit Abzeichen
        const r = 12;
        if (!platzFrei(s.x - r - 1, s.y - r - 1, 2 * r + 2, 2 * r + 2)) continue;
        nimm(s.x - r - 1, s.y - r - 1, 2 * r + 2, 2 * r + 2);
        if (art) abzeichen(s.x, s.y, r, art, hell);
        else {
          ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fillStyle = "rgba(20,15,11,0.78)"; ctx.fill();
          ctx.strokeStyle = rahmenFarbe(art, besitz); ctx.lineWidth = 1.4; ctx.stroke();
          ctx.font = `13px Nunito, sans-serif`; ctx.fillStyle = "#f0e7d6"; ctx.fillText(g.themaDef.icon, s.x, s.y + 1);
        }
        continue;
      }
      const { bw, bh, x0, y0 } = m;
      nimm(x0, y0 - ragt, bw, bh + ragt);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x0, y0, bw, bh, 8); else ctx.rect(x0, y0, bw, bh);
      ctx.fillStyle = art?.art === "kampf" ? "rgba(48,16,12,0.78)" : "rgba(20,15,11,0.74)"; ctx.fill();
      ctx.strokeStyle = sel ? "#ffe9a0" : rahmenFarbe(art, besitz);
      ctx.lineWidth = sel ? 2 : 1.4; ctx.stroke();
      ctx.font = `800 ${fs}px Nunito, sans-serif`;
      ctx.fillStyle = besitz === "gesperrt" ? "#9a90a8" : "#f0e7d6";
      let y = y0 + 5 + (art ? br - 2 : 0) + fs / 2 + 1;
      ctx.fillText(kopf, s.x, y);
      if (zeile2) {
        y += fs / 2 + fs2 / 2 + 3;
        ctx.font = `700 ${fs2}px Nunito, sans-serif`;
        ctx.fillStyle = voll ? "#ff7a66" : eigen ? "#e6bc52" : "#a99a82";
        ctx.fillText(zeile2, s.x, y);
      }
      if (clanZeile) {
        y += fs2 / 2 + fs2 / 2 + 2;
        ctx.font = `800 ${fs2}px Nunito, sans-serif`; ctx.fillStyle = "#ff5a46";
        ctx.fillText(clanZeile, s.x, y);
        ctx.font = `700 ${fs2}px Nunito, sans-serif`;
      }
      if (m.mitRes) {
        y += fs2 / 2 + fs3 / 2 + 3;
        ctx.font = `${fs3}px Nunito, sans-serif`;
        const sp = fs3 + 3; let x = s.x - (rIcons.length * sp) / 2 + sp / 2;
        for (const id of rIcons) {
          ctx.globalAlpha = alpha * (!eigen || bez(id) ? 1 : 0.3);
          const bild = ROH_BILD[id];
          if (bild && bild.complete && bild.naturalWidth) ctx.drawImage(bild, x - fs3 * 0.6, y - fs3 * 0.6, fs3 * 1.2, fs3 * 1.2);
          else ctx.fillText(resDef[id].icon, x, y);
          x += sp;
        }
        ctx.globalAlpha = alpha;
      }
      if (art) abzeichen(s.x, y0 - 1, br, art, hell);
    }
    ctx.restore();
  }
}
