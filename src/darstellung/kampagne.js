// Kampagnen-Oberfläche (Etappe 5): Kampagnenkarte, Einsatzbesprechung, Abschluss (Sieg/Niederlage).
// Nur Darstellung – die Regeln stehen in ../logik/mission.js.

import { alleMissionen, missionOffen, freigeschaltetFuer, faehigkeitenFrei } from "../logik/mission.js";

function el(tag, attr = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "html") e.innerHTML = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}
export const sterneText = (n, max = 3) => "★".repeat(n) + "☆".repeat(Math.max(0, max - n));
// Sterne als Element: volle gold, fehlende grau (☆ ist in kleiner Schrift kaum von ★ zu unterscheiden)
export const sterneEl = (n, max = 3) => el("span", { class: "k-st", "aria-label": n + " von " + max + " Sternen" },
  el("span", { class: "voll" }, "★".repeat(n)), el("span", { class: "leer" }, "★".repeat(Math.max(0, max - n))));

// Wofür gibt es Ruhm? Chips aus mission.js ruhmQuellen(): „🚩 Gebiet erobert +15“, „🌳 Ahnenstein besitzen +1/min“
const RUHM_ICON = { erobert: "🚩", ueberfall: "❄️", gehalten: "🛡", besiegt: "⚔️", gebiet: "🌳" };
export function ruhmChips(liste, klasse = "k-chip") {
  return (liste || []).map((q) => el("span", { class: klasse }, (RUHM_ICON[q.art] || "⭐") + " " + q.text + " ", el("b", {}, "+" + q.n + (q.proMin ? "/min" : ""))));
}
// Sterne-Regel + Ruhm-Quellen (Kampagnenkarte und Einsatzbesprechung)
function sterneBlock(m, ruhm) {
  return el("div", { class: "k-sternblock" },
    el("div", { class: "k-sternstufen" },
      el("span", {}, sterneEl(1), " Mission geschafft"),
      el("span", {}, sterneEl(2), " ab ", el("b", {}, m.sterne_ruhm[0] + " Ruhm")),
      el("span", {}, sterneEl(3), " ab ", el("b", {}, m.sterne_ruhm[1] + " Ruhm"))),
    ruhm?.length ? el("div", { class: "k-ruhmtitel" }, "Ruhm bekommst du für:") : null,
    ruhm?.length ? el("div", { class: "k-chips" }, ruhmChips(ruhm)) : null);
}

// Freischaltungen als lesbare Liste: [{icon, name, stufe}] – nur was NEU dazukommt (gegenüber vorher)
export function neueFreischaltungen(D, vorher, nachher) {
  const out = [];
  for (const [typ, st] of Object.entries(nachher || {})) {
    const alt = vorher?.[typ] || 0;
    if (st <= alt || !D.gebaeude[typ]) continue;
    out.push({ icon: D.gebaeude[typ].icon, name: D.gebaeude[typ].name, stufe: st, neu: alt === 0 });
  }
  return out;
}
const freiChip = (f) => el("span", { class: "k-chip" + (f.neu ? " neu" : "") }, f.icon + " " + f.name + (f.neu ? "" : " · bis Stufe " + f.stufe));

function zieleListe(m) {
  return el("ul", { class: "k-ziele" }, m.ziele.map((z) => el("li", {}, "🎯 " + z.text)));
}

// Story: am Handy (CSS) nur der erste Absatz, Rest per „Weiterlesen“ aufklappbar; am Desktop immer ganz
function storyKurz(absaetze) {
  const box = el("div", { class: "k-story" + (absaetze.length > 1 ? " kurz" : "") }, absaetze.map((t) => el("p", {}, t)));
  if (absaetze.length > 1) box.append(el("button", { type: "button", class: "k-mehr", onclick: () => box.classList.remove("kurz") }, "Weiterlesen ▾"));
  return box;
}

