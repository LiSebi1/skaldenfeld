// Endgegner-Anzeige (Wunsch Sebastian 24.12.2026): Lebensbalken oben mittig, Auftritt-Schriftzug, „Besiegt“.
// Markup und Aussehen: heerfahrt.html (#endgegner, #eg-auftritt). Regeln, wer wann gezeigt wird: ../logik/endgegner.js.
// Nur lesend: kein Eingriff in die Spielregeln, nichts wird gespeichert (ob der Auftritt lief, steht nur im Arbeitsspeicher).
// Leistung: höchstens 5 Prüfungen je Sekunde, das DOM wird nur bei Änderung angefasst.

import { t, tx } from "../sprache.js";
import { neuerZustand, schritt, MARKEN, BESIEGT_S } from "../logik/endgegner.js";

const TAKT_MS = 200;        // höchstens 5 Prüfungen je Sekunde
const AUFTRITT_MS = 2200;   // Schriftzug höchstens ~2 s
const WUT_HINWEIS_MS = 1600;   // „gerät in Wut!“: kurzer Hinweis unter dem Balken, kein Fenster, nicht anklickbar

export function endgegnerEinrichten({ E, karte, ansicht }) {
  const box = document.getElementById("endgegner"), auftritt = document.getElementById("eg-auftritt"), wutHinweis = document.getElementById("eg-wut");
  if (!box || !auftritt) return { schritt() {}, zuruecksetzen() {} };
  const q = (s) => box.querySelector(s);
  const name = q(".eg-name"), unter = q(".eg-unter"), balken = q(".eg-balken"), fuell = q(".eg-fuell"), spur = q(".eg-spur"), zahl = q(".eg-zahl");
  balken.append(...MARKEN.map((m) => { const s = document.createElement("span"); s.className = "eg-marke"; s.style.left = m * 100 + "%"; return s; }));
  const marken = [...balken.querySelectorAll(".eg-marke")];

  let st = neuerZustand(), letzt = -1e9, sig = "", top = -1, hoeheAlt = 0, linksAlt = "", ausTimer = 0, auftrittTimer = 0, wutTimer = 0;
  const xKarte = (u) => karte.gebietVon[Math.floor(u.y) * karte.breite + Math.floor(u.x)];

  function verstecken() {
    box.classList.remove("an", "kritisch", "besiegt", "wut");
    sig = "";
  }
  // Platz: unter Kopfzeile und Vorräten (am Handy mehrere Zeilen). Das aufgeklappte Ziele-Fenster links bleibt frei: ist daneben
  // genug Platz (PC/Tablet), rückt der Balken nach rechts davon weg, sonst (Handy) darunter. Nur bei Änderung wird geschrieben.
  function platzieren() {
    const sichtbar = (e) => e && !e.hidden && e.offsetParent !== null;
    let y = 0;
    for (const e of [document.querySelector(".kopfzeile > .titel"), document.getElementById("res")]) if (sichtbar(e)) y = Math.max(y, e.getBoundingClientRect().bottom);
    y += 8;
    const hoehe = box.firstElementChild.offsetHeight || 90, vw = window.innerWidth, z = document.getElementById("ziele");
    let links = "";
    if (sichtbar(z)) {
      const r = z.getBoundingClientRect();
      if (r.bottom > y - 2 && r.top < y + hoehe) {
        if (r.right < vw * 0.5 && vw - r.right - 24 >= 420) links = Math.round(r.right + 12) + "px";
        else if (r.bottom + 8 + hoehe < window.innerHeight * 0.75) y = r.bottom + 8;   // sonst (Handy quer) bliebe der Balken unter dem Bildrand: dann liegt er über dem Ziele-Fenster (nicht anklickbar)
      }
    }
    y = Math.round(y);
    if (y !== top || links !== linksAlt || hoehe !== hoeheAlt) {
      top = y; linksAlt = links; hoeheAlt = hoehe;
      box.style.setProperty("--eg-top", y + "px");
      for (const e of [box, auftritt, wutHinweis]) { if (links) e.style.setProperty("--eg-links", links); else e.style.removeProperty("--eg-links"); }
      auftritt.style.setProperty("--eg-top", y + hoehe + 14 + "px");
      if (wutHinweis) wutHinweis.style.setProperty("--eg-top", y + hoehe + 8 + "px");
    }
  }
  function zeigeAuftritt(def) {
    clearTimeout(auftrittTimer);
    auftritt.textContent = tx(def, "name");
    auftritt.classList.toggle("klein", !!def.klein);
    auftritt.classList.remove("laeuft"); void auftritt.offsetWidth;   // Animation neu starten
    auftritt.classList.add("laeuft");
    auftrittTimer = setTimeout(() => auftritt.classList.remove("laeuft"), AUFTRITT_MS);
  }
  // Beginn der Wut: kurzer Hinweis (rund 1,5 s), danach weg; ohne Element oder bei „weniger Bewegung“ nur ohne Wackeln (macht das CSS)
  function zeigeWutHinweis(def) {
    if (!wutHinweis) return;
    clearTimeout(wutTimer);
    wutHinweis.textContent = "🔥 " + tx(def, "name") + t(" gerät in Wut!", " flies into a fury!");
    wutHinweis.classList.remove("laeuft"); void wutHinweis.offsetWidth;
    wutHinweis.classList.add("laeuft");
    wutTimer = setTimeout(() => wutHinweis.classList.remove("laeuft"), WUT_HINWEIS_MS);
  }
  function zeichne(r) {
    if (r.phase === "aus") { clearTimeout(ausTimer); verstecken(); return; }
    const besiegt = r.phase === "besiegt";
    const s = [r.typ, r.phase, r.lp, r.stufe, r.wut].join("|");
    if (r.auftritt) zeigeAuftritt(r.def);
    if (r.wutEintritt && !besiegt) zeigeWutHinweis(r.def);
    if (s !== sig) {
      const neuAn = !box.classList.contains("an");
      sig = s;
      if (name.dataset.typ !== r.typ) {
        name.dataset.typ = r.typ; name.textContent = tx(r.def, "name"); unter.dataset.typ = r.typ;
        box.style.setProperty("--eg-farbe", r.def.farbe);
        box.classList.toggle("klein", !!r.def.klein);   // kleiner Boss (mitten im Akt): schmaler Balken, silberner Rahmen
        balken.setAttribute("aria-label", tx(r.def, "name"));
      }
      unter.textContent = besiegt ? (r.geflohen ? t("Vertrieben", "Driven off") : t("Besiegt", "Defeated")) : r.wut ? t("🔥 Wut: +" + r.wutInfo.angriff + " % Angriff, schlägt " + r.wutInfo.takt + " % schneller", "🔥 Fury: +" + r.wutInfo.angriff + " % attack, strikes " + r.wutInfo.takt + " % faster") : tx(r.def, "unter");
      marken.forEach((m, i) => { const l = ((r.marken[i] ?? MARKEN[i]) * 100).toFixed(2) + "%"; if (m.style.left !== l) m.style.left = l; });
      zahl.textContent = r.lp + " / " + r.max;
      fuell.style.width = (r.anteil * 100).toFixed(1) + "%";
      spur.style.width = (r.anteil * 100).toFixed(1) + "%";
      // Bildschirmleser: nur grob (5-%-Schritte), kein aria-live – wird nicht ständig vorgelesen
      const grob = Math.round(r.anteil * 20) * 5;
      if (balken.getAttribute("aria-valuenow") !== String(grob)) { balken.setAttribute("aria-valuenow", String(grob)); balken.setAttribute("aria-valuetext", grob + " %"); }
      marken.forEach((m, i) => m.classList.toggle("vorbei", r.stufe > i));
      box.classList.toggle("kritisch", r.kritisch && !besiegt);
      box.classList.toggle("besiegt", besiegt);
      box.classList.toggle("wut", !!r.wut && !besiegt);
      if (neuAn) { platzieren(); box.classList.add("an"); }
    }
    platzieren();
    if (besiegt) {   // „Besiegt“ blendet sich selbst aus (auch wenn danach keine Schritte mehr kommen, z. B. Pause bei Missionsende)
      clearTimeout(ausTimer);
      ausTimer = setTimeout(() => { box.classList.remove("an"); }, BESIEGT_S * 1000);
    }
  }

  return {
    // z = Spielstand, ende = Mission ist zu Ende
    schritt(z, ende) {
      const jetzt = performance.now() / 1000;
      if (jetzt * 1000 - letzt < TAKT_MS) return;
      letzt = jetzt * 1000;
      const a = z.armee;
      if (!a) return;
      const film = document.body.classList.contains("filmszene-an") || !!document.getElementById("einsatz");
      const r = schritt(st, {
        einheiten: a.einheiten, defs: E.einheiten, meine: a.einheiten.filter((u) => u.seite === "spieler" && u.lp > 0 && u.typ !== "turm" && u.typ !== "turm2" && u.rolle !== "landwehr"),
        jetzt, armeeZeit: a.zeit, karte: karte.id, sichtbar: (u) => ansicht._einheitSichtbar(u), gebiet: xKarte, aus: film, ende: !!ende,
      });
      zeichne(r);
    },
    zuruecksetzen() { st = neuerZustand(); sig = ""; clearTimeout(ausTimer); clearTimeout(auftrittTimer); clearTimeout(wutTimer); verstecken(); auftritt.classList.remove("laeuft"); if (wutHinweis) wutHinweis.classList.remove("laeuft"); },
  };
}
