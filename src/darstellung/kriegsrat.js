// Freies Spiel, Auswahlbildschirm „Kriegsrat“ (Variante B, freigegeben von Sebastian am 25.12.2026): ein Kriegstisch mit der Karte,
// links dein Jarl, rechts die Gegner. Etappe 1: Karte, Startplatz und Startvorräte wählen, in Ruhe bauen. Gegner und Verbündete folgen („bald“).
// Nur Darstellung – Auswahl, Texte und Regeln stehen in ../logik/kriegsrat.js und ../logik/freiesspiel.js.
import { zeichneEinheit } from "./einheitengrafik.js";
import { neueAuswahl, auswahlPruefen } from "../logik/freiesspiel.js";
import { kartenListe, kartenName, waehleKarte, waehlePlatz, waehleVorrat, waehleBauen, satz, texte } from "../logik/kriegsrat.js";
import { zeigeSpielstaende } from "./spielstandfenster.js";
import { gespeicherteKarten } from "../logik/spielstaende.js";
import { menueKopf } from "./menuekopf.js";
import { zeigeRegeln } from "./regelfenster.js";
import { regelnNeu, regelnGelesen } from "../logik/freiregeln.js";
import { gemeistertText } from "../logik/meistern.js";
import { t } from "../sprache.js";

// Kartenbilder (web/bilder/frei-<id>.webp, mit dem Kartenzeichner des Spiels aufgenommen) und die Lage der Startplätze darauf (0..1)
export const PLAETZE = {
  zwillingsufer: [[0.2176, 0.4646], [0.7667, 0.5051]],
  dreibund: [[0.4683, 0.2857], [0.7095, 0.6461], [0.2651, 0.6351]],
  vierwinde: [[0.5102, 0.257], [0.8069, 0.5297], [0.5205, 0.776], [0.2136, 0.5121]],
};
const SEITEN = 1.72, BLAU = "#3d74d0";

