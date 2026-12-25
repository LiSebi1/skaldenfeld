// Filmszene im Spiel (Akt 1: Mission 1 bis 5, Akt 2: Mission 6 bis 10): reine Logik – Zeitplan, Kamerafahrt, Figurenwege, Sprechblasen.
// Kein Zugriff auf Browser oder Canvas: alles hier ist mit Node testbar (tests/filmszene.test.js).
// Das Drehbuch steht in src/daten/filmszenen.json, der Abspieler in src/darstellung/filmszene.js.
//
// Drehbuch einer Szene: { "schritte": [ Schritt, … ] }. Ein Schritt hat genau EINE der Arten
//   { "kamera":      { gebiet | punkt | echt, zoom, dauer, halte? } }              Kamerafahrt (dauer 0 = sofort dort)
//   { "figuren":     { art, anzahl, von, nach, dauer, versatz?, streuung?, bleibt?, zeigen?, ausblenden?, schatten?, blick?, groesse?, ausruestung? } }   (bleibt:false = verschwindet nach dauer + zeigen s, bei ausblenden blendet es in den letzten s aus; schatten = abgedunkelt; groesse = Vergrößerung (Eisriese); ausruestung 0..3 = Bronze/Eisen/Stahl für jarl, krieger, speertraeger, berserker)   Figuren laufen von A nach B
//                     art "rabenschiff" = Kriegsschiff des Rabenclans (schlank, schwarz-rotes Segel mit Rabe, dunkle Schilde; weder Händler noch eigenes Schiff), gleiche Fahrt wie das Händlerschiff
//                     art "haendlerschiff" = gecharterter Händler (neutrale Segel, nie ein eigenes Kriegsschiff): fährt von A (Wasser) nach B und bremst vor dem Anlegen
//   { "sprechblase": { wer, text, text_en, dauer, stimme? } }                       Sprechblase über einer Figur (wer: "jarl" | "hrafnkel")
//   { "sprechblase": { wer: "frost", runen, altnordisch?, ort, text, text_en, dauer, stimme? } }   Stimme des Frosts: Runen mit Übersetzung, schwebt über ort (keine Figur nötig)
//   { "gegner":      { verhalten: "flieht", gebiet, nach, art, anzahl, dauer, zoegern?, groesse?, versatz?, bruellen?, wunde? } }   Gegner fliehen
//                     groesse = wie bei "zerbricht" (Frostherz groß); bruellen = so viele Sekunden vor dem Loslaufen bäumt es sich auf; wunde 0..1 = Risse (verwundet)
//   figuren art "fjordbestie" mit groesse: das große Frostherz; auftauchen = Sekunden, in denen der Boden aufreißt und es aus dem Loch kriecht; bruellen wie oben (nach dem Auftauchen)
//   { "licht": { …, kalt?: true } }   kaltes (blaues) statt warmes Licht
//   { "gegner":      { verhalten: "zerfaellt", gebiet, art, anzahl, dauer, zoegern? } }      Gegner (z. B. das Frostherz) wanken und zerfallen am Ort (kein "nach")
//   { "gegner":      { verhalten: "zerbricht", gebiet, art, anzahl, dauer, zoegern?, groesse? } }   riesige Eisfigur (Frostherz): Herz pulsiert schneller, Risse, Blitz, Eissplitter, leer (kein "nach")
//   { "gegner":      { verhalten: "faellt", gebiet, art: "eisriese", anzahl, dauer, zoegern?, groesse?, versatz? } }   Boss-Fall (Eisriese; versatz [dx, dy] = Verschiebung von der Gebietsmitte, große Figuren stehen NEBEN dem Lager, nicht darauf): wankt, geht in die Knie, Risse, Blitz, zerbirst in Eis (Splitter, Glitzer), leer; Kamera wackelt
//   { "nebel":       { dauer, dichte?, richtung?, wogen?, rand? } }                Nebelschwaden ziehen über das Bild (Overlay, weich und halb durchsichtig, Spielstil): blenden in den ersten 30 % ein, halten, in den letzten 25 % aus.
//                     dichte 0..1 (Standard 0,6), richtung "west"|"ost"|"nord"|"sued" = wohin die Schwaden ziehen (Standard "ost"), wogen = Anzahl der Verdichtungen (Dichte schwankt sanft, Standard 0),
//                     rand = "west"|"ost"|"nord"|"sued": der Nebel rollt von diesem Bildrand heran (füllt dann das Bild), sonst liegt er gleich über dem ganzen Bild. Er verdeckt nie die Sprechblasen (liegen darüber).
//   { "glanz":       { dauer, arten: ["krieger", "jarl"], heben?: true } }         Stahlglanz: ein heller blau-weißer Lichtstreif zieht einmal über jede dieser Figuren (leicht versetzt), dazu Funkel-Sterne an Helm und Klinge;
//                     heben = der Jarl hebt dabei kurz die Waffe (Pose "angriff", ca. 1,3 s). Logik: glanzBei / Feld glanz an der Figur.
//   { "gegner":      { verhalten: "zerbricht", gebiet, art: "frostnest", anzahl: 1, dauer, zoegern?, groesse? } }   Frost-Nest (Eisstachel-Hügel mit pulsierendem Kern): bricht wie das Frostherz (Risse, Blitz, Splitter, Wackeln, danach leer)
//   { "beben":       { dauer, staerke? } }                                          Boden bebt: die Kamera wackelt (staerke 0..1, Standard 0,5)
//   { "licht":       { dauer, staerke? } }                                         warmes Licht legt sich über das Bild (blendet ein, hält, blendet aus; staerke 0..1)
//   { "warte": Sekunden }                                                           Pause
// und optional (auf der Ebene des Schritts): "ab" (absolute Startzeit in s) oder "mit": true (gleichzeitig mit dem Schritt davor).
// Ohne beides beginnt der Schritt, wenn ALLE Schritte davor zu Ende sind.
// Orte (von / nach / kamera): { "gebiet": "id" } (Mitte des Gebiets) | { "punkt": [x, y] } (Kachel-Koordinate, Mitte der
// Kachel = .5) | { "echt": "jarl" | "bestie" } (wo der Jarl bzw. das Frostherz im Spiel wirklich steht); optional "versatz": [dx, dy].
// Stimme: "stimme" in der Sprechblase ist für später (Aufnahme des Erzählers, werkzeuge/stimme/erzaehler.py); der Abspieler
// spielt heute noch nichts davon.

