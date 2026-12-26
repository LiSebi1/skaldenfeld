// Freies Spiel: Fenster „Speichern und Laden“ (Wunsch Sebastian 25.12.2026) – im Spiel über 💾, im Kriegsrat zum Laden.
// Nur Darstellung; Plätze, Prüfung und Texte der Zusammenfassung stehen in ../logik/spielstaende.js.
import { anfuehrer, staerkeName } from "../logik/gegnerwahl.js";
import { t } from "../sprache.js";
import { liste, gespeicherteKarten, speichern, loeschen, zeitText } from "../logik/spielstaende.js";

function el(tag, attr = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) { if (v == null || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k);
  return e;
}

const CSS = `
#sl-fenster .k-fenster{max-width:560px;width:100%}
#sl-fenster h2{margin:0 0 10px;font:700 26px/1.1 'Grenze Gotisch',Georgia,serif;color:var(--gold)}
#sl-fenster .sl-name{display:block;font-weight:800}
#sl-fenster .sl-name input{display:block;width:100%;min-height:44px;margin-top:4px;padding:8px 12px;box-sizing:border-box;font:700 16px 'Nunito',system-ui,sans-serif;background:#1d1613;color:#f0e7d6;border:1px solid rgba(255,255,255,.2);border-radius:10px}
#sl-fenster .sl-meldung{margin:8px 0 0;min-height:1.4em;font-weight:800;color:#8fd3f4}
#sl-fenster .sl-liste{list-style:none;padding:0;margin:4px 0 0}
#sl-fenster .sl-liste li{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:10px 0;border-top:1px solid rgba(255,255,255,.1)}
#sl-fenster .sl-text{flex:1 1 200px;min-width:0;overflow-wrap:anywhere}
#sl-fenster .sl-text b{display:block}
#sl-fenster .sl-text small{display:block;color:#b3a58d;font-weight:700}
#sl-fenster .sl-karte{padding:14px 0 6px;font:700 20px/1.1 'Grenze Gotisch',Georgia,serif;color:var(--gold)}
#sl-fenster .sl-hin{margin:-4px 0 10px;color:#b3a58d;font-weight:700}
#sl-fenster .leer b{color:#b3a58d;font-weight:700}
#sl-fenster .sl-knoepfe{display:flex;gap:6px;flex-wrap:wrap}
#sl-fenster .sl-knoepfe .k-knopf{min-height:44px;min-width:44px;margin:0;padding:6px 12px}
#sl-fenster .k-knopf.frage{background:#63190f;border-color:#ff9b84;color:#fff}
#sl-fenster .k-knoepfe{position:static;display:flex;justify-content:flex-end;margin-top:12px}`;

