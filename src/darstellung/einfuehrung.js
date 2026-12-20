// Geführte Einführung – Anzeige: Lichtkegel auf dem echten Bedienelement, Pfeil, Hinweis-Blase („Schritt n von 12“, 🔊 Vorlesen),
// „Einführung überspringen ✕“ mit Rückfrage und das Abschluss-Fenster (Abzeichen „Lehrling des Jarls“).
// Die Regeln (welcher Schritt wann erledigt ist, wohin der Lichtkegel zeigt) stehen in ../logik/einfuehrung.js;
// der Einstieg ins Spiel (Karte, Zustand, Speichern, Belohnung) in heerfahrt.js.
//
// Der Lichtkegel und der Pfeil fangen keine Klicks ab: Wer tippt, tippt auf das echte Bedienelement darunter.

import { t } from "../sprache.js";
import * as EF from "../logik/einfuehrung.js";

function el(tag, attr, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr || {})) {
    if (v === false || v == null) continue;
    if (k === "class") e.className = v; else if (k === "onclick") e.onclick = v; else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

const CSS = `
#ef{position:fixed;inset:0;z-index:31;pointer-events:none;font-family:'Nunito',system-ui,-apple-system,'Segoe UI',sans-serif;color:#f0e7d6;--ef-gold:#e6bc52;--ef-glut2:#ffb35c;--ef-holz3:#31261f}
#ef *{box-sizing:border-box}
#ef [hidden]{display:none!important}
#ef .ef-ring{position:fixed;border:3px solid var(--ef-gold);box-shadow:0 0 0 5000px rgba(11,9,8,.62),0 0 0 6px rgba(230,188,82,.25),0 0 30px rgba(230,188,82,.6);animation:ef-puls 1.6s ease-in-out infinite;pointer-events:none}
@keyframes ef-puls{50%{border-color:#ffd978;box-shadow:0 0 0 5000px rgba(11,9,8,.62),0 0 0 12px rgba(230,188,82,.08),0 0 40px rgba(230,188,82,.8)}}
#ef .ef-pfeil{position:fixed;width:34px;height:34px;margin:-17px 0 0 -17px;display:grid;place-items:center;font-size:28px;line-height:1;color:var(--ef-gold);filter:drop-shadow(0 2px 6px rgba(0,0,0,.85));pointer-events:none}
#ef .ef-pfeil span{display:block;animation:ef-schub 1s ease-in-out infinite}
@keyframes ef-schub{50%{transform:translateX(7px)}}
#ef .ef-blase{position:fixed;width:min(370px,calc(100vw - 24px));background:linear-gradient(180deg,rgba(43,33,26,.97),rgba(24,19,16,.97));border:1px solid rgba(230,188,82,.55);border-radius:16px;padding:12px 14px 11px;box-shadow:0 20px 50px rgba(0,0,0,.6);pointer-events:auto;animation:ef-ein .25s ease-out}
@keyframes ef-ein{from{opacity:0;transform:translateY(6px)}}
#ef .ef-kopf{display:flex;align-items:center;gap:8px;font-size:11.5px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:var(--ef-gold)}
#ef .ef-kopf .ef-ton{margin-left:auto;background:none;border:1px solid var(--ef-holz3);color:#f0e7d6;border-radius:8px;padding:2px 8px;font-size:14px;cursor:pointer;min-height:28px}
#ef .ef-kopf .ef-ton.an{border-color:var(--ef-gold)}
#ef h2{font-family:'Grenze Gotisch',Georgia,serif;font-size:clamp(20px,2.4vw,26px);line-height:1.1;margin:6px 0 4px;font-weight:700}
#ef .ef-text{margin:0 0 8px;font-weight:700;color:#e6dccb;font-size:clamp(13.5px,1.3vw,15px);line-height:1.4}
#ef .ef-hinweis{margin:0 0 8px;font-weight:800;font-size:13px;color:var(--ef-glut2)}
#ef .ef-hinweis.ok{color:#7ccf6f}
#ef .ef-weiter{display:block;width:100%;margin:2px 0 9px;border:0;border-radius:11px;padding:10px 12px;font:900 15px 'Nunito',system-ui,sans-serif;color:#2a1606;background:linear-gradient(180deg,#f2cf6a,#d99a2b);cursor:pointer;min-height:44px}
#ef .ef-punkte{display:flex;gap:4px;align-items:center}
#ef .ef-punkte i{flex:1 1 0;max-width:16px;min-width:6px;width:16px;height:5px;border-radius:3px;background:var(--ef-holz3)}
#ef .ef-punkte i.ok{background:var(--ef-gold)}
#ef .ef-punkte i.jetzt{background:var(--ef-glut2)}
#ef .ef-punkte span{margin-left:auto;font-size:12px;color:#b3a58d;font-weight:800;white-space:nowrap;padding-left:6px}
#ef .ef-ueber{position:fixed;right:calc(10px + var(--sar,0px));top:calc(78px + var(--sat,0px));background:rgba(11,9,8,.85);border:1px solid var(--ef-holz3);color:#d6c9b0;border-radius:10px;padding:8px 12px;font:800 13px 'Nunito',system-ui,sans-serif;cursor:pointer;pointer-events:auto;min-height:40px}
#ef .ef-ueber:hover,#ef .ef-ueber:focus-visible{color:#fff;border-color:var(--ef-gold);outline:none}
#ef .ef-ueber-klein{display:none;margin:9px 0 0;background:none;border:0;color:#b3a58d;font:800 12.5px 'Nunito',system-ui,sans-serif;cursor:pointer;padding:6px 0 0;text-decoration:underline;text-underline-offset:3px;pointer-events:auto}
#ef .ef-mitte{position:fixed;inset:0;display:grid;place-items:center;background:rgba(11,9,8,.7);padding:16px;pointer-events:auto;overflow:auto}
#ef .ef-dialog{width:min(430px,100%);background:linear-gradient(180deg,rgba(43,33,26,.98),rgba(24,19,16,.98));border:1px solid rgba(230,188,82,.5);border-radius:18px;padding:20px;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.7)}
#ef .ef-dialog h2{font-size:30px;margin:0 0 6px}
#ef .ef-dialog p{color:#e6dccb;font-weight:700;margin:0 0 16px;line-height:1.4}
#ef .ef-kn{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#ef .ef-dialog button{border-radius:12px;padding:12px 8px;font:900 15px 'Nunito',system-ui,sans-serif;cursor:pointer;min-height:46px}
#ef .ef-a{border:0;color:#2a1606;background:linear-gradient(180deg,#f2cf6a,#d99a2b)}
#ef .ef-b{background:#221b17;border:1px solid var(--ef-holz3);color:#f0e7d6}
#ef .ef-abz{display:inline-flex;flex-direction:column;align-items:center;gap:4px;margin:4px 0 12px}
#ef .ef-schild{width:72px;height:82px;display:grid;place-items:center;font-size:34px;background:linear-gradient(180deg,#f6dc8e,#d9a43a);clip-path:polygon(50% 0,100% 14%,100% 62%,50% 100%,0 62%,0 14%)}
#ef .ef-abz b{font-family:'Grenze Gotisch',Georgia,serif;font-size:22px;color:var(--ef-gold)}
#ef .ef-lohn{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-bottom:14px}
#ef .ef-lohn span{background:rgba(124,207,111,.12);border:1px solid rgba(124,207,111,.45);color:#7ccf6f;border-radius:999px;padding:5px 12px;font-weight:900;font-size:14px}
@media (max-width:699px){
  #ef .ef-ueber{display:none}
  #ef .ef-ueber-klein{display:inline-block}
  #ef .ef-blase{padding:10px 12px 9px}
  #ef h2{font-size:20px;margin:4px 0 3px}
}
@media (prefers-reduced-motion:reduce){#ef .ef-ring,#ef .ef-pfeil span,#ef .ef-blase{animation:none}}`;

function stil() {
  if (document.getElementById("ef-css")) return;
  const s = el("style", { id: "ef-css" }); s.textContent = CSS; document.head.appendChild(s);
}

const sichtbar = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && !e.closest("[hidden]") && getComputedStyle(e).visibility !== "hidden"; };
const imBild = (r) => r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;