// ---------- Kampagnenkarte ----------
// opts: { K, D, kamp, gespeichert(id) → bool, onStart(id, neuBeginnen), onFrei(), ruhmFuer(id) → Ruhm-Quellen,
//         konto: { name | null, anmelden(), abmelden() }, tonKnopf: Knopf-Element (🔊) }
export function zeigeKampagne(opts) {
  const { K, D, kamp } = opts;
  document.getElementById("kampagne")?.remove();
  const ms = alleMissionen(K);
  const h = K.heerfahrten[0];
  const naechste = ms.find((m) => missionOffen(K, kamp, m.id) && !kamp.missionen[m.id]) || ms[ms.length - 1];
  let gewaehlt = naechste.id;

  const freiF = new Set(faehigkeitenFrei(K, kamp));
  // Konto: angemeldet → Stand auf allen Geräten gleich; sonst nur auf diesem Gerät
  const ko = opts.konto;
  const kontoKnopf = ko ? (ko.name
    ? el("button", { type: "button", class: "k-konto an", title: "Dein Stand ist auf allen Geräten gleich. Tippen zum Abmelden.", onclick: () => { if (confirm("Auf diesem Gerät abmelden?")) ko.abmelden(); } }, "👤 " + ko.name + " ☁︎")
    : el("button", { type: "button", class: "k-konto", title: "Anmelden: auf jedem Gerät weiterspielen", onclick: () => ko.anmelden() }, "👤 Anmelden")) : null;
  const kopf = el("div", { class: "k-kopf" },
    el("img", { src: "icons/icon-192.png", alt: "", width: 56, height: 56 }),
    el("div", {}, el("h1", {}, "Skaldenfeld"), el("div", { class: "k-unter" }, h.untertitel)), kontoKnopf, opts.tonKnopf || null);
  const clan = el("div", { class: "k-clan" },
    el("span", { class: "k-ruhm", title: "Clan-Ruhm: wächst mit dem Ruhm deiner Missionen und schaltet Fähigkeiten des Jarls frei" }, "⭐ Clan-Ruhm " + Math.round(kamp.clanRuhm || 0)),
    ...(K.faehigkeiten || []).map((f) => el("span", { class: "k-faehig" + (freiF.has(f.id) ? " frei" : ""), title: f.text },
      f.icon + " " + f.name + (freiF.has(f.id) ? "" : " · ab " + f.ruhm + " Ruhm"))));

  const pfad = el("div", { class: "k-pfad" });
  const details = el("div", { class: "k-details" });
  function karteFuer(m) {
    const offen = missionOffen(K, kamp, m.id), erg = kamp.missionen[m.id], lauf = opts.gespeichert?.(m.id);
    const status = !offen ? "🔒 Gesperrt" : lauf ? "⏵ Weiterspielen" : erg ? "✓ Geschafft" : "▶ Neu";
    return el("button", { type: "button", class: "k-mission" + (offen ? "" : " zu") + (erg ? " fertig" : "") + (m.id === gewaehlt ? " an" : ""), "data-id": m.id,
      onclick: () => { if (!offen) return; gewaehlt = m.id; zeichne(); } },
      el("div", { class: "k-nr" }, String(m.nr)),
      el("div", { class: "k-mtitel" }, m.titel),
      el("div", { class: "k-sterne" }, offen ? sterneText(erg?.sterne || 0) : "🔒"),
      el("div", { class: "k-status" }, offen ? status : "Gesperrt"));
  }
  function zeichneDetails() {
    const m = ms.find((x) => x.id === gewaehlt), lauf = opts.gespeichert?.(m.id);
    const neu = m.nr > 1 ? neueFreischaltungen(D, vorherFrei(K, m), freigeschaltetFuer(K, m.id)) : [];
    details.replaceChildren(...[
      el("div", { class: "k-dkopf" }, el("span", { class: "k-nr gross" }, String(m.nr)), el("div", {}, el("h2", {}, m.titel), el("div", { class: "k-unter" }, h.name + " · Mission " + m.nr + " von " + ms.length))),
      storyKurz(m.story.vorher),
      el("h3", {}, "Ziele"), zieleListe(m),
      neu.length ? el("h3", {}, "Neu in dieser Mission") : null,
      neu.length ? el("div", { class: "k-chips" }, neu.map(freiChip)) : null,
      el("h3", {}, "Sterne", kamp.missionen[m.id] ? el("span", { class: "k-bisher" }, " – bisher ", sterneEl(kamp.missionen[m.id].sterne), " (" + kamp.missionen[m.id].ruhm + " Ruhm)") : null),
      sterneBlock(m, opts.ruhmFuer?.(m.id)),
      el("div", { class: "k-knoepfe" },
        el("button", { type: "button", class: "k-knopf", onclick: () => opts.onStart(m.id, false) }, lauf ? "⏵ Weiterspielen" : "▶ Mission starten"),
        lauf ? el("button", { type: "button", class: "k-knopf sek", onclick: () => opts.onStart(m.id, true) }, "↻ Neu beginnen") : null),
    ].filter(Boolean));   // leere Einträge weglassen (replaceChildren schriebe sonst „null“)
  }
  function zeichne() { pfad.replaceChildren(...ms.map(karteFuer)); zeichneDetails(); }
  zeichne();

  const fuss = el("div", { class: "k-fuss" },
    el("button", { type: "button", class: "k-link", onclick: () => opts.onFrei() }, "🗺 Freies Spiel (Espenhain-Tal, alles offen)"),
    el("span", { class: "k-version" }, opts.version ? "v" + opts.version : ""));
  const box = el("div", { id: "kampagne", class: "kampagne" },
    el("div", { class: "k-inhalt" }, kopf, clan, el("h2", { class: "k-heerfahrt" }, "⚔️ " + h.name), pfad, details, fuss));
  document.body.appendChild(box);
  return box;
}
// Freigeschaltet VOR einer Mission = was in der vorigen galt, plus deren Belohnung (Mission 1: nichts)
export function vorherFrei(K, m) {
  const ms = alleMissionen(K), i = ms.findIndex((x) => x.id === m.id);
  if (i <= 0) return {};
  const v = freigeschaltetFuer(K, ms[i - 1].id);
  for (const [t, st] of Object.entries(ms[i - 1].belohnung || {})) v[t] = Math.max(v[t] || 0, st);
  return v;
}