export const ARTEN = ["kamera", "figuren", "sprechblase", "gegner", "licht", "warte", "beben", "nebel", "glanz"];
export const HRAFNKEL_SZENE = 1.12;   // Hrafnkel in der Szene: die Zeichnung ist schon 25 % größer als der Jarl, dazu 12 % = etwa 1,4-fach (und rotes Rabenbanner im Rücken)
export const NEBEL_RICHTUNGEN = ["west", "ost", "nord", "sued"];
export const GEGNER_ARTEN = ["frostkriecher", "hoehlenwicht", "fjordbestie", "gegner_krieger", "gegner_jarl", "eisriese", "frostnest"];   // wer in einem gegner-Schritt fliehen/zerfallen darf
export const VERHALTEN = ["flieht", "zerfaellt", "zerbricht", "faellt"];
export const ZUCK_S = 0.35;   // Verhalten "flieht": so lange vor dem Loslaufen dauert das Zusammenzucken (Sekunden)
const ZUCK_WEIT = 0.09;       // wie weit dabei zurückgewichen wird (Kacheln)
export const FALL_NACHSPIEL_S = 2.6;        // Eisriese: so lange fliegen Splitter/Glitzer nach dem Blitz
export const BRUCH_NACHSPIEL_S = 2.2;       // so lange fliegen Splitter/Glitzer nach dem Blitz (am Ende des Schritts ist der Platz leer)
export const FIGUREN_ARTEN = ["jarl", "siedler", "krieger", "speertraeger", "berserker", "frostkriecher", "hoehlenwicht", "fjordbestie", "gegner_krieger", "gegner_jarl", "eisriese", "haendlerschiff", "rabenschiff"];
export const MIT_AUSRUESTUNG = ["jarl", "krieger", "speertraeger", "berserker"];   // diese eigenen Figuren dürfen Bronze/Eisen/Stahl tragen (ausruestung 0..3)
export const SPRECHER = ["jarl", "hrafnkel", "frost"];          // wer eine Sprechblase haben darf (die Figur muss in der Szene vorkommen)
// welche Szenenfigur (art) zu welchem Sprecher gehört: Hrafnkel = die Figur gegner_jarl (steht per figuren-Schritt da oder flieht per gegner-Schritt)
export const SPRECHER_ART = { jarl: "jarl", hrafnkel: "gegner_jarl", frost: null };   // frost = Stimme ohne Figur
export const RUNEN_ZEICHEN = /^[\u16A0-\u16F8\u16EB\u16EC\s]+$/;   // Elder Futhark (+ Trenner ᛫)
export const BLENDE_S = 0.9;                // Letterbox-Balken fahren in so vielen Sekunden ein/aus
export const BLASE_BLENDE_S = 0.25;         // Sprechblase blendet so lange ein/aus
export const FROST_BLENDE_S = 0.4;          // Frost-Blase: nur weich ein- und ausblenden (Opacity), keine Bewegung

export const klammer = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, p) => a + (b - a) * p;
// weiches Anfahren und Abbremsen (Kamera)
export const weich = (p) => { p = klammer(p, 0, 1); return p * p * (3 - 2 * p); };