const CSS = `
#kriegsrat{--dim:#c2b298;--rand:rgba(240,231,214,.16);--eis:#8fd3f4;position:fixed;inset:0;z-index:41;display:flex;flex-direction:column;color:var(--text);font:15px/1.35 'Nunito',system-ui,-apple-system,sans-serif;background:radial-gradient(1200px 640px at 50% -80px,#302a3e 0,#19151f 52%,#110e0f 100%)}
#kriegsrat *{box-sizing:border-box}
#kriegsrat button{font:inherit;color:inherit;cursor:pointer;margin:0;-webkit-tap-highlight-color:transparent}
#kriegsrat button:focus-visible{outline:3px solid var(--eis);outline-offset:2px}
#kriegsrat h1,#kriegsrat h2,#kriegsrat h3{font-family:'Grenze Gotisch',Georgia,serif;margin:0;letter-spacing:.015em}
#kriegsrat .kr-rolle{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:calc(12px + var(--sat)) calc(14px + var(--sar)) 14px calc(14px + var(--sal))}
#kriegsrat .kr-huelle{max-width:1248px;margin:0 auto}
#kriegsrat .m-kopf .k-start{font:800 14px 'Nunito',sans-serif;color:var(--text-dim)}#kriegsrat .m-kopf h1{line-height:1}
#kriegsrat .m-kopf{flex-wrap:wrap;gap:8px 14px;margin-bottom:10px}
#kriegsrat .kr-regeln{position:relative}#kriegsrat .kr-regeln.neu::after{content:"";position:absolute;right:3px;top:3px;width:11px;height:11px;border-radius:50%;background:#ff9a3c;border:2px solid #1a1411}
#kriegsrat .kr-zurueck{min-height:44px;padding:0 14px;border-radius:999px;border:1px solid var(--rand);background:rgba(22,19,17,.7);font-weight:800}
#kriegsrat .kr-schnell{display:flex;gap:6px;flex:1 1 320px;min-width:0;justify-content:flex-end}
#kriegsrat .kr-schnell span{min-height:44px;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:2px 16px;border-radius:999px;border:1px solid rgba(233,192,90,.3);background:linear-gradient(180deg,#342a22,#211b18);font-weight:800;line-height:1.1;text-align:center;color:var(--dim)}
#kriegsrat .kr-schnell span.an{background:linear-gradient(180deg,#f2cf6a,#cf9127);color:#2a1606;border-color:#ffe39a}
#kriegsrat .kr-schnell i{font-style:normal;font-size:10px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:var(--eis)}
#kriegsrat .kr-rahmen{position:relative;border-radius:20px;padding:6px;background:linear-gradient(135deg,#8a6a43,#3d2c1f 30%,#2a1e16 70%,#7c5c38);box-shadow:0 22px 55px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,220,150,.3)}
#kriegsrat .kr-rahmen::after{content:"";position:absolute;inset:0;border-radius:20px;pointer-events:none;z-index:12;background:radial-gradient(circle at 12px 12px,#f6dc94 0 2px,#7a5a25 3px 5px,transparent 6px),radial-gradient(circle at calc(100% - 12px) 12px,#f6dc94 0 2px,#7a5a25 3px 5px,transparent 6px),radial-gradient(circle at 12px calc(100% - 12px),#f6dc94 0 2px,#7a5a25 3px 5px,transparent 6px),radial-gradient(circle at calc(100% - 12px) calc(100% - 12px),#f6dc94 0 2px,#7a5a25 3px 5px,transparent 6px)}
#kriegsrat .kr-tisch{position:relative;overflow:hidden;border-radius:15px;height:460px;isolation:isolate}
#kriegsrat .kr-tisch>canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0}
#kriegsrat .kr-feld{position:absolute;z-index:2;margin:0;padding:7px;border-radius:7px;background:linear-gradient(135deg,#f1dfae,#c9a86c 40%,#e2c98f 62%,#a98550);box-shadow:0 18px 34px rgba(0,0,0,.66),0 0 0 1px #5d431f,inset 0 0 0 1px rgba(255,248,220,.7)}
#kriegsrat .kr-feld>img{display:block;width:100%;height:100%;border-radius:2px;box-shadow:0 0 0 2px #4a3318}
#kriegsrat .kr-feld::after{content:"";position:absolute;inset:7px;pointer-events:none;box-shadow:inset 0 0 40px rgba(6,10,18,.55),inset 0 0 0 4px rgba(226,201,143,.22)}
#kriegsrat figcaption{position:absolute;left:14px;top:14px;z-index:2;padding:3px 12px 5px;border-radius:5px;background:linear-gradient(180deg,#f3e3b6,#d0af73);color:#2a1a08;font:800 19px/1.05 'Grenze Gotisch',Georgia,serif;box-shadow:0 3px 10px rgba(0,0,0,.55);pointer-events:none}
#kriegsrat figcaption small{display:block;font:800 11px/1.3 'Nunito',sans-serif;color:#4c3514}
#kriegsrat .kr-faden{position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none;overflow:visible}
#kriegsrat .kr-siegel{position:absolute;z-index:6;width:62px;height:62px;padding:0;border:0;border-radius:50%;background:none;transform:translate(-50%,-50%)}
#kriegsrat .kr-rund{position:absolute;inset:0;border-radius:50%;overflow:hidden;background:radial-gradient(circle,rgba(36,24,14,.9),rgba(22,14,8,.82));border:3px dashed #f3dfae;box-shadow:0 0 0 2px rgba(20,12,6,.85),0 8px 16px rgba(0,0,0,.6);display:grid;place-items:center;font:800 11px/1.05 'Nunito',sans-serif;color:#ffe9b4;text-align:center}
#kriegsrat .kr-siegel:hover:not([aria-pressed=true]) .kr-rund{border-style:solid;color:#fff;background:radial-gradient(circle,#6a4c22,#2c1d0c)}
#kriegsrat .kr-siegel[aria-pressed=true] .kr-rund{background:radial-gradient(circle at 50% 35%,#5b8be0,#1f3f7a 80%);border:4px solid ${BLAU};box-shadow:0 0 0 2px #1c120b,0 0 0 4px #e7c675,0 0 0 5px #3a2812,0 8px 16px rgba(0,0,0,.65)}
#kriegsrat .kr-siegel canvas{display:block;width:100%;height:100%}
#kriegsrat .kr-nr{position:absolute;left:50%;bottom:-9px;transform:translateX(-50%);min-width:20px;height:19px;padding:0 5px;border-radius:9px;background:#f0dcab;color:#241504;border:1.5px solid #4a3216;font:900 12px/16px 'Nunito',sans-serif;box-shadow:0 2px 5px rgba(0,0,0,.6)}
#kriegsrat .kr-figur{position:absolute;z-index:5;pointer-events:none}
#kriegsrat .kr-figur::before{content:"";position:absolute;left:-10%;right:-10%;bottom:-4%;height:92%;background:radial-gradient(closest-side,${BLAU},transparent);opacity:.34}
#kriegsrat .kr-figur::after{content:"";position:absolute;left:6%;right:6%;bottom:-9px;height:24px;border-radius:50%;border:3px solid ${BLAU};background:radial-gradient(closest-side,rgba(0,0,0,.72),rgba(0,0,0,.3));box-shadow:0 0 18px ${BLAU},inset 0 0 12px ${BLAU}}
#kriegsrat .kr-figur canvas{position:absolute;left:-25%;top:-10%;width:150%;height:120%;z-index:1}
#kriegsrat .kr-schild{position:absolute;z-index:9;transform:translateX(-50%);padding:2px 10px 4px;border-radius:9px;text-align:center;background:linear-gradient(180deg,rgba(40,31,26,.97),rgba(20,15,14,.97));border:1px solid rgba(255,228,170,.34);border-top:4px solid ${BLAU};box-shadow:0 6px 14px rgba(0,0,0,.55);white-space:nowrap;pointer-events:none}
#kriegsrat .kr-schild strong{display:block;font:800 18px/1.1 'Grenze Gotisch',Georgia,serif}
#kriegsrat .kr-schild small{display:block;font-size:11.5px;font-weight:800;color:var(--dim)}
#kriegsrat .kr-friede{position:absolute;z-index:5;transform:translateX(-50%);text-align:center;pointer-events:none}
#kriegsrat .kr-friede svg{display:block;margin:0 auto;filter:drop-shadow(0 8px 16px rgba(0,0,0,.6))}
#kriegsrat .kr-friede h2{font-size:28px;line-height:1.05;margin-top:6px;text-shadow:0 3px 14px #000,0 0 4px #000}
#kriegsrat .kr-friede p{margin:2px 0 0;font-weight:800;font-size:13px;color:#f5e5c2;text-shadow:0 1px 6px #000,0 0 3px #000}
#kriegsrat .kr-unten{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:12px 28px;margin-top:14px;align-items:start}
#kriegsrat h3{font-size:20px;color:var(--gold);line-height:1.1;margin-bottom:5px}
#kriegsrat .kr-karten{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;max-width:640px}
#kriegsrat .kr-karten button{position:relative;padding:0;overflow:hidden;border-radius:11px;border:2px solid var(--rand);background:#1f1915;display:flex;flex-direction:column;min-width:0;text-align:center}
#kriegsrat .kr-karten img{display:block;width:100%;aspect-ratio:${SEITEN};object-fit:cover}
#kriegsrat .kr-karten strong{display:block;font:800 16px/1.1 'Grenze Gotisch',Georgia,serif;padding:4px 2px 0}
#kriegsrat .kr-karten small{display:block;font-size:11.5px;font-weight:800;color:var(--dim);padding:0 2px 5px}
#kriegsrat .kr-karten em{position:absolute;left:0;right:0;top:0;aspect-ratio:${SEITEN};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-style:normal;font-size:12px;font-weight:900;background:rgba(10,9,14,.62);padding:2px 4px;line-height:1.15;text-shadow:0 1px 3px #000}
#kriegsrat .kr-karten em svg{width:20px;height:20px;flex:none}
#kriegsrat .kr-karten button[aria-disabled=true]{cursor:not-allowed}
#kriegsrat .kr-karten button[aria-disabled=true] img{filter:grayscale(1) brightness(.65)}
#kriegsrat .kr-karten button[aria-pressed=true]{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold)}
#kriegsrat .kr-seg{display:flex;gap:3px;padding:3px;border-radius:12px;background:rgba(0,0,0,.4);border:1px solid var(--rand)}
#kriegsrat .kr-seg button{flex:1 1 0;min-height:44px;min-width:0;padding:2px 6px;border:0;border-radius:9px;background:transparent;font-weight:800;color:var(--dim)}
#kriegsrat .kr-seg button[aria-pressed=true]{background:linear-gradient(180deg,#6b5433,#4a3921);color:#fff;box-shadow:inset 0 0 0 1px var(--gold)}
#kriegsrat .kr-seg button i{display:block;font:800 11px/1.1 'Nunito',sans-serif;color:var(--eis)}
#kriegsrat .kr-karten small.kr-meister{color:var(--gold);padding-bottom:6px}
#kriegsrat .kr-karten small.kr-noch{color:var(--dim);font-weight:700;opacity:.8}
#kriegsrat .kr-wahl{display:grid;gap:12px 20px;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));align-items:start}#kriegsrat .kr-block{min-width:0}
#kriegsrat .kr-hin.kr-bau{margin:8px 0 0}
#kriegsrat .kr-hin{margin:8px 0 0;font-size:13px;font-weight:700;color:var(--dim)}
#kriegsrat .kr-fuss{flex:none;background:linear-gradient(180deg,rgba(36,28,22,.98),rgba(16,12,11,.99));border-top:2px solid rgba(233,192,90,.55);box-shadow:0 -10px 30px rgba(0,0,0,.55);padding:8px max(16px,var(--sar)) calc(8px + var(--sab)) max(16px,var(--sal))}
#kriegsrat .kr-fussin{max-width:1248px;margin:0 auto;display:flex;align-items:center;gap:8px 14px}
#kriegsrat .kr-wort{flex:1 1 auto;min-width:0}
#kriegsrat .kr-wort p{margin:0;font-weight:900}
#kriegsrat .kr-wort p+p{font-size:12px;font-weight:800;color:var(--dim)}
#kriegsrat .kr-los{flex:0 0 auto;min-height:50px;padding:0 30px;border-radius:12px;border:1px solid #ffe39a;background:linear-gradient(180deg,#f6d574,#cc8b22);color:#2a1606;font:800 22px 'Grenze Gotisch',Georgia,serif;box-shadow:0 4px 18px rgba(233,160,50,.35)}
#kriegsrat .kr-neu{flex:0 0 auto;min-height:50px;padding:0 16px;border-radius:12px;border:1px solid var(--rand);background:#2a211c;font-weight:800;line-height:1.15}
#kriegsrat .kr-neu.frage{border-color:#ff9b84;background:#63190f}
@media (max-width:999px){#kriegsrat .kr-unten{grid-template-columns:minmax(0,1fr)}#kriegsrat .kr-karten{max-width:none}}
@media (max-width:699px){
  #kriegsrat .m-kopf{margin-bottom:8px;gap:8px 10px}#kriegsrat .kr-zurueck{padding:0 12px}
  #kriegsrat .kr-schnell{flex:1 1 100%;display:grid;grid-template-columns:1.3fr 1fr 1fr 1.2fr;gap:4px}#kriegsrat .kr-schnell span{padding:2px 4px;font-size:12px;border-radius:12px}#kriegsrat .kr-schnell i{font-size:9px}
  #kriegsrat .kr-siegel{width:50px;height:50px}#kriegsrat .kr-rund{font-size:9px}
  #kriegsrat .kr-feld{padding:4px}#kriegsrat .kr-feld::after{inset:4px}#kriegsrat figcaption{left:7px;top:7px;font-size:15px;padding:2px 7px 3px}#kriegsrat figcaption small{display:none}
  #kriegsrat .kr-friede h2{font-size:21px}#kriegsrat .kr-friede p{font-size:12px}#kriegsrat .kr-schild strong{font-size:16px}
  #kriegsrat .kr-fussin{flex-wrap:wrap}#kriegsrat .kr-wort{flex:1 1 100%}#kriegsrat .kr-wort p{font-size:13px;line-height:1.25}#kriegsrat .kr-los{flex:1 1 auto;font-size:21px}
}
@media (max-height:520px){#kriegsrat{overflow:auto;display:block}#kriegsrat .kr-rolle{overflow:visible}}
`;

