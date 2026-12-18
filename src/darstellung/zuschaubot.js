// Zuschau-Bot (Etappe 1): Sebastian sieht einem Bot beim Spielen zu – ein sichtbarer Mauszeiger fährt hin, klickt, baut.
// Der Bot ist das „Gehirn“ aus src/logik/bot.js (reine Entscheidungen). Das SPIEL rechnet die Welt (Spielschleife in heerfahrt.js);
// der Bot bekommt nur die Spielzeit gesagt, trifft eine Entscheidung, wenn laut Spielzeit eine fällig ist, und lässt sie ausführen:
// möglichst ECHT über die Oberfläche (Bauplatz wählen, Knopf im Info-Fenster klicken), sonst als Rückfall direkt über bot.ausfuehren().
//
// Wer darf: Testkonten (GET /api/ich → { test: true }) oder Seiten, die NICHT auf *.skaldenfeld.com laufen (Testserver am PC).
// Normale Spieler sehen nichts. Per Adresse direkt starten: ?bot=normal|vorsichtig|schnell (gleiche Berechtigung).
//
// Der obere Teil (reine Funktionen) läuft auch in Node und ist getestet (tests/zuschaubot.test.js); der untere Teil braucht den Browser.
import { spurEintrag } from "./spur.js";
import { detailStufe } from "../logik/zoomkamera.js";
import { erzeugeBot } from "../logik/bot.js";
import { kameraDaten, kameraGeaendert, zeigerDaten, ereignisPuffer, zuschauLink, CODE_MUSTER, elementAnker, auswahlDaten } from "./mitschauen.js";
import qrcode from "./qrcode.js";

export const BOT_STILE = ["vorsichtig", "normal", "schnell"];

// ---------------------------------------------------------------- reine Teile (testbar)
// Läuft die Seite auf der echten Spielseite (skaldenfeld.com oder eine Unteradresse)? Dann brauchen Testkonten die Freigabe.
export function echteSpielseite(host) {
  const h = String(host || "").toLowerCase().replace(/\.$/, "");
  return /(^|\.)skaldenfeld\.com$/.test(h);
}
// Darf der Bot-Knopf erscheinen? host = location.hostname; ich = Antwort von GET /api/ich (oder null, wenn nicht angemeldet)
export function darfBot(host, ich) {
  if (!echteSpielseite(host)) return true;
  return !!ich && ich.test === true;
}
// ?bot=normal|vorsichtig|schnell → Stil (?bot, ?bot=1 → normal; Unbekanntes → null = nicht starten)
export function botParam(search) {
  let v;
  try { v = new URLSearchParams(String(search || "")).get("bot"); } catch (_) { return null; }
  if (v == null) return null;
  const s = v.trim().toLowerCase();
  if (BOT_STILE.includes(s)) return s;
  return s === "" || s === "1" || s === "an" ? "normal" : null;
}
// Wie viel schneller Zeiger und Pausen bei welchem Spieltempo laufen
export const tempoFaktorBot = (tempo) => (tempo >= 4 ? 2.5 : tempo >= 2 ? 1.6 : 1);
// Dauer einer Zeigerfahrt in ms: 300–700 ms je nach Strecke, mit Tempo schneller (mindestens 110 ms)
export function zeigerDauer(abstand, tempo = 1) {
  const ms = Math.min(700, Math.max(300, 300 + (abstand || 0) * 0.5));
  return Math.max(110, Math.round(ms / tempoFaktorBot(tempo)));
}
// Zeigerposition bei Fortschritt p (0…1): sanft beschleunigen/bremsen, leichter Bogen nach oben; p=0 → von, p=1 → nach
export function zeigerPunkt(von, nach, p) {
  p = Math.min(1, Math.max(0, p));
  const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  const d = Math.hypot(nach.x - von.x, nach.y - von.y), bogen = Math.min(40, d * 0.12) * Math.sin(Math.PI * e);
  return { x: von.x + (nach.x - von.x) * e, y: von.y + (nach.y - von.y) * e - bogen };
}
// Darf der Bot jetzt handeln? (Spiel läuft, kein Dialog/Film, Mission nicht zu Ende, keine Aktion in Arbeit)
export function darfHandeln(s) {
  return !!(s && s.an && !s.ende && !s.dialog && s.tempo > 0 && !s.beschaeftigt);
}
// Soll jetzt eine neue Entscheidung geholt werden? (darf handeln UND laut Spielzeit fällig)
export function entscheidungErlaubt(s) { return darfHandeln(s) && !!s.faellig; }
// Wie führt die Oberfläche eine Absicht aus?
//   platz  – Bauplatz antippen, Knopf im Info-Fenster klicken (knopf = Wert von data-bot)
//   gebiet – Gebiet antippen, Knopf im Gebiets-Fenster klicken
//   faehigkeit – Knopf in der Fähigkeiten-Leiste
//   armee  – echter Klick auf „⚔️ Armee“ und „✕ Fertig“, der Befehl selbst per bot.ausfuehren (genau die Absicht des Bots)
//   direkt – Routine („leise“) oder Art ohne Knopf: sofort per bot.ausfuehren, ohne Zeigerfahrt
export function oberflaechenWeg(a) {
  if (!a || typeof a.art !== "string") return { art: "direkt" };
  if (a.leise) return { art: "direkt" };
  switch (a.art) {
    case "bauen": return { art: "platz", knopf: "bauen:" + a.typ };
    case "ausbauen": return { art: "platz", knopf: "ausbauen" };
    case "ausbilden": return { art: "platz", knopf: "ausbilden:" + a.typ };
    case "schmieden": return { art: "platz", knopf: "schmieden:" + a.typ + ":" + a.stufe };
    case "anheuern": return { art: "platz", knopf: "anheuern:" + a.typ };
    case "handel": return { art: "platz", knopf: "handel:" + a.ware + ":" + a.handelArt };
    case "arbeiter": return { art: "platz", knopf: "arbeiter" };
    case "besetzen": return { art: "gebiet", knopf: "besetzen" };
    case "siegel": return { art: "gebiet", knopf: "siegel" };
    case "faehigkeit": return { art: "faehigkeit" };
    case "armee": return { art: "armee" };
    default: return { art: "direkt" };   // erze, schmelzwaren, Unbekanntes
  }
}
// „Was er vorhat“: Text der Absicht + Grund, kurz
export function absichtText(a) {
  if (!a) return "";
  const t = String(a.text || a.art || "").trim(), g = String(a.grund || "").trim();
  const s = g && !t.includes(g) ? t + " – " + g : t;
  return s.length > 140 ? s.slice(0, 139) + "…" : s;
}

