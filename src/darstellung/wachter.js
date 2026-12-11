// Laufzeit-Wächter: erkennt Bugs sofort, während man spielt.
//  - fängt unbehandelte JS-Fehler und Promise-Fehler ab
//  - prüft im Takt die Spielzustand-Invarianten (reiner Kern in ../logik/wachter.js)
//  - meldet jeden Fund an den Dev-Server (/fehler -> logs/laufzeitfehler.log) und
//    zeigt (nur für Test-Konten) ein kleines Käfer-Abzeichen mit dem letzten Problem.
// Auto-Ausbessern übernimmt der Entwickler anhand des Logs — die Erkennung ist sofort.

import { pruefeZustand } from "../logik/wachter.js";

// Fehler aus injizierten Browser-/Erweiterungs-Skripten (Brave/Firefox-iOS, Safari-Extensions,
// cross-origin "Script error.") sind nicht unser Code -> nicht als Spiel-Bug melden.
export function istFremdFehler(s) {
  return /__firefox__|playlist(longpressed)?|webkit-masked-url|(safari|chrome|moz)-?(web-?)?extension|-extension:\/\/|^script error/i.test(String(s || ""));
}

const RING = 50;
const puffer = [];
const gesehen = new Set();   // Entprellung: gleicher Fehler nicht dauernd neu melden
let badge = null, istTest = false;

function schluessel(art, text) {
  // Zahlen/Positionen normalisieren, damit z. B. "Leben: 41" und "Leben: 42" als ein Bug zählen
  return art + ":" + String(text).replace(/-?\d+(\.\d+)?/g, "#").slice(0, 160);
}

function melde(art, daten) {
  const text = daten.text || "(ohne Text)";
  const key = schluessel(art, text);
  if (gesehen.has(key)) return;         // schon gemeldet
  gesehen.add(key);

  const eintrag = { art, ...daten, zeit: new Date().toISOString(), url: location.pathname + location.search };
  puffer.push(eintrag);
  if (puffer.length > RING) puffer.shift();
  try { localStorage.setItem("skaldenfeld-fehlerlog", JSON.stringify(puffer)); } catch { /* voll/gesperrt */ }

  // An den Dev-Server schicken (best effort, blockiert das Spiel nie).
  try {
    fetch("/fehler", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(eintrag),
      keepalive: true,
    }).catch(() => {});
  } catch { /* fetch fehlt */ }

  zeigeBadge();
}

function zeigeBadge() {
  if (!istTest || typeof document === "undefined") return;
  if (!badge) {
    badge = document.createElement("button");
    badge.id = "bugbadge";
    badge.style.cssText =
      "position:fixed;left:10px;bottom:10px;z-index:400;max-width:min(70vw,360px);padding:7px 10px;" +
      "border-radius:9px;border:1px solid #6a2a1e;background:rgba(30,12,10,.92);color:#ffb4a4;" +
      "font-family:'Nunito',sans-serif;font-size:11px;font-weight:800;text-align:left;cursor:pointer;" +
      "box-shadow:0 4px 14px rgba(0,0,0,.5);white-space:pre-wrap;line-height:1.35";
    badge.title = "Antippen: Fehlerprotokoll in die Konsole ausgeben";
    badge.addEventListener("click", () => {
      console.table(puffer.map((e) => ({ zeit: e.zeit, art: e.art, text: e.text })));
      console.log("Skaldenfeld-Fehlerlog:", puffer);
    });
    document.body.appendChild(badge);
  }
  const letzter = puffer[puffer.length - 1];
  badge.textContent = `🐞 ${puffer.length} Bug${puffer.length === 1 ? "" : "s"} · ${letzter ? letzter.text : ""}`;
}

// schnappschuss(): liefert den aktuellen Zustand für die Invarianten-Prüfung (oder null).
export function starteWachter({ schnappschuss, test = false, taktMs = 2000 } = {}) {
  istTest = !!test;

  if (typeof window !== "undefined") {
    window.addEventListener("error", (ev) => {
      const text = ev.message || String(ev.error || "Fehler");
      if (istFremdFehler(text) || istFremdFehler(ev.filename)) return;
      melde("js-fehler", {
        text, quelle: ev.filename, zeile: ev.lineno, spalte: ev.colno,
        stack: ev.error && ev.error.stack,
      });
    });
    window.addEventListener("unhandledrejection", (ev) => {
      const r = ev.reason;
      const text = (r && (r.message || r)) ? String(r.message || r) : "Promise abgelehnt";
      if (istFremdFehler(text) || istFremdFehler(r && r.stack)) return;
      melde("promise", { text, stack: r && r.stack });
    });
  }

  if (typeof schnappschuss === "function") {
    const uhr = setInterval(() => {
      let z;
      try { z = schnappschuss(); } catch (e) { melde("schnappschuss", { text: String((e && e.message) || e) }); return; }
      if (!z) return;
      for (const p of pruefeZustand(z)) melde("zustand", { text: p });
    }, taktMs);
    if (uhr && typeof uhr.unref === "function") uhr.unref();
  }
}
