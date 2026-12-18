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
// anker (optional): { knopf } | { ort } – das Element unter dem Zeiger, wenn er über einem Fenster/Knopf statt über der Karte steht
export function zeigerDaten(art, p, vw, vh, kachel, anker) {
  if (!p || !endlich(p.x) || !endlich(p.y) || !(vw > 0) || !(vh > 0)) return null;
  const e = { art, fx: r3(p.x / vw), fy: r3(p.y / vh) };
  if (kachel && endlich(kachel.x) && endlich(kachel.y)) { e.kx = r3(kachel.x); e.ky = r3(kachel.y); }
  if (anker && typeof anker.knopf === "string" && anker.knopf) e.knopf = anker.knopf.slice(0, 80);
  else if (anker && typeof anker.ort === "string" && /^#[\w-]{1,60}$/.test(anker.ort)) e.ort = anker.ort;
  return e;
}
// Element unter dem Zeiger → stabile Angabe, die auf jedem Gerät dasselbe Element findet: data-bot-Wert im Info-Fenster (#info),
// sonst die id des nächsten Elements mit id (nie die Karte selbst). el braucht nur .closest(selektor) → Element | null.
export function elementAnker(el) {
  if (!el || typeof el.closest !== "function") return null;
  const k = el.closest("#info [data-bot]");
  if (k && k.getAttribute) { const w = k.getAttribute("data-bot"); if (w) return { knopf: w }; }
  const i = el.closest("[id]");
  const id = i && i.getAttribute ? i.getAttribute("id") : "";
  if (id && id !== "karte" && /^[\w-]{1,60}$/.test(id)) return { ort: "#" + id };
  return null;
}
// CSS-Selektor, mit dem der Zuschauer das Element des Ankers in seinem eigenen Layout findet (null = kein Anker)
export function ankerSelektor(e) {
  if (!e) return null;
  if (typeof e.knopf === "string" && e.knopf) return '#info [data-bot="' + e.knopf.replace(/["\\]/g, "") + '"]';
  if (typeof e.ort === "string" && /^#[\w-]{1,60}$/.test(e.ort)) return e.ort;
  return null;
}
// ---------- Auswahl (geöffnetes Info-Fenster) ----------
// ansicht.auswahl des Leiters → Ereignis (typ null = Fenster zu); der Zuschauer öffnet damit dasselbe Fenster
export function auswahlDaten(a) {
  if (a && (a.typ === "gebiet" || a.typ === "bauplatz") && typeof a.id === "string" && a.id) {
    const e = { art: "auswahl", typ: a.typ, id: a.id };
    if (a.typ === "bauplatz" && endlich(a.nr)) e.platz = a.nr;   // „platz“ statt „nr“: nr ist die laufende Nummer des Ereignisses beim Server
    return e;
  }
  return { art: "auswahl", typ: null };
}
// Ereignis → Auswahl für ansicht.waehle(…) (null = schließen); prüft gegen die Karte, damit nichts Ungültiges aufgeht
export function auswahlAusEreignis(e, karte) {
  if (!e || !e.typ) return null;
  const g = karte && karte.gebiete && karte.gebiete.find((q) => q.id === e.id);
  if (!g) return null;
  if (e.typ === "gebiet") return { typ: "gebiet", id: g.id };
  if (e.typ === "bauplatz" && endlich(e.platz) && g.bauplaetze && g.bauplaetze[e.platz]) return { typ: "bauplatz", id: g.id, nr: e.platz };
  return null;
}
// … und auf dem Gerät des Zuschauers wieder zu einem Bildschirmpunkt (clientX/Y). pixelVonKachel(x,y) → Punkt relativ zur Karte
// ankerMitte(e) (optional) → Mitte des Elements aus e.knopf/e.ort im Layout des Zuschauers, oder null
export function zeigerZiel(e, vw, vh, kartenRect, pixelVonKachel, ankerMitte) {
  if (!e) return null;
  if ((e.knopf || e.ort) && typeof ankerMitte === "function") { const m = ankerMitte(e); if (m && endlich(m.x) && endlich(m.y)) return { x: m.x, y: m.y }; }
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
