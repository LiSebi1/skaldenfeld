// Freies Spiel: Fenster „Aufstieg“ – der Freischalt-Baum (Entwurf freigegeben von Sebastian am 25.12.2026).
// Nur Darstellung; Regeln in ../logik/aufstieg.js, Felder und Ränge in ../logik/aufstiegdaten.js. Beliebig viele Ränge: der Baum rollt seitlich.
import { t, tx } from "../sprache.js";
import { zeichneGebaeude } from "./gebaeudegrafik.js";
import { zeichneEinheit } from "./einheitengrafik.js";
import { FELDER, RAENGE } from "../logik/aufstiegdaten.js";
import { feld, fortschritt, rang, rangName, zustand as feldZustand, zielText, freischalten, bereiteFelder } from "../logik/aufstieg.js";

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
#aufstieg .af-felder{position:relative;z-index:2;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(var(--z),122px);gap:10px 16px;padding:4px}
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
  #aufstieg .af-fussin{flex-wrap:wrap;padding-top:8px}#aufstieg .af-fussin img{width:46px;height:42px}#aufstieg .af-wort{flex-basis:60%}#aufstieg .af-los{flex:1 1 100%;min-height:46px}
}
@media (max-height:480px){#aufstieg .af-kopf{padding-top:calc(4px + var(--sat));padding-bottom:4px}#aufstieg .af-fussin{padding-top:5px;padding-bottom:calc(5px + var(--sab));flex-wrap:nowrap}#aufstieg .af-los{flex:none;min-height:44px}#aufstieg .af-fussin img{height:38px}}
@media (prefers-reduced-motion:no-preference){#aufstieg .af-feld.neu{animation:af-neu .5s ease-out}@keyframes af-neu{from{transform:scale(1.12);filter:brightness(1.9)}}}`;

// Bild eines Felds aus den Zeichnungen des Spiels, auf den sichtbaren Teil zugeschnitten (einmal je Feld; jedes Mal ein frisches Canvas, siehe WebKit)
const bilder = new Map();
function bild(f) {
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

// o: { z, karte, ware(id) → Name, onFrei(id, neuerRang), onZu(), wahl? (Feld, das zuerst gewählt ist) }
export function zeigeAufstieg({ z, karte, ware, onFrei, onZu, wahl = null }) {
  document.getElementById("aufstieg")?.remove();
  if (!document.getElementById("aufstieg-css")) document.head.append(el("style", { id: "aufstieg-css" }, CSS));
  const frei = () => z.aufstieg.frei, status = (id) => feldZustand(id, z, karte), vorher = document.activeElement;
  if (!feld(wahl)) wahl = bereiteFelder(z, karte)[0] || FELDER.find((f) => status(f.id) === "offen")?.id || FELDER[0].id;
  let neu = null;
  const zahl = el("span"), baum = el("div", { class: "af-baum" }), rolle = el("div", { class: "af-rolle" }, baum), fuss = el("div", { class: "af-fussin", "aria-live": "polite" });
  const zuKnopf = el("button", { type: "button", class: "af-zu", onclick: () => zu() }, "← " + t("Zum Dorf", "To the village"));
  const wurzel = el("section", { id: "aufstieg", role: "dialog", "aria-modal": "true", "aria-label": t("Aufstieg", "Rise") }, el("div", { class: "af-kopf" }, zuKnopf, el("h1", {}, t("Aufstieg", "Rise")), zahl), rolle, el("div", { class: "af-fuss" }, fuss));
  const farben = (r) => { const [m, m2] = (RAENGE[r - 1] || RAENGE[RAENGE.length - 1]).farben; return `--m:${m};--m2:${m2};--m3:${m2}6b`; };
  const hoechster = Math.max(...FELDER.map((f) => f.rang)), zeilen = Math.max(...FELDER.map((f) => f.ort[1]));
  baum.style.gridTemplateColumns = `repeat(${hoechster},minmax(270px,1fr))`; if (hoechster > 4) baum.style.minWidth = hoechster * 270 + "px";
  const vorFehlt = (f) => f.braucht.filter((v) => !frei().includes(v)).map((v) => tx(feld(v), "name"));

  function zeichne() {
    const R = rang(frei()), n = bereiteFelder(z, karte).length;
    zahl.replaceChildren(el("b", {}, t("Rang ", "Rank ") + R), " · " + rangName(R) + " · ", el("b", {}, frei().length + ""), t(" von " + FELDER.length + " Feldern frei", " of " + FELDER.length + " fields unlocked"), n ? " · " : "", n ? el("b", {}, n + t(" bereit", " ready")) : "");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("aria-hidden", "true");
    baum.replaceChildren(svg, ...Array.from({ length: hoechster }, (_, i) => i + 1).map((r) => el("div", { class: "af-rang" + (r > R ? " zu" : ""), style: farben(r) },
      el("h2", {}, el("i", {}, String(r)), rangName(r), r > R ? el("small", {}, t("noch zu", "locked")) : null),
      el("div", { class: "af-felder", style: "--z:" + zeilen }, FELDER.filter((f) => f.rang === r).map((f) => {
        const s = status(f.id), p = fortschritt(f.bedingung, z, karte), vor = vorFehlt(f);
        return el("button", { type: "button", class: "af-feld " + s + (f.aufstieg ? " auf" : "") + (neu === f.id ? " neu" : ""), "data-feld": f.id, "aria-pressed": String(wahl === f.id),
          style: `--sx:${f.ort[0]};--sy:${f.ort[1]}` + (f.aufstieg ? ";--nm:" + (RAENGE[f.aufstieg - 1] || RAENGE[0]).farben[0] : ""), onclick: () => { wahl = f.id; zeichne(); baum.querySelector(`[data-feld="${f.id}"]`)?.focus({ preventScroll: true }); } },
          el("img", { alt: "", src: bild(f) }), el("strong", {}, tx(f, "name")),
          s === "bereit" ? el("small", {}, t("Bereit", "Ready")) : null,
          s === "offen" ? el("small", {}, f.bedingung.art === "merkmal" ? zielKurz(f.bedingung, ware) : p.ist + " / " + p.soll + " " + zielKurz(f.bedingung, ware)) : null,
          s === "offen" ? el("span", { class: "af-balken" }, el("i", { style: "width:" + (100 * p.ist) / p.soll + "%" })) : null,
          s === "gesperrt" ? el("small", { class: "af-nach" }, vor.length ? t("nach ", "after ") + vor.join(", ") : t("ab Rang ", "from rank ") + f.rang) : null,
          s === "frei" ? el("em", { "aria-label": t("frei", "unlocked") }, "✓") : null);
      })))));
    neu = null; zeichneFuss(); linien(svg);
  }
  function zeichneFuss() {
    const f = feld(wahl), s = status(wahl), p = fortschritt(f.bedingung, z, karte), R = rang(frei()), vor = vorFehlt(f), punkt = ". ";
    const zeile = s === "frei" ? t("Schon freigeschaltet.", "Already unlocked.") : s === "bereit" ? t("Ziel erreicht: ", "Goal reached: ") + zielText(f.bedingung, ware) + "."
      : (s === "gesperrt" ? (f.rang > R ? t("Erst ab Rang ", "Only from rank ") + f.rang + punkt : t("Vorher nötig: ", "Needed first: ") + vor.join(", ") + punkt) : "")
        + t("Ziel: ", "Goal: ") + zielText(f.bedingung, ware) + (s === "offen" && f.bedingung.art !== "merkmal" ? t(` (${p.ist} von ${p.soll})`, ` (${p.ist} of ${p.soll})`) : "") + ".";
    fuss.replaceChildren(el("img", { alt: "", src: bild(f) }), el("div", { class: "af-wort" }, el("h3", {}, tx(f, "name")), el("p", {}, tx(f, "nutzen")), el("p", {}, zeile)),
      el("button", { type: "button", class: "af-los", id: "af-los", disabled: s !== "bereit", onclick: () => {
        const r = freischalten(z, karte, wahl); if (!r.ok) return;
        const id = wahl; neu = id; wahl = bereiteFelder(z, karte)[0] || id; zeichne(); onFrei?.(id, r.neuerRang);
        (document.querySelector("#af-los:not(:disabled)") || zuKnopf).focus({ preventScroll: true });
      } }, s === "frei" ? t("Frei", "Unlocked") : t("Freischalten", "Unlock")));
  }
  // Linien zwischen den Feldern (nur in der breiten Ansicht); liegt ein Feld dazwischen, läuft die Linie durch die Lücke darunter
  function linien(svg) {
    if (!baum.isConnected || getComputedStyle(svg).display === "none") return;
    const w = baum.getBoundingClientRect(), kasten = (id) => { const r = baum.querySelector(`[data-feld="${id}"]`).getBoundingClientRect(); return { l: r.left - w.left, r: r.right - w.left, o: r.top - w.top, u: r.bottom - w.top, x: (r.left + r.right) / 2 - w.left, y: (r.top + r.bottom) / 2 - w.top }; };
    const sp = (f) => (f.rang - 1) * 2 + f.ort[0], belegt = (s, y) => FELDER.some((f) => sp(f) === s && f.ort[1] === y); let aus = "";
    for (const f of FELDER) for (const v of f.braucht) {
      const V = feld(v), a = kasten(v), b = kasten(f.id), sa = sp(V), sb = sp(f), ya = V.ort[1], yb = f.ort[1]; let p;
      if (sa === sb) p = yb > ya ? `M${a.x} ${a.u}V${b.o}` : `M${a.x} ${a.o}V${b.u}`;
      else if (ya === yb) { let leer = true; for (let s = Math.min(sa, sb) + 1; s < Math.max(sa, sb); s++) if (belegt(s, ya)) leer = false; p = leer ? `M${a.r} ${a.y}H${b.l}` : `M${a.x + 22} ${a.u}V${a.u + 5}H${b.l - 8}V${b.y}H${b.l}`; }
      else { const vor = sb > sa, h = vor ? (a.r + b.l) / 2 : (a.l + b.r) / 2; p = vor ? `M${a.r} ${a.y}H${h}V${b.y}H${b.l}` : `M${a.l} ${a.y}H${h}V${b.y}H${b.r}`; }
      aus += `<path d="${p}" fill="none" stroke="#0d0907" stroke-width="7" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="${frei().includes(v) ? "#e9c05a" : "#5d4c3b"}" stroke-width="3" stroke-linejoin="round"/>`;
    }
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
  zuKnopf.focus({ preventScroll: true }); document.fonts?.ready?.then(() => { if (wurzel.isConnected) linien(baum.querySelector("svg")); });
  return wurzel;
}