// kleiner, fester Zufall (gleiche Szene = gleiche Streuung auf jedem Gerät)
const EXAKT = ["jarl", "gegner_jarl", "haendlerschiff", "rabenschiff", "eisriese", "fjordbestie"];   // einzelne Hauptfiguren stehen genau am Ziel (kein Ring)
function zufall(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

export function schrittArt(s) {
  const arten = ARTEN.filter((a) => s && s[a] !== undefined);
  return arten.length === 1 ? arten[0] : null;
}

// Länge eines Schritts in Sekunden (ohne Startzeit)
export function schrittDauer(s) {
  const a = schrittArt(s);
  if (a === "warte") return Math.max(0, Number(s.warte) || 0);
  if (a === "kamera") return Math.max(0, Number(s.kamera.dauer) || 0) + Math.max(0, Number(s.kamera.halte) || 0);
  if (a === "sprechblase") return Math.max(0, Number(s.sprechblase.dauer) || 0);
  if (a === "licht") return Math.max(0, Number(s.licht.dauer) || 0);
  if (a === "beben") return Math.max(0, Number(s.beben.dauer) || 0);
  if (a === "glanz") return Math.max(0, Number(s.glanz.dauer) || 0);
  if (a === "nebel") return Math.max(0, Number(s.nebel.dauer) || 0);
  if (a === "figuren") { const f = s.figuren, n = Math.max(1, f.anzahl | 0); return Math.max(0, Number(f.dauer) || 0) + (n - 1) * versatzVon(f); }
  if (a === "gegner") { const g = s.gegner, n = Math.max(1, g.anzahl | 0); return Math.max(0, Number(g.zoegern) || 0) + Math.max(0, Number(g.dauer) || 0) + (n - 1) * 0.12; }
  return 0;
}
const versatzVon = (f) => (f.versatz != null ? Math.max(0, Number(f.versatz) || 0) : 0.35);

// Zeitplan: jeder Schritt bekommt start/ende (Sekunden seit Szenenbeginn); dauer = Ende des letzten Schritts
export function zeitplan(szene) {
  const schritte = [];
  let cursor = 0, vorStart = 0;
  for (const [nr, s] of (szene?.schritte || []).entries()) {
    const art = schrittArt(s), d = schrittDauer(s);
    let start = cursor;
    if (typeof s.ab === "number") start = s.ab;
    else if (s.mit === true && schritte.length) start = vorStart;
    const ende = start + d;
    schritte.push({ ...s, nr, art, start, ende, d });
    vorStart = start;
    cursor = Math.max(cursor, ende);
  }
  return { schritte, dauer: schritte.reduce((m, s) => Math.max(m, s.ende), 0) };
}

// Ort auflösen → Kachel-Koordinate { x, y }. Hilfen: mitte(id) → {x,y}|null (Mitte eines Gebiets, schon +.5), echt(name) → {x,y}|null
export function ort(ref, hilfen) {
  if (!ref) return null;
  let p = null;
  if (ref.gebiet) p = hilfen.mitte(ref.gebiet);
  else if (Array.isArray(ref.punkt)) p = { x: Number(ref.punkt[0]), y: Number(ref.punkt[1]) };
  else if (ref.echt) p = hilfen.echt ? hilfen.echt(ref.echt) : null;
  if (!p || !(Number.isFinite(p.x) && Number.isFinite(p.y))) return null;
  const v = Array.isArray(ref.versatz) ? ref.versatz : [0, 0];
  return { x: p.x + (Number(v[0]) || 0), y: p.y + (Number(v[1]) || 0) };
}

// Kamera zur Zeit t. start = { x, y, zoom } (Kachel-Koordinate, Zoom als Vielfaches der Basis), hilfen wie bei ort().
// Die Kamerafahrten laufen in der Reihenfolge ihres Beginns; zwischen ihnen bleibt die Kamera stehen.
export function kameraBei(plan, t, start, hilfen) {
  const fahrten = plan.schritte.filter((s) => s.art === "kamera").sort((a, b) => a.start - b.start || a.nr - b.nr);
  let von = { x: start.x, y: start.y, zoom: start.zoom };
  for (const s of fahrten) {
    if (t < s.start) break;
    const k = s.kamera, ziel = ort(k, hilfen) || { x: von.x, y: von.y }, zoom = Number(k.zoom) > 0 ? Number(k.zoom) : von.zoom;
    const dauer = Math.max(0, Number(k.dauer) || 0), p = dauer > 0 ? weich((t - s.start) / dauer) : 1;
    if (p >= 1) { von = { x: ziel.x, y: ziel.y, zoom }; continue; }
    return { x: lerp(von.x, ziel.x, p), y: lerp(von.y, ziel.y, p), zoom: Math.exp(lerp(Math.log(von.zoom), Math.log(zoom), p)) };
  }
  return von;
}

// Zerbrechen einer großen Eisfigur (Frostherz). u = Sekunden seit Beginn des Verhaltens (vor 0: steht und pulsiert langsam), dauer = ganzer Ablauf.
// Ablauf: Herz pulsiert immer schneller (bis tBruch·0,8), ab 35 % ziehen sich Risse über die Figur, bei tBruch Blitz, die Figur ist weg und
// Eissplitter fliegen nach außen und fallen; danach Eisglitzer, der verweht; am Ende der Dauer ist der Platz leer. Splitterbahnen fest (seed).
// Rückgabe: { sichtbar, puls 0..1, pulsWinkel, glut 0..1, risse 0..1, blitz 0..1, wackel 0..1, splitter: [{k,x,y,z,drehung,gr,alpha}], glitzer: [...], leer }
// x/y sind Kachel-Versätze zur Mitte, z die Höhe in Bildpunkten bei Größe 1 (der Zeichner multipliziert mit der Größe der Figur).
export function bruchZeiten(dauer, nachspiel = BRUCH_NACHSPIEL_S) { const nach = Math.min(nachspiel, dauer * 0.45); return { tBruch: Math.max(0.5, dauer - nach), nach }; }
export function bruchZustand(u, dauer, seed = 0, nachspiel = BRUCH_NACHSPIEL_S) {
  const { tBruch, nach } = bruchZeiten(dauer, nachspiel), T = tBruch * 0.8, ue = Math.max(0, Math.min(u, tBruch));
  const winkel = u < 0 ? 2 * Math.PI * 1.1 * u : 2 * Math.PI * (1.1 * ue + 4.4 * Math.pow(Math.min(ue, T), 3) / (3 * T * T) + (ue > T ? 5.5 * (ue - T) : 0));
  const z = { sichtbar: u < tBruch && u < dauer, puls: 0.5 + 0.5 * Math.sin(winkel), pulsWinkel: winkel, glut: klammer(u / tBruch, 0, 1), risse: klammer((u - tBruch * 0.35) / (tBruch * 0.55), 0, 1), blitz: 0, wackel: 0, splitter: [], glitzer: [], leer: u >= dauer };
  if (u >= tBruch - 0.12 && u < tBruch + 0.45) z.blitz = u < tBruch ? klammer((u - (tBruch - 0.12)) / 0.12, 0, 1) : klammer(1 - (u - tBruch) / 0.45, 0, 1);
  if (u >= tBruch - 0.5 && u < tBruch + 0.7) z.wackel = u < tBruch ? 0.25 * klammer((u - (tBruch - 0.5)) / 0.5, 0, 1) : klammer(1 - (u - tBruch) / 0.7, 0, 1);
  if (u >= tBruch && u < dauer) {
    const tau = u - tBruch;
    for (let k = 0; k < 28; k++) {
      const w = zufall(seed * 7 + k * 3.1) * 2 * Math.PI, v = 0.5 + zufall(seed * 11 + k * 1.7) * 1.1, vz = 25 + zufall(seed * 13 + k * 2.3) * 45, z0 = 10 + zufall(seed * 17 + k * 0.9) * 18;
      const hoehe = Math.max(0, z0 + vz * tau - 0.5 * 90 * tau * tau), rest = dauer - u;
      z.splitter.push({ k, x: Math.cos(w) * v * Math.min(tau, 1.4), y: Math.sin(w) * v * Math.min(tau, 1.4), z: hoehe, drehung: (zufall(seed * 19 + k) * 8 - 4) * tau, gr: 1.1 + zufall(seed * 23 + k * 1.3) * 1.9, alpha: klammer(rest / 0.8, 0, 1) });
    }
    for (let k = 0; k < 16; k++) {
      const a = tau - 0.3 - zufall(seed * 29 + k) * 0.4, len = Math.max(0.2, nach - 0.7);
      if (a < 0 || a > len) continue;
      const w = zufall(seed * 31 + k * 2.1) * 2 * Math.PI, r = 0.2 + zufall(seed * 37 + k) * 1.1;
      z.glitzer.push({ k, x: Math.cos(w) * r, y: Math.sin(w) * r, z: 8 + zufall(seed * 41 + k) * 30 + a * 14, gr: 0.8 + zufall(seed * 43 + k) * 1.2, alpha: Math.sin(Math.PI * a / len) * (0.55 + 0.45 * Math.sin(a * 21 + k * 3)) });
    }
  }
  return z;
}
// Boss-Fall (Eisriese, Verhalten "faellt"). Der Riese wird NIE gestaucht oder skaliert: er ist aus Körperteilen gezeichnet (frostherz.js: zeichneEisriese) und
// bewegt sich nur durch Drehung. Ablauf in Anteilen q = u / tBruch (tBruch = dauer − 2,6 s):
//   0–0,35 wankt (ganzer Körper kippt um den Fußpunkt, Augen flackern), ab 0,3 knickt das linke Bein ein (knie 0..1, Rumpf sinkt, neigt sich),
//   ab 0,55 fällt die Keule aus der Hand und schlägt auf (Schneestaub), Risse wachsen ab 0,1 (leuchtend, entlang der Körperteile), bei tBruch Blitz,
//   dann zerfällt der Körper in seine eigenen Stücke (Voronoi-Bruchstücke des Bildes; Schwerkraft, Drehung, Aufschlag, Schrumpfen), Staubwolke,
//   ein Haufen Eistrümmer bleibt liegen. Während des Falls gibt es keinen roten Gegner-Ring (nur vor dem Fall: ring).
export const RIESE_BB = { x0: -0.85, x1: 0.85, y0: -1.42, y1: 0.04 };   // Bildausschnitt des Riesen in Körperhöhen (H = 1), Fußpunkt = (0, 0)
export const RIESE_LEAN = 0.14;                                         // Neigung (Bogenmaß) im Knien – die Bruchstücke werden in genau dieser Haltung geschnitten
export const HAUFEN_ZUSAMMEN = 0.5, HAUFEN_HOEHE = 0.13, HAUFEN_TIEFE = 0.8;   // Trümmerhaufen nach dem Bruch: halb so breit wie der Körper, bis 0,13 Körperhöhen hoch in der Mitte, ±0,4 nach vorn/hinten
export const FALL_SCHWER = 3.0;                                         // Schwerkraft der Bruchstücke (Körperhöhen/s²)
export function fallZeiten(dauer) { return bruchZeiten(dauer, FALL_NACHSPIEL_S); }
const kurz = (a, n) => a.slice(0, n);
function schneide(poly, px, py, qx, qy) {   // Halbebene: bleibt, was näher an p als an q liegt (Sutherland–Hodgman)
  const mx = (px + qx) / 2, my = (py + qy) / 2, nx = qx - px, ny = qy - py, d = (x, y) => (x - mx) * nx + (y - my) * ny, aus = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = d(a[0], a[1]), db = d(b[0], b[1]);
    if (da <= 0) aus.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const f = da / (da - db); aus.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); }
  }
  return aus;
}
// Bruchkanten: Voronoi-Zellen über einem leicht verwürfelten Raster (feste Saat). Liefert je Stück { k, poly (0..1 im Bildausschnitt), cx, cy (Schwerpunkt 0..1), hx, hy (Schwerpunkt in Körperhöhen), flaeche }
const _stueckeCache = new Map();
export function bruchStuecke(seed = 0, sp = 4, ze = 6) {
  const key = seed + ":" + sp + ":" + ze; if (_stueckeCache.has(key)) return _stueckeCache.get(key);
  const pts = []; for (let j = 0; j < ze; j++) for (let i = 0; i < sp; i++) pts.push([(i + 0.5 + (zufall(seed * 5 + i * 13 + j * 7) - 0.5) * 0.75) / sp, (j + 0.5 + (zufall(seed * 9 + i * 5 + j * 11 + 3) - 0.5) * 0.75) / ze]);
  const aus = pts.map((p, k) => {
    let poly = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let m = 0; m < pts.length && poly.length; m++) if (m !== k) poly = schneide(poly, p[0], p[1], pts[m][0], pts[m][1]);
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < poly.length; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % poly.length], c = x0 * y1 - x1 * y0; a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c; }
    a /= 2; cx = a ? cx / (6 * a) : p[0]; cy = a ? cy / (6 * a) : p[1];
    return { k, poly, cx, cy, hx: RIESE_BB.x0 + cx * (RIESE_BB.x1 - RIESE_BB.x0), hy: RIESE_BB.y0 + cy * (RIESE_BB.y1 - RIESE_BB.y0), flaeche: Math.abs(a) };
  });
  _stueckeCache.set(key, aus); return aus;
}
// Ein Bruchstück zur Zeit tau (Sekunden nach dem Bruch): fliegt aus dem Körper, fällt mit Schwerkraft, dreht sich, schlägt auf (schrumpft, schlägt schwächer ein zweites Mal auf) und bleibt liegen.
// Rückgabe { k, x, y (Körperhöhen, Fußpunkt 0/0, y nach oben negativ), rot, skala, aufgeschlagen, tAuf (Zeit des ersten Aufschlags oder null), ruht }
export function stueckBei(stueck, tau, seed = 0) {
  const k = stueck.k, r1 = zufall(seed * 3 + k * 1.7), r2 = zufall(seed * 7 + k * 2.9 + 1);
  let x = stueck.hx, y = stueck.hy, dx = x, dy = y + 0.5, len = Math.hypot(dx, dy) || 1, sp = 0.1 + 0.3 * r1;
  let vx = dx / len * sp, vy = dy / len * sp * 0.5 - 0.12 * r2, w = (r2 - 0.5) * 5, rot = 0, sk = 1, treffer = 0, tAuf = null, t = 0;
  // Haufen: die Stücke sacken zur Mitte zusammen (Breite × HAUFEN_ZUSAMMEN), in der Mitte liegen sie übereinander (höher), am Rand flach, einzelne weichen nach vorn/hinten aus (Tiefe d)
  const xe = stueck.hx * HAUFEN_ZUSAMMEN, lift = HAUFEN_HOEHE * Math.pow(Math.max(0, 1 - Math.abs(xe) / 0.4), 1.3);
  const yg = -0.06 - 0.02 * (k % 3) - lift, T = Math.max(0, Math.min(tau, 5)), sack = weich(T / 1.3), tiefe = (zufall(seed * 11 + k * 3.7 + 5) - 0.5) * HAUFEN_TIEFE * (1.15 - Math.abs(xe));
  while (t < T - 1e-9) {
    const dt = Math.min(1 / 120, T - t); t += dt;
    if (treffer >= 2) break;
    vy += FALL_SCHWER * dt; x += vx * dt; y += vy * dt; rot += w * dt;
    if (y >= yg && vy > 0) { y = yg; treffer++; if (treffer === 1) { tAuf = t; vy = -vy * 0.3; vx *= 0.55; w *= 0.5; sk = 0.82; } else { vx = 0; vy = 0; w = 0; } }
  }
  return { k, x: x * (1 - sack) + (xe + (r1 - 0.5) * 0.1) * sack, y: treffer >= 2 ? yg : y, d: tiefe * sack, rot, skala: sk, aufgeschlagen: treffer >= 1, tAuf, ruht: treffer >= 2 };
}
const staubPuffs = (t0, n, ux, breite, peak, leben, seed, u) => {
  const aus = [];
  for (let j = 0; j < n; j++) {
    const a = u - t0 - zufall(seed + j * 1.3) * 0.12; if (a < 0 || a > leben) continue;
    const r = zufall(seed * 3 + j * 2.1), x = ux + (zufall(seed * 5 + j) - 0.5) * breite + (r - 0.5) * 0.35 * a, y = -0.02 - (0.05 + 0.1 * zufall(seed * 7 + j)) * a - 0.03 * zufall(seed + j);
    aus.push({ j, x, y, r: 0.05 + 0.05 * r + 0.1 * a, alpha: peak * Math.pow(1 - a / leben, 1.4) });
  }
  return aus;
};
export function fallZustand(u, dauer, seed = 0) {
  const { tBruch } = fallZeiten(dauer), z = bruchZustand(u, dauer, seed, FALL_NACHSPIEL_S), q = klammer(u / tBruch, 0, 1);
  z.ring = u < 0;
  z.knie = weich((q - 0.3) / 0.4);
  z.wank = u < 0 || u >= tBruch ? 0 : Math.sin(u * (5 + 9 * q)) * (0.02 + 0.07 * q) * (1 - weich((q - 0.85) / 0.15)) + RIESE_LEAN * z.knie;
  z.risse = klammer((u - tBruch * 0.1) / (tBruch * 0.8), 0, 1);
  z.glut = klammer(u / tBruch, 0, 1);
  z.augen = u < 0 ? 0.7 : klammer(0.7 + 0.3 * Math.sin(u * 37) * Math.sin(u * 11 + 1), 0.15, 1);
  // Keule (Mitte der Keule, Körperhöhen): fällt ab 0,55 aus der Faust, kippt in die Waagerechte, schlägt auf, bleibt neben dem Haufen liegen
  const tK = tBruch * 0.55, a = u - tK, G = FALL_SCHWER * 0.6, x0 = 0.84, y0 = -0.2, yk = -0.1, tAuf = Math.sqrt(2 * (yk - y0) / G), rot0 = 1.74, rotEnde = 1.5;
  z.keule = a < 0 ? { frei: false } : a < tAuf ? { frei: true, x: x0 + 0.22 * a, y: y0 + 0.5 * G * a * a, rot: rot0 + (rotEnde - rot0) * (a / tAuf), aufgeschlagen: false } : { frei: true, x: x0 + 0.22 * tAuf + 0.05 * Math.min(0.4, a - tAuf), y: yk, rot: rotEnde + 0.1 * Math.min(0.5, a - tAuf), aufgeschlagen: true };
  z.staub = [...staubPuffs(tK + tAuf, 9, x0 + 0.1, 0.4, 0.4, 2.4, seed + 11, u), ...(u >= tBruch ? staubPuffs(tBruch, 24, 0, 1.3, 0.55, 3.2, seed + 23, u) : [])];
  z.tKeuleAuf = tK + tAuf;
  z.truemmer = u >= tBruch;
  z.leer = false;   // ein Haufen Eistrümmer bleibt liegen
  z.stuecke = u >= tBruch ? bruchStuecke(seed).map((st) => stueckBei(st, u - tBruch, seed)) : [];
  if (u >= tBruch - 0.7 && u < tBruch) z.wackel = Math.max(z.wackel, 0.25 + 0.35 * klammer((u - (tBruch - 0.7)) / 0.7, 0, 1));
  if (u >= tBruch * 0.2 && u < tBruch - 0.7) z.wackel = Math.max(z.wackel, 0.12 + 0.1 * q);   // der ganze Fall grollt
  if (u >= tK + tAuf && u < tK + tAuf + 0.4) z.wackel = Math.max(z.wackel, 0.3 * (1 - (u - tK - tAuf) / 0.4));   // die Keule schlägt auf
  return z;
}
// Abspielrate (Zeitlupe): kurz um den Bruch des Riesen läuft die Szene mit 0,4 – in Szenenzeit 0,24 s, in echter Zeit etwa 0,6 s
export const ZEITLUPE_RATE = 0.4, ZEITLUPE_VOR = 0.1, ZEITLUPE_NACH = 0.14;
export function tempoBei(plan, t) {
  for (const s of plan.schritte) {
    if (s.art !== "gegner" || s.gegner.verhalten !== "faellt") continue;
    const tb = s.start + (Number(s.gegner.zoegern) || 0) + fallZeiten(Number(s.gegner.dauer) || 0).tBruch;
    if (t >= tb - ZEITLUPE_VOR && t < tb + ZEITLUPE_NACH) return ZEITLUPE_RATE;
  }
  return 1;
}
const bruchSchritte = (plan) => plan.schritte.filter((s) => s.art === "gegner" && (s.gegner.verhalten === "zerbricht" || s.gegner.verhalten === "faellt"));
const bruchBei = (s, t) => {
  const u = t - (s.start + (Number(s.gegner.zoegern) || 0)), d = Number(s.gegner.dauer) || 0;
  return s.gegner.verhalten === "faellt" ? fallZustand(u, d, s.nr * 10) : bruchZustand(u, d, s.nr * 10);
};
// Kamerawackeln beim Bruch/Fall und bei Beben (Kachel-Versatz, auf die Kamera addieren) und Blitz (0..1) für die Abspieler-Ebene
export function wackelBei(plan, t) {
  let w = 0;
  for (const s of bruchSchritte(plan)) w = Math.max(w, bruchBei(s, t).wackel);
  for (const s of plan.schritte) {   // Boden bebt: sanft ein, sanft aus
    if (s.art !== "beben" || t < s.start || t >= s.ende) continue;
    const st = s.beben.staerke != null ? klammer(Number(s.beben.staerke), 0, 1) : 0.5, alter = t - s.start, rest = s.ende - t;
    w = Math.max(w, st * 0.9 * klammer(Math.min(alter / 0.5, rest / 0.7), 0, 1));
  }
  return w > 0 ? { x: Math.sin(t * 53) * 0.16 * w, y: Math.cos(t * 47) * 0.11 * w } : { x: 0, y: 0 };
}
export function blitzBei(plan, t) {
  let b = 0;
  for (const s of bruchSchritte(plan)) b = Math.max(b, bruchBei(s, t).blitz);
  return b;
}

