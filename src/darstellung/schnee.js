// Schneefall in der Julzeit (Weihnachtsschmuck Teil 1): leise fallende, halbtransparente Flocken auf EINEM Overlay-Canvas.
// Liegt über der Szene, nicht anklickbar. Höchstens ~20 Bilder/s, ruht bei prefers-reduced-motion (nur ein Standbild) und im Hintergrund-Tab.
// Läuft nur, wenn julAktiv() wahr ist (Julzeit nach Datum oder erzwungen, abschaltbar im Einstellungsfenster der Startseite).
import { JUL_SCHALTER, julAn } from "../logik/weihnachten.js";
import { flockenAnzahl, neueFlocke, flockeWeiter } from "../logik/schneefall.js";

// gespeicherte Wahl lesen (privater Modus: Zugriff kann scheitern -> null = automatisch nach Datum)
export function julWert() { try { return localStorage.getItem(JUL_SCHALTER); } catch (_) { return null; } }
export function julSetzen(wert) {   // wert: "0" aus, "1" an, null = automatisch
  try { if (wert == null) localStorage.removeItem(JUL_SCHALTER); else localStorage.setItem(JUL_SCHALTER, wert); } catch (_) { /* dann gilt die Wahl nur bis zum Neuladen nicht */ }
  zwischen.zeit = 0; schneeNeuPruefen();
}

// Für Mützen, Baum, Laternen: ist der Weihnachtsschmuck gerade an? Höchstens 1x pro Sekunde neu ermittelt (schnell genug fürs Zeichnen).
const zwischen = { zeit: 0, wert: false };
export function julAktiv() {
  const jetzt = Date.now();
  if (jetzt - zwischen.zeit >= 1000 || jetzt < zwischen.zeit) { zwischen.zeit = jetzt; zwischen.wert = julAn(new Date(jetzt), julWert()); }
  return zwischen.wert;
}

let cv = null, cx = null, flocken = [], letzte = 0, vor = 0, schleife = 0, laeuft = false, ruhig = false, gezeichnet = false;
const ruhigGewaehlt = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

function groesse() {
  const w = Math.max(2, window.innerWidth), h = Math.max(2, window.innerHeight);
  if (cv.width === w && cv.height === h) return;
  cv.width = w; cv.height = h; gezeichnet = false;
  const n = flockenAnzahl(w, h);
  if (flocken.length > n) flocken.length = n;
  let s = 20241223; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;   // feste Saat: immer dasselbe Bild beim Start
  while (flocken.length < n) flocken.push(neueFlocke(r));
}
function malen(zeit) {
  const w = cv.width, h = cv.height;
  cx.clearRect(0, 0, w, h);
  cx.fillStyle = "#fff";
  for (const f of flocken) {
    cx.globalAlpha = f.deckkraft; cx.beginPath(); cx.arc(f.x * w, f.y * h, f.radius, 0, 6.2832); cx.fill();
  }
  cx.globalAlpha = 1;
}
function bild(jetzt) {
  schleife = requestAnimationFrame(bild);
  if (document.hidden || jetzt - letzte < 48) return;
  if (!julAktiv()) { stoppen(); return; }
  const dt = Math.min(0.2, (jetzt - (vor || jetzt)) / 1000); letzte = jetzt; vor = jetzt;
  groesse();
  if (ruhig) { if (!gezeichnet) { malen(jetzt / 1000); gezeichnet = true; } return; }   // Bewegung reduziert: Flocken stehen still
  for (const f of flocken) flockeWeiter(f, dt, cv.width, cv.height, jetzt / 1000);
  malen(jetzt / 1000);
}
function stoppen() {
  cancelAnimationFrame(schleife); schleife = 0; laeuft = false; vor = 0;
  if (cv) { cv.remove(); cv = null; cx = null; }
  gezeichnet = false;
}
function starten() {
  if (laeuft) return;
  laeuft = true; ruhig = ruhigGewaehlt();
  cv = document.createElement("canvas"); cv.id = "schnee-jul"; cv.setAttribute("aria-hidden", "true");
  cv.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;display:block";   // Ebene per CSS in heerfahrt.html: Mission direkt über der Karte (unter allen Bedienelementen), Startseite/Kampagne über der Szene; nicht anklickbar
  cx = cv.getContext("2d"); document.body.appendChild(cv);
  groesse(); malen(0);
  schleife = requestAnimationFrame(bild);
}
// Schalter wurde geändert (oder erstmals aufgerufen): Schnee je nach julAktiv() ein- oder ausblenden
// Anmeldebildschirm: Schnee IN das Anmelde-Overlay legen (über dem Hintergrund, unter dem Anmeldefenster)
export function schneeAnmeldung() {
  if (typeof document === "undefined") return;
  schneeEinrichten();
  const a = document.getElementById("anmeldung");
  if (cv && a) a.prepend(cv);
}
export function schneeNeuPruefen() { if (typeof document === "undefined") return; if (julAktiv()) starten(); else if (laeuft) stoppen(); }
// Einmal beim Start der Seite aufrufen; ein einziges Canvas für Startseite, Kampagnenkarte und Mission
export function schneeEinrichten() {
  if (typeof document === "undefined") return;
  schneeNeuPruefen();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { vor = 0; schneeNeuPruefen(); } });
}
