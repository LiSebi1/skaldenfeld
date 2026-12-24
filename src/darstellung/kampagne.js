// Kampagnen-Oberfläche (Etappe 5): Kampagnenkarte, Einsatzbesprechung, Abschluss (Sieg/Niederlage).
// Nur Darstellung – die Regeln stehen in ../logik/mission.js.

import { alleMissionen, missionOffen, freigeschaltetFuer, faehigkeitenFrei, weltStand } from "../logik/mission.js";
import { zeigeNeuigkeiten } from "./neuigkeiten.js";
import { sprachUmschalter, RECHT } from "./konto.js";
import { zeigeLandWahl } from "./rangliste.js";
import { t, tx, istEnglisch } from "../sprache.js";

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
export const sterneEl = (n, max = 3) => el("span", { class: "k-st", "aria-label": t(n + " von " + max + " Sternen", n + " of " + max + " stars") },
  el("span", { class: "voll" }, "★".repeat(n)), el("span", { class: "leer" }, "★".repeat(Math.max(0, max - n))));

// Wofür gibt es Ruhm? Chips aus mission.js ruhmQuellen(): „🚩 Gebiet erobert +15“, „🌳 Ahnenstein besitzen +1/min“
const RUHM_ICON = { erobert: "🚩", ueberfall: "❄️", gehalten: "🛡", besiegt: "⚔️", gebiet: "🌳" };
// Englisch: die festen Texte aus mission.js ruhmQuellen() (Name davor bleibt, wie die Logik ihn liefert)
const RUHM_EN = { "Gebiet erobert": "Territory conquered", "Frost-Überfall abgewehrt": "Frost raid repelled", "Gebiet gegen den Rabenclan gehalten": "Territory held against the Raven Clan" };
function ruhmText(q) {
  if (!istEnglisch()) return q.text;
  if (RUHM_EN[q.text]) return RUHM_EN[q.text];
  return String(q.text).replace(/ besiegt$/, " defeated").replace(/ vertrieben$/, " driven off").replace(/ besitzen$/, " held");
}
export function ruhmChips(liste, klasse = "k-chip") {
  return (liste || []).map((q) => el("span", { class: klasse }, (RUHM_ICON[q.art] || "⭐") + " " + ruhmText(q) + " ", el("b", {}, "+" + q.n + (q.proMin ? "/min" : ""))));
}
// Sterne-Regel + Ruhm-Quellen (Kampagnenkarte und Einsatzbesprechung)
function sterneBlock(m, ruhm) {
  return el("div", { class: "k-sternblock" },
    el("div", { class: "k-sternstufen" },
      el("span", {}, sterneEl(1), t(" Mission geschafft", " Mission complete")),
      el("span", {}, sterneEl(2), t(" ab ", " from "), el("b", {}, m.sterne_ruhm[0] + t(" Ruhm", " Renown"))),
      el("span", {}, sterneEl(3), t(" ab ", " from "), el("b", {}, m.sterne_ruhm[1] + t(" Ruhm", " Renown")))),
    ruhm?.length ? el("div", { class: "k-ruhmtitel" }, t("Ruhm bekommst du für:", "You earn Renown for:")) : null,
    ruhm?.length ? el("div", { class: "k-chips" }, ruhmChips(ruhm)) : null);
}

// Freischaltungen als lesbare Liste: [{icon, name, stufe}] – nur was NEU dazukommt (gegenüber vorher)
export function neueFreischaltungen(D, vorher, nachher) {
  const out = [];
  for (const [typ, st] of Object.entries(nachher || {})) {
    const alt = vorher?.[typ] || 0;
    if (st <= alt || !D.gebaeude[typ]) continue;
    out.push({ icon: D.gebaeude[typ].icon, name: tx(D.gebaeude[typ], "name"), stufe: st, neu: alt === 0 });
  }
  return out;
}
const freiChip = (f) => el("span", { class: "k-chip" + (f.neu ? " neu" : "") }, f.icon + " " + tx(f, "name") + (f.neu ? "" : t(" · bis Stufe ", " · up to level ") + f.stufe));

function zieleListe(m) {
  return el("ul", { class: "k-ziele" }, m.ziele.map((z) => el("li", {}, "🎯 " + tx(z, "text"))));
}

// Story: am Handy (CSS) nur der erste Absatz, Rest per „Weiterlesen“ aufklappbar; am Desktop immer ganz
function storyKurz(absaetze) {
  const box = el("div", { class: "k-story" + (absaetze.length > 1 ? " kurz" : "") }, absaetze.map((a) => el("p", {}, a)));
  if (absaetze.length > 1) box.append(el("button", { type: "button", class: "k-mehr", onclick: () => box.classList.remove("kurz") }, t("Weiterlesen ▾", "Read more ▾")));
  return box;
}