// ---------------------------------------------------------------- Oberfläche (nur Browser)
export const ZEIGER_SVG = '<svg viewBox="0 0 44 46" width="44" height="46" aria-hidden="true" focusable="false">'
  + '<path d="M3 2 L3 31 L11 24 L17 37 L23 34.5 L17 22 L28 22 Z" fill="#fff" stroke="#10131a" stroke-width="2.2" stroke-linejoin="round"/>'
  + '<g transform="translate(22 25)"><line x1="9" y1="0" x2="9" y2="-4" stroke="#10131a" stroke-width="1.6"/><circle cx="9" cy="-5" r="2" fill="#ffd54a" stroke="#10131a" stroke-width="1.2"/>'
  + '<rect x="0" y="0" width="18" height="16" rx="4.5" fill="#4fc3f7" stroke="#10131a" stroke-width="1.6"/><circle cx="6" cy="7" r="2.1" fill="#10131a"/><circle cx="12" cy="7" r="2.1" fill="#10131a"/>'
  + '<rect x="5" y="11" width="8" height="2" rx="1" fill="#10131a"/></g></svg>';
export const HOTSPOT = { x: 3, y: 2 };   // Spitze des Pfeils im SVG

// Zeiger und Klickring (auch der Zuschauer beim Mitschauen zeigt sie: zuschauer.js)
export const ZEIGER_CSS = `
#zb-zeiger{position:fixed;left:0;top:0;z-index:100;width:44px;height:46px;pointer-events:none;will-change:transform;filter:drop-shadow(0 3px 3px rgba(0,0,0,.55));transition:opacity .2s}
#zb-zeiger.druck svg{transform:scale(.88);transform-origin:3px 2px}
#zb-zeiger svg{display:block;transition:transform .08s}
.zb-ring{position:fixed;z-index:99;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;border:3px solid #ffd54a;pointer-events:none;animation:zb-ring .5s ease-out forwards}
@keyframes zb-ring{from{transform:scale(.4);opacity:1}to{transform:scale(3.4);opacity:0}}
`;

const CSS = ZEIGER_CSS + `
@media (max-width:430px){body.zb-da .titel{gap:4px} body.zb-da .titel .neu{min-width:29px;padding:0 1px} body.zb-da .titel a{padding-left:5px;padding-right:3px} body.zb-da .titel h1{font-size:17px}}   /* iPhone: Kopfleiste soll durch den 🤖-Knopf nicht höher werden */
#b-bot.an{color:#1a1208;background:linear-gradient(180deg,#f0c960,#c9962f);border-radius:8px}
#b-bot[hidden]{display:none}
#zb-leiste{position:fixed;z-index:14;left:50%;transform:translateX(-50%);bottom:calc(126px + var(--sab,0px));width:max-content;max-width:min(580px,calc(100vw - 100px));
  display:flex;flex-direction:column;gap:4px;padding:6px 8px;border-radius:12px;background:rgba(26,21,16,.93);border:1px solid #6d5a3a;color:var(--text,#f1e7d3);font:700 13px/1.2 'Nunito',sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.5)}
#zb-leiste[hidden]{display:none}
#zb-leiste .zb-z1{display:flex;align-items:center;gap:6px}
#zb-leiste .zb-name{white-space:nowrap;flex:none}
#zb-leiste .zb-tempo{display:flex;gap:4px}
#zb-leiste button{min-width:36px;height:36px;padding:0 8px;font:800 13px/1 'Nunito',sans-serif;color:var(--text,#f1e7d3);background:#2a2219;border:1px solid #6d5a3a;border-radius:8px;cursor:pointer}
#zb-leiste button.an{color:#1a1208;background:linear-gradient(180deg,#f0c960,#c9962f)}
#zb-leiste .zb-uebern{margin-left:auto;background:#7a2a1e;border-color:#b2564a;color:#fff}
#zb-leiste .zb-text{font-weight:600;font-size:12px;color:#e8dcc2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#zb-leiste .zb-text.du{color:#ffd88a}
@media (max-width:599px){#zb-leiste .lang{display:none} #zb-leiste{max-width:calc(100vw - 96px);padding:5px 6px} #zb-leiste button{min-width:34px;padding:0 6px} #zb-leiste .zb-z1{gap:4px}}
@media (min-width:900px){body.info-offen #zb-leiste{left:calc(50% - (var(--panel-b,380px) + 20px) / 2)}}
@media (max-width:899px){body.info-offen #zb-leiste .zb-z1{display:none}}   /* Handy/Tablet hochkant: bei offenem Info-Fenster nur die Textzeile (🙋 bleibt im Kopf) */
#zb-menue{position:fixed;z-index:30;top:calc(64px + var(--sat,0px));right:10px;width:min(280px,calc(100vw - 20px));display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:12px;background:rgba(26,21,16,.97);border:1px solid #6d5a3a;color:var(--text,#f1e7d3);font:700 13px/1.3 'Nunito',sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.6)}
#zb-menue[hidden]{display:none}
#zb-menue h3{margin:0;font-size:15px}
#zb-menue small{font-weight:600;color:#cdbf9f}
#zb-menue .zb-stile{display:flex;gap:6px}
#zb-menue button{flex:1;min-height:40px;padding:0 8px;font:800 13px/1 'Nunito',sans-serif;color:var(--text,#f1e7d3);background:#2a2219;border:1px solid #6d5a3a;border-radius:8px;cursor:pointer}
#zb-menue button.an{color:#1a1208;background:linear-gradient(180deg,#f0c960,#c9962f)}
#zb-menue .zb-los{background:#2d5a36;border-color:#5aa56a;color:#fff;min-height:44px}
#zb-menue .zb-mit-kn{min-height:44px}
#zb-leiste .zb-mitk{min-width:36px}
#zb-leiste .zb-mitk.an{background:#1f4a63;border-color:#7fb4d4;color:#fff}
#zb-mit{position:fixed;z-index:120;inset:0;display:flex;align-items:center;justify-content:center;padding:12px;background:rgba(5,8,12,.62)}
#zb-mit[hidden]{display:none}
#zb-mit .zb-mit-box{width:min(380px,100%);max-height:calc(100dvh - 24px);overflow-y:auto;display:flex;flex-direction:column;gap:9px;padding:14px 16px;border-radius:14px;background:#1f1913;border:2px solid #6d5a3a;color:var(--text,#f1e7d3);font:700 14px/1.35 'Nunito',sans-serif;box-shadow:0 12px 36px rgba(0,0,0,.7)}
#zb-mit h3{margin:0;font-size:17px}
#zb-mit .zb-mit-text{font-weight:600;font-size:13px;color:#cdbf9f}
#zb-mit .zb-mit-code{font:800 34px/1 ui-monospace,Consolas,monospace;letter-spacing:.18em;text-align:center;color:#ffd88a;padding:6px 0 2px}
#zb-mit .zb-mit-qr{align-self:center;width:min(210px,60vw);padding:8px;background:#fff;border-radius:10px}
#zb-mit .zb-mit-qr svg{display:block;width:100%;height:auto}
#zb-mit input{width:100%;min-height:40px;padding:0 10px;font:600 13px 'Nunito',sans-serif;color:var(--text,#f1e7d3);background:#14100c;border:1px solid #6d5a3a;border-radius:8px}
#zb-mit .zb-mit-kn{display:flex;gap:8px;flex-wrap:wrap}
#zb-mit button{flex:1;min-height:42px;padding:0 10px;font:800 13px/1 'Nunito',sans-serif;color:var(--text,#f1e7d3);background:#2a2219;border:1px solid #6d5a3a;border-radius:8px;cursor:pointer}
#zb-mit button.gefahr{background:#7a2a1e;border-color:#b2564a;color:#fff}
#zb-mit .zb-mit-status{font-weight:700;font-size:12px;color:#9fd3a8}
#zb-mit .zb-mit-status.fehler{color:#f08a76}
`;

