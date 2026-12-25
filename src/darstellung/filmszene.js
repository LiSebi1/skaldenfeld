// Filmszene im Spiel (Akt 1 und 2): spielt ein Drehbuch (src/daten/filmszenen.json) direkt in der echten Spielkarte ab.
// Kamerafahrt, laufende Figuren, Sprechblase über dem Jarl, Letterbox-Balken, warmes Licht. Das Spiel steht währenddessen (der Aufrufer
// stellt das Tempo auf 0). Überspringen: Knopf, Antippen oder Esc. Die Logik (Zeitplan, Interpolation) steht in
// ../logik/filmszene.js; hier ist nur die Anzeige.

import { zeitplan, kameraBei, figurenBei, sprechblaseBei, letterboxBei, lichtBei, blitzBei, wackelBei, nebelBei, festePosition, tempoBei, ort as ortAufloesen, istFertig, SPRECHER_ART } from "../logik/filmszene.js";
import { t as tr, tx } from "../sprache.js";
import { zeichneNebel } from "./nebel.js";

const STIL_ID = "filmszene-stil";
// Stil im Spielstil (Farben wie die Fenster: --gold, --text, Holzbraun; Schriften Grenze Gotisch + Nunito).
// Oben liegt immer var(--sat) darüber (iPad als App: der obere Streifen ist dort dunkel und verwischt).
const STIL = `
  body.filmszene-an > *:not(#karte):not(#filmszene):not(#fehler):not(.statusband) { opacity:0 !important; pointer-events:none !important; transition:opacity .35s ease }
  #filmszene { position:fixed; inset:0; z-index:80; overflow:hidden; -webkit-user-select:none; user-select:none; -webkit-touch-callout:none; cursor:pointer;
    --fs-balken:calc(var(--fs-h, 0px) * var(--fs-an, 0)); }
  #filmszene .fs-licht { position:absolute; inset:0; z-index:1; pointer-events:none; opacity:0; background:radial-gradient(ellipse at 50% 58%, rgba(255,214,130,.92) 0%, rgba(255,160,70,.55) 38%, rgba(255,110,40,.18) 72%, rgba(255,110,40,0) 100%) }
  #filmszene .fs-kalt { position:absolute; inset:0; z-index:1; pointer-events:none; opacity:0; background:radial-gradient(ellipse at 50% 55%, rgba(150,200,255,.30) 0%, rgba(60,120,210,.55) 55%, rgba(12,34,80,.85) 100%) }
  #filmszene .fs-nebel { position:absolute; inset:0; width:100%; height:100%; z-index:0; pointer-events:none }
  #filmszene .fs-balken { position:absolute; left:0; right:0; background:#07060a; pointer-events:none; }
  #filmszene .fs-oben { top:0; height:calc(var(--sat, 0px) + var(--fs-balken)); box-shadow:0 6px 18px rgba(0,0,0,.55) }
  #filmszene .fs-unten { bottom:0; height:calc(var(--sab, 0px) + var(--fs-balken)); box-shadow:0 -6px 18px rgba(0,0,0,.55) }
  #filmszene .fs-skip { position:absolute; z-index:3; right:calc(12px + var(--sar, 0px)); top:calc(var(--sat, 0px) + (var(--fs-h, 40px) - 34px) / 2); min-height:34px; padding:0 14px; border-radius:10px;
    border:1px solid #4a3a26; background:rgba(12,11,8,.72); color:var(--gold, #e6bc52); font:800 13px 'Nunito', sans-serif; cursor:pointer; opacity:calc(var(--fs-an, 0) * 1) }
  #filmszene .fs-skip:focus-visible { outline:2px solid var(--gold, #e6bc52); outline-offset:2px }
  #filmszene .fs-titel { position:absolute; z-index:2; left:calc(16px + var(--sal, 0px)); bottom:calc(var(--sab, 0px) + (var(--fs-h, 40px) - 22px) / 2); max-width:calc(100% - 32px); color:var(--text-dim, #a99a82);
    font:800 12px/22px 'Nunito', sans-serif; letter-spacing:.5px; opacity:calc(var(--fs-an, 0) * .9); white-space:nowrap; overflow:hidden; text-overflow:ellipsis }
  #filmszene .fs-blase { position:absolute; z-index:2; left:0; top:0; width:max-content; max-width:min(380px, calc(100vw - 24px)); padding:10px 14px 11px; border-radius:14px; pointer-events:none;
    background:linear-gradient(180deg, #2d231c, #1d1713); border:2px solid #7a5d33; box-shadow:0 8px 24px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,230,170,.12);
    color:var(--text, #f0e7d6); font:700 15px/1.35 'Nunito', sans-serif; opacity:0; transition:none }
  #filmszene .fs-blase b { display:block; margin-bottom:3px; font:700 17px/1 'Grenze Gotisch', serif; color:var(--gold, #e6bc52); text-shadow:0 2px 0 #12100b; letter-spacing:.5px }
  #filmszene .fs-blase::after { content:""; position:absolute; left:var(--fs-pfeil, 50%); width:14px; height:14px; margin-left:-7px; background:#1d1713; border:2px solid #7a5d33; transform:rotate(45deg) }
  #filmszene .fs-blase.feind { background:linear-gradient(180deg, #2f1a1a, #1c1010); border-color:#9a3a30 }
  #filmszene .fs-blase.feind b { color:#e2584a }
  #filmszene .fs-blase.feind::after { background:#1c1010; border-color:#9a3a30 }
  #filmszene .fs-blitz { position:absolute; inset:0; z-index:1; pointer-events:none; opacity:0; background:radial-gradient(ellipse at 50% 50%, rgba(255,255,255,1) 0%, rgba(205,235,255,.85) 55%, rgba(170,215,255,.5) 100%) }
  #filmszene .fs-blase.frost { max-width:min(470px, calc(100vw - 24px)); background:linear-gradient(180deg, rgba(20,44,66,.78), rgba(10,26,42,.78)); border-color:rgba(150,215,255,.75); text-align:center; color:#d6ecfb;
    box-shadow:0 0 22px rgba(120,195,255,.45), inset 0 0 14px rgba(150,215,255,.18); animation:fs-frost 2.6s ease-in-out infinite }
  #filmszene .fs-blase.frost b { color:#bfe4ff; font:700 18px/1 'Nunito', sans-serif; text-shadow:0 0 8px rgba(150,215,255,.8); margin-bottom:4px }
  #filmszene .fs-blase.frost::after { background:rgb(14,34,52); border-color:rgba(150,215,255,.75) }
  #filmszene .fs-runen { display:none; font:400 22px/1.3 "Segoe UI Historic","Noto Sans Runic","Apple Symbols","Segoe UI Symbol","Noto Sans Symbols","Noto Sans Symbols 2","Arial Unicode MS",serif; letter-spacing:2px; color:#e4f4ff; text-shadow:0 0 10px rgba(150,215,255,.9); margin-bottom:6px }
  #filmszene .fs-blase.frost .fs-runen { display:block }
  #filmszene .fs-blase.frost .fs-ueb { display:block; font-style:italic; font-weight:600; font-size:13px; color:#9ec8e2 }
  @keyframes fs-frost { 0%,100% { box-shadow:0 0 18px rgba(120,195,255,.35), inset 0 0 12px rgba(150,215,255,.12) } 50% { box-shadow:0 0 30px rgba(150,220,255,.7), inset 0 0 18px rgba(170,225,255,.28) } 40% { box-shadow:0 0 14px rgba(120,195,255,.3), inset 0 0 10px rgba(150,215,255,.1) } }
  #filmszene .fs-blase.fest::after { display:none }
  #filmszene .fs-blase.unten::after { bottom:-9px; border-top:0; border-left:0 }
  #filmszene .fs-blase.oben::after { top:-9px; border-bottom:0; border-right:0 }
  @media (max-width:599px) { #filmszene .fs-blase.frost { width:calc(100vw - 24px); max-width:calc(100vw - 24px); box-sizing:border-box } #filmszene .fs-blase { font-size:14px; padding:9px 12px 10px } #filmszene .fs-titel { font-size:11px } }
  @media (prefers-reduced-motion: reduce) { #filmszene .fs-blase.frost { animation:none } body.filmszene-an > *:not(#karte):not(#filmszene):not(#fehler):not(.statusband) { transition:none } }
`;

