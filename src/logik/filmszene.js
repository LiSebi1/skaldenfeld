// Filmszene im Spiel (Akt 1: Mission 1 bis 5): reine Logik – Zeitplan, Kamerafahrt, Figurenwege, Sprechblasen.
// Kein Zugriff auf Browser oder Canvas: alles hier ist mit Node testbar (tests/filmszene.test.js).
// Das Drehbuch steht in src/daten/filmszenen.json, der Abspieler in src/darstellung/filmszene.js.
//
// Drehbuch einer Szene: { "schritte": [ Schritt, … ] }. Ein Schritt hat genau EINE der Arten
//   { "kamera":      { gebiet | punkt | echt, zoom, dauer, halte? } }              Kamerafahrt (dauer 0 = sofort dort)
//   { "figuren":     { art, anzahl, von, nach, dauer, versatz?, streuung?, bleibt?, zeigen?, schatten?, blick? } }   (bleibt:false = verschwindet nach dauer + zeigen s; schatten = abgedunkelt)   Figuren laufen von A nach B
//   { "sprechblase": { wer, text, text_en, dauer, stimme? } }                       Sprechblase über einer Figur (wer: "jarl" | "hrafnkel")
//   { "sprechblase": { wer: "frost", runen, altnordisch?, ort, text, text_en, dauer, stimme? } }   Stimme des Frosts: Runen mit Übersetzung, schwebt über ort (keine Figur nötig)
//   { "gegner":      { verhalten: "flieht", gebiet, nach, art, anzahl, dauer, zoegern? } }   Gegner fliehen
//   { "gegner":      { verhalten: "zerfaellt", gebiet, art, anzahl, dauer, zoegern? } }      Gegner (z. B. das Frostherz) wanken und zerfallen am Ort (kein "nach")
//   { "gegner":      { verhalten: "zerbricht", gebiet, art, anzahl, dauer, zoegern?, groesse? } }   riesige Eisfigur (Frostherz): Herz pulsiert schneller, Risse, Blitz, Eissplitter, leer (kein "nach")
//   { "licht":       { dauer, staerke? } }                                         warmes Licht legt sich über das Bild (blendet ein, hält, blendet aus; staerke 0..1)
//   { "warte": Sekunden }                                                           Pause
// und optional (auf der Ebene des Schritts): "ab" (absolute Startzeit in s) oder "mit": true (gleichzeitig mit dem Schritt davor).
// Ohne beides beginnt der Schritt, wenn ALLE Schritte davor zu Ende sind.
// Orte (von / nach / kamera): { "gebiet": "id" } (Mitte des Gebiets) | { "punkt": [x, y] } (Kachel-Koordinate, Mitte der
// Kachel = .5) | { "echt": "jarl" } (wo der Jarl im Spiel wirklich steht); optional "versatz": [dx, dy].
// Stimme: "stimme" in der Sprechblase ist für später (Aufnahme des Erzählers, werkzeuge/stimme/erzaehler.py); der Abspieler
// spielt heute noch nichts davon.

export const ARTEN = ["kamera", "figuren", "sprechblase", "gegner", "licht", "warte"];
export const GEGNER_ARTEN = ["frostkriecher", "hoehlenwicht", "fjordbestie", "gegner_krieger", "gegner_jarl"];   // wer in einem gegner-Schritt fliehen/zerfallen darf
export const VERHALTEN = ["flieht", "zerfaellt", "zerbricht"];
export const BRUCH_NACHSPIEL_S = 2.2;       // so lange fliegen Splitter/Glitzer nach dem Blitz (am Ende des Schritts ist der Platz leer)
export const FIGUREN_ARTEN = ["jarl", "siedler", "krieger", "frostkriecher", "hoehlenwicht", "fjordbestie", "gegner_krieger", "gegner_jarl"];
export const SPRECHER = ["jarl", "hrafnkel", "frost"];          // wer eine Sprechblase haben darf (die Figur muss in der Szene vorkommen)
// welche Szenenfigur (art) zu welchem Sprecher gehört: Hrafnkel = die Figur gegner_jarl (steht per figuren-Schritt da oder flieht per gegner-Schritt)
export const SPRECHER_ART = { jarl: "jarl", hrafnkel: "gegner_jarl", frost: null };   // frost = Stimme ohne Figur
export const RUNEN_ZEICHEN = /^[\u16A0-\u16F8\u16EB\u16EC\s]+$/;   // Elder Futhark (+ Trenner ᛫)
export const BLENDE_S = 0.9;                // Letterbox-Balken fahren in so vielen Sekunden ein/aus
export const BLASE_BLENDE_S = 0.25;         // Sprechblase blendet so lange ein/aus

