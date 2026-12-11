// Einstieg der Heerfahrt-Vorschau (Etappe 1): Daten laden, Karte erzeugen, Ansicht + Info-Fenster bauen.

import { erzeugeKarte, startZustand, grenztAnEigenes, bauplaetzeFrei } from "../logik/gebietskarte.js";
import { GebietskarteAnsicht } from "./gebietskarte.js";

function fehler(text) {
  if (window.__heerfahrtFehler) window.__heerfahrtFehler(text);
  else document.body.dataset.status = "fehler: " + text;
}

async function lade(url) {
  const r = await fetch(url, { cache: "no-cache" });
  if (!r.ok) throw new Error(url + " konnte nicht geladen werden (" + r.status + ")");
  return r.json();
}

// Kleiner DOM-Helfer: el("div", {class:"x"}, "Text", kind …) – Texte immer als Text, nie als HTML.
function el(tag, attr, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr || {})) {
    if (k === "class") e.className = v; else if (k === "onclick") e.onclick = v; else e.setAttribute(k, v);
  }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

const GEGNER_NAMEN = { frostkriecher: "Frostkriecher", hoehlenwicht: "Höhlenwicht", fjordbestie: "Fjordbestie", jarl: "Jarl" };
const gegnerName = (id) => GEGNER_NAMEN[id] || (id.charAt(0).toUpperCase() + id.slice(1));
function gegnerListe(liste) {
  const z = new Map();
  for (const id of liste || []) z.set(id, (z.get(id) || 0) + 1);
  return [...z].map(([id, n]) => (n > 1 ? n + "× " : "") + gegnerName(id)).join(", ");
}
const zahl = (n) => Number(n).toLocaleString("de-DE");

async function start() {
  const [def, themen] = await Promise.all([
    lade("src/daten/karten/espenhain_tal.json"),
    lade("src/daten/gebietsthemen.json"),
  ]);
  const karte = erzeugeKarte(def, themen);
  let zustand = startZustand(karte);
  const info = document.getElementById("info");
  document.getElementById("missionsname").textContent = karte.name;

  const res = (id) => themen.ressourcen?.[id] || { name: id, icon: "▫️" };
  const besitzText = (g) => {
    const b = zustand.besitz[g.id];
    if (b === "spieler") return ["Dein Gebiet", "spieler"];
    if (b === "gegner") return ["Feindlich – " + ((g.bonus?.text || "").match(/Jarl \S+/)?.[0] || "Jarl"), "gegner"];
    if (b === "gesperrt") return ["Versiegelt", "gesperrt"];
    return ["Neutral", "neutral"];
  };
  const abschnitt = (titel, ...inhalt) => el("div", { class: "abs" }, el("div", { class: "t" }, titel), ...inhalt);
  const kopf = (icon, titel, unter) => el("div", { class: "kopf" },
    el("div", { class: "ic" }, icon),
    el("div", { class: "tx" }, el("h2", {}, titel), el("div", { class: "thema" }, unter)),
    el("button", { class: "zu", type: "button", "aria-label": "Schließen", onclick: () => ansicht.waehle(null) }, "✕"));

  function gebietInhalt(g) {
    const sicht = ansicht.sicht[g.index];
    if (sicht === "nebel") {
      return [kopf("❓", "Unbekanntes Gebiet", "Unerkundet"),
        el("div", { class: "inhalt" }, el("div", { class: "hinweis" }, "Unerkundet – erobere ein angrenzendes Gebiet, um es zu erkunden."))];
    }
    const [bt, bk] = besitzText(g);
    const frei = bauplaetzeFrei(zustand, g.id), gesamt = g.bauplaetze.length;
    const teile = [];
    teile.push(abschnitt("Besitz", el("span", { class: "badge " + bk }, bt),
      grenztAnEigenes(karte, zustand, g.id) ? el("div", { class: "nachbar" }, "➜ grenzt an dein Gebiet") : null));
    const rs = Object.entries(g.ressourcen);
    teile.push(abschnitt("Ressourcen", rs.length
      ? rs.map(([id, n]) => el("div", { class: "zeile" }, el("span", {}, res(id).icon + " " + res(id).name), el("b", {}, zahl(n))))
      : el("span", { class: "dim" }, "keine")));
    teile.push(abschnitt("Bauplätze", el("div", { class: "zeile" }, el("span", {}, "frei / gesamt"), el("b", {}, frei + " / " + gesamt))));
    if (g.bonus?.text) teile.push(abschnitt("Bonus", el("span", {}, g.bonus.text)));
    const e = g.eroberung;
    if (e) {
      let t;
      if (e.art === "besetzen") t = "Besetzen – Kosten: " + Object.entries(e.kosten || {}).map(([id, n]) => res(id).icon + " " + zahl(n) + " " + res(id).name).join(", ");
      else if (e.art === "waechter") t = "Wächter besiegen: " + gegnerListe(e.gegner);
      else if (e.art === "angriff") t = "Angriff auf die Festung: " + gegnerListe(e.gegner);
      else if (e.art === "story") t = "Durch die Geschichte freizuschalten";
      else t = String(e.art);
      teile.push(abschnitt("Eroberung", el("span", {}, t)));
    }
    teile.push(el("button", { class: "knopf", type: "button", onclick: () => ansicht.hinzoomen(g.id) }, "🔍 Hinzoomen"));
    return [kopf(g.themaDef.icon, g.name, g.themaDef.name), el("div", { class: "inhalt" }, teile)];
  }

  function platzInhalt(g, p) {
    const bebaut = zustand.bebaut[g.id]?.[p.nr];
    return [kopf("🧱", "Bauplatz Nr. " + (p.nr + 1), "in " + g.name),
      el("div", { class: "inhalt" },
        abschnitt("Zustand", el("span", { class: "badge " + (bebaut ? "" : "spieler") }, bebaut ? "belegt" : "frei")),
        el("div", { class: "hinweis" }, "Bauen folgt in Etappe 2."),
        el("button", { class: "knopf", type: "button", onclick: () => ansicht.waehle({ typ: "gebiet", id: g.id }) }, "Zum Gebiet " + g.name))];
  }

  function zeigeInfo(a) {
    document.body.classList.toggle("info-offen", !!a);
    if (!a) { info.classList.remove("offen"); return; }
    info.replaceChildren(...(a.typ === "bauplatz" ? platzInhalt(a.gebiet, a.platz) : gebietInhalt(a.gebiet)));
    info.classList.add("offen");
  }

  const ansicht = new GebietskarteAnsicht(document.getElementById("karte"), karte, zustand, themen, { onAuswahl: zeigeInfo });
  document.getElementById("b-rein").onclick = () => ansicht.zoomRein();
  document.getElementById("b-raus").onclick = () => ansicht.zoomRaus();
  document.getElementById("b-uebersicht").onclick = () => ansicht.uebersicht();
  window.heerfahrt = { karte, ansicht, setzeZustand: (z) => { zustand = z; ansicht.setzeZustand(z); } };   // für Tests/Konsole

  // Test-/Teilen-Hilfe: heerfahrt.html#wahl=espenwald[,nah] wählt ein Gebiet (und zoomt hin)
  const m = /wahl=([a-z_]+)(,nah)?/.exec(location.hash);
  if (m && karte.gebiete.some((g) => g.id === m[1])) {
    ansicht.waehle({ typ: "gebiet", id: m[1] });
    if (m[2]) ansicht.hinzoomen(m[1]);
  }

  document.body.dataset.gebiete = String(karte.gebiete.length);
  document.body.dataset.status = "bereit";
}

start().catch((e) => fehler(e?.message || String(e)));