// ---------- Kampagnenkarte ----------
// opts: { K, D, kamp, gespeichert(id) → bool, onStart(id, neuBeginnen), onFrei(), ruhmFuer(id) → Ruhm-Quellen,
//         konto: { name | null, anmelden(), abmelden() }, tonKnopf: Knopf-Element (🔊) }
export function zeigeKampagne(opts) {
  const { K, D, kamp } = opts;
  document.getElementById("kampagne")?.remove();
  const ms = alleMissionen(K);
  const stand = weltStand(K, kamp);
  let gewaehlt = stand.aktuell || ms[0].id;
  const heerfahrtVon = (m) => K.heerfahrten.find((x) => x.id === m.heerfahrt) || K.heerfahrten[0];
  const aktVon = (m) => stand.akte.find((a) => a.heerfahrt === m.heerfahrt);
  const h = heerfahrtVon(ms.find((m) => m.id === gewaehlt));

  const freiF = new Set(faehigkeitenFrei(K, kamp));
  // Konto: angemeldet → Stand auf allen Geräten gleich; sonst nur auf diesem Gerät
  const ko = opts.konto;
  const kontoKnopf = ko ? (ko.name
    ? el("button", { type: "button", class: "k-konto an", title: ko.name + t(" – dein Stand ist auf allen Geräten gleich. Tippen: Neuigkeiten, Abmelden", " – your progress is the same on all devices. Tap: News, Log out"), onclick: (e) => kontoMenue(e.currentTarget, ko) }, "👤", el("span", { class: "lang" }, " " + ko.name + " ☁︎"))
    : el("button", { type: "button", class: "k-konto", title: t("Anmelden: auf jedem Gerät weiterspielen", "Log in: carry on playing on any device"), onclick: () => ko.anmelden(), "aria-label": t("Anmelden", "Log in") }, "👤", el("span", { class: "lang" }, t(" Anmelden", " Log in")))) : null;
  const kopf = el("div", { class: "k-kopf" },
    el("img", { src: "icons/icon-192.png", alt: "", width: 56, height: 56 }),
    opts.zumStart ? el("button", { type: "button", class: "k-start", title: t("Zum Startbildschirm", "To the start screen"), "aria-label": t("Zum Startbildschirm", "To the start screen"), onclick: () => opts.zumStart() }, "⌂", el("span", { class: "lang" }, t(" Start", " Start"))) : null,
    el("div", { class: "k-titel" }, el("h1", {}, "Skaldenfeld"), el("div", { class: "k-unter" }, tx(h, "untertitel"))), kontoKnopf, opts.melderKnopf || null, opts.vollbildKnopf || null, opts.tonKnopf || null);
  const clan = el("div", { class: "k-clan" },
    el("span", { class: "k-ruhm", title: t("Clan-Ruhm: wächst mit dem Ruhm deiner Missionen und schaltet Fähigkeiten des Jarls frei", "Clan Renown: grows with the Renown from your missions and unlocks abilities of the Jarl") }, t("⭐ Clan-Ruhm ", "⭐ Clan Renown ") + Math.round(kamp.clanRuhm || 0)),
    ...(K.faehigkeiten || []).map((f) => el("span", { class: "k-faehig" + (freiF.has(f.id) ? " frei" : ""), title: tx(f, "text") },
      f.icon + " " + tx(f, "name") + (freiF.has(f.id) ? "" : t(" · ab " + f.ruhm + " Ruhm", " · from " + f.ruhm + " Renown")))));

  const pfad = el("div", { class: "k-pfad" });
  const details = el("div", { class: "k-details" });
  let fuss = null;
  // Kopf antippen klappt das Fenster (Handy) auf/zu – nicht direkt nach dem Öffnen: der Klick, den der Browser aus
  // dem Tipp auf die Karte erzeugt, landet sonst auf dem gerade aufgeklappten Kopf und klappt es wieder zu
  const umschalten = () => { if (performance.now() - (details._auf || 0) < 500) return; details.classList.toggle("zu"); };   // Freies Spiel + Version: steht in jeder Ansicht des Fensters unten
  function karteFuer(m) {
    const offen = missionOffen(K, kamp, m.id), erg = kamp.missionen[m.id], lauf = opts.gespeichert?.(m.id);
    const status = !offen ? t("🔒 Gesperrt", "🔒 Locked") : lauf ? t("⏵ Weiterspielen", "⏵ Continue") : erg ? t("✓ Geschafft", "✓ Done") : t("▶ Neu", "▶ New");
    return el("button", { type: "button", class: "k-mission" + (offen ? "" : " zu") + (erg ? " fertig" : "") + (m.id === gewaehlt ? " an" : ""), "data-id": m.id,
      onclick: () => { if (!offen) return; waehle(m.id); } },
      el("div", { class: "k-nr" }, String(m.nr)),
      el("div", { class: "k-mtitel" }, tx(m, "titel")),
      el("div", { class: "k-sterne" }, offen ? sterneText(erg?.sterne || 0) : "🔒"),
      el("div", { class: "k-status" }, offen ? status : t("Gesperrt", "Locked")));
  }
  function zeichneDetails() {
    const m = ms.find((x) => x.id === gewaehlt), lauf = opts.gespeichert?.(m.id), hm = heerfahrtVon(m), akt = aktVon(m);
    const neu = m.nr > 1 ? neueFreischaltungen(D, vorherFrei(K, m), freigeschaltetFuer(K, m.id)) : [];
    details.replaceChildren(...[
      el("div", { class: "k-dkopf", onclick: umschalten },
        el("span", { class: "k-nr gross" }, String(m.nr)),
        el("div", { class: "k-dtitel" }, el("h2", {}, tx(m, "titel")), el("div", { class: "k-unter" }, akt ? t("Akt ", "Act ") + akt.nr + " · " + tx(akt, "name") + " · Mission " + (hm.missionen.findIndex((x) => x.id === m.id) + 1) + t(" von ", " of ") + hm.missionen.length : tx(hm, "name"))),
        el("span", { class: "k-auf", "aria-hidden": "true" }, "▴")),
      storyKurz(tx(m.story, "vorher")),
      el("h3", {}, t("Ziele", "Objectives")), zieleListe(m),
      neu.length ? el("h3", {}, t("Neu in dieser Mission", "New in this mission")) : null,
      neu.length ? el("div", { class: "k-chips" }, neu.map(freiChip)) : null,
      el("h3", {}, t("Sterne", "Stars"), kamp.missionen[m.id] ? el("span", { class: "k-bisher" }, t(" – bisher ", " – so far "), sterneEl(kamp.missionen[m.id].sterne), " (" + kamp.missionen[m.id].ruhm + t(" Ruhm)", " Renown)")) : null),
      sterneBlock(m, opts.ruhmFuer?.(m.id)),
      el("div", { class: "k-knoepfe" },
        el("button", { type: "button", class: "k-knopf", onclick: () => opts.onStart(m.id, false) }, lauf ? t("⏵ Weiterspielen", "⏵ Continue") : t("▶ Mission starten", "▶ Start mission")),
        lauf ? el("button", { type: "button", class: "k-knopf sek", onclick: () => opts.onStart(m.id, true) }, t("↻ Neu beginnen", "↻ Start over")) : null),
      fuss,
    ].filter(Boolean));   // leere Einträge weglassen (replaceChildren schriebe sonst „null“)
  }
  // Weltkarte: Stationen der offenen Akte, künftige Akte im Nebel. Fällt sie aus (alter Browser, Fehler),
  // erscheint die bisherige Missionsreihe.
  let welt = null;
  function waehle(id) { gewaehlt = id; zeichneDetails(); zeigeFenster(); welt?.waehle(id); if (!welt) pfad.replaceChildren(...ms.map(karteFuer)); }
  // Fenster weg, sobald der Spieler die Karte selbst schiebt/zoomt (breit: rechts hinaus; Handy: einklappen);
  // ein Tipp auf eine Station oder 📍 holt es zurück
  function verbergeFenster() { if (schmal()) details.classList.add("zu"); else details.classList.add("weg"); }
  function zeigeFenster() { details.classList.remove("weg"); }
  // Vorschau eines Akts (Tipp auf sein Schild/Schloss): was er bringt – Werbung fürs Weitermachen
  function zeigeAkt(aktId) {
    const a = stand.akte.find((x) => x.id === aktId);
    if (!a) return;
    if (a.zustand === "offen") { aktUeberblick(a); welt?.zeigeStationen(stand.stationen.filter((s) => s.akt === a.id).map((s) => s.id)); return; }
    const v = a.vorschau || {}, mg = ms.find((x) => x.id === gewaehlt);
    details.replaceChildren(...[
      el("div", { class: "k-dkopf", onclick: umschalten },
        el("span", { class: "k-nr gross k-schloss" }, "🔒"),
        el("div", { class: "k-dtitel" }, el("h2", {}, t("Akt ", "Act ") + a.nr + " · " + tx(a, "name")), el("div", { class: "k-unter" }, tx(a, "untertitel") + ((a.heerfahrt ? ms.filter((m) => m.heerfahrt === a.heerfahrt).length : v.missionen) ? " · " + (a.heerfahrt ? ms.filter((m) => m.heerfahrt === a.heerfahrt).length : v.missionen) + t(" Missionen", " missions") : ""))),
        el("span", { class: "k-auf", "aria-hidden": "true" }, "▴")),
      v.text ? el("div", { class: "k-story" }, el("p", {}, tx(v, "text"))) : null,
      bedingungen(a),
      v.neu?.length ? el("h3", {}, t("Das erwartet dich", "What awaits you")) : null,
      v.neu?.length ? el("div", { class: "k-vorschau" }, v.neu.map((n) => el("div", { class: "k-vk" },
        n.bild ? vorschauBild(n.bild, n.icon) : el("div", { class: "k-vk-bild k-vk-icon" }, n.icon),
        el("div", {}, el("b", {}, tx(n, "name")), el("span", {}, tx(n, "text")))))) : null,
      a.orte?.length ? el("div", { class: "k-vorte" }, "🗺 " + a.orte.map((o) => (typeof o === "string" ? o : tx(o, "name"))).join(" · ")) : null,
      el("div", { class: "k-knoepfe" }, el("button", { type: "button", class: "k-knopf sek", onclick: () => { zeichneDetails(); welt?.insBild(gewaehlt); } }, t("‹ Zurück zu Mission ", "‹ Back to mission ") + mg.nr)),
      fuss,
    ].filter(Boolean));
    details.classList.remove("zu"); details._auf = performance.now(); zeigeFenster();
    details.scrollTop = 0;
  }
  // Was ein Akt zum Freischalten verlangt: den Akt davor geschafft + genug Sterne aus der ganzen Saga
  function bedingungen(a) {
    const vor = stand.akte.find((x) => x.nr === a.nr - 1);
    if (!vor) return null;
    const vorOk = vor.zustand === "offen" && vor.gesamt > 0 && vor.fertig >= vor.gesamt;
    const zeilen = [el("li", { class: vorOk ? "ok" : "" }, (vorOk ? "✓ " : "🔒 ") + t("Akt ", "Act ") + vor.nr + " · " + tx(vor, "name") + t(" geschafft", " completed") + (vor.gesamt ? " (" + vor.fertig + "/" + vor.gesamt + t(" Missionen)", " missions)") : t(" – noch nicht spielbar", " – not playable yet")))];
    if (a.sterneNoetig) zeilen.push(el("li", { class: a.sterneOk ? "ok" : "" }, (a.sterneOk ? "✓ " : "🔒 ") + a.sterneNoetig + t(" ★ gesammelt – du hast ", " ★ collected – you have ") + stand.sterne + (a.sterneOk ? "" : t(" (es fehlen ", " (") + (a.sterneNoetig - stand.sterne) + t(")", " missing)"))));
    const alles = vorOk && (!a.sterneNoetig || a.sterneOk);
    return el("div", { class: "k-hinweis-akt" + (alles ? " ok" : "") },
      el("div", { class: "k-bed-titel" }, a.zustand === "offen" ? t("Freigeschaltet durch", "Unlocked by") : alles ? t("⚒️ Bedingungen erfüllt – dieser Akt wird gerade geschmiedet, bald spielbar.", "⚒️ Requirements met – this act is being forged right now, playable soon.") : t("So schaltest du Akt " + a.nr + " frei:", "How to unlock Act " + a.nr + ":")),
      el("ul", { class: "k-bed" }, zeilen),
      !alles && a.sterneNoetig && !a.sterneOk && vorOk ? el("div", { class: "k-bed-tipp" }, t("Tipp: Spiele Missionen erneut – es zählt jeweils deine beste Wertung.", "Tip: replay missions – your best rating always counts.")) : null);
  }
  // Überblick eines offenen Akts: Missionen mit Sternen, was er freischaltet (✓ schon frei / 🔒 ab Mission N), nächster Akt
  function aktUeberblick(a) {
    const mm = ms.filter((m) => m.heerfahrt === a.heerfahrt), v = a.vorschau || {}, naechster = stand.akte.find((x) => x.nr === a.nr + 1);
    const imAkt = mm.some((m) => m.id === stand.aktuell), mg = ms.find((x) => x.id === gewaehlt);
    const frei = [], zu = [];
    for (const m of mm) for (const f of m.nr > 1 ? neueFreischaltungen(D, vorherFrei(K, m), freigeschaltetFuer(K, m.id)) : [])
      (missionOffen(K, kamp, m.id) ? frei : zu).push({ f, m });
    const chip = ({ f, m }, offen) => el("span", { class: "k-chip" + (offen ? (f.neu ? " neu" : "") : " zu"), title: t("ab Mission ", "from mission ") + m.nr + " · " + tx(m, "titel") },
      (offen ? "✓ " : "🔒 ") + f.icon + " " + tx(f, "name") + (f.neu ? "" : t(" · Stufe ", " · level ") + f.stufe) + (offen ? "" : " · M" + m.nr));
    details.replaceChildren(...[
      el("div", { class: "k-dkopf", onclick: umschalten },
        el("span", { class: "k-nr gross" }, String(a.nr)),
        el("div", { class: "k-dtitel" }, el("h2", {}, t("Akt ", "Act ") + a.nr + " · " + tx(a, "name")), el("div", { class: "k-unter" }, tx(a, "untertitel"))),
        el("span", { class: "k-auf", "aria-hidden": "true" }, "▴")),
      el("div", { class: "k-chips k-aktstand" },
        el("span", { class: "k-chip" }, "✓ " + a.fertig + "/" + a.gesamt + t(" Missionen", " missions")),
        el("span", { class: "k-chip" }, "★ " + a.sterne + "/" + a.sterneMax + t(" Sterne", " stars"))),
      v.text ? el("div", { class: "k-story" }, el("p", {}, tx(v, "text"))) : null,
      el("h3", {}, t("Missionen", "Missions")),
      el("div", { class: "k-mliste" }, mm.map((m) => {
        const offen = missionOffen(K, kamp, m.id), erg = kamp.missionen[m.id];
        return el("button", { type: "button", class: "k-mzeile" + (offen ? "" : " zu") + (m.id === stand.aktuell ? " aktuell" : ""), disabled: !offen,
          onclick: () => { if (offen) { waehle(m.id); welt?.insBild(m.id); } } },
          el("span", { class: "k-nr" }, String(m.nr)), el("span", { class: "k-mt" }, tx(m, "titel")),
          offen ? sterneEl(erg?.sterne || 0) : el("span", { class: "k-st" }, "🔒"));
      })),
      frei.length || zu.length ? el("h3", {}, t("Freischaltungen in diesem Akt", "Unlocks in this act")) : null,
      frei.length || zu.length ? el("div", { class: "k-chips" }, frei.map((x) => chip(x, true)), zu.map((x) => chip(x, false))) : null,
      v.neu?.length ? el("h3", {}, t("Neu in diesem Akt", "New in this act")) : null,
      v.neu?.length ? el("div", { class: "k-vorschau" }, v.neu.map((n) => el("div", { class: "k-vk" },
        n.bild ? vorschauBild(n.bild, n.icon) : el("div", { class: "k-vk-bild k-vk-icon" }, n.icon),
        el("div", {}, el("b", {}, tx(n, "name")), el("span", {}, tx(n, "text")))))) : null,
      naechster ? el("h3", {}, t("Nächster Akt: ", "Next act: ") + tx(naechster, "name")) : null,
      naechster ? bedingungen(naechster) : null,
      el("div", { class: "k-knoepfe" }, imAkt
        ? el("button", { type: "button", class: "k-knopf", onclick: () => { waehle(stand.aktuell); welt?.insBild(stand.aktuell); } }, t("▶ Zur aktuellen Mission ", "▶ To the current mission ") + ms.find((m) => m.id === stand.aktuell).nr)
        : el("button", { type: "button", class: "k-knopf sek", onclick: () => { zeichneDetails(); welt?.insBild(gewaehlt); } }, t("‹ Zurück zu Mission ", "‹ Back to mission ") + mg.nr)),
      fuss,
    ].filter(Boolean));
    details.classList.remove("zu"); details._auf = performance.now(); zeigeFenster();
    details.scrollTop = 0;
  }
  zeichneDetails();
  details.classList.toggle("zu", schmal());

  const leinwand = el("canvas", { class: "k-welt", "aria-label": t("Weltkarte der Kampagne – Missionen als Stationen", "World map of the campaign – missions as stations") });
  const knopf = (sym, titel, fn) => el("button", { type: "button", class: "k-wk", title: titel, "aria-label": titel, onclick: fn }, sym);
  const weltKnoepfe = el("div", { class: "k-weltknoepfe" },
    knopf("+", t("Näher", "Zoom in"), () => welt?.zoom(1.5)), knopf("−", t("Weiter weg", "Zoom out"), () => welt?.zoom(1 / 1.5)),
    knopf("🌍", t("Ganze Welt – alle Akte", "Whole world – all acts"), () => { verbergeFenster(); requestAnimationFrame(() => welt?.ganzeWelt()); }), knopf("📍", t("Zur gewählten Mission", "To the selected mission"), () => { zeichneDetails(); zeigeFenster(); welt?.zoomZu(gewaehlt); }));
  fuss = el("div", { class: "k-fuss" },
    el("button", { type: "button", class: "k-link", onclick: () => opts.onFrei() }, t("🗺 Freies Spiel (Espenhain-Tal, alles offen)", "🗺 Free play (Espenhain Vale, everything unlocked)")),
    el("button", { type: "button", class: "k-version k-link", title: t("Was sich geändert hat", "What has changed"), onclick: () => zeigeNeuigkeiten() }, (opts.version ? "v" + opts.version + " · " : "") + t("📜 Neuigkeiten", "📜 News")));
  zeichneDetails();
  const oben = el("div", { class: "k-oben" }, kopf, clan);
  // Versionsnummer klein unten rechts, auch in der Weltansicht (Wunsch 18.12.2026) – Tipp: Neuigkeiten
  const ECKE_RECHTS = "calc(10px + env(safe-area-inset-right,0px))", ECKE_UNTEN = "calc(8px + env(safe-area-inset-bottom,0px))";
  const versionsEcke = opts.version ? el("button", { type: "button", class: "k-versionsecke", title: "Version " + opts.version + t(" – Neuigkeiten", " – News"), "aria-label": "Version " + opts.version + t(", Neuigkeiten", ", News"),
    style: "position:absolute;z-index:3;right:" + ECKE_RECHTS + ";bottom:" + ECKE_UNTEN + ";padding:3px 8px;border-radius:8px;border:0;cursor:pointer;font:700 11px 'Nunito',sans-serif;color:rgba(240,231,214,.75);background:rgba(10,14,20,.45);pointer-events:auto",
    onclick: () => zeigeNeuigkeiten() }, "v" + opts.version) : null;
  const box = el("div", { id: "kampagne", class: "kampagne welt" }, leinwand, versionsEcke, oben, weltKnoepfe, details);   // Ecke weicht dem Missionsfenster aus (randNeu)
  document.body.appendChild(box);
  // Kein automatisches „Was ist neu“ nach Updates (Sebastian 21.12.2026) – im Startbildschirm zeigt ein Punkt an 📜 Neuigkeiten, dass es Neues gibt.
  import("./weltkarte.js").then(({ Weltkarte }) => {
    if (!box.isConnected) return;
    welt = new Weltkarte(leinwand, K.welt, {
      onWahl: (id) => { if (missionOffen(K, kamp, id)) { waehle(id); requestAnimationFrame(() => welt.insBild(id)); } },
      onAkt: zeigeAkt, onBewegung: verbergeFenster });
    welt.setzeStand(stand, gewaehlt);
    // Ränder, die Kopfzeile/Missionsfenster/Knöpfe verdecken – die Karte zentriert und passt nur im freien Teil ein
    const randNeu = () => {
      if (!box.isConnected) { removeEventListener("resize", randNeu); return; }
      const B = box.getBoundingClientRect(), o = (clan.isConnected ? clan : oben).getBoundingClientRect(), k = weltKnoepfe.getBoundingClientRect();
      const weg = details.classList.contains("weg");
      // Versionsecke nie unter dem Missionsfenster (nach einer Mission ist es offen – gemeldet 18.12.2026):
      // breit → links neben das Fenster, schmal → über das Fenster (Bodenleiste)
      if (versionsEcke) {
        versionsEcke.style.right = !schmal() && !weg ? (B.width - details.offsetLeft + 10) + "px" : ECKE_RECHTS;
        versionsEcke.style.bottom = schmal() ? (B.height - details.offsetTop + 8) + "px" : ECKE_UNTEN;
      }
      welt.setzeRand(schmal()
        ? { oben: o.bottom - B.top + 6, rechts: B.right - k.left + 4, unten: B.height - details.offsetTop + 6 }
        : { oben: o.bottom - B.top + 6, rechts: weg ? 8 : B.width - details.offsetLeft + 8, links: k.right - B.left + 6 });
    };
    randNeu();
    addEventListener("resize", randNeu);
    new MutationObserver(randNeu).observe(details, { attributes: true, attributeFilter: ["class"] });
    if (typeof ResizeObserver === "function") new ResizeObserver(() => randNeu()).observe(details);   // Fenster wächst/schrumpft (andere Mission, Handy-Leiste)
    // Start: der Akt der gewählten Mission ganz im Bild (die Welt dahinter lässt sich herauszoomen)
    const akt = stand.stationen.find((s) => s.id === gewaehlt)?.akt;
    welt.zeigeStationen(stand.stationen.filter((s) => s.akt === akt).map((s) => s.id), false);
    box.weltkarte = welt;   // für Tests
  }).catch((e) => {
    console.warn("Weltkarte nicht verfügbar – Missionsreihe", e);
    box.classList.remove("welt"); leinwand.remove(); weltKnoepfe.remove();
    oben.after(el("h2", { class: "k-heerfahrt" }, "⚔️ " + tx(h, "name")), pfad);
    pfad.replaceChildren(...ms.map(karteFuer));
  });
  // Seite verlassen (Mission startet): Karte aufräumen
  new MutationObserver((_, mo) => { if (!box.isConnected) { welt?.zerstoeren(); mo.disconnect(); } }).observe(document.body, { childList: true });
  return box;
}
const schmal = () => typeof matchMedia === "function" && matchMedia("(max-width: 699px)").matches;
function vorschauBild(b, ersatz) {
  const W = 84, H = 68, dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const c = el("canvas", { class: "k-vk-bild", width: W * dpr, height: H * dpr, "aria-hidden": "true" });
  const g = c.getContext("2d");
  const male = (fn) => { try { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); fn(); } catch (e) { c.replaceWith(el("div", { class: "k-vk-bild k-vk-icon" }, ersatz)); } };
  if (b.art === "einheit") import("./einheitengrafik.js").then((m) => male(() => { g.translate(W / 2, H - 8); g.scale(3, 3); m.zeichneEinheit(g, 0, 0, { typ: b.typ, pose: "stehen", blick: 1, t: 0, ausruestung: b.ausruestung || 0 }); })).catch(() => male(() => { throw 0; }));
  else import("./gebaeudegrafik.js").then((m) => male(() => { g.translate(W / 2, H / 2 + 12); g.scale(1.45, 1.45);
    if (b.art === "eis") m.zeichneEingefroren(g, b.typ, b.stufe || 1, 0, 0, { t: 0, anim: false }); else m.zeichneGebaeude(g, b.typ, b.stufe || 1, 0, 0, { t: 0, anim: false }); })).catch(() => male(() => { throw 0; }));
  return c;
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
      el("div", { class: "k-dkopf" }, el("span", { class: "k-nr gross" }, String(m.nr)), el("div", {}, el("div", { class: "k-unter" }, t("Einsatzbesprechung", "Mission briefing")), el("h2", {}, tx(m, "titel")))),
      el("div", { class: "k-story" }, tx(m.story, "vorher").map((a) => el("p", {}, a))),
      el("h3", {}, t("Ziele", "Objectives")), zieleListe(m),
      neu.length ? el("h3", {}, t("Neu freigeschaltet", "Newly unlocked")) : null,
      neu.length ? el("div", { class: "k-chips" }, neu.map(freiChip)) : null,
      el("h3", {}, t("Sterne", "Stars")), sterneBlock(m, ruhm),
      el("div", { class: "k-hinweis" }, t("⚠ Fällt dein Langhaus-Gebiet, ist die Mission verloren.", "⚠ If your Longhouse territory falls, the mission is lost.")),
      el("button", { type: "button", class: "k-knopf breit", onclick: () => { box.remove(); onLos?.(); } }, t("⚔️ Los geht's", "⚔️ Let's go"))));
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
       el("div", { class: "k-ruhmzeile" }, "⭐ " + ende.ruhm + t(" Ruhm", " Renown") + (clanRuhm > clanRuhmVorher ? t(" · Clan-Ruhm ", " · Clan Renown ") + clanRuhmVorher + " → " + clanRuhm : "")),
       ruhmLog?.length ? el("div", { class: "k-ruhmlog" }, ruhmLog.slice(-6).map((r) => el("span", {}, r.grund + " +" + Math.round(r.n)))) : null,
       neueFaehig?.length ? el("div", { class: "k-chips" }, neueFaehig.map((f) => el("span", { class: "k-chip neu" }, f.icon + t(" Neue Fähigkeit: ", " New ability: ") + tx(f, "name")))) : null,
       neuFrei?.length ? el("h3", {}, t("Freigeschaltet", "Unlocked")) : null,
       neuFrei?.length ? el("div", { class: "k-chips" }, neuFrei.map(freiChip)) : null,
       el("div", { class: "k-story" }, tx(m.story, "nachher").map((a) => el("p", {}, a)))]
    : [el("p", { class: "k-grund" }, ende.grund || t("Die Mission ist verloren.", "The mission is lost.")), el("p", { class: "k-unter" }, t("Versuch es noch einmal – halte dein Langhaus-Gebiet um jeden Preis.", "Try again – hold your Longhouse territory at all costs."))];
  const box = el("div", { id: "abschluss", class: "k-overlay" + (sieg ? " sieg" : " niederlage") },
    el("div", { class: "k-fenster" },
      el("div", { class: "k-dkopf" }, el("span", { class: "k-nr gross" }, sieg ? "✓" : "✗"), el("div", {}, el("div", { class: "k-unter" }, "Mission " + m.nr), el("h2", {}, sieg ? t("Sieg! ", "Victory! ") + tx(m, "titel") : t("Niederlage", "Defeat")))),
      ...inhalt,
      el("div", { class: "k-knoepfe" },
        el("button", { type: "button", class: "k-knopf", onclick: onKampagne }, t("🗺 Zur Kampagne", "🗺 To the campaign")),
        el("button", { type: "button", class: "k-knopf sek", onclick: onNochmal }, sieg ? t("↻ Nochmal (mehr Sterne)", "↻ Again (more stars)") : t("↻ Neu versuchen", "↻ Try again")))));
  document.body.appendChild(box);
  return box;
}