export const klammer = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, p) => a + (b - a) * p;
// weiches Anfahren und Abbremsen (Kamera)
export const weich = (p) => { p = klammer(p, 0, 1); return p * p * (3 - 2 * p); };

// kleiner, fester Zufall (gleiche Szene = gleiche Streuung auf jedem Gerät)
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
export function bruchZeiten(dauer) { const nach = Math.min(BRUCH_NACHSPIEL_S, dauer * 0.45); return { tBruch: Math.max(0.5, dauer - nach), nach }; }
export function bruchZustand(u, dauer, seed = 0) {
  const { tBruch, nach } = bruchZeiten(dauer), T = tBruch * 0.8, ue = Math.max(0, Math.min(u, tBruch));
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
function bruchSchritte(plan) { return plan.schritte.filter((s) => s.art === "gegner" && s.gegner.verhalten === "zerbricht"); }
// Kamerawackeln beim Bruch (Kachel-Versatz, auf die Kamera addieren) und Blitz (0..1) für die Abspieler-Ebene
export function wackelBei(plan, t) {
  let w = 0;
  for (const s of bruchSchritte(plan)) w = Math.max(w, bruchZustand(t - (s.start + (Number(s.gegner.zoegern) || 0)), Number(s.gegner.dauer) || 0, s.nr * 10).wackel);
  return w > 0 ? { x: Math.sin(t * 53) * 0.16 * w, y: Math.cos(t * 47) * 0.11 * w } : { x: 0, y: 0 };
}
export function blitzBei(plan, t) {
  let b = 0;
  for (const s of bruchSchritte(plan)) b = Math.max(b, bruchZustand(t - (s.start + (Number(s.gegner.zoegern) || 0)), Number(s.gegner.dauer) || 0, s.nr * 10).blitz);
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
        if (f.bleibt === false && t > t0 + dauer + (Number(f.zeigen) || 0.4)) continue;
        const p = klammer((t - t0) / dauer, 0, 1);
        // Der Jarl (art "jarl") läuft genau zum Ziel, die anderen verteilen sich in einem Ring darum
        const rund = f.art === "jarl" || f.art === "gegner_jarl" ? 0 : 1, w = (i + 1) * 2.399963, r = streu * Math.sqrt((i + 0.6) / n) * rund;
        const ziel = { x: nach.x + Math.cos(w) * r, y: nach.y + Math.sin(w) * r };
        const quelle = { x: von.x + (zufall(s.nr * 31 + i) - 0.5) * 0.8 * rund, y: von.y + (zufall(s.nr * 57 + i) - 0.5) * 0.8 * rund };
        const x = lerp(quelle.x, ziel.x, p), y = lerp(quelle.y, ziel.y, p);
        aus.push({ id: s.nr * 100 + i, art: f.art, x, y, pose: p > 0 && p < 1 ? "gehen" : "stehen", blick: blick(quelle, ziel, f.blick), alpha: klammer((t - t0) / 0.3, 0, 1), kleid: (s.nr + i) % 8, flucht: false, schatten: !!f.schatten });
      }
    } else if (s.art === "gegner") {
      const g = s.gegner, n = Math.max(1, g.anzahl | 0), mitte = ort({ gebiet: g.gebiet }, hilfen), zerbr = g.verhalten === "zerbricht", zerfall = g.verhalten === "zerfaellt" || zerbr;
      const nach = zerfall ? mitte : ort(g.nach, hilfen);
      if (!mitte || !nach) continue;
      const zoeg = Math.max(0, Number(g.zoegern) || 0), dauer = Math.max(0.001, Number(g.dauer) || 0);
      for (let i = 0; i < n; i++) {
        const t0 = s.start + i * 0.12;   // alle stehen schon da; die Flucht beginnt gestaffelt nach dem Zögern
        const w = (i + 1) * 2.399963, r = (zerfall ? 0.9 : 1.4) * Math.sqrt((i + 0.5) / n), heim = { x: mitte.x + Math.cos(w) * r, y: mitte.y + Math.sin(w) * r };
        const lauf = (t - (t0 + zoeg)) / dauer;
        if (lauf >= 1 + 0.001) continue;   // weg
        if (zerbr) {   // Frostherz: groß, Herz pulsiert, Risse, Blitz, Splitter – danach leer
          const u = t - (t0 + zoeg), st = bruchZustand(u, dauer, s.nr * 10 + i), grp = Number(g.groesse) > 0 ? Number(g.groesse) : 1, am = Math.max(0, Math.min(1, (t - s.start) / 0.3));
          const mi = i === 0 ? { x: mitte.x, y: mitte.y } : heim;
          if (st.sichtbar) aus.push({ id: s.nr * 100 + i, art: g.art, x: mi.x, y: mi.y, pose: "stehen", blick: "links", alpha: am, kleid: 0, flucht: false, groesse: grp, bruch: { puls: st.puls, pulsWinkel: st.pulsWinkel, risse: st.risse, glut: st.glut, blitz: st.blitz, seed: s.nr * 10 + i } });
          for (const q of st.splitter) aus.push({ id: s.nr * 100000 + i * 100 + q.k, art: "splitter", x: mi.x + q.x, y: mi.y + q.y, z: q.z, groesse: grp, drehung: q.drehung, gr: q.gr, alpha: q.alpha, pose: "stehen", blick: "links", flucht: false });
          for (const q of st.glitzer) aus.push({ id: s.nr * 100000 + 50000 + i * 100 + q.k, art: "glitzer", x: mi.x + q.x, y: mi.y + q.y, z: q.z, groesse: grp, gr: q.gr, alpha: q.alpha, pose: "stehen", blick: "links", flucht: false });
          continue;
        }
        if (zerfall) {   // bleibt stehen, wankt immer stärker und blendet dabei aus (Frostherz bricht)
          const am = Math.max(0, Math.min(1, (t - s.start) / 0.3)), p = klammer(lauf, 0, 1);
          const wackel = Math.sin(t * 31 + i * 1.7) * (0.02 + 0.09 * Math.min(1, Math.max(0, lauf + 0.5) / 1.5));
          aus.push({ id: s.nr * 100 + i, art: g.art, x: heim.x + wackel, y: heim.y, pose: "stehen", blick: "links", alpha: Math.min(am, 1 - p * p), kleid: 0, flucht: false });
          continue;
        }
        const ziel = { x: nach.x + (zufall(s.nr * 13 + i) - 0.5) * 3, y: nach.y + (zufall(s.nr * 17 + i) - 0.5) * 3 };
        const p = klammer(lauf, 0, 1), e = p * p;   // beschleunigt: erst wankend, dann Hals über Kopf
        const am = Math.max(0, Math.min(1, (t - s.start) / 0.3));
        const wackel = lauf < 0 ? Math.sin(t * 22 + i * 1.7) * 0.03 : 0;
        aus.push({ id: s.nr * 100 + i, art: g.art, x: lerp(heim.x, ziel.x, e) + wackel, y: lerp(heim.y, ziel.y, e), pose: lauf > 0 ? "gehen" : "stehen", blick: lauf > 0 ? blick(heim, ziel) : "links", alpha: Math.min(am, p > 0.7 ? klammer((1 - p) / 0.3, 0, 1) : 1), kleid: 0, flucht: lauf > 0 });
      }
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
    return { wer: b.wer, text: b.text, text_en: b.text_en, runen: b.runen || null, ort: b.ort || null, stimme: b.stimme || null, nr: s.nr, alpha: klammer(Math.min(alter, rest) / BLASE_BLENDE_S, 0, 1), anteil: tippen > 0 ? klammer(alter / tippen, 0, 1) : 1 };
  }
  return null;
}