function stilEinfuegen() {
  if (document.getElementById(STIL_ID)) return;
  const s = document.createElement("style");
  s.id = STIL_ID; s.textContent = STIL;
  document.head.appendChild(s);
}

const el = (tag, klasse, ...kinder) => { const e = document.createElement(tag); if (klasse) e.className = klasse; for (const k of kinder) e.append(k); return e; };

// Spielt eine Szene ab. opt: { ansicht, karte, szene, titel?, jarl: () => {x,y}|null (wo der Jarl wirklich steht), bestie?: dasselbe für das Frostherz }
// Liefert ein Versprechen, das am Ende (oder beim Überspringen) erfüllt wird: { uebersprungen }.
export function spieleFilmszene(opt) {
  const { ansicht, karte, szene } = opt;
  stilEinfuegen();
  const plan = zeitplan(szene);
  const hilfen = {
    mitte: (id) => { const g = karte.gebiete.find((q) => q.id === id); return g ? { x: g.mitte.x + 0.5, y: g.mitte.y + 0.5 } : null; },
    echt: () => null,
  };
  const start = ansicht.kameraKachel();
  // Der echte Jarl steht beim Start fest: einmal merken (die Szene soll nicht springen, wenn sich seine Stelle ändert)
  const jarlStart = opt.jarl ? opt.jarl() : null;
  const bestieStart = opt.bestie ? opt.bestie() : null;
  hilfen.echt = (name) => (name === "jarl" ? jarlStart || start : name === "bestie" ? bestieStart : null);

  return new Promise((fertig) => {
    const wurzel = el("div"); wurzel.id = "filmszene"; wurzel.setAttribute("role", "dialog"); wurzel.setAttribute("aria-label", tr("Szene", "Scene"));
    const oben = el("div", "fs-balken fs-oben"), unten = el("div", "fs-balken fs-unten");
    const skip = el("button", "fs-skip", tr("Überspringen ✕", "Skip ✕")); skip.type = "button";
    skip.setAttribute("aria-label", tr("Szene überspringen", "Skip scene"));
    const titel = el("div", "fs-titel", opt.titel || "");
    const blase = el("div", "fs-blase unten"), blaseName = el("b"), blaseText = el("span", "fs-ueb"), blaseRunen = el("div", "fs-runen");
    blase.append(blaseName, blaseRunen, blaseText);
    const licht = el("div", "fs-licht"), kalt = el("div", "fs-kalt"), blitz = el("div", "fs-blitz");
    const nebelCv = szene.schritte.some((st) => st.nebel) ? el("canvas", "fs-nebel") : null;   // Nebelschwaden: ein Canvas in halber Auflösung, nur wenn die Szene Nebel hat
    const nebelCtx = nebelCv ? nebelCv.getContext("2d") : null, ruhig = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    wurzel.append(licht, kalt, ...(nebelCv ? [nebelCv] : []), blitz, oben, unten, titel, blase, skip);
    document.body.appendChild(wurzel);
    document.body.classList.add("filmszene-an");
    document.body.dataset.filmszene = "laeuft";

    let balkenH = 40;
    const messen = () => {
      const h = window.innerHeight;
      balkenH = Math.round(Math.max(40, Math.min(84, h * 0.09)));   // 9 % der Höhe, aber nie unter 40 (Knopf) und nie über 84 px
      wurzel.style.setProperty("--fs-h", balkenH + "px");
    };
    messen();
    window.addEventListener("resize", messen);
    if (nebelCv) { nebelCv.width = Math.max(2, Math.ceil(window.innerWidth / 2)); nebelCv.height = Math.max(2, Math.ceil(window.innerHeight / 2)); }

    ansicht.waehle?.(null);
    // Feindliche Figuren, die die Szene selbst hinstellt (z. B. Hrafnkel), werden als echte Einheit nicht noch einmal gezeichnet
    const eigene = new Set(); for (const st of szene.schritte) { if (st.figuren && (/^gegner_/.test(st.figuren.art) || st.figuren.art === "eisriese")) eigene.add(st.figuren.art); if (st.gegner && (st.gegner.art === "gegner_jarl" || (st.gegner.art === "eisriese" && st.gegner.verhalten === "faellt"))) eigene.add(st.gegner.art); if ((st.figuren || st.gegner)?.art === "fjordbestie") eigene.add("fjordbestie"); }   // Hrafnkel und der Eisriese stellt die Szene selbst hin (die echten bleiben verborgen)
    // Frostherz und Frost-Nest stehen an der Stelle des echten Lagers: das Lager (Bauplatz bis 1,5 Kacheln vom Boss) wird in der Szene nicht gezeichnet, sonst stünde alles doppelt
    const verbergeLager = [];
    for (const st of szene.schritte) if (st.gegner && (st.gegner.verhalten === "zerbricht" || st.gegner.art === "fjordbestie")) { const m = ortAufloesen({ gebiet: st.gegner.gebiet, versatz: st.gegner.versatz }, { mitte: (id) => { const q = karte.gebiete.find((z) => z.id === id); return q ? { x: q.mitte.x + 0.5, y: q.mitte.y + 0.5 } : null; } }), g = karte.gebiete.find((z) => z.id === st.gegner.gebiet); if (m && g) for (const p of g.bauplaetze) if (Math.hypot(p.x + 0.5 - m.x, p.y + 0.5 - m.y) < 1.5) verbergeLager.push({ gebiet: g.id, nr: p.nr }); }
    ansicht.szeneAn({ offen: true, verberge: true, verbergeTypen: [...eigene], verbergeLager });
    const t0 = performance.now();
    const beginn = t0;   // Eingaben in den ersten 0,5 s ignorieren (das Antippen, das die Szene gestartet hat)
    let plan_id = 0, aus = false, letzteBlase = -1, glatt = null, ts = 0, letzteZeit = performance.now();

    const beenden = (uebersprungen) => {
      if (aus) return;
      aus = true;
      cancelAnimationFrame(plan_id);
      window.removeEventListener("resize", messen);
      window.removeEventListener("keydown", taste, true);
      window.removeEventListener("keyup", sperre, true);
      wurzel.remove();
      document.body.classList.remove("filmszene-an");
      document.body.dataset.filmszene = "fertig";
      ansicht.setzeSzene([]);
      ansicht.szeneAus();
      fertig({ uebersprungen });
    };
    const uebersp = () => { if (performance.now() - beginn > 500) beenden(true); };
    const taste = (e) => {   // Esc überspringt, alle anderen Tasten (z. B. Leertaste = Pause) gehören der Szene nicht
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); uebersp(); return; }
      if (e.key === "Tab") return;
      e.preventDefault(); e.stopImmediatePropagation();
    };
    const sperre = (e) => { if (e.code === "Space") { e.preventDefault(); e.stopImmediatePropagation(); } };
    window.addEventListener("keydown", taste, true);
    window.addEventListener("keyup", sperre, true);
    wurzel.addEventListener("click", (e) => { e.stopPropagation(); uebersp(); });
    skip.addEventListener("click", (e) => { e.stopPropagation(); beenden(true); });
    wurzel.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
    wurzel.addEventListener("contextmenu", (e) => e.preventDefault());
    skip.focus({ preventScroll: true });

    const rahmen = () => {
      const jetzt = performance.now(); ts += Math.min(0.25, (jetzt - letzteZeit) / 1000) * tempoBei(plan, ts); letzteZeit = jetzt;   // Szenenzeit: beim Bruch des Riesen kurz in Zeitlupe (Rate 0,4)
      const t = ts;
      if (istFertig(plan, t)) { beenden(false); return; }
      const k = kameraBei(plan, t, start, hilfen);
      const wk = wackelBei(plan, t);
      ansicht.kameraSetzen(k.x + wk.x, k.y + wk.y, k.zoom);
      const figuren = figurenBei(plan, t, hilfen);
      ansicht.setzeSzene(figuren);
      licht.style.opacity = String(lichtBei(plan, t));
      kalt.style.opacity = String(lichtBei(plan, t, true));
      blitz.style.opacity = String(blitzBei(plan, t) * 0.9);
      if (nebelCtx) { const nb = nebelBei(plan, t); zeichneNebel(nebelCtx, nebelCv.width, nebelCv.height, t, { ...nb, reduziert: ruhig }); wurzel.dataset.nebel = nb.dichte.toFixed(2); }
      const lb = letterboxBei(plan, t);
      wurzel.style.setProperty("--fs-an", String(lb));
      if (lb > 0.5) titel.style.visibility = "visible"; else titel.style.visibility = "hidden";
      // Sprechblase: hängt über der Figur (Jarl), bleibt immer im Bild und unter dem oberen Balken
      const b = sprechblaseBei(plan, t);
      if (!b) { blase.style.opacity = "0"; letzteBlase = -1; }
      else {
        const frost = b.wer === "frost";
        const f = frost ? null : figuren.find((q) => q.art === (SPRECHER_ART[b.wer] || b.wer));
        if (b.nr !== letzteBlase) { letzteBlase = b.nr; blaseName.textContent = frost ? "❄" : b.wer === "jarl" ? tr("Jarl", "Jarl") : b.wer === "hrafnkel" ? "Hrafnkel" : b.wer; blaseRunen.textContent = frost ? (b.runen || "") : ""; }
        const text = tx(b, "text") || "";
        const n = Math.max(1, Math.ceil(text.length * b.anteil));
        blaseText.textContent = text.slice(0, n);
        // Platz für die ganze Blase reservieren (sonst wandert sie beim Tippen): Größe mit vollem Text messen
        if (blase.dataset.voll !== String(b.nr) + tx(b, "text")) { blase.className = "fs-blase" + (frost ? " frost fest" : b.wer === "hrafnkel" ? " feind" : ""); blase.dataset.voll = String(b.nr) + tx(b, "text"); blase.style.minWidth = ""; blase.style.minHeight = ""; blaseText.textContent = text; blase.dataset.breite = blase.offsetWidth; blase.dataset.hoehe = blase.offsetHeight; blaseText.textContent = text.slice(0, n); blase.style.minWidth = blase.dataset.breite + "px"; blase.style.minHeight = blase.dataset.hoehe + "px"; }
        const bw = Number(blase.dataset.breite) || blase.offsetWidth, bh = Number(blase.dataset.hoehe) || blase.offsetHeight;
        const vw = window.innerWidth, vh = window.innerHeight;
        const sat = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--sat")) || 0;
        let ax = vw / 2, ay = vh * 0.55;   // ohne Figur: Mitte des Bildes
        if (f) {
          const r = ansicht.cv.getBoundingClientRect(), p = ansicht.pixelVonKachel(f.x, f.y), z = ansicht.kamera.zoom;
          ax = r.left + p.x; ay = r.top + p.y - 34 * z * 0.9 - 6;   // über dem Kopf (Jarl ist etwa 34 Welteinheiten hoch)
        }
        const minOben = sat + balkenH + 10, maxUnten = vh - balkenH - 10;
        let links, y, lage = "unten";
        if (frost) {   // Stimme des Frosts: steht fest im Bild (oben mittig unter dem Balken), unabhängig von der Kamera – keine Bewegung, nur Ein-/Ausblenden
          const pos = festePosition(vw, bw, sat, balkenH); links = pos.x; y = pos.y; lage = "fest";
        } else {
          links = Math.max(10, Math.min(vw - bw - 10, ax - bw / 2));
          y = ay - bh - 12;   // Blase über der Figur, Pfeil unten
          if (y < minOben) { y = Math.min(maxUnten - bh, ay + 34 * ansicht.kamera.zoom * 0.9 + 18); lage = "oben"; }   // kein Platz oben: unter die Figur
          y = Math.max(minOben, Math.min(maxUnten - bh, y));
          // Das große Frostherz nie zudecken: läge die Blase über ihm, rückt sie unter seine Füße
          const bf = figuren.find((q) => q.art === "fjordbestie" && q.groesse);
          if (bf) {
            const r = ansicht.cv.getBoundingClientRect(), p = ansicht.pixelVonKachel(bf.x, bf.y), z = ansicht.kamera.zoom, bx = r.left + p.x, by = r.top + p.y;
            if (links < bx + 28 * z && links + bw > bx - 28 * z && y < by && y + bh > by - 46 * z) { y = Math.min(maxUnten - bh, by + 16); lage = "fest"; }
          }
          // Dämpfung: die Blase folgt ihrer Figur weich (Kamerafahrt und Wackeln lassen sie nicht zittern), Position in ganzen Pixeln
          const jetzt = performance.now();
          if (!glatt || glatt.nr !== b.nr) glatt = { nr: b.nr, x: links, y, t: jetzt };
          else { const k = 1 - Math.exp(-Math.min(0.1, (jetzt - glatt.t) / 1000) * 14); glatt.x += (links - glatt.x) * k; glatt.y += (y - glatt.y) * k; glatt.t = jetzt; }
          links = glatt.x; y = glatt.y;
        }
        blase.className = "fs-blase " + lage + (b.wer === "hrafnkel" ? " feind" : b.wer === "frost" ? " frost" : "");
        blase.style.transform = "translate(" + Math.round(links) + "px," + Math.round(y) + "px)";
        blase.style.setProperty("--fs-pfeil", Math.round(Math.max(18, Math.min(bw - 18, ax - links))) + "px");
        blase.style.opacity = String(b.alpha);
      }
      plan_id = requestAnimationFrame(rahmen);
    };
    plan_id = requestAnimationFrame(rahmen);
    // Sicherheitsnetz: bleibt der Tab im Hintergrund (rAF pausiert), endet die Szene trotzdem
    setTimeout(() => beenden(false), (plan.dauer + 40) * 1000);
  });
}