// Friedenszeichen: weiße Taube mit Olivenzweig im goldenen Reif
const BLAETTER = [[-42, -9, -60], [-38, -2, 35], [-33, -14, -25], [-28, -6, 62], [-24, -17, -48], [-44, 2, -5]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="2.8" transform="rotate(${r} ${x} ${y})" fill="#8fbf5a" stroke="#274016" stroke-width="1.2"/>`).join("");
const TAUBE = `<svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="54" fill="rgba(22,16,20,.55)" stroke="#d9a22e" stroke-width="5"/><circle r="47" fill="none" stroke="#e9c05a" stroke-width="1.2" stroke-dasharray="2 5"/><path d="M-24 -8 Q-36 -2 -46 4" fill="none" stroke="#6d8f3c" stroke-width="2.6" stroke-linecap="round"/>${BLAETTER}<g fill="#fdfaf2" stroke="#4a3d33" stroke-width="2" stroke-linejoin="round"><path d="M-2 2 C-6 -16 2 -34 26 -44 C23 -37 27 -37 32 -38 C27 -32 30 -30 34 -30 C28 -24 30 -21 33 -20 C26 -14 24 -10 18 4 Z" fill="#e4e0da"/><path d="M-26 -8 C-25 -17 -12 -19 -8 -9 C-5 -2 3 1 14 3 C24 4 30 10 44 10 C39 14 42 16 47 18 C40 20 40 23 43 26 C33 26 28 21 22 22 C8 30 -12 25 -18 10 C-20 5 -21 0 -22 -5 Z"/><path d="M-6 4 C-14 -10 -10 -30 8 -42 C7 -35 11 -34 15 -36 C12 -29 15 -27 19 -28 C15 -21 18 -19 21 -19 C16 -12 18 -6 16 8 C10 15 0 13 -6 4 Z"/></g><path d="M0 -4 C-2 -16 2 -26 8 -32 M5 -1 C5 -11 8 -19 13 -23 M9 4 C10 -3 12 -9 15 -12" fill="none" stroke="#b9aea0" stroke-width="1.5"/><path d="M-26 -9 L-34 -5 L-25 -3 Z" fill="#e9a93a" stroke="#4a3d33" stroke-width="1.5"/><circle cx="-18" cy="-9" r="2" fill="#1c120a"/></svg>`;
const SCHLOSS = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#f0dcab" stroke-width="2.4"/><rect x="4" y="10" width="16" height="11" rx="2.5" fill="#f0dcab"/><circle cx="12" cy="15.5" r="2" fill="#3a2812"/></svg>`;

function el(tag, attr = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr)) { if (v == null || v === false) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "html") e.innerHTML = v; else e.setAttribute(k, v === true ? "" : v); }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k);
  return e;
}
const zufall = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function holz(c, W, H) {   // Tischplatte aus Bohlen, Licht in der Mitte
  const n = Math.max(5, Math.round(H / 62));
  for (let i = 0; i < n; i++) {
    const y = (H * i) / n, h = H / n, d = zufall(i + 2) * 14, g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgb(${104 + d},${70 + d * 0.7},${44 + d * 0.4})`); g.addColorStop(1, `rgb(${66 + d},${43 + d * 0.6},${28 + d * 0.3})`); c.fillStyle = g; c.fillRect(0, y, W, h);
    c.strokeStyle = "rgba(30,16,8,.35)"; c.lineWidth = 1;
    for (let j = 0; j < 9; j++) { const yy = y + 4 + zufall(i * 31 + j) * (h - 8), x = zufall(i * 17 + j * 3) * W; c.beginPath(); c.moveTo(x, yy); c.bezierCurveTo(x + 40, yy - 3, x + 90, yy + 4, x + 80 + zufall(j) * 180, yy); c.stroke(); }
    c.fillStyle = "#1a0e07"; c.fillRect(0, y, W, 2.5); c.fillStyle = "rgba(255,220,170,.14)"; c.fillRect(0, y + 2.5, W, 1.5);
  }
  let g = c.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.45, Math.max(W, H) * 0.6); g.addColorStop(0, "rgba(255,190,100,.28)"); g.addColorStop(1, "rgba(255,190,100,0)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
  g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.72); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.72)"); c.fillStyle = g; c.fillRect(0, 0, W, H);
}
function flaeche(cv) {
  const d = Math.min(3, window.devicePixelRatio || 1), W = Math.round(cv.offsetWidth * d), H = Math.round(cv.offsetHeight * d);
  if (!W || !H) return null;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const c = cv.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); return { c, W, H };
}
// Der Jarl misst in der Spielzeichnung etwa 20 × 25 Einheiten (Fußpunkt unten Mitte); kopf = nur der Ausschnitt für das Siegel
const JARL = { breit: 20, hoch: 25 };
function maleJarl(cv, zeit, kopf) {
  const g = flaeche(cv); if (!g) return;
  const { c, W, H } = g, k = kopf ? W / 15 : Math.min(W / 1.5 / JARL.breit, H / 1.2 / JARL.hoch);
  if (kopf) c.setTransform(k, 0, 0, k, W / 2, W * 0.5 + 15.5 * k); else c.setTransform(k, 0, 0, k, W / 2, H - H / 12);
  zeichneEinheit(c, 0, 0, { typ: "jarl", pose: "stehen", blick: "rechts", t: zeit, seite: "spieler", ausruestung: 0, ohneBoden: true });
}

// opts: { kamp, gemeistert(kartenId) → Zahl, gespeichert(kartenId, bauen) → { platz, vorrat, bauen }|null (gespeichertes Dorf), auswahl? (Startwert), onStart(auswahl, neu), onZurueck(), staende?: { sp, onLaden(karte, nr) } (Knopf „Laden“) }
export function zeigeKriegsrat(opts) {
  if (!document.getElementById("kriegsrat-css")) { const st = el("style", { id: "kriegsrat-css" }); st.textContent = CSS; document.head.append(st); }
  document.getElementById("kriegsrat")?.remove();
  const T = texte(), kamp = opts.kamp;
  let a = auswahlPruefen(opts.auswahl || neueAuswahl(), kamp), frage = false;
  // Je Karte zwei Dörfer: „Alles offen“ und „Aufstieg“ (Wunsch Sebastian 25.12.2026), jedes mit eigenem „Weiterspielen“
  const dorf = (bauen = a.bauen) => opts.gespeichert?.(a.karte, bauen) || null;
  const passendeArt = () => { const andere = a.bauen === "offen" ? "aufstieg" : "offen"; if (!dorf() && dorf(andere)) a = waehleBauen(a, andere, kamp); };   // steht nur eines da, dieses zeigen
  const uebernehmen = () => { const d = dorf(); if (d) a = waehleVorrat(waehlePlatz(a, d.platz || 0, kamp), d.vorrat || "normal", kamp); };   // gespeichertes Dorf: seinen Platz zeigen
  if (!opts.auswahl) passendeArt();
  uebernehmen();

  const grund = el("canvas", { "aria-hidden": "true" }), bild = el("img", { alt: "" }), schrift = el("figcaption"), feld = el("figure", { class: "kr-feld" }, bild, schrift);
  const faden = document.createElementNS("http://www.w3.org/2000/svg", "svg"); faden.setAttribute("class", "kr-faden"); faden.setAttribute("aria-hidden", "true");
  const figurCv = el("canvas"), figur = el("div", { class: "kr-figur", "aria-hidden": "true" }, figurCv), schild = el("div", { class: "kr-schild" }, el("strong", {}, T.jarl), el("small", {}, T.du));
  const friede = el("div", { class: "kr-friede" });
  const tisch = el("div", { class: "kr-tisch" }, grund, feld, faden, figur, schild, friede);
  const kartenBox = el("div", { class: "kr-karten" }), vorratBox = el("div", { class: "kr-seg", role: "group", "aria-label": T.vorrat }), bauBox = el("div", { class: "kr-seg", role: "group", "aria-label": T.bauen }), bauWort = el("p", { class: "kr-hin kr-bau" });
  const wort = el("p", { "aria-live": "polite" }), los = el("button", { type: "button", class: "kr-los", id: "kr-los" }), neu = el("button", { type: "button", class: "kr-neu", id: "kr-neu" });
  const schnell = [[T.ruhe, true], [t("1 gegen 1", "1 vs 1")], [t("2 gegen 1", "2 vs 1")], [t("Alle gegen dich", "All against you")]].map(([x, an]) => el("span", { class: an ? "an" : null }, x, an ? null : el("i", {}, T.bald)));
  // Gespeicherte Spiele (sechs Plätze je Karte, die gewählte Karte zuerst): lädt direkt ins Spiel; steht auf der Karte schon ein Dorf, wird vorher gefragt
  const ladenKnopf = opts.staende ? el("button", { type: "button", class: "kr-zurueck", id: "kr-laden", onclick: () => zeigeSpielstaende({ sp: opts.staende.sp, karte: a.karte, onLaden: (karte, nr) => zu(() => opts.staende.onLaden(karte, nr)), onZu: ladenPruefen,
    ladeFrage: (p) => (opts.gespeichert?.(p.karte, p.bauen) ? t("Ersetzt dein Dorf dort. Laden?", "Replaces your village there. Load?") : null) }) }, t("💾 Laden", "💾 Load")) : null;
  // ❓ Regeln: geht nie von selbst auf; ein Punkt zeigt, dass man sie noch nicht gelesen hat
  const regelKnopf = el("button", { type: "button", class: "kr-zurueck kr-regeln" + (regelnNeu() ? " neu" : ""), id: "kr-regeln", onclick: () => { regelnGelesen(); regelKnopf.classList.remove("neu"); zeigeRegeln(); } }, "❓ " + t("Regeln", "Rules"));
  function ladenPruefen() { if (ladenKnopf) ladenKnopf.hidden = !gespeicherteKarten(opts.staende.sp).length; }
  ladenPruefen();
  const wurzel = el("section", { id: "kriegsrat", "aria-label": T.titel },
    el("div", { class: "kr-rolle" }, el("div", { class: "kr-huelle" },
      menueKopf({ titel: T.titel, unter: t("Karte und Startplatz wählen", "Choose a map and start spot"), onStart: () => zu(opts.onZurueck), rechts: [regelKnopf, ladenKnopf, el("div", { class: "kr-schnell" }, schnell)] }),
      el("div", { class: "kr-rahmen" }, tisch),
      el("div", { class: "kr-unten" }, el("div", {}, el("h3", {}, T.karte), kartenBox), el("div", { class: "kr-wahl" }, el("div", { class: "kr-block" }, el("h3", {}, T.bauen), bauBox, bauWort), el("div", { class: "kr-block" }, el("h3", {}, T.vorrat), vorratBox, el("p", { class: "kr-hin" }, T.gegnerBald)))))),
    el("div", { class: "kr-fuss" }, el("div", { class: "kr-fussin" }, el("div", { class: "kr-wort" }, wort, el("p", {}, T.ruhm)), neu, los)));

  let siegel = [], kopfCv = null;
  function setze(e, x, y, w, h) { e.style.left = x + "px"; e.style.top = y + "px"; if (w != null) { e.style.width = w + "px"; e.style.height = h + "px"; } }
  // So hoch darf der Tisch sein, damit darunter nichts hinter der Fußleiste verschwindet (iPad quer, gemeldet 26.12.2026): sichtbarer Bereich minus alles außer dem Tisch
  function freieHoehe() {
    const rolle = wurzel.querySelector(".kr-rolle"), st = getComputedStyle(rolle), rest = rolle.firstElementChild.offsetHeight - tisch.offsetHeight;
    return Math.floor(rolle.clientHeight - parseFloat(st.paddingTop) - parseFloat(st.paddingBottom) - rest);
  }
  function baueTisch() {
    const W = tisch.clientWidth; if (!W) return;
    const schmal = W < 660, breit = W >= 920, pad = schmal ? 4 : 7; let H, F, L, R;
    if (breit) {   // Jarl links, Karte in der Mitte, Frieden rechts
      H = Math.max(300, Math.min(580, freieHoehe())); const seite = Math.max(232, Math.min(280, W * 0.21)); let w = W - 2 * seite - 20, h = (w - 2 * pad) / SEITEN + 2 * pad;
      if (h > H - 36) { h = H - 36; w = (h - 2 * pad) * SEITEN + 2 * pad; }
      F = { x: (W - w) / 2, y: (H - h) / 2, w, h }; const sw = F.x - 16; L = { x: 8, y: 12, w: sw, h: H - 24 }; R = { x: W - 8 - sw, y: 12, w: sw, h: H - 24 };
    } else {   // Handy/Tablet: Karte oben (dort wird gewählt), darunter Jarl und Frieden
      const w = W - (schmal ? 12 : 28), h = (w - 2 * pad) / SEITEN + 2 * pad, fh = schmal ? 168 : 250;
      F = { x: (W - w) / 2, y: schmal ? 6 : 14, w, h }; H = F.y + h + 18 + fh + 8; L = { x: 6, y: F.y + h + 18, w: W / 2 - 10, h: fh }; R = { x: W / 2 + 4, y: L.y, w: W / 2 - 10, h: fh };
    }
    tisch.style.height = H + "px"; setze(feld, F.x, F.y, F.w, F.h);
    const datei = "web/bilder/frei-" + a.karte + (schmal ? "-klein" : "") + ".webp"; if (bild.getAttribute("src") !== datei) bild.src = datei;
    schrift.replaceChildren(kartenName(a.karte), el("small", {}, PLAETZE[a.karte].length + " " + t("Startplätze", "start spots")));
    // Figur
    const fh = L.h - 58, w = Math.min(L.w * 0.86, (fh * JARL.breit) / JARL.hoch), h = (w * JARL.hoch) / JARL.breit, cx = L.x + L.w / 2, oben = L.y + Math.max(0, (L.h - 58 - h) / 2);
    setze(figur, cx - w / 2, oben, w, h); setze(schild, cx, oben + h + 6);
    const g = Math.min(R.w * 0.62, R.h * 0.5, 180); friede.innerHTML = TAUBE.replace("<svg ", `<svg width="${g}" height="${g}" `); friede.append(el("h2", {}, T.ruhe), el("p", {}, T.ruheU));
    friede.style.width = R.w + "px"; setze(friede, R.x + R.w / 2, R.y + Math.max(0, (R.h - friede.offsetHeight) / 2));
    // Startplätze
    for (const s of siegel) s.remove();
    const P = PLAETZE[a.karte].map(([x, y]) => [F.x + pad + x * (F.w - 2 * pad), F.y + pad + y * (F.h - 2 * pad)]); kopfCv = null;
    siegel = P.map(([x, y], i) => {
      const ich = i === a.platz, rund = el("span", { class: "kr-rund" }); if (ich) rund.append(kopfCv = el("canvas")); else rund.append(T.hier);
      const b = el("button", { type: "button", class: "kr-siegel", "aria-pressed": String(ich), "aria-label": T.platz + " " + (i + 1) + ": " + (ich ? T.jarl : T.hier), onclick: () => { a = waehlePlatz(a, i, kamp); render(); siegel[i].focus({ preventScroll: true }); } }, rund, el("span", { class: "kr-nr" }, String(i + 1)));
      setze(b, x, y); tisch.append(b); return b;
    });
    // Faden vom Jarl zu seinem Platz
    const [zx, zy] = P[a.platz], r = (schmal ? 50 : 62) / 2 + 3; let x0, y0, c1, c2;
    if (breit) { x0 = cx + schild.offsetWidth / 2 - 2; y0 = oben + h + 6 + schild.offsetHeight / 2; const d = Math.max(50, Math.abs(zx - x0) * 0.45); c1 = [x0 + d, y0]; c2 = [zx - d * 0.7, zy + (y0 > zy ? 18 : -18)]; }
    else { x0 = cx; y0 = oben + 4; const d = Math.max(26, (y0 - zy) * 0.5); c1 = [x0, y0 - d]; c2 = [zx, zy + d]; }
    const l = Math.hypot(c2[0] - zx, c2[1] - zy) || 1, x1 = zx + ((c2[0] - zx) / l) * r, y1 = zy + ((c2[1] - zy) / l) * r, d = `M${x0} ${y0}C${c1} ${c2} ${x1} ${y1}`;
    faden.setAttribute("viewBox", `0 0 ${W} ${H}`);
    faden.innerHTML = `<path d="${d}" fill="none" stroke="#120a06" stroke-width="7.5" stroke-linecap="round" opacity=".75"/><path d="${d}" fill="none" stroke="${BLAU}" stroke-width="4" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="2 7" opacity=".55"/><circle cx="${x0}" cy="${y0}" r="5" fill="${BLAU}" stroke="#f0dcab" stroke-width="2"/><circle cx="${x1}" cy="${y1}" r="4.5" fill="${BLAU}" stroke="#120a06" stroke-width="2"/>`;
    const sig = W + "x" + Math.round(H); if (grund.dataset.sig !== sig) { grund.dataset.sig = sig; const f = flaeche(grund); if (f) { const q = f.W / W; f.c.setTransform(q, 0, 0, q, 0, 0); holz(f.c, W, H); } }
  }
  function render() {
    const fokus = document.activeElement?.dataset?.k;
    kartenBox.replaceChildren(...kartenListe(kamp).map((k) => el("button", { type: "button", "data-k": "karte-" + k.id, "aria-pressed": String(k.id === a.karte), "aria-disabled": k.offen ? null : "true",
      onclick: () => { if (!k.offen) return; a = waehleKarte(a, k.id, kamp); frage = false; passendeArt(); uebernehmen(); render(); } },
      el("img", { src: "web/bilder/frei-" + k.id + "-klein.webp", alt: "", loading: "lazy" }), el("strong", {}, k.name), el("small", {}, k.zeile), k.offen ? el("small", { class: "kr-meister" + (opts.gemeistert?.(k.id) ? "" : " kr-noch") }, opts.gemeistert?.(k.id) ? "🏆 " + gemeistertText(opts.gemeistert(k.id)) : t("noch nicht gemeistert", "not mastered yet")) : null, k.offen ? null : el("em", { html: SCHLOSS }, k.sperre))));
    vorratBox.replaceChildren(...["wenig", "normal", "viel"].map((v) => el("button", { type: "button", "data-k": "vorrat-" + v, "aria-pressed": String(v === a.vorrat), onclick: () => { a = waehleVorrat(a, v, kamp); render(); } }, T[v])));
    bauBox.replaceChildren(...["offen", "aufstieg"].map((b) => el("button", { type: "button", "data-k": "bauen-" + b, "aria-pressed": String(b === a.bauen), onclick: () => { a = waehleBauen(a, b, kamp); frage = false; uebernehmen(); render(); } }, T[b], dorf(b) ? el("i", {}, t("dein Dorf", "your village")) : null)));
    bauWort.textContent = a.bauen === "aufstieg" ? T.aufstiegU : T.offenU;
    const d = dorf(), gleich = d && (d.platz || 0) === a.platz && (d.vorrat || "normal") === a.vorrat;
    wort.textContent = d ? kartenName(a.karte) + ": " + (a.bauen === "aufstieg" ? t("Dein Dorf im Aufstieg steht schon hier.", "Your Rise village already stands here.") : t("Dein Dorf mit „Alles offen“ steht schon hier.", "Your “Everything open” village already stands here.")) : satz(a);
    // Gibt es schon ein Dorf auf dieser Karte: weiterspielen – oder (mit Rückfrage) neu beginnen
    los.textContent = d ? T.weiter : T.los; los.onclick = () => zu(() => opts.onStart(d ? { ...a, platz: d.platz || 0, vorrat: d.vorrat || "normal" } : a, false));
    neu.hidden = !d; neu.classList.toggle("frage", frage); neu.textContent = frage ? t("Dorf wirklich ersetzen?", "Really replace village?") : gleich ? T.neu : t("Hier neu beginnen", "Start over here");
    neu.onclick = () => { if (!frage) { frage = true; render(); neu.focus(); return; } zu(() => opts.onStart(a, true)); };
    baueTisch(); bildMalen(performance.now());
    if (fokus) wurzel.querySelector(`[data-k="${fokus}"]`)?.focus({ preventScroll: true });
  }
  const ruhig = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function bildMalen(z) { const q = ruhig?.matches ? 300 : z; maleJarl(figurCv, q, false); if (kopfCv) maleJarl(kopfCv, q, true); }
  let letzt = 0, lauf = 0, warte = 0;
  const takt = (z) => { if (!wurzel.isConnected) { abbau(); return; } lauf = requestAnimationFrame(takt); if (ruhig?.matches || z - letzt < 40 || document.hidden) return; letzt = z; bildMalen(z); };
  const groesse = () => { clearTimeout(warte); warte = setTimeout(() => { if (wurzel.isConnected) render(); }, 80); };
  const taste = (e) => { if (document.getElementById("sl-fenster") || document.getElementById("regel-fenster")) return; if (e.key === "Escape") { if (frage) { frage = false; render(); } else zu(opts.onZurueck); } };
  function abbau() { cancelAnimationFrame(lauf); clearTimeout(warte); window.removeEventListener("resize", groesse); document.removeEventListener("keydown", taste); }
  function zu(danach) { abbau(); wurzel.remove(); danach?.(); }
  document.body.append(wurzel);
  window.addEventListener("resize", groesse); document.addEventListener("keydown", taste);
  render(); lauf = requestAnimationFrame(takt); document.fonts?.ready?.then(() => { if (wurzel.isConnected) render(); });
  return wurzel;
}
