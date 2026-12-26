// Gemeinsamer Kopf der Menüs (Wunsch Sebastian 26.12.2026): Logo, „⌂ Start“ und Titel stehen überall gleich – wie auf der Kampagnenkarte.
// Aussehen: .k-kopf, .k-start, .k-titel in heerfahrt.html. Am Handy ersetzt ⌂ das Logo.
import { t } from "../sprache.js";

export function menueKopf({ titel, unter = "", onStart, rechts = [] }) {
  const el = (tag, klasse, ...kinder) => { const e = document.createElement(tag); if (klasse) e.className = klasse; e.append(...kinder.filter((k) => k != null)); return e; };
  const bild = document.createElement("img"); bild.src = "icons/icon-192.png"; bild.alt = ""; bild.width = 56; bild.height = 56;
  const knopf = el("button", "k-start", "⌂", el("span", "lang", t(" Start", " Start"))); knopf.type = "button"; knopf.onclick = () => onStart?.();
  knopf.title = t("Zum Startbildschirm", "To the start screen"); knopf.setAttribute("aria-label", knopf.title);
  return el("div", "k-kopf m-kopf", bild, knopf, el("div", "k-titel", el("h1", "", titel), unter ? el("div", "k-unter", unter) : null), ...rechts);
}