const warte = (ms) => new Promise((ok) => setTimeout(ok, ms));
const raf = (f) => (typeof document !== "undefined" && document.hidden ? setTimeout(f, 50) : requestAnimationFrame(f));
const mitteVon = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// ctx (von heerfahrt.js): mission, karte, ansicht, D, E, T, K, zustand(), nachAktion(), speichere(), tempo(), letztesTempo(), setzeTempo(n), sichtfeld()
export async function zuschauBotAn(ctx) {
  const { mission, karte, ansicht } = ctx;
  if (!mission || typeof document === "undefined") return null;
  let ich = null;
  if (echteSpielseite(location.hostname)) {   // nur dort muss das Konto gefragt werden; am Testserver ist es ohnehin erlaubt
    try { const r = await fetch("/api/ich", { credentials: "same-origin" }); ich = r.ok ? await r.json() : null; } catch (_) { ich = null; }
  }
  if (!darfBot(location.hostname, ich)) return null;

  const S = { an: false, stil: botParam(location.search) || "normal", bot: null, botZ: null, lauf: 0, text: "", hinweisBis: 0, beschaeftigt: false, zeiger: null, botWahl: null, dirty: false, stat: { klick: {}, rueckfall: {}, direkt: {} } };
  const zaehle = (art, a) => { S.stat[art][a.art] = (S.stat[art][a.art] || 0) + 1; };

  // ---------- Bauteile ----------
  const st = document.createElement("style"); st.textContent = CSS; document.head.append(st);
  const zeigerEl = document.createElement("div"); zeigerEl.id = "zb-zeiger"; zeigerEl.innerHTML = ZEIGER_SVG; zeigerEl.hidden = true; document.body.append(zeigerEl);
  const mk = (tag, attr, ...kinder) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attr || {})) { if (k === "class") e.className = v; else if (k === "onclick") e.onclick = v; else e.setAttribute(k, v); } for (const c of kinder) e.append(c.nodeType ? c : document.createTextNode(String(c))); return e; };
  const knopf = mk("button", { id: "b-bot", class: "neu", type: "button", "aria-label": "Zuschau-Bot", title: "Zuschau-Bot: dem Bot beim Spielen zusehen" }, "🤖");
  const neuKnopf = document.getElementById("b-neu");
  document.body.classList.add("zb-da");
  if (neuKnopf) neuKnopf.before(knopf); else document.querySelector(".titel")?.append(knopf);

  // Menü (Stil wählen + „Bot macht weiter“)
  const menue = mk("div", { id: "zb-menue", role: "dialog", "aria-label": "Zuschau-Bot" });
  menue.hidden = true;
  const stilKnoepfe = BOT_STILE.map((s) => mk("button", { type: "button", "data-stil": s, onclick: () => { S.stil = s; menueZeigen(); } }, s));
  const losKnopf = mk("button", { type: "button", class: "zb-los", onclick: () => { menue.hidden = true; starte(S.stil); } }, "🤖 Bot macht weiter");
  const mitKnopf = mk("button", { type: "button", class: "zb-mit-kn", onclick: () => { menue.hidden = true; mitschauen(); } }, "📡 Mitschauen");
  menue.append(mk("h3", {}, "🤖 Zuschau-Bot"), mk("small", {}, "Der Bot spielt diese Mission in deinem Spielstand – du siehst ihm zu. Jederzeit „🙋 Ich übernehme“."),
    mk("div", { class: "zb-stile" }, ...stilKnoepfe), losKnopf, mitKnopf,
    mk("small", {}, "📡 Mitschauen: andere Geräte (iPhone, iPad, PC) sehen den Lauf live mit – ohne Anmeldung, nur per Code oder Link."));
  document.body.append(menue);
  function menueZeigen() {
    for (const b of stilKnoepfe) b.classList.toggle("an", b.dataset.stil === S.stil);
    menue.hidden = false;
    const r = knopf.getBoundingClientRect(), w = menue.offsetWidth || 280;   // unter dem 🤖-Knopf
    menue.style.right = "auto"; menue.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - w - 8, r.right - w))) + "px"; menue.style.top = Math.round(r.bottom + 8) + "px";
  }

  // Leiste
  const nameEl = mk("b", { class: "zb-name" }), pauseKn = mk("button", { type: "button", class: "zb-pause", "aria-label": "Pause/Weiter (Spiel und Bot)" }, "⏸");
  const tempoKn = [1, 2, 4].map((n) => mk("button", { type: "button", "data-t": String(n), "aria-label": "Tempo " + n + "×" }, n + "×"));
  const uebernKn = mk("button", { type: "button", class: "zb-uebern", "aria-label": "Ich übernehme", title: "Ich übernehme: der Bot hört sofort auf" }, "🙋", mk("span", { class: "lang" }, " Ich übernehme"));
  const textEl = mk("div", { class: "zb-text", "aria-live": "polite" });
  const mitLeisteKn = mk("button", { type: "button", class: "zb-mitk", "aria-label": "Mitschauen", title: "Mitschauen: Code und QR-Code für andere Geräte" }, "📡");
  mitLeisteKn.onclick = () => mitschauen();
  const leiste = mk("div", { id: "zb-leiste", role: "region", "aria-label": "Zuschau-Bot" }, mk("div", { class: "zb-z1" }, nameEl, pauseKn, mk("span", { class: "zb-tempo" }, ...tempoKn), mitLeisteKn, uebernKn), textEl);
  leiste.hidden = true; document.body.append(leiste);
  pauseKn.onclick = () => ctx.setzeTempo(ctx.tempo() > 0 ? 0 : ctx.letztesTempo());
  for (const b of tempoKn) b.onclick = () => ctx.setzeTempo(Number(b.dataset.t));
  uebernKn.onclick = () => stoppe("Spieler übernimmt");

  knopf.onclick = () => { if (S.an) stoppe("Spieler übernimmt"); else if (menue.hidden) menueZeigen(); else menue.hidden = true; };
  document.addEventListener("pointerdown", (e) => {
    if (!e.isTrusted) return;   // nur echte Eingaben (vom Spieler), nicht die Klicks des Bots
    const t = e.target;
    if (t?.closest?.("#zb-leiste, #zb-menue, #b-bot")) return;
    if (!menue.hidden) menue.hidden = true;
    if (S.an) S.hinweisBis = performance.now() + 2500;
  }, true);

  // Leiste sitzt knapp über Armee-Zeile, Truppenleiste, Zoom-Knöpfen (wo sie waagrecht im Weg stehen) und – am Handy – über dem Info-Fenster
  function leisteLage() {
    const b = leiste.getBoundingClientRect(), vh = window.innerHeight;
    let basis = vh - 70;
    for (const sel of ["#armee", "#truppen", ".zoom", ".tempo"]) {
      const e = document.querySelector(sel);
      if (!e || e.hidden) continue;
      const r = e.getBoundingClientRect();
      if (r.width && r.height && r.left < b.right - 1 && r.right > b.left + 1 && r.top > vh * 0.3) basis = Math.min(basis, r.top);
    }
    if (window.innerWidth < 900 && document.body.classList.contains("info-offen")) { const i = document.getElementById("info")?.getBoundingClientRect(); if (i && i.height) basis = Math.min(basis, i.top); }
    const bottom = Math.round(vh - basis + 8) + "px";
    if (leiste.style.bottom !== bottom) leiste.style.bottom = bottom;
  }
  function anzeige() {
    mitKnopf.textContent = M.lauf ? "📡 Mitschauen läuft · " + M.lauf.code : "📡 Mitschauen";
    mitLeisteKn.classList.toggle("an", !!M.lauf);
    knopf.classList.toggle("an", S.an);
    knopf.textContent = S.an ? "🙋" : "🤖";
    knopf.title = S.an ? "Ich übernehme: der Bot hört sofort auf" : "Zuschau-Bot: dem Bot beim Spielen zusehen";
    knopf.setAttribute("aria-label", S.an ? "Ich übernehme" : "Zuschau-Bot");
    leiste.hidden = !S.an;
    if (S.an) leisteLage();
    if (!S.an) { zeigerEl.hidden = true; return; }
    nameEl.replaceChildren("🤖", mk("span", { class: "lang" }, " Bot"), " (" + S.stil + ")");
    const t = ctx.tempo();
    pauseKn.textContent = t > 0 ? "⏸" : "▶";
    for (const b of tempoKn) b.classList.toggle("an", Number(b.dataset.t) === t);
    const du = performance.now() < S.hinweisBis;
    textEl.classList.toggle("du", du);
    const roh = du ? "Du klickst – der Bot macht weiter" : t === 0 ? "Pause – Spiel und Bot warten" : (S.text || "schaut sich um …");
    if (textEl.textContent !== roh) { textEl.textContent = roh; textEl.title = roh; }
  }
  setInterval(anzeige, 200);

  // ---------- Zeiger ----------
  const faktor = () => tempoFaktorBot(ctx.tempo());
  function setzeZeiger(p) { S.zeiger = p; zeigerEl.style.transform = "translate(" + Math.round(p.x - HOTSPOT.x) + "px," + Math.round(p.y - HOTSPOT.y) + "px)"; }
  function zeigerStart() {
    zeigerEl.hidden = false;
    if (!S.zeiger) { const r = knopf.getBoundingClientRect(); setzeZeiger(r.width ? mitteVon(r) : { x: window.innerWidth / 2, y: 80 }); }
  }
  const gilt = (n) => S.an && S.lauf === n;
  async function fahreZu(getZiel, n) {
    zeigerStart();
    const von = { ...S.zeiger };
    let ziel = getZiel() || von;
    const dauer = zeigerDauer(Math.hypot(ziel.x - von.x, ziel.y - von.y), ctx.tempo()), t0 = performance.now();
    await new Promise((ok) => {
      const schritt = () => {
        if (!gilt(n)) return ok();
        const p = Math.min(1, (performance.now() - t0) / dauer);
        ziel = getZiel() || ziel;
        setzeZeiger(zeigerPunkt(von, ziel, p));
        if (p >= 1) ok(); else raf(schritt);
      };
      raf(schritt);
    });
  }
  async function klickRing(n) {
    if (!gilt(n)) return;
    const r = mk("div", { class: "zb-ring" });
    r.style.left = S.zeiger.x + "px"; r.style.top = S.zeiger.y + "px";
    document.body.append(r); setTimeout(() => r.remove(), 600);
    zeigerEl.classList.add("druck");
    mitKlick();
    await warte(Math.round(160 / faktor()));
    zeigerEl.classList.remove("druck");
  }
  // Wartet, bis der Bot handeln darf (Pause/Dialog vorbei). false = Bot wurde gestoppt oder Mission zu Ende.
  async function frei(n) {
    while (gilt(n)) {
      if (ctx.zustand().mission?.ende) return false;
      if (darfHandeln(lage())) return true;
      await warte(120);
    }
    return false;
  }
  const dialogOffen = () => !!document.querySelector(".k-overlay, #film");
  const lage = (extra = {}) => ({ an: S.an, ende: !!ctx.zustand().mission?.ende, dialog: dialogOffen(), tempo: ctx.tempo(), beschaeftigt: false, faellig: false, ...extra });

  // ---------- Karte ----------
  const kartenRect = () => ansicht.cv.getBoundingClientRect();
  const platzPunkt = (g, p) => { const q = ansicht.pixelVonKachel(p.x + 0.5, p.y + 0.5), r = kartenRect(); return { x: r.left + q.x, y: r.top + q.y }; };
  const gebietPunkt = (g) => { const q = ansicht.pixelVonKachel(g.mitte.x + 0.5, g.mitte.y + 0.5), r = kartenRect(); return { x: r.left + q.x, y: r.top + q.y }; };
  function sichtbar(pt) {
    const sf = ctx.sichtfeld ? ctx.sichtfeld() : { rechts: 0, unten: 0 }, r = kartenRect();
    return pt.x > r.left + 30 && pt.x < r.left + ansicht.vw - (sf.rechts || 0) - 30 && pt.y > r.top + 100 && pt.y < r.top + ansicht.vh - (sf.unten || 0) - 100;
  }
  async function kameraFertig(n) { const t0 = performance.now(); while (gilt(n) && ansicht.tw && performance.now() - t0 < 1800) await warte(40); }

  // ---------- Ausführen ----------
  const findeKnopf = (wert) => document.querySelector('#info [data-bot="' + wert + '"]');
  const lagerSig = () => JSON.stringify(ctx.zustand().lager);
  async function klickeKnopf(n, suche) {   // Zeiger zum Knopf, Klick; gibt den Knopf zurück, wenn geklickt wurde
    let kn = suche();
    if (!kn || kn.disabled) return null;
    try { kn.scrollIntoView({ block: "nearest" }); } catch (_) { /* egal */ }
    await fahreZu(() => { const b = suche(); return b ? mitteVon(b.getBoundingClientRect()) : null; }, n);
    if (!(await frei(n))) return null;
    await klickRing(n);
    kn = suche();
    if (!kn || kn.disabled) return null;
    kn.click();
    return kn;
  }
  async function platzAktion(a, weg, n) {
    const g = karte.gebiete.find((x) => x.id === a.gid), p = g?.bauplaetze[a.nr];
    if (!g || !p) return null;
    const z = ctx.zustand();
    const gewaehlt = () => ansicht.auswahl?.typ === "bauplatz" && ansicht.auswahl.id === a.gid && ansicht.auswahl.nr === a.nr;
    if (!gewaehlt()) {
      if (!sichtbar(platzPunkt(g, p)) || detailStufe(ansicht.kamera) !== "nah") { ansicht.zoomZuPlatz(a.gid, a.nr); await kameraFertig(n); }
      if (!gilt(n)) return null;
      await fahreZu(() => platzPunkt(g, p), n);
      if (!(await frei(n))) return null;
      await klickRing(n);
      ansicht.waehle({ typ: "bauplatz", id: a.gid, nr: a.nr });   // wie ein Tipp aufs Feld
      S.botWahl = { id: a.gid, nr: a.nr };
      ansicht.zoomZuPlatz(a.gid, a.nr);                           // wie ctx „waehlePlatz“: Karte fährt zum Platz
      await warte(Math.round(320 / faktor()));
      if (!gilt(n)) return null;
    }
    if (weg.knopf === "arbeiter") return await arbeiterKlicks(a, n);
    const vorher = lagerSig(), b0 = z.bebaut[a.gid]?.[a.nr];
    const kn = await klickeKnopf(n, () => findeKnopf(weg.knopf));
    if (!kn) return null;
    const z2 = ctx.zustand(), b1 = z2.bebaut[a.gid]?.[a.nr];
    if (a.art === "bauen") return !!(b1 && b1.typ === a.typ && !b0);
    if (a.art === "ausbauen") return !!(b1 && b1.bau);
    return lagerSig() !== vorher;
  }
  async function arbeiterKlicks(a, n) {
    const arb = () => ctx.zustand().bebaut[a.gid]?.[a.nr]?.arbeiter ?? 0;
    for (let i = 0; i < 12 && gilt(n); i++) {
      const jetzt = arb();
      if (jetzt === a.anzahl) return true;
      const wert = jetzt < a.anzahl ? "arbeiter+" : "arbeiter-";
      const kn = await klickeKnopf(n, () => findeKnopf(wert));
      if (!kn || arb() === jetzt) return null;
    }
    return arb() === a.anzahl ? true : null;
  }
  async function gebietAktion(a, weg, n) {
    const g = karte.gebiete.find((x) => x.id === a.gid);
    if (!g) return null;
    const gewaehlt = () => ansicht.auswahl?.typ === "gebiet" && ansicht.auswahl.id === a.gid;
    if (!gewaehlt()) {
      if (!sichtbar(gebietPunkt(g))) { ansicht.hinzoomen(a.gid); await kameraFertig(n); }
      if (!gilt(n)) return null;
      await fahreZu(() => gebietPunkt(g), n);
      if (!(await frei(n))) return null;
      await klickRing(n);
      ansicht.waehle({ typ: "gebiet", id: a.gid });
      S.botWahl = { id: a.gid, nr: null };
      await warte(Math.round(320 / faktor()));
      if (!gilt(n)) return null;
    }
    const vorher = lagerSig();
    const kn = await klickeKnopf(n, () => findeKnopf(weg.knopf));
    if (!kn) return null;
    return a.art === "besetzen" ? ctx.zustand().besitz[a.gid] === "spieler" : lagerSig() !== vorher;
  }
  async function faehigkeitAktion(a, n) {
    const sel = () => [...document.querySelectorAll("#faehig button.fk")].find((b) => b.getAttribute("aria-label") === a.name);
    const kn = await klickeKnopf(n, sel);
    return kn ? true : null;
  }
  async function armeeAktion(a, n) {
    const g = karte.gebiete.find((x) => x.id === a.ziel?.gid);
    const armeeKn = document.getElementById("b-armee"), fertigKn = document.getElementById("b-fertig");
    let geklickt = false;
    if (armeeKn && !armeeKn.hidden) { geklickt = !!(await klickeKnopf(n, () => (armeeKn.hidden ? null : armeeKn))); if (!gilt(n)) return false; }
    if (g) {
      if (!sichtbar(gebietPunkt(g))) { ansicht.hinzoomen(g.id); await kameraFertig(n); }
      if (!gilt(n)) return false;
      await fahreZu(() => gebietPunkt(g), n);
      if (!(await frei(n))) return false;
      await klickRing(n);
    }
    const ok = S.bot.ausfuehren(a);   // der Befehl genau so, wie ihn der Bot gedacht hat (kein Umweg-Dialog)
    if (g && ok) ansicht.befehlsmarker?.(g.mitte.x + 0.5, g.mitte.y + 0.5, ctx.zustand().besitz[g.id] === "spieler" ? "gehen" : "angriff");
    if (geklickt && fertigKn && !fertigKn.closest("[hidden]")) await klickeKnopf(n, () => (fertigKn.closest("[hidden]") ? null : fertigKn));
    S.dirty = true;
    return ok;
  }
  // Eine Absicht ausführen. Gibt zurück, ob sie geklappt hat (geht an den Bot-Generator zurück).
  async function fuehreAus(a, n) {
    const weg = oberflaechenWeg(a), z = ctx.zustand();
    z.botGespielt = true;
    S.text = absichtText(a);
    spurEintrag("aktion", "🤖 " + (a.text || a.art));
    if (weg.art === "direkt") { zaehle("direkt", a); const ok = S.bot.ausfuehren(a); S.dirty = true; await warte(Math.round(60 / faktor())); return ok; }
    let r = null;
    S.beschaeftigt = true;
    try {
      if (weg.art === "platz") r = await platzAktion(a, weg, n);
      else if (weg.art === "gebiet") r = await gebietAktion(a, weg, n);
      else if (weg.art === "faehigkeit") r = await faehigkeitAktion(a, n);
      else if (weg.art === "armee") r = await armeeAktion(a, n);
    } catch (e) { r = null; spurEintrag("fehler", "🤖 Zeigerfahrt: " + (e?.message || e)); }
    finally { S.beschaeftigt = false; }
    if (!gilt(n)) return false;
    if (weg.art === "armee") { zaehle("klick", a); return !!r; }
    if (r === true) { if (a.art === "handel" || a.art === "anheuern") S.postenOffen = true; zaehle("klick", a); await warte(Math.round(220 / faktor())); return true; }
    // Rückfall: die Oberfläche hat es nicht geschafft (Knopf nicht gefunden/gesperrt/anders gelaufen) → direkt über die Spiellogik
    zaehle("rueckfall", a);
    const ok = S.bot.ausfuehren(a);
    if (a.art === "besetzen" || a.art === "siegel") ansicht.setzeZustand(ctx.zustand());
    S.dirty = true;
    return ok;
  }

  // ---------- Schleife ----------
  function botNeu() {
    const z = ctx.zustand();
    S.bot = erzeugeBot({ karte, z, D: ctx.D, E: ctx.E, T: ctx.T, K: ctx.K, mission, stil: S.stil });
    S.botZ = z;
    S.bot.setzeJetzt(z.zeit || 0);
    S.bot.start();
    z.botGespielt = true;
  }
  async function schleife(n) {
    while (gilt(n)) {
      await warte(120);
      const z = ctx.zustand();
      if (z.mission?.ende) { stoppe("Mission beendet"); return; }
      if (!darfHandeln(lage())) continue;
      if (!S.bot || S.botZ !== z) botNeu();
      S.bot.setzeJetzt(z.zeit || 0);
      if (!entscheidungErlaubt(lage({ faellig: S.bot.entscheidungFaellig() }))) continue;
      let it, r;
      S.postenOffen = false;
      try { it = S.bot.entscheidung(); r = it.next(); } catch (e) { spurEintrag("fehler", "🤖 Bot: " + (e?.message || e)); S.bot.entscheidungFertig(); continue; }
      while (!r.done && gilt(n)) {
        if (!(await frei(n))) break;
        if (S.botZ !== ctx.zustand()) break;   // Mission neu gestartet o. ä.
        S.bot.setzeJetzt(ctx.zustand().zeit || 0);
        const ok = await fuehreAus(r.value, n);
        if (!gilt(n)) return;
        try { r = it.next(ok); } catch (e) { spurEintrag("fehler", "🤖 Bot: " + (e?.message || e)); break; }
      }
      if (!gilt(n)) return;
      if (S.botZ === ctx.zustand()) S.bot.entscheidungFertig();
      // Hat er in dieser Runde gehandelt/angeheuert, bleibt das Fenster des Postens offen: das nächste Geschäft (in ein paar Sekunden)
      // läuft dann im selben Fenster, statt es jedes Mal zu schließen und neu zu öffnen. Ohne weiteres Geschäft schließt es die nächste Runde.
      const w = ansicht.auswahl;
      if (S.postenOffen && S.botWahl) { S.postenOffen = false; if (S.dirty) { S.dirty = false; try { ansicht.setzeZustand(ctx.zustand()); ctx.nachAktion(); } catch (_) { /* egal */ } } continue; }
      if (S.botWahl && w && w.id === S.botWahl.id && (S.botWahl.nr == null ? w.typ === "gebiet" : w.typ === "bauplatz" && w.nr === S.botWahl.nr)) { await warte(Math.round(300 / faktor())); if (gilt(n) && ansicht.auswahl === w) ansicht.waehle(null); }
      S.botWahl = null;
      if (S.dirty) { S.dirty = false; try { ansicht.setzeZustand(ctx.zustand()); ctx.nachAktion(); } catch (_) { /* egal */ } }
    }
  }
  function starte(stil) {
    if (S.an) return;
    if (!ctx.zustand().mission || ctx.zustand().mission.ende) return;
    S.stil = BOT_STILE.includes(stil) ? stil : "normal";
    S.bot = null; S.botZ = null; S.text = ""; S.dirty = false; S.beschaeftigt = false; S.botWahl = null;
    S.an = true; const n = ++S.lauf;
    spurEintrag("aktion", "🤖 Bot macht weiter (" + S.stil + ")");
    try { ctx.zustand().botGespielt = true; ctx.speichere?.(); } catch (_) { /* egal */ }
    anzeige();
    schleife(n).catch((e) => { spurEintrag("fehler", "🤖 Schleife: " + (e?.message || e)); stoppe("Fehler"); });
    // Jeder Bot-Lauf meldet sich gleich als Lauf an – so steht er sofort im Admin unter „Testläufe“ (gemeldet 18.12.2026:
    // „Bot läuft, bei Testläufe sehe ich nichts“); 📡 zeigt dann nur noch Code/QR. Klappt es nicht (kein Testkonto o. ä.): still weiter.
    mitschauenAn().then(() => anzeige()).catch(() => { /* Bot läuft trotzdem */ });
  }
  function stoppe(grund) {
    if (!S.an) return;
    S.an = false; S.lauf++; S.beschaeftigt = false;
    spurEintrag("aktion", grund === "Spieler übernimmt" ? "🙋 Ich übernehme (Bot gestoppt)" : "🤖 Bot gestoppt: " + grund);
    for (const r of document.querySelectorAll(".zb-ring")) r.remove();
    zeigerEl.classList.remove("druck");
    anzeige();
    try { ctx.speichere?.(); } catch (_) { /* egal */ }
  }

  // ---------- Mitschauen (Etappe 2): dieses Gerät ist der LEITER ----------
  // Das Spiel ist nicht deterministisch (Wanduhr-dt, Bewohner-Simulation) – darum kein Gleichschritt: Der Leiter schickt alle ~4 s einen
  // Schnappschuss seines Spielstands und sofort kleine Ereignisse (Zeiger, Klick, Absicht, Tempo, Kamera; gebündelt höchstens 5 Pakete
  // pro Sekunde). Zuschauer (?zuschauen=CODE, zuschauer.js) rechnen dazwischen selbst weiter und übernehmen jeden neuen Schnappschuss.
  // „Ich übernehme“ beendet den Lauf NICHT: Spielt der Mensch weiter, schauen die anderen ihm zu (so kann man mitten im Bot-Lauf eingreifen,
  // etwas vorführen oder einen Fehler nachstellen, ohne dass die Zuschauer-Geräte neu verbunden werden müssen). Der Lauf endet erst mit
  // „Lauf beenden“, am Missionsende oder 30 min nach dem letzten Lebenszeichen (Server).
  const LAUF_KOPF = { "Content-Type": "application/json", "X-Skaldenfeld": "1" };
  const LAUF_SESSION = "skaldenfeld-lauf";   // sessionStorage: nach dem Neuladen derselben Mission läuft derselbe Lauf weiter
  const M = { lauf: null, puffer: ereignisPuffer(), standSendet: false, ereignisSendet: false, fehler: "", zuschauer: 0, standUhr: 0, tickUhr: 0, tickN: 0,
    letzteKamera: null, letztesTempo: null, letzterText: null, letzterZeiger: null, letzteBot: null, letzteAuswahl: undefined, endet: false };
  const laufAnfrage = (methode, pfad, body) => fetch("/api/lauf" + pfad, { method: methode, credentials: "same-origin", headers: { ...LAUF_KOPF, "X-Lauf-Schluessel": M.lauf?.schluessel || "" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const leiterText = () => (S.an ? S.text : "Mensch spielt");
  // Kachel unter dem Zeiger (nur wenn er über der Karte liegt, nicht über einem Fenster/Knopf)
  function zeigerKachel(p) {
    try {
      if (document.elementFromPoint(p.x, p.y) !== ansicht.cv) return null;
      const r = kartenRect(), k = ansicht._kachelVon(p.x - r.left, p.y - r.top);
      return k && Number.isFinite(k.x) ? { x: k.x, y: k.y } : null;
    } catch (_) { return null; }
  }
  // Liegt der Zeiger über einem Fenster/Knopf (nicht über der Karte)? Dann das Element unter ihm (data-bot bzw. id) mitschicken –
  // Bildschirmanteile taugen wegen anderer Gerätegrößen nicht, der Zuschauer setzt den Zeiger auf dasselbe Element in seinem Layout.
  function zeigerAnker(p) {
    try { const t = document.elementFromPoint(p.x, p.y); return !t || t === ansicht.cv ? null : elementAnker(t); } catch (_) { return null; }
  }
  function mitKlick() {
    if (!M.lauf || !S.zeiger) return;
    const e = zeigerDaten("klick", S.zeiger, window.innerWidth, window.innerHeight, zeigerKachel(S.zeiger), zeigerAnker(S.zeiger));
    if (e) M.puffer.schiebe(e);
  }
  async function sendeStand() {
    if (!M.lauf || M.standSendet) return;
    M.standSendet = true;
    try {
      const z = ctx.zustand();
      M.puffer.schiebe(auswahlDaten(ansicht.auswahl));   // alle 4 s erneut: wer später dazukommt, sieht das offene Fenster
      const r = await laufAnfrage("PUT", "/" + M.lauf.code + "/stand", { spielzeit: z.zeit || 0, stand: ctx.abbild ? ctx.abbild() : "", kamera: kameraDaten(ansicht.kamera),
        tempo: ctx.tempo(), absicht: leiterText(), bot: { an: S.an, stil: S.stil } });
      if (r.ok) { const j = await r.json().catch(() => ({})); M.fehler = ""; M.zuschauer = j.zuschauer | 0; }
      else if (r.status === 404 || r.status === 410 || r.status === 403) mitschauenAus("Der Lauf ist nicht mehr gültig");
      else if (r.status === 413) M.fehler = "Spielstand zu groß für den Lauf (über 3 MB)";
      else M.fehler = "Server meldet " + r.status;
    } catch (_) { M.fehler = "Keine Verbindung zum Server"; }
    finally { M.standSendet = false; }
  }
  async function sendeEreignisse() {
    if (!M.lauf || M.ereignisSendet || !M.puffer.laenge()) return;
    const paket = M.puffer.nimm();
    M.ereignisSendet = true;
    try {
      const r = await laufAnfrage("POST", "/" + M.lauf.code + "/ereignis", { ereignisse: paket });
      if (!r.ok) { if (r.status === 404 || r.status === 410 || r.status === 403) mitschauenAus("Der Lauf ist nicht mehr gültig"); else M.puffer.zurueck(paket); }
    } catch (_) { M.puffer.zurueck(paket); }
    finally { M.ereignisSendet = false; }
  }
  // Alle 200 ms: Änderungen (Zeiger, Tempo, Absicht, Bot an/aus, Kamera) einsammeln und das Paket senden
  function mitTakt() {
    if (!M.lauf) return;
    M.tickN++;
    if (S.an && S.zeiger && (!M.letzterZeiger || M.letzterZeiger.x !== S.zeiger.x || M.letzterZeiger.y !== S.zeiger.y)) {
      M.letzterZeiger = { x: S.zeiger.x, y: S.zeiger.y };
      const e = zeigerDaten("zeiger", S.zeiger, window.innerWidth, window.innerHeight, zeigerKachel(S.zeiger), zeigerAnker(S.zeiger));
      if (e) M.puffer.schiebe(e);
    }
    { // geöffnetes Info-Fenster (Gebiet, Bauplatz/Baumenü, Gebäude …): bei jeder Änderung melden; Mensch und Bot
      const aw = auswahlDaten(ansicht.auswahl), sig = JSON.stringify(aw);
      if (sig !== M.letzteAuswahl) { M.letzteAuswahl = sig; M.puffer.schiebe(aw); }
    }
    const t = ctx.tempo(); if (t !== M.letztesTempo) { M.letztesTempo = t; M.puffer.schiebe({ art: "tempo", tempo: t }); }
    const tx = leiterText(); if (tx !== M.letzterText) { M.letzterText = tx; M.puffer.schiebe({ art: "absicht", text: tx }); }
    const bot = S.an ? "an:" + S.stil : "aus"; if (bot !== M.letzteBot) { M.letzteBot = bot; M.puffer.schiebe({ art: "bot", an: S.an, stil: S.stil }); }
    if (M.tickN % 2 === 0) {   // Kamera nur alle 400 ms prüfen
      const k = kameraDaten(ansicht.kamera);
      if (k && kameraGeaendert(M.letzteKamera, k)) { M.letzteKamera = k; M.puffer.schiebe({ art: "kamera", x: k.x, y: k.y, rel: k.rel }); }
    }
    sendeEreignisse();
    if (ctx.zustand().mission?.ende && !M.endet) {   // Missionsende beendet den Lauf (vorher noch der Endstand, damit Zuschauer den Ausgang sehen)
      M.endet = true;
      const art = ctx.zustand().mission.ende.art;
      sendeStand().then(() => mitschauenBeenden("Mission beendet (" + (art === "sieg" ? "Sieg" : "Niederlage") + ")"));
    }
  }
  function mitschauenAus(hinweis) {
    clearInterval(M.standUhr); clearInterval(M.tickUhr);
    try { sessionStorage.removeItem(LAUF_SESSION); } catch (_) { /* egal */ }
    M.lauf = null; M.zuschauer = 0; M.endet = false; M.letzterZeiger = M.letzteKamera = M.letztesTempo = M.letzterText = M.letzteBot = null; M.letzteAuswahl = undefined;
    M.fehler = hinweis || "";
    mitFenster.hidden = true; anzeige();
    if (hinweis) spurEintrag("aktion", "📡 Mitschauen beendet: " + hinweis);
  }
  async function mitschauenBeenden(grund) {
    if (!M.lauf) return;
    try { await laufAnfrage("POST", "/" + M.lauf.code + "/ende", { grund }); } catch (_) { /* der Server beendet nach 30 min ohnehin */ }
    mitschauenAus("");
  }
  function mitTakteStarten() {
    clearInterval(M.standUhr); clearInterval(M.tickUhr);
    M.standUhr = setInterval(sendeStand, 4000); M.tickUhr = setInterval(mitTakt, 200);
    sendeStand();
  }
  // Lauf anlegen (oder nach dem Neuladen fortsetzen). Gibt { code } zurück oder wirft mit einem Text für den Menschen.
  async function mitschauenAn() {
    if (M.lauf) return M.lauf;
    try {   // fortsetzen: derselbe Lauf dieser Mission aus dieser Sitzung, wenn er noch lebt
      const alt = JSON.parse(sessionStorage.getItem(LAUF_SESSION) || "null");
      if (alt && alt.mission === mission.id && CODE_MUSTER.test(alt.code || "") && alt.schluessel) {
        const r = await fetch("/api/lauf/" + alt.code, { cache: "no-store" });
        if (r.ok && !(await r.json()).ende) { M.lauf = alt; mitTakteStarten(); return M.lauf; }
      }
    } catch (_) { /* neu anlegen */ }
    let r;
    try { r = await fetch("/api/lauf", { method: "POST", credentials: "same-origin", headers: LAUF_KOPF, body: JSON.stringify({ mission: mission.id }) }); }
    catch (_) { throw new Error("Keine Verbindung zum Server"); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 401 ? "Zum Mitschauen bitte mit einem Testkonto anmelden" : r.status === 403 ? "Mitschauen gibt es nur für Testkonten" : j.fehler || "Fehler " + r.status);
    M.lauf = { code: j.code, schluessel: j.schreibschluessel, mission: mission.id };
    try { sessionStorage.setItem(LAUF_SESSION, JSON.stringify(M.lauf)); } catch (_) { /* egal */ }
    M.endet = false; M.fehler = ""; M.letzterZeiger = M.letzteKamera = M.letztesTempo = M.letzterText = M.letzteBot = null; M.letzteAuswahl = undefined;
    mitTakteStarten();
    spurEintrag("aktion", "📡 Mitschauen gestartet (Code " + j.code + ")");
    return M.lauf;
  }

  // Fenster: Code, QR-Code, Link
  const codeEl = mk("div", { class: "zb-mit-code" }), qrEl = mk("div", { class: "zb-mit-qr" }), linkEl = mk("input", { readonly: "", "aria-label": "Link zum Mitschauen" });
  const statusEl = mk("div", { class: "zb-mit-status", "aria-live": "polite" });
  const kopierKn = mk("button", { type: "button", onclick: async () => { try { await navigator.clipboard.writeText(linkEl.value); statusEl.textContent = "Link kopiert"; } catch (_) { linkEl.select(); statusEl.textContent = "Bitte den markierten Link kopieren"; } } }, "Link kopieren");
  const beendenKn = mk("button", { type: "button", class: "gefahr", onclick: () => mitschauenBeenden("Vom Leiter beendet") }, "Lauf beenden");
  const zuKn = mk("button", { type: "button", onclick: () => { mitFenster.hidden = true; } }, "Schließen");
  const mitFenster = mk("div", { id: "zb-mit", role: "dialog", "aria-label": "Mitschauen" },
    mk("div", { class: "zb-mit-box" }, mk("h3", {}, "📡 Mitschauen"),
      mk("div", { class: "zb-mit-text" }, "Auf iPhone, iPad oder PC den Link öffnen oder den QR-Code scannen – ohne Anmeldung. Die Geräte sehen diesen Lauf live mit (nur zuschauen)."),
      codeEl, qrEl, linkEl, mk("div", { class: "zb-mit-kn" }, kopierKn, beendenKn, zuKn), statusEl));
  mitFenster.hidden = true; document.body.append(mitFenster);
  mitFenster.addEventListener("pointerdown", (e) => { if (e.target === mitFenster) mitFenster.hidden = true; });
  function mitFensterFuellen() {
    if (!M.lauf) return;
    const link = zuschauLink(location.origin, M.lauf.code);
    codeEl.textContent = M.lauf.code; linkEl.value = link;
    try { const q = qrcode(0, "M"); q.addData(link); q.make(); qrEl.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); qrEl.hidden = false; } catch (_) { qrEl.replaceChildren(); qrEl.hidden = true; }
    statusEl.classList.toggle("fehler", !!M.fehler);
    statusEl.textContent = M.fehler || (M.zuschauer ? "📡 " + M.zuschauer + (M.zuschauer === 1 ? " Gerät schaut" : " Geräte schauen") + " zu" : "Noch niemand verbunden – der Lauf wird alle 4 s übertragen");
  }
  async function mitschauen() {   // Knopf „📡 Mitschauen“: Lauf anlegen (falls nötig) und das Fenster zeigen
    statusEl.classList.remove("fehler");
    try { await mitschauenAn(); mitFensterFuellen(); mitFenster.hidden = false; }
    catch (e) { codeEl.textContent = ""; qrEl.replaceChildren(); linkEl.value = ""; statusEl.classList.add("fehler"); statusEl.textContent = e.message || "Mitschauen ging nicht"; mitFenster.hidden = false; }
    anzeige();
  }
  setInterval(() => { if (!mitFenster.hidden) mitFensterFuellen(); }, 1000);

  anzeige();
  const handle = {
    start: starte, stopp: stoppe, laeuft: () => S.an, stil: () => S.stil, text: () => S.text,
    zeiger: () => S.zeiger, bot: () => S.bot, stat: () => S.stat,
    mitschauen, mitschauenBeenden, lauf: () => (M.lauf ? { code: M.lauf.code, zuschauer: M.zuschauer, fehler: M.fehler } : null),
  };
  if (botParam(location.search)) starte(botParam(location.search));
  return handle;
}