// Alle Figuren zur Zeit t: [{ id, art, x, y, pose: "gehen"|"stehen", blick: "links"|"rechts", alpha, kleid, flucht }]
// Reihenfolge der Schritte bestimmt die ids (stabil, damit Gehphase/Kleidung je Figur gleich bleiben).
export function figurenBei(plan, t, hilfen) {
  const aus = [];
  for (const s of plan.schritte) {
    if (s.art === "figuren") {
      const f = s.figuren, n = Math.max(1, f.anzahl | 0), von = ort(f.von, hilfen), nach = ort(f.nach, hilfen);
      if (!von || !nach) continue;
      const dauer = Math.max(0.001, Number(f.dauer) || 0), vers = versatzVon(f), streu = f.streuung != null ? Number(f.streuung) : 0.9;
      for (let i = 0; i < n; i++) {
        const t0 = s.start + i * vers;
        if (t < t0) continue;
        const tAus = t0 + dauer + (Number(f.zeigen) || 0.4);
        if (f.bleibt === false && t > tAus) continue;
        const p = klammer((t - t0) / dauer, 0, 1);
        // Der Jarl (art "jarl"), Hrafnkel, der Eisriese und das Händlerschiff laufen genau zum Ziel, die anderen verteilen sich in einem Ring darum
        const rund = EXAKT.includes(f.art) ? 0 : 1, w = (i + 1) * 2.399963, r = streu * Math.sqrt((i + 0.6) / n) * rund;
        const ziel = { x: nach.x + Math.cos(w) * r, y: nach.y + Math.sin(w) * r };
        const quelle = { x: von.x + (zufall(s.nr * 31 + i) - 0.5) * 0.8 * rund, y: von.y + (zufall(s.nr * 57 + i) - 0.5) * 0.8 * rund };
        const schiff = f.art === "haendlerschiff" || f.art === "rabenschiff", e = schiff ? 1 - (1 - p) * (1 - p) : p;   // das Schiff bremst vor dem Anlegen
        const x = lerp(quelle.x, ziel.x, e), y = lerp(quelle.y, ziel.y, e);
        let alpha = klammer((t - t0) / 0.3, 0, 1);
        if (f.bleibt === false && Number(f.ausblenden) > 0) alpha = Math.min(alpha, klammer((tAus - t) / Number(f.ausblenden), 0, 1));
        const auf = Number(f.auftauchen) > 0 ? klammer((t - t0) / Number(f.auftauchen), 0, 1) : null, br = Number(f.bruellen) > 0 ? (t - t0 - (Number(f.auftauchen) || 0)) / Number(f.bruellen) : -1;
        aus.push({ id: s.nr * 100 + i, art: f.art, x, y, pose: br >= 0 && br < 1 ? "angriff" : p > 0 && p < 1 ? "gehen" : "stehen", ...(br >= 0 && br < 1 ? { schlag: br } : {}), ...(auf !== null ? { auf } : {}), blick: blick(quelle, ziel, f.blick), alpha, kleid: (s.nr + i) % 8, flucht: false, schatten: !!f.schatten,
          ...(f.groesse > 0 ? { groesse: Number(f.groesse) } : f.art === "gegner_jarl" ? { groesse: HRAFNKEL_SZENE } : {}), ...(f.ausruestung > 0 ? { ausruestung: f.ausruestung | 0 } : {}), ...(schiff ? { kurs: Math.atan2(ziel.y - quelle.y, ziel.x - quelle.x), fahrt: p > 0 && p < 1 } : {}) });
      }
    } else if (s.art === "gegner") {
      const g = s.gegner, n = Math.max(1, g.anzahl | 0), mitte = ort({ gebiet: g.gebiet, versatz: g.versatz }, hilfen), faell = g.verhalten === "faellt", zerbr = g.verhalten === "zerbricht" || faell, zerfall = g.verhalten === "zerfaellt" || zerbr;
      const nach = zerfall ? mitte : ort(g.nach, hilfen);
      if (!mitte || !nach) continue;
      const zoeg = Math.max(0, Number(g.zoegern) || 0), dauer = Math.max(0.001, Number(g.dauer) || 0);
      for (let i = 0; i < n; i++) {
        const t0 = s.start + i * 0.12;   // alle stehen schon da; die Flucht beginnt gestaffelt nach dem Zögern
        const w = (i + 1) * 2.399963, r = g.art === "fjordbestie" && n === 1 ? 0 : (zerfall ? 0.9 : 1.4) * Math.sqrt((i + 0.5) / n), heim = { x: mitte.x + Math.cos(w) * r, y: mitte.y + Math.sin(w) * r };
        const lauf = (t - (t0 + zoeg)) / dauer;
        if (lauf >= 1 + 0.001 && !zerbr) continue;   // weg (das Frostherz, das Nest und der Riese lassen Trümmer liegen)
        if (zerbr) {   // Frostherz: groß, Herz pulsiert, Risse, Blitz, Splitter – danach leer. Eisriese (faellt): wankt, kniet, zerbirst
          const u = t - (t0 + zoeg), st = faell ? fallZustand(u, dauer, s.nr * 10 + i) : bruchZustand(u, dauer, s.nr * 10 + i), grp = Number(g.groesse) > 0 ? Number(g.groesse) : 1, am = Math.max(0, Math.min(1, (t - s.start) / 0.3));
          const mi = i === 0 ? { x: mitte.x, y: mitte.y } : heim, tbr = (faell ? fallZeiten(dauer) : bruchZeiten(dauer)).tBruch;
          if (st.sichtbar) aus.push({ id: s.nr * 100 + i, art: g.art, x: mi.x, y: mi.y, pose: "stehen", blick: "links", alpha: am, kleid: 0, flucht: false, groesse: grp, bruch: { puls: st.puls, pulsWinkel: st.pulsWinkel, risse: st.risse, glut: st.glut, blitz: st.blitz, seed: s.nr * 10 + i, ...(faell ? { knie: st.knie, wank: st.wank, augen: st.augen, ring: st.ring, keule: st.keule } : {}) } });
          for (const q of st.splitter) aus.push({ id: s.nr * 100000 + i * 100 + q.k, art: "splitter", x: mi.x + q.x, y: mi.y + q.y, z: q.z, groesse: grp, drehung: q.drehung, gr: q.gr, alpha: q.alpha, pose: "stehen", blick: "links", flucht: false });
          for (const q of st.glitzer) aus.push({ id: s.nr * 100000 + 50000 + i * 100 + q.k, art: "glitzer", x: mi.x + q.x, y: mi.y + q.y, z: q.z, groesse: grp, gr: q.gr, alpha: q.alpha, pose: "stehen", blick: "links", flucht: false });
          const hpx = (faell ? 22 : g.art === "frostnest" ? 16 : 14) * grp;   // Körperhöhe in Bildpunkten; 32 Bildpunkte = eine Kachel quer (x−y)
          const kachel = (xh) => (xh * hpx) / 32;
          if (faell) {   // Staub, Keule, Bruchstücke, Funken beim Aufschlag
            for (const p of st.staub) aus.push({ id: s.nr * 100000 + 70000 + i * 100 + p.j, art: "staub", x: mi.x + kachel(p.x), y: mi.y - kachel(p.x), z: -p.y * hpx / grp, groesse: grp, gr: p.r * hpx / grp, alpha: p.alpha, pose: "stehen", blick: "links", flucht: false });
            if (st.keule.frei) aus.push({ id: s.nr * 100 + 90 + i, art: "keule", x: mi.x + kachel(st.keule.x), y: mi.y - kachel(st.keule.x), z: -st.keule.y * hpx / grp, groesse: grp, drehung: st.keule.rot, alpha: am, pose: "stehen", blick: "links", flucht: false });
            for (const p of st.stuecke) {
              aus.push({ id: s.nr * 100000 + 20000 + i * 100 + p.k, art: "stueck", x: mi.x + kachel(p.x) + kachel(p.d), y: mi.y - kachel(p.x) + kachel(p.d), z: -p.y * hpx / grp, groesse: grp, drehung: p.rot, skala: p.skala, stueck: p.k, saat: s.nr * 10 + i, alpha: 1, pose: "stehen", blick: "links", flucht: false });
              if (p.tAuf != null) { const a = (u - tbr) - p.tAuf; if (a > 0 && a < 0.9) for (let m = 0; m < 2; m++) { const ang = zufall(p.k * 7 + m * 3) * 6.28, wei = (0.12 + 0.2 * zufall(p.k + m * 5)) * a; aus.push({ id: s.nr * 100000 + 30000 + i * 1000 + p.k * 4 + m, art: "splitter", x: mi.x + kachel(p.x + Math.cos(ang) * wei), y: mi.y - kachel(p.x + Math.cos(ang) * wei), z: Math.max(0, (0.25 * a - 0.5 * FALL_SCHWER * a * a * 0.4) * hpx / grp), groesse: grp, drehung: ang * 3, gr: 0.9, alpha: 1 - a / 0.9, pose: "stehen", blick: "links", flucht: false }); } }
            }
          } else if (st.truemmer || u >= tbr) {   // Frostherz / Frost-Nest: ein Haufen Eistrümmer bleibt liegen (die Splitter fliegen darüber)
            aus.push({ id: s.nr * 100 + 80 + i, art: "truemmer", x: mi.x, y: mi.y, groesse: grp, saat: s.nr * 10 + i, art2: g.art, alpha: Math.min(1, (u - tbr) / 0.4 + 0.2), pose: "stehen", blick: "links", flucht: false });
          }
          continue;
        }
        if (zerfall) {   // bleibt stehen, wankt immer stärker und blendet dabei aus (Frostherz bricht)
          const am = Math.max(0, Math.min(1, (t - s.start) / 0.3)), p = klammer(lauf, 0, 1);
          const wackel = Math.sin(t * 31 + i * 1.7) * (0.02 + 0.09 * Math.min(1, Math.max(0, lauf + 0.5) / 1.5));
          aus.push({ id: s.nr * 100 + i, art: g.art, x: heim.x + wackel, y: heim.y, pose: "stehen", blick: "links", alpha: Math.min(am, 1 - p * p), kleid: 0, flucht: false });
          continue;
        }
        const br = Number(g.bruellen) > 0 ? (t - (t0 + zoeg - ZUCK_S - Number(g.bruellen))) / Number(g.bruellen) : -1;
        const ziel = { x: nach.x + (zufall(s.nr * 13 + i) - 0.5) * 3, y: nach.y + (zufall(s.nr * 17 + i) - 0.5) * 3 };
        const schwer = g.art === "fjordbestie" && Number(g.groesse) > 0;   // das große Frostherz stapft gleichmäßig davon (kurz anlaufend), die anderen Hals über Kopf
        const p = klammer(lauf, 0, 1), e = schwer ? (p < 0.2 ? p * p / 0.4 : p - 0.1) / 0.9 : p * p;
        const am = Math.max(0, Math.min(1, (t - s.start) / 0.3));
        // Beim Zögern stehen sie ruhig. Erst ganz kurz vor dem Loslaufen EIN Zusammenzucken (sanft zurück und wieder her, gestaffelt je Figur); dabei drehen sie sich um
        const rest = t0 + zoeg - t, q = klammer(1 - rest / ZUCK_S, 0, 1), zuck = rest > 0 ? Math.sin(Math.PI * q) ** 2 * ZUCK_WEIT : 0;
        const weg = Math.hypot(ziel.x - heim.x, ziel.y - heim.y) || 1;
        aus.push({ id: s.nr * 100 + i, art: g.art, x: lerp(heim.x, ziel.x, e) - (ziel.x - heim.x) / weg * zuck, y: lerp(heim.y, ziel.y, e) - (ziel.y - heim.y) / weg * zuck, pose: lauf > 0 ? "gehen" : br >= 0 && br < 1 ? "angriff" : "stehen", ...(br >= 0 && br < 1 ? { schlag: br } : {}), ...(Number(g.groesse) > 0 ? { groesse: Number(g.groesse) } : {}), ...(Number(g.wunde) > 0 ? { wunde: Number(g.wunde) } : {}), blick: rest <= ZUCK_S / 2 ? blick(heim, ziel) : "links", alpha: Math.min(am, p > (schwer ? 0.88 : 0.7) ? klammer((1 - p) / (schwer ? 0.12 : 0.3), 0, 1) : 1), kleid: 0, flucht: lauf > 0, ...(g.art === "gegner_jarl" ? { groesse: HRAFNKEL_SZENE } : {}) });
      }
    }
  }
  // Stahlglanz: Lichtstreif + Funkel-Sterne an den genannten Figuren, der Jarl hebt die Waffe
  for (const st of plan.schritte) {
    if (st.art !== "glanz" || t < st.start || t >= st.ende || st.d <= 0) continue;
    const p = (t - st.start) / st.d, arten = st.glanz.arten || ["krieger", "jarl"];
    for (const f of aus) {
      if (!arten.includes(f.art)) continue;
      const versatz = (((f.id * 7) % 5) / 5) * 0.3, q = klammer((p - versatz) / 0.62, 0, 1);
      const sterne = [];
      for (let k = 0; k < 3; k++) {
        const ph = klammer((p - versatz - 0.12 * k) / 0.3, 0, 1), alpha = ph > 0 && ph < 1 ? Math.sin(Math.PI * ph) : 0;
        if (alpha > 0.02) sterne.push({ k, dx: [-1.6, 2.4, 0.4][k] + (zufall(f.id + k * 3) - 0.5), hoehe: [0.9, 0.55, 1.05][k], alpha, gr: 1 + 0.7 * zufall(f.id * 5 + k) });
      }
      f.glanz = { streif: q > 0 && q < 1 ? q : null, sterne, p };
      if (st.glanz.heben && f.art === "jarl" && p > 0.08 && p < 0.08 + 1.3 / st.d) f.pose = "angriff";
    }
  }
  return aus;
}