// opt: {
//   daten            Inhalt von src/daten/einfuehrung.json
//   zustand()        aktueller Spielzustand
//   ansicht          GebietskarteAnsicht (Kamera, Auswahl, Bildschirmposition von Kacheln)
//   start            Schritt, bei dem es losgeht (1 = von vorn; beim Neuladen der gespeicherte)
//   befehlsmodus()   true, solange der Armee-Befehlsmodus offen ist
//   zieleOeffnen()   klappt die Zielliste auf (Schritt 12)
//   aufnahme(nr, text)  Erzähler-Aufnahme { datei, dauer } oder null;  spiele(aufnahme) → Handle { stop() } oder null
//   pause(an)        Spiel anhalten/fortsetzen, solange ein Fenster offen ist
//   beiSchritt(nr)   ein neuer Schritt beginnt (Spielstand sichern)
//   beiFertig()      alle zwölf Schritte erledigt  /  beiUeberspringen()  Rückfrage mit „Überspringen“ bestätigt
// }
export function einfuehrungAn(opt) {
  stil();
  document.getElementById("ef")?.remove();
  const { daten, ansicht } = opt;
  const gesamt = EF.anzahl(daten);
  const ui = { kameraBewegt: false, weiter: false };
  let nr = Math.min(Math.max(1, opt.start || 1), gesamt), seit = performance.now(), fertigT = 0, aus = false, dialog = false;
  let kam0 = null, stimme = null, aufn = null, scrollEl = null;

  const ring = el("div", { class: "ef-ring", hidden: true }), pfeil = el("div", { class: "ef-pfeil", hidden: true }, el("span", {}, "➤"));
  const ton = el("button", { type: "button", class: "ef-ton", "aria-label": t("Vorlesen", "Read aloud"), title: t("Vorlesen", "Read aloud"), hidden: true, onclick: () => (stimme ? stoppe() : sprich()) }, "🔊");
  const kopf = el("div", { class: "ef-kopf" }, el("span", { class: "ef-teil" }), ton);
  const titel = el("h2"), text = el("p", { class: "ef-text" }), hinweis = el("p", { class: "ef-hinweis", hidden: true });
  const weiter = el("button", { type: "button", class: "ef-weiter", hidden: true, onclick: () => { ui.weiter = true; pruefe(); } }, t("Weiter ›", "Next ›"));
  const punkte = el("div", { class: "ef-punkte" }, ...Array.from({ length: gesamt }, () => el("i")), el("span"));
  const klein = el("button", { type: "button", class: "ef-ueber-klein", onclick: () => ueberspringenFrage() }, t("Einführung überspringen ✕", "Skip introduction ✕"));
  const blase = el("div", { class: "ef-blase", role: "dialog", "aria-live": "polite", "aria-label": t("Einführung", "Introduction") }, kopf, titel, text, hinweis, weiter, punkte, klein);
  const ueber = el("button", { type: "button", class: "ef-ueber", onclick: () => ueberspringenFrage() }, t("Einführung überspringen ✕", "Skip introduction ✕"));
  const wurzel = el("div", { id: "ef" }, ring, pfeil, blase, ueber);
  document.body.appendChild(wurzel);

  // ----- Stimme -----
  function stoppe() { try { stimme?.stop(); } catch (_) { /* egal */ } stimme = null; ton.classList.remove("an"); }
  function sprich() {
    stoppe();
    if (!aufn) return;
    try { stimme = opt.spiele(aufn); } catch (_) { stimme = null; }
    if (stimme) { ton.classList.add("an"); const dauerMs = (aufn.dauer || 0) * 1000 + 400; const s = stimme; setTimeout(() => { if (stimme === s) { stimme = null; ton.classList.remove("an"); } }, dauerMs); }
  }

  // ----- Schritt anzeigen -----
  function zeigeSchritt() {
    const s = EF.schrittNach(daten, nr), tt = EF.schrittTexte(daten, s);
    seit = performance.now(); fertigT = 0; ui.weiter = false; ui.arbeiterStart = ui.arbeiterMin = null; kam0 = null; scrollEl = null;
    wurzel.querySelector(".ef-teil").textContent = t("📖 Einführung · ", "📖 Introduction · ") + tt.teil;
    titel.textContent = tt.titel; text.textContent = tt.text;
    hinweis.hidden = true; hinweis.classList.remove("ok");
    weiter.hidden = !s.weiter;
    punkte.querySelectorAll("i").forEach((p, i) => { p.className = i + 1 < nr ? "ok" : i + 1 === nr ? "jetzt" : ""; });
    punkte.querySelector("span").textContent = t("Schritt " + nr + " von " + gesamt, "Step " + nr + " of " + gesamt);
    blase.style.animation = "none"; void blase.offsetWidth; blase.style.animation = "";
    stoppe();
    aufn = opt.aufnahme ? opt.aufnahme(nr, tt.text) : null;
    ton.hidden = !aufn;
    if (aufn) sprich();   // erscheint der Ton erst nach dem ersten Tipp (Browser-Regel), wartet die Stimme darauf
    if (s.id === "gebiet") ansicht.waehle(null);                    // Schritt 2: erst jetzt zählt das Antippen
    if (s.id === "ziele") opt.zieleOeffnen?.();                     // Schritt 12: Zielliste aufklappen
    opt.beiSchritt?.(nr);
  }

  // ----- Prüfen -----
  function kameraBewegt() {
    const k = ansicht.kamera;
    if (!k) return false;
    if (!kam0) { if (!ansicht.tw && performance.now() - seit > 900) kam0 = { x: k.x, y: k.y, zoom: k.zoom }; return false; }   // Ausgangslage: erst nach der Kamerafahrt zu Beginn
    return Math.abs(k.zoom / kam0.zoom - 1) > 0.06 || Math.hypot(k.x - kam0.x, k.y - kam0.y) * k.zoom > 40;
  }
  function pruefe() {
    if (aus || dialog || fertigT) return;
    const s = EF.schrittNach(daten, nr);
    if (!s) return;
    if (s.id === "karte") ui.kameraBewegt = ui.kameraBewegt || kameraBewegt();
    ui.auswahl = ansicht.auswahl || null; ui.befehlsmodus = !!opt.befehlsmodus?.();
    EF.beobachte(s.id, opt.zustand(), ui);
    const b = EF.bedingung(s.id, { z: opt.zustand(), ui });
    if (b.ok) {   // erledigt: kurz „Geschafft!“, dann der nächste Schritt
      fertigT = performance.now();
      hinweis.textContent = t("✓ Geschafft!", "✓ Done!"); hinweis.classList.add("ok"); hinweis.hidden = false; weiter.hidden = true;
      setTimeout(naechster, 800);
    } else if (b.hinweis) { hinweis.textContent = b.hinweis; hinweis.classList.remove("ok"); hinweis.hidden = false; }
    else if (!hinweis.classList.contains("ok")) hinweis.hidden = true;
  }
  function naechster() {
    if (aus) return;
    if (nr >= gesamt) { stoppe(); aus = true; wurzel.querySelector(".ef-blase").hidden = true; ring.hidden = pfeil.hidden = ueber.hidden = true; opt.beiFertig?.(); return; }
    nr++; zeigeSchritt();
  }

  // ----- Lage von Lichtkegel, Pfeil und Blase (jedes Bild neu: Karte, Fenster und Zoom bewegen sich) -----
  // Punkt im Gebiet zum Antippen: nahe der Mitte, aber nicht auf einem Bauplatz (ein Tipp auf einen Bauplatz wählt den Platz, nicht das Gebiet)
  const punkte_ = new Map();
  function gebietPunkt(g) {
    if (punkte_.has(g.id)) return punkte_.get(g.id);
    const K = ansicht.karte, mx = g.mitte.x + 0.5, my = g.mitte.y + 0.5;
    let best = { x: mx, y: my }, bestWert = -Infinity;
    for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
      const x = Math.floor(mx) + dx, y = Math.floor(my) + dy;
      if (x < 1 || y < 1 || x >= K.breite - 1 || y >= K.hoehe - 1 || K.gebietVon[y * K.breite + x] !== g.index) continue;
      let nah = 99; for (const p of g.bauplaetze) nah = Math.min(nah, Math.hypot(p.x - x, p.y - y));
      const w = Math.min(nah, 4) - 0.25 * Math.hypot(dx, dy);
      if (w > bestWert) { bestWert = w; best = { x: x + 0.5, y: y + 0.5 }; }
    }
    punkte_.set(g.id, best); return best;
  }
  let abseits = null, abseitsSeit = 0, flugT = 0;   // Ziel auf der Karte, aber gerade nicht im Bild → nach kurzer Zeit fährt die Kamera hin
  function zielOrt(kand) {
    abseits = null;
    const cv = ansicht.cv.getBoundingClientRect();
    const kachelPx = Math.max(30, Math.min(64, (ansicht.kamera?.zoom || 1) * 13));
    for (const k of kand) {
      if (k.dom) {
        const e = [...document.querySelectorAll(k.dom)].find(sichtbar);
        if (!e) continue;
        if (e !== scrollEl && e.closest("#info")) { scrollEl = e; try { e.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (_) { /* älterer Browser */ } }
        const r = e.getBoundingClientRect();
        if (imBild(r)) return { rund: false, x: r.left - 6, y: r.top - 6, b: r.width + 12, h: r.height + 12 };
      } else {
        let p = null;
        if (k.platz) { const g = ansicht.karte.gebiete.find((q) => q.id === k.platz.gebiet), pl = g?.bauplaetze[k.platz.nr]; if (pl) p = ansicht.pixelVonKachel(pl.x + 0.5, pl.y + 0.5); }
        else if (k.gebiet) { const g = ansicht.karte.gebiete.find((q) => q.id === k.gebiet); if (g) { const q = gebietPunkt(g); p = ansicht.pixelVonKachel(q.x, q.y); } }
        if (!p) continue;
        const cx = cv.left + p.x, cy = cv.top + p.y, rad = k.gebiet ? kachelPx * 1.6 : kachelPx;
        // außerhalb des Bildes oder verdeckt (Info-Fenster, Zoom-Knöpfe, Armee-Leiste …): oben auf dem Punkt muss die Karte selbst liegen
        const oben = cx < 4 || cy < 4 || cx > innerWidth - 4 || cy > innerHeight - 4 ? null : document.elementFromPoint(cx, cy);
        if (!oben || oben.id !== "karte") { abseits = abseits || k; continue; }
        return { rund: true, x: cx - rad, y: cy - rad, b: rad * 2, h: rad * 2 };
      }
    }
    return null;
  }
  function lege() {
    if (aus) return;
    const s = EF.schrittNach(daten, nr);
    const z = s && !dialog ? zielOrt(EF.ziele(s.id, { z: opt.zustand(), ui })) : null;
    if (s && s.id === "arbeiter") EF.beobachte(s.id, opt.zustand(), ui);
    ring.hidden = pfeil.hidden = !z || fertigT > 0;
    // Ziel liegt auf der Karte, ist aber nicht zu sehen (aus dem Bild gezogen, hinter dem Fenster): die Kamera fährt dorthin
    if (z || !abseits) abseitsSeit = 0;
    else {
      const jetzt = performance.now();
      if (!abseitsSeit) abseitsSeit = jetzt;
      if (jetzt - abseitsSeit > 1200 && jetzt - flugT > 4000 && !ansicht.tw && !dialog) {
        flugT = jetzt;
        if (abseits.platz) ansicht.zoomZuPlatz(abseits.platz.gebiet, abseits.platz.nr); else if (abseits.gebiet) ansicht.hinzoomen(abseits.gebiet);
      }
    }
    const vw = innerWidth, vh = innerHeight, bw = blase.offsetWidth, bh = blase.offsetHeight;
    let bx, by;
    const zr = z ? { l: z.x, t: z.y, r: z.x + z.b, b: z.y + z.h, mx: z.x + z.b / 2, my: z.y + z.h / 2 } : null;
    if (z) {
      Object.assign(ring.style, { left: z.x + "px", top: z.y + "px", width: z.b + "px", height: z.h + "px", borderRadius: z.rund ? "50%" : "14px" });
    }
    if (vw < 900) {   // Handy/Tablet hochkant (Info-Fenster ist ein Blatt unten): Blase oben oder unten – dort, wo das Ziel nicht ist
      const kopfUnten = Math.max(...["res", "ziele"].map((id) => { const e = document.getElementById(id); return e && !e.hidden ? e.getBoundingClientRect().bottom : 0; }), 56) + 8;
      const oben = zr ? zr.my > vh * 0.5 : false;
      bx = Math.round((vw - bw) / 2);
      by = oben ? Math.round(kopfUnten) : Math.round(vh - bh - 12 - (document.getElementById("tempo")?.offsetHeight || 0) - 8);
      if (!oben && zr && zr.b > by - 4 && zr.t < by + bh) by = Math.round(kopfUnten);   // das Ziel läge unter der Blase
      by = Math.max(8, Math.min(by, vh - bh - 8));
    } else if (zr) {   // Desktop/Tablet: neben dem Ziel, auf einer Seite mit Platz – nie über dem Ziel oder dem offenen Info-Fenster
      const luft = 26, minY = 70, info = document.getElementById("info"), ir = info && info.classList.contains("offen") ? info.getBoundingClientRect() : null;
      const kx = (x) => Math.max(10, Math.min(vw - bw - 10, x)), ky = (y) => Math.max(minY, Math.min(vh - bh - 10, y));
      const trifft = (c, r, pad) => c.x < r.r + pad && c.x + bw > r.l - pad && c.y < r.b + pad && c.y + bh > r.t - pad;
      const sperren = [{ l: zr.l, t: zr.t, r: zr.r, b: zr.b, pad: 14 }];
      if (ir && ir.width > 0) sperren.push({ l: ir.left, t: ir.top, r: ir.right, b: ir.bottom, pad: 6 });
      const imFenster = ir && ir.width > 0 && zr.mx > ir.left && zr.mx < ir.right;   // Ziel steckt im Info-Fenster: die Blase gehört links davon
      const vor = [...(imFenster ? [{ x: ir.left - bw - 16, y: zr.my - bh / 2 }] : []), { x: zr.r + luft, y: zr.my - bh / 2 }, { x: zr.l - luft - bw, y: zr.my - bh / 2 }, { x: zr.mx - bw / 2, y: zr.b + luft }, { x: zr.mx - bw / 2, y: zr.t - luft - bh },
        { x: zr.r + luft, y: zr.t - bh }, { x: zr.l - luft - bw, y: zr.t - bh }, { x: zr.r + luft, y: zr.b }, { x: zr.l - luft - bw, y: zr.b }].map((c) => ({ x: kx(c.x), y: ky(c.y) }));
      const c = vor.find((q) => !sperren.some((r) => trifft(q, r, r.pad))) || { x: kx(zr.mx - bw / 2), y: ky(vh - bh - 90) };
      bx = Math.round(c.x); by = Math.round(c.y);
    } else { bx = Math.round((vw - bw) / 2); by = Math.round(vh - bh - 90); }
    blase.style.left = bx + "px"; blase.style.top = by + "px";
    if (vw >= 700) {   // „Überspringen“ nie über dem Info-Fenster: links davon, solange es offen ist
      const info = document.getElementById("info"), ir = info && info.classList.contains("offen") ? info.getBoundingClientRect() : null;
      const rechts = ir && ir.width > 0 && ir.left > vw * 0.4 ? Math.round(vw - ir.left + 12) + "px" : "";   // (unter 900 px ist das Fenster ein Blatt unten – dann nichts verschieben)
      if (ueber.dataset.r !== rechts) { ueber.dataset.r = rechts; ueber.style.right = rechts; }
      // …und nie über der Zielliste (Schritt 12 klappt sie rechts oben auf): dann darunter
      const zl = document.getElementById("ziele"), zq = zl && !zl.hidden ? zl.getBoundingClientRect() : null, rechtsPx = parseInt(rechts, 10) || 10, br = ueber.offsetWidth, ho = ueber.offsetHeight;
      let oben = 78;
      if (zq && zq.width > 0 && vw - rechtsPx - br < zq.right && vw - rechtsPx > zq.left && oben < zq.bottom + 8 && oben + ho > zq.top - 8) oben = Math.round(zq.bottom + 8);
      if (ueber.dataset.o !== String(oben)) { ueber.dataset.o = String(oben); ueber.style.top = "calc(" + oben + "px + var(--sat,0px))"; }
    }
    if (z && !pfeil.hidden) {   // Pfeil am Rand des Lichtkegels, zeigt von der Blase auf das Ziel
      const dx = zr.mx - (bx + bw / 2), dy = zr.my - (by + bh / 2), len = Math.hypot(dx, dy) || 1, rx = z.b / 2, ry = z.h / 2;
      const rad = z.rund ? rx : Math.min(rx, ry) + Math.abs(dx / len) * Math.max(0, rx - ry) * 0.6;
      pfeil.style.left = Math.round(zr.mx - (dx / len) * (rad + 26)) + "px"; pfeil.style.top = Math.round(zr.my - (dy / len) * (rad + 26)) + "px";
      pfeil.style.transform = "rotate(" + Math.atan2(dy, dx) + "rad)";
    }
  }

  // ----- Überspringen mit Rückfrage -----
  function ueberspringenFrage() {
    if (aus || dialog) return;
    dialog = true; opt.pause?.(true);
    const zu = () => { m.remove(); dialog = false; opt.pause?.(false); };
    const m = el("div", { class: "ef-mitte", role: "dialog", "aria-modal": "true", "aria-label": t("Einführung überspringen?", "Skip the introduction?") },
      el("div", { class: "ef-dialog" }, el("h2", {}, t("Einführung überspringen?", "Skip the introduction?")),
        el("p", {}, t("Du kannst sie jederzeit im Startbildschirm unter „📖 Einführung“ wiederholen. Die Belohnung gibt es dann beim ersten Abschluss.",
          "You can repeat it any time on the start screen under “📖 Introduction”. The reward is given when you finish it for the first time.")),
        el("div", { class: "ef-kn" }, el("button", { type: "button", class: "ef-b", onclick: zu }, t("Weiter lernen", "Keep learning")),
          el("button", { type: "button", class: "ef-a", onclick: () => { stoppe(); aus = true; m.remove(); dialog = false; wurzel.remove(); clearInterval(takt); cancelAnimationFrame(bild); opt.beiUeberspringen?.(); } }, t("Überspringen", "Skip")))));
    wurzel.append(m);
    m.querySelector(".ef-b").focus();
  }

  const takt = setInterval(pruefe, 200);
  let bild = 0;
  const schleife = () => { lege(); bild = requestAnimationFrame(schleife); };
  zeigeSchritt(); pruefe(); schleife();

  return {
    schritt: () => nr,
    pruefe,
    stopp() { stoppe(); aus = true; clearInterval(takt); cancelAnimationFrame(bild); wurzel.remove(); },
    // Neustart von Schritt 1 (↻ Neu)
    vonVorn() { if (aus) return; nr = 1; zeigeSchritt(); },
    // Abschluss-Fenster: belohnung = { neu, ruhm } aus EF.belohnungVergeben; onMission / onStart: die zwei Wege hinaus
    abschluss({ neu, ruhm, abzeichen, onMission, onStart }) {
      wurzel.querySelector(".ef-blase").hidden = true; ring.hidden = pfeil.hidden = ueber.hidden = true; clearInterval(takt); cancelAnimationFrame(bild);
      opt.pause?.(true);
      const lohn = neu ? [el("span", {}, "+" + ruhm + t(" Clan-Ruhm", " Clan Renown")), el("span", {}, t("Abzeichen am Namen", "Badge on your name"))]
        : [el("span", {}, t("Belohnung schon erhalten", "Reward already received"))];
      wurzel.append(el("div", { class: "ef-mitte", role: "dialog", "aria-modal": "true", "aria-label": t("Einführung geschafft", "Introduction complete") },
        el("div", { class: "ef-dialog" },
          el("div", { class: "ef-abz" }, el("div", { class: "ef-schild" }, "📖"), el("b", {}, abzeichen)),
          el("h2", {}, t("Geschafft!", "Well done!")),
          el("p", {}, t("Du kennst jetzt Bauen, Arbeiter, Gebiete, Armee und Ruhm. Zeit für deine erste echte Mission.", "You now know building, workers, territories, army and renown. Time for your first real mission.")),
          el("div", { class: "ef-lohn" }, ...lohn),
          el("div", { class: "ef-kn" }, el("button", { type: "button", class: "ef-b", onclick: onStart }, t("⌂ Zum Start", "⌂ To the start")),
            el("button", { type: "button", class: "ef-a", onclick: onMission }, t("▶ Mission 1 starten", "▶ Start mission 1"))))));
    },
  };
}
