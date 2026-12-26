// Freies Spiel: Fenster „Aufstieg“ – der Freischalt-Baum (Entwurf freigegeben von Sebastian am 25.12.2026).
// Am Handy zeigt aufstieghandy.js den Baum „Rang für Rang“; Rahmen, Fußleiste und Freischalten sind für alle Geräte gleich und stehen hier.
// Nur Darstellung; Regeln in ../logik/aufstieg.js, Felder und Ränge in ../logik/aufstiegdaten.js. Beliebig viele Ränge: der Baum rollt seitlich.
import { t, tx } from "../sprache.js";
import { zeichneGebaeude } from "./gebaeudegrafik.js";
import { zeichneEinheit } from "./einheitengrafik.js";
import { FELDER, RAENGE } from "../logik/aufstiegdaten.js";
import { feld, fortschritt, rang, rangName, zustand as feldZustand, zielText, freischalten, bereiteFelder, merken, gemerkt, wegZu, MERK_MAX } from "../logik/aufstieg.js";
import { HANDY, HANDY_CSS, handyBaum } from "./aufstieghandy.js";

function el(tag, attr = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) { if (v == null || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k);
  return e;
}

const CSS = `
#aufstieg{--dim:#c2b298;--rand:rgba(240,231,214,.16);position:fixed;inset:0;z-index:46;display:flex;flex-direction:column;color:var(--text);font:15px/1.35 'Nunito',system-ui,-apple-system,sans-serif;background:radial-gradient(1200px 640px at 50% 0,#3a2a1f,#15100e 75%)}
#aufstieg *{box-sizing:border-box}
#aufstieg button{font:inherit;color:inherit;cursor:pointer;margin:0;-webkit-tap-highlight-color:transparent}
#aufstieg button:focus-visible{outline:3px solid #8fd3f4;outline-offset:2px}
#aufstieg h1,#aufstieg h2,#aufstieg h3{font-family:'Grenze Gotisch',Georgia,serif;margin:0;line-height:1.05}
#aufstieg .af-kopf{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;width:100%;max-width:1280px;margin:0 auto;padding:calc(10px + var(--sat)) max(16px,var(--sar)) 10px max(16px,var(--sal))}
#aufstieg .af-zu{min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--rand);background:rgba(22,19,17,.7);font-weight:800}
#aufstieg h1{font-size:30px;color:var(--gold)}
#aufstieg .af-kopf span{font-weight:800;color:var(--dim)}#aufstieg .af-kopf span b{color:var(--text)}
#aufstieg .af-rolle{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:0 max(16px,var(--sar)) 0 max(16px,var(--sal))}
#aufstieg .af-baum{position:relative;display:grid;gap:0;max-width:1248px;margin:0 auto 14px;border:1px solid rgba(255,230,180,.16);border-radius:12px;overflow:hidden}
#aufstieg .af-baum>svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
#aufstieg .af-rang{position:relative;min-width:0;padding:0 6px 14px;border-left:2px solid rgba(0,0,0,.45);background:linear-gradient(180deg,var(--m3),transparent 55%)}
#aufstieg .af-rang.zu{background:rgba(6,5,8,.42)}
#aufstieg .af-rang>h2{display:flex;align-items:center;justify-content:center;gap:8px;min-height:42px;margin:0 -6px 8px;font-size:22px;font-weight:800;background:linear-gradient(180deg,var(--m),var(--m2));color:#1a0f06}
#aufstieg .af-rang>h2 i{font:900 15px/24px 'Nunito',sans-serif;min-width:24px;height:24px;padding:0 6px;border-radius:12px;text-align:center;background:rgba(20,12,6,.82);color:#f3e9d6}
#aufstieg .af-rang>h2 small{font:900 12px 'Nunito',sans-serif}
#aufstieg .af-rang.zu>h2{background:linear-gradient(180deg,#2b231d,#17120f);color:#d9cbb0}
#aufstieg .af-felder{position:relative;z-index:2;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(var(--z),110px);gap:24px 32px;padding:6px 10px}
#aufstieg .af-feld{position:relative;grid-column:var(--sx);grid-row:var(--sy);min-width:0;padding:4px 4px 5px;border-radius:12px;border:2px solid var(--m2);background:linear-gradient(180deg,#352820,#211915);display:flex;flex-direction:column;align-items:center;justify-content:flex-end;text-align:center}
#aufstieg .af-feld img{flex:1 1 auto;min-height:0;width:auto;max-width:92%;object-fit:contain;display:block}
#aufstieg .af-feld strong{display:block;font-size:13px;line-height:1.12;font-weight:900;margin-top:3px;overflow-wrap:anywhere}
#aufstieg .af-feld small{display:block;font-size:12px;line-height:1.2;font-weight:800;color:var(--dim)}
#aufstieg .af-balken{display:block;width:88%;height:5px;border-radius:3px;background:#0d0a09;margin-top:3px;overflow:hidden;flex:none}#aufstieg .af-balken i{display:block;height:100%;background:var(--m)}
#aufstieg .af-feld.frei{border-color:var(--m);background:linear-gradient(180deg,var(--m2),#241b16)}
#aufstieg .af-feld.offen img{opacity:.72;filter:saturate(.55)}
#aufstieg .af-feld.gesperrt{border-color:#33291f;background:#17120f}#aufstieg .af-feld.gesperrt img{filter:grayscale(1) brightness(.5);opacity:.6}#aufstieg .af-feld.gesperrt strong{color:#b8a88c}
#aufstieg .af-feld.bereit{border-color:#ffe08a;background:linear-gradient(180deg,#6a4c1c,#33240f);box-shadow:0 0 0 2px rgba(255,208,96,.35),0 0 22px rgba(255,196,70,.45)}#aufstieg .af-feld.bereit small{color:#ffe08a}
#aufstieg .af-feld[aria-pressed=true]{outline:3px solid #8fd3f4;outline-offset:1px}
#aufstieg .af-feld em{position:absolute;right:-7px;top:-7px;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font:900 14px/1 'Nunito',sans-serif;background:var(--m);color:#1a0f06;border:2px solid #1a1411}
#aufstieg .af-feld.auf::before{content:"";position:absolute;inset:-6px;border-radius:16px;border:2px dashed var(--nm);opacity:.8;pointer-events:none}
#aufstieg .af-feld .af-merk{background:#8fd3f4;font-size:12px}
#aufstieg .af-feld.weg{border-color:#5fa9cf}#aufstieg .af-feld.weg.gesperrt{background:linear-gradient(180deg,#1c2a33,#151413)}
#aufstieg .af-ziel{flex:none;min-height:50px;padding:4px 16px;border-radius:12px;border:1px solid #5fa9cf;background:#1c2a33;font-weight:800}#aufstieg .af-ziel[aria-pressed=true]{background:#2b5378}#aufstieg .af-ziel small{display:block;font-size:12px;font-weight:700;color:var(--dim)}
#aufstieg .af-hinweis{color:#ffb3a1}
#aufstieg .af-nach{display:none!important}
#aufstieg .af-fuss{flex:none;border-top:2px solid rgba(233,192,90,.55);background:linear-gradient(180deg,rgba(44,33,25,.98),rgba(18,13,11,.99))}
#aufstieg .af-fussin{display:flex;gap:8px 16px;align-items:center;max-width:1280px;margin:0 auto;padding:10px max(16px,var(--sar)) calc(10px + var(--sab)) max(16px,var(--sal))}
#aufstieg .af-fussin img{width:64px;height:56px;object-fit:contain;flex:none}
#aufstieg .af-wort{flex:1 1 auto;min-width:0}#aufstieg h3{font-size:20px;color:var(--gold)}
#aufstieg .af-wort p{margin:2px 0 0;font-weight:700;font-size:14px}#aufstieg .af-wort p+p{color:var(--dim)}
#aufstieg .af-los{flex:none;min-height:50px;padding:0 22px;border-radius:12px;border:1px solid #ffe39a;background:linear-gradient(180deg,#f6d574,#cc8b22);color:#2a1606;font:800 20px 'Grenze Gotisch',Georgia,serif}
#aufstieg .af-los:disabled{background:#2a211c;border-color:var(--rand);color:#b8a88c;cursor:default}
@media (max-width:1020px){
  #aufstieg .af-baum{display:block}#aufstieg .af-baum>svg{display:none}#aufstieg .af-rang{border-left:0;padding-bottom:18px}
  #aufstieg .af-felder{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));grid-template-rows:none;grid-auto-rows:152px;gap:14px 12px}#aufstieg .af-feld{grid-column:auto;grid-row:auto}
  #aufstieg .af-nach{display:block!important}#aufstieg .af-feld strong{font-size:15px}
}
@media (max-width:560px){
  #aufstieg h1{font-size:26px}#aufstieg .af-kopf{gap:4px 12px}#aufstieg .af-felder{grid-template-columns:repeat(2,minmax(0,1fr))}
  #aufstieg .af-fussin{flex-wrap:wrap;padding-top:8px}#aufstieg .af-fussin img{width:46px;height:42px}#aufstieg .af-wort{flex-basis:60%}#aufstieg .af-los,#aufstieg .af-ziel{flex:1 1 40%;min-height:46px;padding:2px 10px}
}
@media (max-height:480px){#aufstieg .af-kopf{padding-top:calc(4px + var(--sat));padding-bottom:4px}#aufstieg .af-fussin{padding-top:5px;padding-bottom:calc(5px + var(--sab));flex-wrap:nowrap}#aufstieg .af-los{flex:none;min-height:44px}#aufstieg .af-fussin img{height:38px}}
@media (prefers-reduced-motion:no-preference){#aufstieg .af-feld.neu{animation:af-neu .5s ease-out}@keyframes af-neu{from{transform:scale(1.12);filter:brightness(1.9)}}}`;

