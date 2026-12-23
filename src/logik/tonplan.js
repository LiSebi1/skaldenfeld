// Ton-Regeln (rein, ohne Audio – in Node testbar): welches Ereignis welchen Klang auslöst, wann ein
// Arbeitsschlag fällt (im Takt der Figuren-Animation), wie laut ein Geräusch an seinem Ort klingt,
// Drosseln gegen Klangbrei und die Noten der Hintergrundmusik. Abgespielt wird in ../darstellung/ton.js.

// ---------- Einstellungen ----------
// Standard-Lautstärken (von Sebastian am iPad eingestellt, 12.12.2026): Musik 50 %, Geräusche 40 %, Umgebung 5 %.
// Gespeichert je Gerät mit Fassung v. Ältere Fassungen (gespeichert mit den alten Standardwerten) übernehmen nur
// „stumm“ – die Lautstärken kommen dann vom neuen Standard.
export const TON_FASSUNG = 2;
export const TON_STANDARD = Object.freeze({ aus: false, musik: 0.5, effekte: 0.4, umgebung: 0.05, erzaehler: 0.9 });
export function tonEinstellungLaden(roh) {
  let g = null;
  try { g = typeof roh === "string" ? JSON.parse(roh) : roh; } catch (_) { g = null; }
  if (!g || typeof g !== "object") return { ...TON_STANDARD };
  const z = (v, s) => (typeof v === "number" && v >= 0 && v <= 1 ? v : s);
  if (g.v !== TON_FASSUNG) return { ...TON_STANDARD, aus: g.aus === true };
  return { aus: g.aus === true, musik: z(g.musik, TON_STANDARD.musik), effekte: z(g.effekte, TON_STANDARD.effekte), umgebung: z(g.umgebung, TON_STANDARD.umgebung), erzaehler: z(g.erzaehler, TON_STANDARD.erzaehler) };
}

// ---------- Arbeitsgeräusche ----------
// Pose → Takt der Animation (ms, wie in figurengrafik.js), Phase des Schlags (0..1) und Klang je Werkzeug.
// Die Figuren-Animation läuft mit t = Spielzeit + id × 173 (gebietskarte.js) – derselbe Wert ergibt hier den Schlag.
export const ARBEIT = {
  hacken:   { per: 800, schlag: 0.62, werkzeug: { axt: "axt", spitzhacke: "pickel" }, sonst: "axt" },
  arbeiten: { per: 700, schlag: 0.62, werkzeug: { hammer: "amboss", spitzhacke: "pickel", axt: "axt" }, sonst: null },
  bauen:    { per: 520, schlag: 0.62, werkzeug: {}, sonst: "klopfen" },
  maehen:   { per: 1100, schlag: 0.12, werkzeug: {}, sonst: "sense" },
  scheren:  { per: Math.PI * 220, schlag: 0, werkzeug: {}, sonst: "schere" },   // Schere schließt bei sin(t/110) = 0 – jedes zweite Mal ein Schnipp
  werfen:   { per: 900, schlag: 0.45, werkzeug: {}, sonst: "werfen" },
};
export function arbeitsStimme(pose, werkzeug) {
  const a = ARBEIT[pose];
  if (!a) return null;
  return (werkzeug && a.werkzeug[werkzeug] !== undefined ? a.werkzeug[werkzeug] : a.sonst) || null;
}
// Fällt zwischen tVor (ausschließlich) und tJetzt (einschließlich) ein Schlag? (Animationszeit in ms)
export function schlagFaellig(tVor, tJetzt, per, schlag) {
  if (!(tJetzt > tVor) || !(per > 0)) return false;
  const n = (t) => Math.floor((t - schlag * per) / per);
  return n(tJetzt) > n(tVor);
}