// Warmes Licht (Schritt "licht"): 0 = aus, bis staerke (Standard 0,8); blendet in den ersten 40 % ein, hält, blendet in den letzten 30 % aus
export function lichtBei(plan, t) {
  let m = 0;
  for (const s of plan.schritte) {
    if (s.art !== "licht" || t < s.start || t >= s.ende || s.d <= 0) continue;
    const p = (t - s.start) / s.d, st = klammer(s.licht.staerke != null ? Number(s.licht.staerke) : 0.8, 0, 1);
    m = Math.max(m, st * Math.min(weich(p / 0.4), weich((1 - p) / 0.3)));
  }
  return m;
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
    if (ref.echt && ref.echt !== "jarl") f.push(name + ": " + was + ": echt kann nur \"jarl\" sein");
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
    } else if (art === "gegner") {
      const g = s.gegner;
      if (!VERHALTEN.includes(g.verhalten)) f.push(w + ": gegner.verhalten muss \"flieht\" oder \"zerfaellt\" sein");
      if (!g.gebiet || !ids.has(g.gebiet)) f.push(w + ": gegner.gebiet \"" + g.gebiet + "\" gibt es nicht");
      if (g.verhalten === "flieht") ortPruefen(g.nach, w + " nach");
      if (g.groesse !== undefined) zahl(g.groesse, w + ": gegner.groesse", 0.5);
      zahl(g.dauer, w + ": gegner.dauer", 0.1); zahl(g.anzahl, w + ": gegner.anzahl", 1);
      if (g.zoegern !== undefined) zahl(g.zoegern, w + ": gegner.zoegern");
      if (!GEGNER_ARTEN.includes(g.art)) f.push(w + ": gegner.art \"" + g.art + "\" unbekannt");
      else figurenArten.add(g.art);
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