// ---------- Einsatzbesprechung (im Spiel, vor dem Start) ----------
export function zeigeEinsatz({ m, K, D, ruhm, onLos }) {
  document.getElementById("einsatz")?.remove();
  const neu = m.nr > 1 ? neueFreischaltungen(D, vorherFrei(K, m), freigeschaltetFuer(K, m.id)) : [];
  const box = el("div", { id: "einsatz", class: "k-overlay" },
    el("div", { class: "k-fenster" },
      el("div", { class: "k-dkopf" }, el("span", { class: "k-nr gross" }, String(m.nr)), el("div", {}, el("div", { class: "k-unter" }, "Einsatzbesprechung"), el("h2", {}, m.titel))),
      el("div", { class: "k-story" }, m.story.vorher.map((t) => el("p", {}, t))),
      el("h3", {}, "Ziele"), zieleListe(m),
      neu.length ? el("h3", {}, "Neu freigeschaltet") : null,
      neu.length ? el("div", { class: "k-chips" }, neu.map(freiChip)) : null,
      el("h3", {}, "Sterne"), sterneBlock(m, ruhm),
      el("div", { class: "k-hinweis" }, "⚠ Fällt dein Langhaus-Gebiet, ist die Mission verloren."),
      el("button", { type: "button", class: "k-knopf breit", onclick: () => { box.remove(); onLos?.(); } }, "⚔️ Los geht's")));
  document.body.appendChild(box);
  return box;
}

// ---------- Abschluss ----------
// ende: { art: "sieg" | "niederlage", sterne?, ruhm?, grund? }; neuFrei: Liste aus neueFreischaltungen
export function zeigeAbschluss({ m, ende, ruhmLog, neuFrei, clanRuhmVorher, clanRuhm, neueFaehig, onKampagne, onNochmal }) {
  document.getElementById("abschluss")?.remove();
  const sieg = ende.art === "sieg";
  const inhalt = sieg
    ? [el("div", { class: "k-gross-sterne" }, sterneText(ende.sterne)),
       el("div", { class: "k-ruhmzeile" }, "⭐ " + ende.ruhm + " Ruhm" + (clanRuhm > clanRuhmVorher ? " · Clan-Ruhm " + clanRuhmVorher + " → " + clanRuhm : "")),
       ruhmLog?.length ? el("div", { class: "k-ruhmlog" }, ruhmLog.slice(-6).map((r) => el("span", {}, r.grund + " +" + Math.round(r.n)))) : null,
       neueFaehig?.length ? el("div", { class: "k-chips" }, neueFaehig.map((f) => el("span", { class: "k-chip neu" }, f.icon + " Neue Fähigkeit: " + f.name))) : null,
       neuFrei?.length ? el("h3", {}, "Freigeschaltet") : null,
       neuFrei?.length ? el("div", { class: "k-chips" }, neuFrei.map(freiChip)) : null,
       el("div", { class: "k-story" }, m.story.nachher.map((t) => el("p", {}, t)))]
    : [el("p", { class: "k-grund" }, ende.grund || "Die Mission ist verloren."), el("p", { class: "k-unter" }, "Versuch es noch einmal – halte dein Langhaus-Gebiet um jeden Preis.")];
  const box = el("div", { id: "abschluss", class: "k-overlay" + (sieg ? " sieg" : " niederlage") },
    el("div", { class: "k-fenster" },
      el("div", { class: "k-dkopf" }, el("span", { class: "k-nr gross" }, sieg ? "✓" : "✗"), el("div", {}, el("div", { class: "k-unter" }, "Mission " + m.nr), el("h2", {}, sieg ? "Sieg! " + m.titel : "Niederlage"))),
      ...inhalt,
      el("div", { class: "k-knoepfe" },
        el("button", { type: "button", class: "k-knopf", onclick: onKampagne }, "🗺 Zur Kampagne"),
        el("button", { type: "button", class: "k-knopf sek", onclick: onNochmal }, sieg ? "↻ Nochmal (mehr Sterne)" : "↻ Neu versuchen"))));
  document.body.appendChild(box);
  return box;
}