// Bild eines Felds aus den Zeichnungen des Spiels, auf den sichtbaren Teil zugeschnitten (einmal je Feld; jedes Mal ein frisches Canvas, siehe WebKit)
const bilder = new Map();
export function bild(f) {
  if (bilder.has(f.id)) return bilder.get(f.id);
  const G = 420, c = document.createElement("canvas"); c.width = c.height = G; const x = c.getContext("2d");
  if (f.bild.gebaeude) { x.scale(2.6, 2.6); zeichneGebaeude(x, f.bild.gebaeude[0], f.bild.gebaeude[1], 81, 112, { t: 900, anim: true, aktiv: true, ohneBoden: true }); }
  else { x.scale(9.5, 9.5); zeichneEinheit(x, 22, 36, { typ: f.bild.einheit[0], ausruestung: f.bild.einheit[1], t: 700, blick: "rechts", ohneBoden: true }); }
  const d = x.getImageData(0, 0, G, G).data; let l = G, r = 0, o = G, u = 0;
  for (let i = 3, n = 0; i < d.length; i += 4, n++) if (d[i] > 30) { const px = n % G, py = (n / G) | 0; if (px < l) l = px; if (px > r) r = px; if (py < o) o = py; if (py > u) u = py; }
  const z = document.createElement("canvas"); z.width = Math.max(1, r - l + 1); z.height = Math.max(1, u - o + 1); z.getContext("2d").drawImage(c, l, o, z.width, z.height, 0, 0, z.width, z.height);
  const url = z.toDataURL(); bilder.set(f.id, url); return url;
}