// Blickrichtung auf dem Bildschirm: in der Iso-Ansicht zeigt (x − y) nach rechts
function blick(von, nach, fest) {
  if (fest === "links" || fest === "rechts") return fest;
  return (nach.x - nach.y) - (von.x - von.y) >= 0 ? "rechts" : "links";
}

// Aktive Sprechblase zur Zeit t: { wer, text, text_en, stimme, alpha, anteil (0..1 wie weit der Text „getippt“ ist) } oder null
export function sprechblaseBei(plan, t) {
  for (const s of plan.schritte) {
    if (s.art !== "sprechblase" || t < s.start || t >= s.ende) continue;
    const b = s.sprechblase, alter = t - s.start, rest = s.ende - t;
    const tippen = Math.min(s.d * 0.5, ((b.text || "").length) * 0.028);
    return { wer: b.wer, text: b.text, text_en: b.text_en, runen: b.runen || null, ort: b.ort || null, stimme: b.stimme || null, nr: s.nr, alpha: klammer(Math.min(alter, rest) / (b.wer === "frost" ? FROST_BLENDE_S : BLASE_BLENDE_S), 0, 1), anteil: tippen > 0 ? klammer(alter / tippen, 0, 1) : 1 };
  }
  return null;
}

// Feste Bildschirmposition der Frost-Blase (Pixel, links/oben der Blase): waagerecht mittig (am Handy volle Breite minus 12 px Rand), senkrecht knapp
// unter dem oberen Letterbox-Balken (sat = iPad-App-Rand oben). Hängt von nichts anderem ab – nicht von Kamera, Figur oder Zeit.
export function festePosition(vw, bw, sat, balkenH) { return { x: Math.max(12, Math.round((vw - bw) / 2)), y: Math.round(sat + balkenH + 10) }; }