// ---------- Ort → Lautstärke und Richtung ----------
// sx, sy: Bildschirmpunkt (CSS-Pixel), vw, vh: Kartengröße, naehe: 0 (weit weg) .. 1 (ganz nah, zoomkamera.naehe).
// art: "arbeit" (leise, nur nah gut hörbar) | "kampf" (auch von weiter weg) | "tier".
// Außerhalb des Bildes (mit kleinem Rand) → null: man hört nur, was man sieht.
export function lautAmOrt(sx, sy, vw, vh, naehe, art = "arbeit") {
  if (!(vw > 0 && vh > 0) || !Number.isFinite(sx) || !Number.isFinite(sy)) return null;
  const rx = vw * 0.08, ry = vh * 0.08;
  if (sx < -rx || sy < -ry || sx > vw + rx || sy > vh + ry) return null;
  const n = Math.max(0, Math.min(1, naehe || 0));
  const d = Math.min(1, Math.hypot((sx - vw / 2) / (vw / 2), (sy - vh / 2) / (vh / 2)));
  const zoom = art === "kampf" ? 0.35 + 0.65 * n : art === "tier" ? 0.2 + 0.8 * n : 0.08 + 0.92 * n;
  const laut = zoom * (1 - 0.55 * d);
  const pan = Math.max(-1, Math.min(1, (sx - vw / 2) / (vw / 2))) * 0.6;
  return { laut: Math.round(laut * 1000) / 1000, pan: Math.round(pan * 1000) / 1000 };
}

// ---------- Drosseln ----------
// Gleiche Klänge nicht übereinander stapeln: je Schlüssel ein Mindestabstand, je Kanal eine Höchstzahl je Zeitfenster.
export function neueDrossel() { return { zuletzt: new Map(), fenster: new Map() }; }
export function darf(dr, schluessel, jetzt, abstandMs) {
  const t = dr.zuletzt.get(schluessel);
  if (t != null && jetzt - t < abstandMs) return false;
  dr.zuletzt.set(schluessel, jetzt);
  return true;
}
export function imBudget(dr, kanal, jetzt, fensterMs, max) {
  const liste = (dr.fenster.get(kanal) || []).filter((t) => jetzt - t < fensterMs);
  if (liste.length >= max) { dr.fenster.set(kanal, liste); return false; }
  liste.push(jetzt); dr.fenster.set(kanal, liste);
  return true;
}

// ---------- Ereignisse aus Armee-/KI-Takt → Klänge ----------
// typVon(id) liefert den Einheitentyp (für Frostkriecher-Zischen). Ergebnis: [{ stimme, x?, y?, art, schluessel?, abstand? }]
// x/y (Kachel) = Ort des Geräuschs; ohne Ort klingt es überall gleich (Horn).
export const HORN_EREIGNISSE = new Set(["frostWarnung", "frostAngriff", "kiAngriff", "aufgebot"]);
export const ERFOLG_EREIGNISSE = new Set(["erobert", "kiBesiegt", "eishoehleZerstoert", "ueberfallAbgewehrt", "frostOhneHoehle"]);
export function ereignisKlaenge(e, typVon = () => null, besitz = {}) {
  switch (e.art) {
    case "treffer": {
      if (e.fern) return [{ stimme: "pfeilEin", x: e.x, y: e.y, art: "kampf" }];
      const von = typVon(e.vonId);
      if (von === "frostkriecher") return [{ stimme: "zischen", x: e.x, y: e.y, art: "kampf", schluessel: "zischen", abstand: 450 }];
      if (von === "hoehlenwicht" || von === "fjordbestie") return [{ stimme: "treffer", x: e.x, y: e.y, art: "kampf" }];
      return [{ stimme: "schwert", x: e.x, y: e.y, art: "kampf" }];
    }
    case "pfeil": return [{ stimme: "pfeilAb", x: e.x0, y: e.y0, art: "kampf" }];
    case "tot": case "siedlerGefallen": return [{ stimme: "fall", x: e.x, y: e.y, art: "kampf" }];
    case "eroberungStart":
      return e.von === "raben" && besitz[e.gid] === "spieler" ? [{ stimme: "horn", art: "global", schluessel: "horn", abstand: 9000 }] : [];
    default:
      if (e.opfer === "raben") return [];   // Frost gegen den Rabenclan: kein Horn, kein Erfolgsklang für dich
      if (HORN_EREIGNISSE.has(e.art)) return [{ stimme: "horn", art: "global", schluessel: "horn", abstand: 9000 }];
      if (ERFOLG_EREIGNISSE.has(e.art)) return [{ stimme: "ziel", art: "ui", schluessel: "ziel", abstand: 1500 }];
      return [];
  }
}

// ---------- Umgebung ----------
// anteilFrost: Anteil der sichtbaren Fläche in Frost-Gebieten (0..1), naehe: Zoom (0..1).
// Weit draußen weht mehr Wind; im Frost Schneesturm; Vögel nur nah und nicht im Frost.
export function umgebungsMix({ anteilFrost = 0, naehe = 0 } = {}) {
  const f = Math.max(0, Math.min(1, anteilFrost)), n = Math.max(0, Math.min(1, naehe));
  return {
    wind: Math.round((0.35 + 0.45 * (1 - n)) * (1 - 0.6 * f) * 1000) / 1000,
    sturm: Math.round(f * (0.5 + 0.5 * (1 - n * 0.4)) * 1000) / 1000,
    voegelJeMinute: Math.round(n * (1 - f) * 9 * 10) / 10,
  };
}