// Kurzer Name eines Ziels neben den Zahlen, z. B. „12 / 20 Bewohner“
function zielKurz(b, ware) {
  return b.art === "bewohner" ? t("Bewohner", "people") : b.art === "krieger" ? t("Krieger", "warriors") : b.art === "gebiete" ? t("Gebiete", "territories") : b.art === "lager" ? ware(b.ware)
    : b.art === "gebaeude" ? (b.typ === "mine" ? t("Minen", "mines") : t("Hütten", "huts")) : b.merkmal === "erz" ? t("Gebiet mit Erz", "Territory with ore") : t("Gebiet mit Hafen", "Territory with harbour");
}

// o: { z, karte, ware(id) → Name, ort(bedingung) → Text, wo es das gibt, onFrei(id, neuerRang), onMerk(), onZu(), wahl? (Feld, das zuerst gewählt ist) }
export function zeigeAufstieg({ z, karte, ware, ort = () => "", onFrei, onMerk, onZu, wahl = null }) {
  document.getElementById("aufstieg")?.remove();
  if (!document.getElementById("aufstieg-css")) document.head.append(el("style", { id: "aufstieg-css" }, CSS + HANDY_CSS));
  const frei = () => z.aufstieg.frei, status = (id) => feldZustand(id, z, karte), vorher = document.activeElement;
  if (!feld(wahl)) wahl = bereiteFelder(z, karte)[0] || FELDER.find((f) => status(f.id) === "offen")?.id || FELDER[0].id;
  let neu = null, hinweis = "";
  const zahl = el("span"), baum = el("div", { class: "af-baum" }), rolle = el("div", { class: "af-rolle" }, baum), fuss = el("div", { class: "af-fussin", "aria-live": "polite" });
  const zuKnopf = el("button", { type: "button", class: "af-zu", "aria-label": t("Zum Dorf", "To the village"), onclick: () => zu() });
  const wurzel = el("section", { id: "aufstieg", role: "dialog", "aria-modal": "true", "aria-label": t("Aufstieg", "Rise") }, el("div", { class: "af-kopf" }, zuKnopf, el("h1", {}, t("Aufstieg", "Rise")), zahl), rolle, el("div", { class: "af-fuss" }, fuss));
  const amHandy = matchMedia(HANDY);   // Rang für Rang, siehe aufstieghandy.js
  const farben = (r) => { const [m, m2] = (RAENGE[r - 1] || RAENGE[RAENGE.length - 1]).farben; return `--m:${m};--m2:${m2};--m3:${m2}6b`; };
  const hoechster = Math.max(...FELDER.map((f) => f.rang)), zeilen = Math.max(...FELDER.map((f) => f.ort[1]));
  baum.style.gridTemplateColumns = `repeat(${hoechster},minmax(280px,1fr))`; if (hoechster > 4) baum.style.minWidth = hoechster * 280 + "px";
  const handy = handyBaum({ el, z, karte, bild, status, farben, hoechster, zielKurz: (b) => zielKurz(b, ware), waehle: (id) => { wahl = id; zeichne(); } });
  wurzel.insertBefore(handy.reiter, rolle); wurzel.insertBefore(handy.seiten, rolle);
  const vorFehlt = (f) => f.braucht.filter((v) => !frei().includes(v)).map((v) => tx(feld(v), "name"));

  function zeichne() {
    const R = rang(frei()), n = bereiteFelder(z, karte).length;
    zahl.replaceChildren(el("b", {}, t("Rang ", "Rank ") + R), " · " + rangName(R) + " · ", el("b", {}, frei().length + ""), t(" von " + FELDER.length + " Feldern frei", " of " + FELDER.length + " fields unlocked"), n ? " · " : "", n ? el("b", {}, n + t(" bereit", " ready")) : "");
    const weg = new Set((z.aufstieg.merk || []).flatMap((id) => wegZu(id, frei())));   // Felder auf dem Weg zu den gemerkten Zielen
    const klein = amHandy.matches; wurzel.classList.toggle("handy", klein); wurzel.classList.toggle("quer", klein && innerWidth > innerHeight); zahl.className = klein ? "ah-zahl" : ""; zuKnopf.textContent = klein ? "←" : "← " + t("Zum Dorf", "To the village");
    if (klein) {
      zahl.replaceChildren(el("b", {}, frei().length + ""), t(" von " + FELDER.length + " frei", " of " + FELDER.length + " unlocked"), n ? " · " : "", n ? el("b", { class: "b" }, n + t(" bereit", " ready")) : "");
      baum.replaceChildren(); zeichneFuss(); handy.zeichne({ wahl, neu, weg }); neu = null; return;   // erst die Fußleiste: ihre Höhe bestimmt, wo die Pfeile liegen
    }
    handy.leer();
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("aria-hidden", "true");
    baum.replaceChildren(svg, ...Array.from({ length: hoechster }, (_, i) => i + 1).map((r) => el("div", { class: "af-rang" + (r > R ? " zu" : ""), style: farben(r) },
      el("h2", {}, el("i", {}, String(r)), rangName(r), r > R ? el("small", {}, t("noch zu", "locked")) : null),
      el("div", { class: "af-felder", style: "--z:" + zeilen }, FELDER.filter((f) => f.rang === r).map((f) => {
        const s = status(f.id), p = fortschritt(f.bedingung, z, karte), vor = vorFehlt(f);
        return el("button", { type: "button", class: "af-feld " + s + (f.aufstieg ? " auf" : "") + (weg.has(f.id) && s !== "frei" ? " weg" : "") + (neu === f.id ? " neu" : ""), "data-feld": f.id, "aria-pressed": String(wahl === f.id),
          style: `--sx:${f.ort[0]};--sy:${f.ort[1]}` + (f.aufstieg ? ";--nm:" + (RAENGE[f.aufstieg - 1] || RAENGE[0]).farben[0] : ""), onclick: () => { wahl = f.id; zeichne(); baum.querySelector(`[data-feld="${f.id}"]`)?.focus({ preventScroll: true }); } },
          el("img", { alt: "", src: bild(f) }), el("strong", {}, tx(f, "name")),
          s === "bereit" ? el("small", {}, t("Bereit", "Ready")) : null,
          s === "offen" ? el("small", {}, f.bedingung.art === "merkmal" ? zielKurz(f.bedingung, ware) : p.ist + " / " + p.soll + " " + zielKurz(f.bedingung, ware)) : null,
          s === "offen" ? el("span", { class: "af-balken" }, el("i", { style: "width:" + (100 * p.ist) / p.soll + "%" })) : null,
          s === "gesperrt" ? el("small", { class: "af-nach" }, vor.length ? t("nach ", "after ") + vor.join(", ") : t("ab Rang ", "from rank ") + f.rang) : null,
          s === "frei" ? el("em", { "aria-label": t("frei", "unlocked") }, "✓") : gemerkt(z, f.id) ? el("em", { class: "af-merk", "aria-label": t("dein Ziel", "your goal") }, "🎯") : null);
      })))));
    neu = null; zeichneFuss(); linien(svg);
  }
  function zeichneFuss() {
    const f = feld(wahl), s = status(wahl), p = fortschritt(f.bedingung, z, karte), R = rang(frei()), vor = vorFehlt(f), punkt = ". ";
    const zeile = s === "frei" ? t("Schon freigeschaltet.", "Already unlocked.") : s === "bereit" ? t("Ziel erreicht: ", "Goal reached: ") + zielText(f.bedingung, ware, z) + "."
      : (s === "gesperrt" ? (f.rang > R ? t("Erst ab Rang ", "Only from rank ") + f.rang + punkt : t("Vorher nötig: ", "Needed first: ") + vor.join(", ") + punkt) : "")
        + t("Ziel: ", "Goal: ") + zielText(f.bedingung, ware, z) + (s === "offen" && f.bedingung.art !== "merkmal" ? t(` (${p.ist} von ${p.soll})`, ` (${p.ist} of ${p.soll})`) : "") + ".";
    const m = gemerkt(z, wahl), n = wegZu(wahl, frei()).length;
    fuss.replaceChildren(...[el("img", { alt: "", src: bild(f) }), el("div", { class: "af-wort" }, el("h3", {}, tx(f, "name")), el("p", {}, tx(f, "nutzen")), el("p", {}, zeile, s !== "frei" && s !== "bereit" ? ort(f.bedingung) : "", hinweis ? el("b", { class: "af-hinweis" }, " " + hinweis) : null)),
      s === "frei" || s === "bereit" ? null : el("button", { type: "button", class: "af-ziel", id: "af-ziel", "aria-pressed": String(m), onclick: () => {
        const r = merken(z, wahl);
        hinweis = r.ok ? "" : t("Höchstens " + MERK_MAX + " Ziele – entferne zuerst eines.", "At most " + MERK_MAX + " goals – remove one first.");
        zeichne(); hinweis = ""; if (r.ok) onMerk?.(); document.getElementById("af-ziel")?.focus({ preventScroll: true });
      } }, m ? t("🎯 Ziel entfernen", "🎯 Remove goal") : t("🎯 Als Ziel setzen", "🎯 Set as goal"), !m && n > 1 ? el("small", {}, n + t(" Felder bis dorthin", " fields to get there")) : null),
      el("button", { type: "button", class: "af-los", id: "af-los", disabled: s !== "bereit", onclick: () => {
        const r = freischalten(z, karte, wahl); if (!r.ok) return;
        const id = wahl; neu = id; const l = bereiteFelder(z, karte); wahl = (amHandy.matches && l.find((x) => feld(x).rang === feld(id).rang)) || l[0] || id; zeichne(); onFrei?.(id, r.neuerRang);
        if (r.neuerRang) return zu();   // neuer Rang: Baum zu, damit man bei der Feier das Dorf sieht (Wunsch Sebastian 26.12.2026)
        (document.querySelector("#af-los:not(:disabled)") || zuKnopf).focus({ preventScroll: true });
      } }, s === "frei" ? t("Frei", "Unlocked") : t("Freischalten", "Unlock"))].filter(Boolean));   // ohne den Filter stand „null“ in der Leiste
  }
  // Linien zwischen den Feldern (nur in der breiten Ansicht); liegt ein Feld dazwischen, läuft die Linie durch die Lücke darunter
  function linien(svg) {
    if (!svg || !baum.isConnected || getComputedStyle(svg).display === "none") return;
    const w = baum.getBoundingClientRect(), kasten = (id) => { const r = baum.querySelector(`[data-feld="${id}"]`).getBoundingClientRect(); return { l: r.left - w.left, r: r.right - w.left, o: r.top - w.top, u: r.bottom - w.top, x: (r.left + r.right) / 2 - w.left, y: (r.top + r.bottom) / 2 - w.top }; };
    const sp = (f) => (f.rang - 1) * 2 + f.ort[0], belegt = (s, y) => FELDER.some((f) => sp(f) === s && f.ort[1] === y), S = 9, V0 = 16, unten = [], oben = [];   // S = Platz für die Spitze, V0 = Versatz, damit sich Linien nicht decken
    for (const f of FELDER) for (const v of f.braucht) {
      const V = feld(v), a = kasten(v), b = kasten(f.id), sa = sp(V), sb = sp(f), ya = V.ort[1], yb = f.ort[1]; let p, sx, sy, r;   // r = Richtung der Spitze: r(echts), l(inks), o(ben), u(nten)
      if (sa === sb) { r = yb > ya ? "u" : "o"; sx = b.x; sy = r === "u" ? b.o : b.u; p = `M${a.x} ${r === "u" ? a.u : a.o}V${r === "u" ? sy - S : sy + S}`; }
      else if (ya === yb) {
        let leer = true; for (let s = Math.min(sa, sb) + 1; s < Math.max(sa, sb); s++) if (belegt(s, ya)) leer = false;
        r = "r"; sx = b.l; sy = leer ? b.y : b.y + V0; p = leer ? `M${a.r} ${a.y}H${sx - S}` : `M${a.x + 22} ${a.u}V${a.u + 12}H${b.l - 22}V${sy}H${sx - S}`;
      } else {
        const vor = sb > sa, d = yb < ya ? 1 : -1; r = vor ? "r" : "l"; sx = vor ? b.l : b.r; sy = b.y + V0 * d;
        p = vor ? `M${a.r} ${a.y}H${(a.r + b.l) / 2}V${sy}H${sx - S}` : `M${a.l} ${a.y - V0 * d}H${(a.l + b.r) / 2}V${sy}H${sx + S}`;
      }
      const spitze = { r: `M${sx - 1} ${sy}l-13 -8v16z`, l: `M${sx + 1} ${sy}l13 -8v16z`, u: `M${sx} ${sy - 1}l-8 -13h16z`, o: `M${sx} ${sy + 1}l-8 13h16z` }[r];
      const gewaehlt = wahl === f.id || wahl === v, farbe = gewaehlt ? "#8fd3f4" : frei().includes(v) ? "#f0c960" : "#a98f6c";
      (gewaehlt ? oben : unten).push(`<path d="${p}" fill="none" stroke="#0a0706" stroke-width="10" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="${farbe}" stroke-width="5" stroke-linejoin="round"/><path d="${spitze}" fill="${farbe}" stroke="#0a0706" stroke-width="2" stroke-linejoin="round" paint-order="stroke"/>`);
    }
    const aus = unten.join("") + oben.join("");
    svg.innerHTML = aus;
  }
  let warte = 0;
  const groesse = () => { clearTimeout(warte); warte = setTimeout(() => { if (wurzel.isConnected) zeichne(); }, 80); };
  const taste = (e) => { if (e.key === "Escape") { e.stopPropagation(); zu(); } else if (e.code === "Space") e.stopPropagation(); };   // Leertaste drückt hier Knöpfe, statt das Spiel anzuhalten
  const taste2 = (e) => { if (e.code === "Space") e.stopPropagation(); };
  function zu() { clearTimeout(warte); window.removeEventListener("resize", groesse); document.removeEventListener("keydown", taste, true); document.removeEventListener("keyup", taste2, true); wurzel.remove(); vorher?.focus?.({ preventScroll: true }); onZu?.(); }
  document.body.append(wurzel); zeichne();
  window.addEventListener("resize", groesse); document.addEventListener("keydown", taste, true); document.addEventListener("keyup", taste2, true);
  baum.querySelector(`[data-feld="${wahl}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  zuKnopf.focus({ preventScroll: true }); document.fonts?.ready?.then(() => { if (!wurzel.isConnected) return; linien(baum.querySelector("svg")); if (amHandy.matches) handy.pfeile(); });
  return wurzel;
}