// kalt = true: nur die kalten Licht-Schritte, sonst nur die warmen
// Warmes Licht (Schritt "licht"): 0 = aus, bis staerke (Standard 0,8); blendet in den ersten 40 % ein, hält, blendet in den letzten 30 % aus
export function lichtBei(plan, t, kalt = false) {
  let m = 0;
  for (const s of plan.schritte) {
    if (s.art !== "licht" || !!s.licht.kalt !== kalt || t < s.start || t >= s.ende || s.d <= 0) continue;
    const p = (t - s.start) / s.d, st = klammer(s.licht.staerke != null ? Number(s.licht.staerke) : 0.8, 0, 1);
    m = Math.max(m, st * Math.min(weich(p / 0.4), weich((1 - p) / 0.3)));
  }
  return m;
}

// Nebel (Schritt "nebel"): { dichte 0..1 (jetzt), front 0..1 (wie weit der Nebel vom Rand hereingerollt ist; ohne rand immer 1), rand, richtung, t }.
// Mehrere Nebel-Schritte: der dichteste gewinnt. Die Dichte blendet in 30 % (höchstens 4 s) ein, hält, blendet in 25 % (höchstens 5 s) aus; wogen = sanftes Auf und Ab (nie unter 55 %).
export function nebelBei(plan, t) {
  let best = { dichte: 0, front: 1, rand: null, richtung: "ost", t };
  for (const s of plan.schritte) {
    if (s.art !== "nebel" || t < s.start || t >= s.ende || s.d <= 0) continue;
    const n = s.nebel, p = (t - s.start) / s.d, basis = klammer(n.dichte != null ? Number(n.dichte) : 0.6, 0, 1);
    const ein = Math.min(0.3, 4 / s.d), aus = Math.min(0.25, 5 / s.d), hub = Math.min(weich(p / ein), weich((1 - p) / aus)), wogen = Math.max(0, Number(n.wogen) || 0);
    const welle = wogen > 0 ? 0.775 + 0.225 * Math.cos(2 * Math.PI * wogen * p) : 1;
    const d = basis * hub * welle;
    if (d > best.dichte) best = { dichte: d, front: n.rand ? weich(p / 0.45) : 1, rand: n.rand || null, richtung: n.richtung || "ost", t: t - s.start };
  }
  return best;
}
// Drift der Nebelschichten (Anteile einer Texturbreite): feste Bahnen, kein Zufall. tempo 1 = gemächlich; reduziert (prefers-reduced-motion) = steht still.
export const NEBEL_SCHICHTEN = [{ tempo: 0.018, ys: 0.0, skala: 1.0 }, { tempo: 0.031, ys: 0.4, skala: 1.35 }, { tempo: 0.047, ys: 0.7, skala: 0.8 }];
export function nebelDrift(t, richtung = "ost", tempo = 1, reduziert = false) {
  const v = reduziert ? 0 : tempo, dir = { ost: [1, 0], west: [-1, 0], nord: [0, -1], sued: [0, 1] }[richtung] || [1, 0];
  return NEBEL_SCHICHTEN.map((l, i) => ({ x: dir[0] * t * l.tempo * v + 0.31 * i, y: dir[1] * t * l.tempo * v * 1.6 + l.ys + 0.07 * Math.sin(reduziert ? 0 : t * 0.15 * v + i * 2.1) }));
}

