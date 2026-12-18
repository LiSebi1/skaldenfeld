// Mitschauen (Zuschau-Bot, Etappe 2): reine Hilfsfunktionen, die Leiter (zuschaubot.js) und Zuschauer (zuschauer.js) gemeinsam brauchen.
// Läuft auch in Node und ist getestet (tests/mitschauen.test.js). Die Server-Seite steht in server/lauf.js.

export const CODE_MUSTER = /^[ABCDEFGHJKLMNPQRSTUVWXYZ2-9]{6}$/;   // gleiches Alphabet wie der Server: ohne 0 O 1 I

// ?zuschauen=CODE → { code } | { ungueltig: true } | null (Parameter fehlt)
export function zuschauParam(search) {
  let v;
  try { v = new URLSearchParams(String(search || "")).get("zuschauen"); } catch (_) { return null; }
  if (v == null) return null;
  const c = v.trim().toUpperCase();
  return CODE_MUSTER.test(c) ? { code: c } : { ungueltig: true };
}
// Der Link, den Zuschauer öffnen (QR-Code, Teilen)
export const zuschauLink = (origin, code) => String(origin || "").replace(/\/+$/, "") + "/?zuschauen=" + code;

const r3 = (n) => Math.round(n * 1000) / 1000;
const endlich = (n) => typeof n === "number" && Number.isFinite(n);

// ---------- Kamera ----------
// Kamera des Leiters als Gerät-unabhängige Angabe: Mittelpunkt in Weltkoordinaten + Zoom RELATIV zur Übersicht (fit) –
// der absolute Zoom hängt von der Fenstergröße ab (iPhone ≠ PC)
export function kameraDaten(k) {
  if (!k || !endlich(k.x) || !endlich(k.y) || !endlich(k.zoom)) return null;
  const fit = endlich(k.fit) && k.fit > 0 ? k.fit : k.zoom;
  return { x: r3(k.x), y: r3(k.y), zoom: r3(k.zoom), rel: r3(k.zoom / fit) };
}
export function kameraGeaendert(a, b) {
  if (!a || !b) return a !== b;
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 0.6 || Math.abs((a.rel || 0) - (b.rel || 0)) > 0.008;
}
// Zielkamera für das Gerät des Zuschauers: Mittelpunkt übernehmen, Zoom = relativ × eigene Übersicht, in die eigenen Grenzen
export function kameraFuer(k, d, begrenze, vw, vh, rahmen) {
  if (!k || !d || !endlich(d.x) || !endlich(d.y)) return k;
  const rel = endlich(d.rel) && d.rel > 0 ? d.rel : endlich(d.zoom) && k.fit ? d.zoom / k.fit : 1;
  let zoom = rel * (k.fit || k.zoom);
  if (endlich(k.min)) zoom = Math.max(k.min, zoom);
  if (endlich(k.max)) zoom = Math.min(k.max, zoom);
  const z = { ...k, x: d.x, y: d.y, zoom };
  return typeof begrenze === "function" ? begrenze(z, vw, vh, rahmen) : z;
}

// ---------- Zeiger ----------
// Zeiger des Leiters → Ereignis für die Zuschauer: Anteil am Fenster (fx, fy) und – liegt er über der Karte – die Kachel darunter (kx, ky)
export function zeigerDaten(art, p, vw, vh, kachel) {
  if (!p || !endlich(p.x) || !endlich(p.y) || !(vw > 0) || !(vh > 0)) return null;
  const e = { art, fx: r3(p.x / vw), fy: r3(p.y / vh) };
  if (kachel && endlich(kachel.x) && endlich(kachel.y)) { e.kx = r3(kachel.x); e.ky = r3(kachel.y); }
  return e;
}
// … und auf dem Gerät des Zuschauers wieder zu einem Bildschirmpunkt (clientX/Y). pixelVonKachel(x,y) → Punkt relativ zur Karte
export function zeigerZiel(e, vw, vh, kartenRect, pixelVonKachel) {
  if (!e) return null;
  if (endlich(e.kx) && endlich(e.ky) && typeof pixelVonKachel === "function" && kartenRect) {
    const q = pixelVonKachel(e.kx, e.ky);
    if (q && endlich(q.x) && endlich(q.y)) return { x: kartenRect.left + q.x, y: kartenRect.top + q.y };
  }
  if (!endlich(e.fx) || !endlich(e.fy)) return null;
  return { x: e.fx * vw, y: e.fy * vh };
}

// ---------- Ereignis-Puffer des Leiters ----------
// Ereignisse sammeln und gebündelt schicken (höchstens ein Paket alle 200 ms = 5 pro Sekunde). Zeiger, Kamera, Tempo, Absicht und
// Bot-Zustand gelten nur in ihrer neuesten Fassung (ein noch nicht gesendeter wird ersetzt), Klicks bleiben alle in Reihenfolge.
export function ereignisPuffer(max = 40) {
  let liste = [];
  return {
    schiebe(e) {
      if (!e || typeof e.art !== "string") return;
      if (e.art === "zeiger" || e.art === "kamera") { const i = liste.findIndex((x) => x.art === e.art); if (i >= 0) { liste[i] = e; return; } }
      if (e.art === "tempo" || e.art === "absicht" || e.art === "bot") liste = liste.filter((x) => x.art !== e.art);   // nur der neueste Wert zählt
      liste.push(e);
      if (liste.length > max * 3) liste.splice(0, liste.length - max * 3);
    },
    nimm() { const a = liste.slice(0, max); liste = liste.slice(max); return a; },
    zurueck(a) { liste = a.concat(liste).slice(0, max * 3); },   // Senden schlug fehl: wieder vorn einreihen
    laenge: () => liste.length,
  };
}

// ---------- Prüfwert ----------
// Wie weit weicht das eigene Spiel des Zuschauers vom Schnappschuss des Leiters ab? (vor dem Übernehmen gemessen)
// Spielzeit in Sekunden (eigene − Leiter), Zahl der eigenen Einheiten und Gebäude
export function standDiagnose(W, A, eigen, leiter) {
  const zahlE = (z) => { try { return A.spielerEinheiten(z).length; } catch (_) { return 0; } };
  const zahlG = (z) => { try { return W.alleGebaeude(z).length; } catch (_) { return 0; } };
  return { dSpielzeit: Math.round(((eigen?.zeit || 0) - (leiter?.zeit || 0)) * 10) / 10, dEinheiten: zahlE(eigen) - zahlE(leiter), dGebaeude: zahlG(eigen) - zahlG(leiter) };
}

// ---------- Texte ----------
// Schmales Band oben beim Zuschauer: „👀 Du schaust zu · Lauf ABC123 · Bot spielt (normal)“
export function bandText({ code, bot, tempo, ende, fehler } = {}) {
  const wer = bot && bot.an ? "Bot spielt" + (bot.stil ? " (" + bot.stil + ")" : "") : bot ? "Mensch spielt" : "";
  const teile = ["👀 Du schaust zu", "Lauf " + code];
  if (ende) teile.push("beendet: " + (ende.grund || "Ende"));
  else {
    if (wer) teile.push(wer);
    if (tempo === 0) teile.push("Pause");
    if (fehler) teile.push(fehler);
  }
  return teile.join(" · ");
}