// Konto-Menü (Wunsch 18.12.2026): Neuigkeiten und Abmelden – statt sofort „Abmelden?“ zu fragen
export function kontoMenue(knopf, ko) {
  const alt = document.getElementById("k-konto-menue"); if (alt) { alt.remove(); return; }
  const r = knopf.getBoundingClientRect();
  const menue = el("div", { id: "k-konto-menue", role: "menu", style: "position:fixed;z-index:46;top:" + Math.round(r.bottom + 6) + "px;right:" + Math.max(8, Math.round(innerWidth - r.right)) + "px;display:flex;flex-direction:column;gap:4px;padding:6px;border-radius:12px;background:rgba(20,15,11,.96);border:2px solid var(--panel-edge,#5a4a3a);box-shadow:0 8px 24px rgba(0,0,0,.5)" },
    el("div", { style: "padding:4px 10px 2px;font:800 13px 'Nunito',sans-serif;color:var(--text-dim,#a99a82)" }, "👤 " + ko.name),
    ko.abzeichen ? el("div", { style: "padding:0 10px 4px;font:800 12px 'Nunito',sans-serif;color:var(--gold,#e6bc52)", "data-abzeichen": "einfuehrung" }, ko.abzeichen) : null,   // Abzeichen der Einführung („📖 Lehrling des Jarls“)
    ko.titel ? el("div", { style: "padding:0 10px 4px;font:800 12px 'Nunito',sans-serif;color:var(--gold,#e6bc52)", "data-abzeichen": "wochensieger" }, ko.titel) : null,   // Titel aus der Wochen-Herausforderung („🏆 Wochensieger KW 52“)
    el("button", { type: "button", class: "k-knopf sek", role: "menuitem", onclick: () => { menue.remove(); zeigeNeuigkeiten(); } }, t("📜 Neuigkeiten", "📜 News")),
    el("button", { type: "button", class: "k-knopf sek", role: "menuitem", "data-land": "1", onclick: () => { menue.remove(); zeigeLandWahl(); } }, t("🌍 Land", "🌍 Country")),
    el("button", { type: "button", class: "k-knopf sek", role: "menuitem", onclick: () => { menue.remove(); if (confirm(t("Auf diesem Gerät abmelden?", "Log out on this device?"))) ko.abmelden(); } }, t("🚪 Abmelden", "🚪 Log out")),
    sprachUmschalter(),
    el("div", { style: "display:flex;gap:10px;justify-content:center;padding:6px 8px 2px;font:700 12px 'Nunito',sans-serif" },
      ...[[t("Impressum", "Legal notice"), RECHT.impressum], [t("AGB", "Terms"), RECHT.agb], [t("Datenschutz", "Privacy"), RECHT.datenschutz]].map(([txt, h]) => el("a", { href: h, target: "_blank", rel: "noopener", style: "color:var(--text-dim,#a99a82)" }, txt))));
  (document.getElementById("kampagne") || document.getElementById("startseite") || document.body).appendChild(menue);
  setTimeout(() => document.addEventListener("click", function weg(e) { if (!menue.contains(e.target)) { menue.remove(); document.removeEventListener("click", weg); } }), 0);
}