// Letterbox: 0 = Balken ganz weg, 1 = volle Höhe (fahren am Anfang ein und am Ende aus)
export function letterboxBei(plan, t) {
  if (t >= plan.dauer) return 0;
  return weich(Math.min(t, plan.dauer - t) / BLENDE_S);
}

export function istFertig(plan, t) { return t >= plan.dauer; }

// Prüfung des Drehbuchs: liefert eine Liste von Fehlertexten (leer = in Ordnung).
// gebietIds: Menge/Liste der Gebiets-IDs der Karte der Mission.
export function pruefeSzene(szene, gebietIds, name = "Szene") {
  const f = [], ids = new Set(gebietIds);
  if (!szene || !Array.isArray(szene.schritte) || !szene.schritte.length) return [name + ": keine Schritte"];
  const ortPruefen = (ref, was) => {
    if (!ref || typeof ref !== "object") return f.push(name + ": " + was + " fehlt");
    const n = ["gebiet", "punkt", "echt"].filter((k) => ref[k] !== undefined).length;
    if (n !== 1) return f.push(name + ": " + was + " braucht genau eines von gebiet / punkt / echt");
    if (ref.gebiet && !ids.has(ref.gebiet)) f.push(name + ": " + was + ": Gebiet " + ref.gebiet + " gibt es nicht");
    if (ref.punkt && !(Array.isArray(ref.punkt) && ref.punkt.length === 2 && ref.punkt.every((v) => typeof v === "number"))) f.push(name + ": " + was + ": punkt muss [x, y] sein");
    if (ref.echt && ref.echt !== "jarl" && ref.echt !== "bestie") f.push(name + ": " + was + ": echt kann nur \"jarl\" oder \"bestie\" sein");
  };
  const zahl = (v, was, min = 0) => { if (typeof v !== "number" || !(v >= min)) f.push(name + ": " + was + " muss eine Zahl >= " + min + " sein"); };
  const sprecher = new Set(), figurenArten = new Set();
  for (const [i, s] of szene.schritte.entries()) {
    const w = name + " Schritt " + (i + 1);
    const art = schrittArt(s);
    if (!art) { f.push(w + ": genau eine Art aus " + ARTEN.join(", ") + " nötig"); continue; }
    if (s.mit !== undefined && s.mit !== true) f.push(w + ": mit darf nur true sein");
    if (s.ab !== undefined) zahl(s.ab, w + ": ab");
    if (art === "warte") zahl(s.warte, w + ": warte");
    else if (art === "kamera") { const k = s.kamera; ortPruefen(k, w + " kamera"); zahl(k.dauer, w + ": kamera.dauer"); zahl(k.zoom, w + ": kamera.zoom", 0.1); if (k.halte !== undefined) zahl(k.halte, w + ": kamera.halte"); }
    else if (art === "figuren") {
      const g = s.figuren; ortPruefen(g.von, w + " von"); ortPruefen(g.nach, w + " nach"); zahl(g.dauer, w + ": figuren.dauer", 0.1); zahl(g.anzahl, w + ": figuren.anzahl", 1);
      if (!FIGUREN_ARTEN.includes(g.art)) f.push(w + ": figuren.art \"" + g.art + "\" unbekannt");
      else figurenArten.add(g.art);
      if (g.groesse !== undefined) zahl(g.groesse, w + ": figuren.groesse", 0.5);
      if (g.groesse > 4) f.push(w + ": figuren.groesse höchstens 4");
      if (g.ausblenden !== undefined) { zahl(g.ausblenden, w + ": figuren.ausblenden"); if (g.bleibt !== false) f.push(w + ": figuren.ausblenden nur mit bleibt: false"); }
      if (g.ausruestung !== undefined) {
        if (!(Number.isInteger(g.ausruestung) && g.ausruestung >= 0 && g.ausruestung <= 3)) f.push(w + ": figuren.ausruestung muss 0..3 sein");
        if (!MIT_AUSRUESTUNG.includes(g.art)) f.push(w + ": figuren.ausruestung nur für " + MIT_AUSRUESTUNG.join(", "));
      }
      if (g.art === "haendlerschiff" && g.anzahl > 3) f.push(w + ": höchstens drei Händlerschiffe");
      if (g.art === "rabenschiff" && g.anzahl > 2) f.push(w + ": höchstens zwei Rabenschiffe");
    } else if (art === "gegner") {
      const g = s.gegner;
      if (!VERHALTEN.includes(g.verhalten)) f.push(w + ": gegner.verhalten muss " + VERHALTEN.map((v) => "\"" + v + "\"").join(", ") + " sein");
      if (g.verhalten === "faellt" && g.art !== "eisriese") f.push(w + ": gegner.verhalten \"faellt\" gibt es nur für den eisriese");
      if (!g.gebiet || !ids.has(g.gebiet)) f.push(w + ": gegner.gebiet \"" + g.gebiet + "\" gibt es nicht");
      if (g.verhalten === "flieht") ortPruefen(g.nach, w + " nach");
      if (g.groesse !== undefined) zahl(g.groesse, w + ": gegner.groesse", 0.5);
      if (g.versatz !== undefined && !(Array.isArray(g.versatz) && g.versatz.length === 2 && g.versatz.every((v) => typeof v === "number"))) f.push(w + ": gegner.versatz muss [dx, dy] sein");
      zahl(g.dauer, w + ": gegner.dauer", 0.1); zahl(g.anzahl, w + ": gegner.anzahl", 1);
      if (g.zoegern !== undefined) zahl(g.zoegern, w + ": gegner.zoegern");
      if (!GEGNER_ARTEN.includes(g.art)) f.push(w + ": gegner.art \"" + g.art + "\" unbekannt");
      else figurenArten.add(g.art);
    } else if (art === "glanz") {
      zahl(s.glanz.dauer, w + ": glanz.dauer", 1);
      if (s.glanz.arten !== undefined && !(Array.isArray(s.glanz.arten) && s.glanz.arten.length && s.glanz.arten.every((a) => MIT_AUSRUESTUNG.includes(a)))) f.push(w + ": glanz.arten nur aus " + MIT_AUSRUESTUNG.join(", "));
    } else if (art === "nebel") {
      const nb = s.nebel; zahl(nb.dauer, w + ": nebel.dauer", 1);
      if (nb.dichte !== undefined) { zahl(nb.dichte, w + ": nebel.dichte"); if (nb.dichte > 1) f.push(w + ": nebel.dichte höchstens 1"); }
      if (nb.richtung !== undefined && !NEBEL_RICHTUNGEN.includes(nb.richtung)) f.push(w + ": nebel.richtung muss " + NEBEL_RICHTUNGEN.join("/") + " sein");
      if (nb.rand !== undefined && !NEBEL_RICHTUNGEN.includes(nb.rand)) f.push(w + ": nebel.rand muss " + NEBEL_RICHTUNGEN.join("/") + " sein");
      if (nb.wogen !== undefined) zahl(nb.wogen, w + ": nebel.wogen");
    } else if (art === "beben") {
      zahl(s.beben.dauer, w + ": beben.dauer", 0.5);
      if (s.beben.staerke !== undefined) { zahl(s.beben.staerke, w + ": beben.staerke"); if (s.beben.staerke > 1) f.push(w + ": beben.staerke höchstens 1"); }
    } else if (art === "licht") {
      zahl(s.licht.dauer, w + ": licht.dauer", 0.5);
      if (s.licht.staerke !== undefined) zahl(s.licht.staerke, w + ": licht.staerke");
      if (s.licht.staerke > 1) f.push(w + ": licht.staerke höchstens 1");
    } else if (art === "sprechblase") {
      const b = s.sprechblase;
      if (!SPRECHER.includes(b.wer)) f.push(w + ": sprechblase.wer \"" + b.wer + "\" unbekannt");
      else if (b.wer === "frost") {   // Stimme des Frosts: Runen + Übersetzung, schwebt über einem Ort, keine Figur
        if (typeof b.runen !== "string" || !RUNEN_ZEICHEN.test(b.runen)) f.push(w + ": frost braucht runen (nur Elder-Futhark-Zeichen)");
        if (b.ort !== undefined) ortPruefen(b.ort, w + " ort");
      } else sprecher.add(b.wer);
      if (!b.text || !b.text_en) f.push(w + ": sprechblase braucht text UND text_en");
      zahl(b.dauer, w + ": sprechblase.dauer", 1);
      if (b.stimme !== undefined && b.stimme !== null && typeof b.stimme !== "string") f.push(w + ": sprechblase.stimme muss Text oder null sein");
    }
  }
  for (const wer of sprecher) if (!figurenArten.has(SPRECHER_ART[wer])) f.push(name + ": " + wer + " spricht, kommt aber in keinem figuren-Schritt vor");
  return f;
}