// Im Spiel (aktuell gesetzt): die sechs Plätze dieser Karte. Im Kriegsrat: alles Gespeicherte, nach Karten geordnet, „karte“ zuerst.
// { sp: Speicher, karte, aktuell: null | { stand: () => Text, name }, ladeFrage(platz) → Text|null (Rückfrage vor dem Laden), onLaden(karte, nr), onZu() }
export function zeigeSpielstaende({ sp, karte = null, aktuell = null, ladeFrage = () => null, onLaden, onZu }) {
  document.getElementById("sl-fenster")?.remove();
  if (!document.getElementById("sl-css")) document.head.append(el("style", { id: "sl-css" }, CSS));
  const titel = aktuell ? t("Speichern und Laden", "Save and load") : t("Spielstand laden", "Load game");
  const feld = aktuell ? el("input", { type: "text", maxlength: "30", value: aktuell.name || "", autocomplete: "off" }) : null;
  const meldung = el("p", { class: "sl-meldung", role: "status" }), ul = el("ul", { class: "sl-liste" });
  const taste = (e) => { if (e.key === "Escape") { e.stopPropagation(); zu(); } };
  const fenster = el("div", { id: "sl-fenster", class: "k-overlay", role: "dialog", "aria-modal": "true", "aria-label": titel, onclick: (e) => { if (e.target === fenster) zu(); } },
    el("div", { class: "k-fenster" }, el("h2", {}, titel), aktuell ? el("p", { class: "sl-hin" }, t("Plätze für " + aktuell.name + ". Jede Karte hat ihre eigenen.", "Slots for " + aktuell.name + ". Every map has its own.")) : null, feld ? el("label", { class: "sl-name" }, t("Name", "Name"), feld) : null, meldung, ul,
      el("div", { class: "k-knoepfe" }, el("button", { type: "button", class: "k-knopf", onclick: () => zu() }, t("Schließen", "Close")))));
  function zu(danach) { document.removeEventListener("keydown", taste, true); fenster.remove(); onZu?.(); danach?.(); }

  // Knopf mit Rückfrage: der erste Tipp fragt nach, der zweite führt aus; ein anderer Knopf hebt die Frage auf
  let offen = null;
  const zurueck = () => { if (offen) { offen.k.textContent = offen.text; offen.k.classList.remove("frage"); offen = null; } };
  function knopf(text, frage, tun, name) {
    const k = el("button", { type: "button", class: "k-knopf sek", "aria-label": name || null, onclick: () => {
      if (!frage || offen?.k === k) { offen = null; tun(); return; }
      zurueck(); offen = { k, text }; k.textContent = frage; k.classList.add("frage");
      if (name) k.setAttribute("aria-label", frage);
    } }, text);
    return k;
  }
  function zeichne() {
    offen = null;
    const zeile = (p) => el("li", { class: p.leer ? "leer" : null },
      el("div", { class: "sl-text" }, el("b", {}, p.leer ? t("Platz " + p.nr + ": leer", "Slot " + p.nr + ": empty") : p.name),
        p.leer ? null : el("small", {}, [p.bauen === "aufstieg" ? t("Aufstieg", "Rise") : null, p.gegner ? t("gegen ", "vs ") + anfuehrer(p.gegner.fraktion) + " (" + staerkeName(p.gegner.tempo) + ")" : null, zeitText(p.spielzeit), p.siedler + " " + t("Siedler", "settlers"), p.gebiete + " " + (p.gebiete === 1 ? t("Gebiet", "territory") : t("Gebiete", "territories")),
          new Date(p.zeit).toLocaleString(t("de-AT", "en-GB"), { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(" · "))),
      el("div", { class: "sl-knoepfe" },
        aktuell ? knopf(t("Speichern", "Save"), p.leer ? null : t("Überschreiben?", "Overwrite?"), () => {
          const r = speichern(sp, p.nr, aktuell.stand(), feld.value, Date.now()); zeichne(); meldung.textContent = r.ok ? t("Gespeichert.", "Saved.") : r.grund;
        }) : null,
        p.leer ? null : knopf(t("Laden", "Load"), ladeFrage(p), () => zu(() => onLaden(p.karte, p.nr))),
        p.leer ? null : knopf("🗑", t("Löschen?", "Delete?"), () => { loeschen(sp, p.karte, p.nr); zeichne(); meldung.textContent = t("Gelöscht.", "Deleted."); }, t("Löschen", "Delete"))));
    if (aktuell) { ul.replaceChildren(...liste(sp, karte).map(zeile)); return; }
    const alle = gespeicherteKarten(sp, karte);
    ul.replaceChildren(...alle.flatMap((k) => [el("li", { class: "sl-karte" }, k.name), ...k.plaetze.map(zeile)]), ...(alle.length ? [] : [el("li", { class: "leer" }, el("b", {}, t("Nichts gespeichert.", "Nothing saved.")))]));
  }
  zeichne();
  document.body.append(fenster);
  document.addEventListener("keydown", taste, true);   // vor dem Kriegsrat, sonst schlösse Esc beides
  fenster.querySelector(".k-knoepfe button").focus({ preventScroll: true });
  return fenster;
}