// ---------- Hintergrundmusik ----------
// Nordisch, ruhig: Bordun (D + A, liegt immer), Rahmentrommel, Leier-Arpeggien und Flötenphrasen in D-dorisch.
// Ein Takt = 8 Achtel. 16 Takte bilden einen Abschnitt: Leier (0–3, 8–11) wechselt mit Flöte (4–7, 12–15).
// Die Flötenmelodie entsteht aus einer Saat je Abschnitt – gleiche Saat und Taktnummer ergeben dieselben Noten.
export const TEMPO = 76;                         // Viertel je Minute
export const ACHTEL = 60 / TEMPO / 2;            // Sekunden je Achtel
const LEITER = [62, 64, 65, 67, 69, 71, 72, 74, 76];   // D4 … E5, D-dorisch (MIDI)
const AKKORDE = [[50, 57, 62, 65], [48, 55, 60, 64], [50, 57, 62, 65], [45, 52, 57, 60]];   // Dm – C – Dm – Am
function zufall(saat) {   // kleiner fester Zufall (mulberry32)
  let a = saat >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Flötenphrase über 4 Takte (32 Achtel): Schritte durch die Leiter, endet auf D oder A
function phrase(saat) {
  const r = zufall(saat), noten = [];
  let i = 4, s = 0;
  while (s < 28) {
    const lang = r() < 0.45 ? 4 : r() < 0.6 ? 2 : 6;
    if (r() < 0.18 && s > 0) { s += 2; continue; }   // Atempause
    i = Math.max(0, Math.min(LEITER.length - 1, i + [-2, -1, -1, 1, 1, 2, 0][Math.floor(r() * 7)]));
    noten.push({ schritt: s, ton: LEITER[i], dauer: Math.min(lang, 30 - s) });
    s += lang;
  }
  noten.push({ schritt: 28, ton: r() < 0.5 ? 62 : 69, dauer: 4 });
  return noten;
}
// Noten eines Taktes. stimmung: "ruhe" | "kampf" (dichtere, kräftigere Trommel). Ergebnis nach Schritt sortiert.
export function musikTakt(nr, saat = 1, stimmung = "ruhe") {
  const ev = [], inAb = ((nr % 16) + 16) % 16, ab = Math.floor(nr / 16);
  const kampf = stimmung === "kampf";
  const muster = kampf ? [1, 0, 1, 0, 1, 0, 1, 1] : inAb % 2 ? [1, 0, 0, 0, 1, 0, 1, 0] : [1, 0, 0, 0, 1, 0, 0, 0];
  muster.forEach((m, s) => { if (m) ev.push({ art: "trommel", schritt: s, tief: s === 0 || s === 4, laut: (s === 0 ? 1 : 0.6) * (kampf ? 1.25 : 1) }); });
  if (inAb < 4 || (inAb >= 8 && inAb < 12)) {
    const ak = AKKORDE[inAb % 4];
    const schritte = [0, 1, 2, 3, 4, 6], ton = [0, 1, 2, 3, 2, 1];   // Leier: auf, ab
    schritte.forEach((s, j) => ev.push({ art: "harfe", schritt: s, ton: ak[ton[j]], dauer: 4 }));
  } else {
    const teil = inAb < 8 ? inAb - 4 : inAb - 12;
    for (const n of phrase((saat * 131 + ab * 2 + (inAb < 8 ? 0 : 1)) >>> 0)) {
      if (Math.floor(n.schritt / 8) === teil) ev.push({ art: "floete", schritt: n.schritt % 8, ton: n.ton, dauer: n.dauer });
    }
  }
  return ev.sort((a, b) => a.schritt - b.schritt);
}
export const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- Musikstücke (MP3) ----------
// Welches Stück passt zum Ort? ort: "start" | "kampagne" | "mission"; stimmung: "ruhe" | "kampf"; frostAnteil: 0..1 im Bild.
export function musikStueck({ ort, stimmung, frostAnteil } = {}) {
  if (ort === "start" || ort === "kampagne") return "titel";
  if (stimmung === "kampf") return "kampf";
  return frostAnteil >= 0.5 ? "frost" : "dorf";
}
