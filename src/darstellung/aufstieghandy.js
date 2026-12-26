// Freischalt-Baum am Handy, „Rang für Rang“ (gewählt von Sebastian am 26.12.2026): oben ein Reiter je Rang, darunter je Rang ein kleiner Baum mit Pfeilen, seitlich wischen.
// Quer liegt der Baum auf der Seite (von links nach rechts) und die Fußleiste steht rechts. Tablet und PC nutzen weiter die Ansicht in aufstieg.js; Plätze: ../logik/aufstieglage.js.
import { t, tx } from "../sprache.js";
import { FELDER } from "../logik/aufstiegdaten.js";
import { feld, fortschritt, rang, rangName, gemerkt } from "../logik/aufstieg.js";
import { handyLage, trennbar } from "../logik/aufstieglage.js";

export const HANDY = "(max-width:599px), (max-height:500px) and (max-width:1020px)";
export const HANDY_CSS = `
#aufstieg .ah-reiter,#aufstieg .ah-seiten{display:none}
#aufstieg.handy .af-rolle{display:none}
#aufstieg.handy .af-kopf{flex-wrap:nowrap;gap:10px;padding:calc(6px + var(--sat)) max(12px,var(--sar)) 6px max(12px,var(--sal))}
#aufstieg.handy .af-kopf h1{font-size:25px}#aufstieg.handy .af-kopf .ah-zahl{margin-left:auto;font-size:14px;text-align:right}#aufstieg.handy .ah-zahl .b{color:#ffe08a}
#aufstieg.handy .af-zu{flex:none;width:44px;padding:0;font-size:20px}
#aufstieg.handy .ah-reiter{flex:none;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(max-content,1fr);gap:5px;overflow-x:auto;scrollbar-width:none;padding:3px max(10px,var(--sar)) 8px max(10px,var(--sal))}#aufstieg .ah-reiter::-webkit-scrollbar,#aufstieg .ah-seiten::-webkit-scrollbar{display:none}
#aufstieg .ah-reiter button{position:relative;min-width:66px;min-height:48px;padding:3px 4px;border-radius:11px;border:2px solid transparent;background:linear-gradient(180deg,var(--m),var(--m2));color:#170d05;opacity:.74}
#aufstieg .ah-reiter button.zu{background:#2f261f;color:#cbbb9f;border-color:#463829;opacity:1}#aufstieg .ah-reiter button[aria-pressed=true]{border-color:#fff1cf;opacity:1}
#aufstieg .ah-reiter b{display:block;font:800 17px/1.15 'Grenze Gotisch',Georgia,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#aufstieg .ah-reiter button:not(.zu) b{text-shadow:0 1px 0 rgba(255,255,255,.28)}
#aufstieg .ah-reiter small{display:flex;gap:3px;justify-content:center;align-items:center;font-size:12px;line-height:1.2;font-weight:900}
#aufstieg .ah-reiter em{position:absolute;right:3px;bottom:4px;min-width:18px;height:18px;padding:0 4px;border-radius:9px;background:#ffe08a;color:#2a1606;border:2px solid #15100e;font:900 11px/14px 'Nunito',sans-serif;text-align:center}
#aufstieg .ah-schloss{width:12px;height:12px;flex:none}
#aufstieg.handy .ah-seiten{flex:1 1 0;min-height:0;display:flex;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;scrollbar-width:none;overscroll-behavior:contain;border-top:1px solid var(--rand)}
#aufstieg .ah-seite{position:relative;flex:0 0 100%;min-width:0;scroll-snap-align:start;scroll-snap-stop:always;overflow-x:hidden;overflow-y:auto;overscroll-behavior-y:contain;background:linear-gradient(180deg,var(--m3),transparent 60%)}
#aufstieg .ah-baum{position:relative;min-height:100%;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));grid-template-rows:repeat(var(--z),minmax(74px,1fr));gap:28px 14px;padding:14px 14px 16px}
#aufstieg .ah-baum.beschriftet{padding-top:28px}
#aufstieg .ah-baum>svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#aufstieg.handy .af-feld{grid-column:var(--hs) / span 2;grid-row:var(--hz);min-height:0;max-height:130px;padding:4px 2px 5px;gap:2px;border-color:var(--m2)}
#aufstieg.handy .af-feld img{flex:1 1 0;max-width:86%}#aufstieg.handy .af-feld strong{font-size:12.5px;line-height:1.08;margin:0;overflow-wrap:break-word;-webkit-hyphens:manual;hyphens:manual;max-width:100%}
#aufstieg.handy .af-feld .af-balken{width:80%;margin-top:1px}
#aufstieg.handy .af-feld.offen img{opacity:.88;filter:saturate(.75)}
#aufstieg.handy .af-feld.gesperrt{border-color:#40342a;background:#1a1411}#aufstieg.handy .af-feld.gesperrt img{filter:grayscale(1) brightness(.85);opacity:.8}#aufstieg.handy .af-feld.gesperrt strong{color:#bdad92}
#aufstieg.handy .af-feld.weg{border-color:#5fa9cf}#aufstieg.handy .af-feld.frei{border-color:var(--m)}
#aufstieg.handy .af-feld.bereit{border-color:#ffe08a;background:linear-gradient(180deg,#8a6524,#3a2910)}
#aufstieg.handy .af-feld[aria-pressed=true]{outline-offset:2px;box-shadow:0 0 22px rgba(143,211,244,.55)}
#aufstieg.handy .af-feld em{width:22px;height:22px;right:-6px;top:-6px;font-size:13px}#aufstieg.handy .af-feld em.b{background:#ffe08a}#aufstieg.handy .af-feld em.s{background:#2a211c;color:#cbbb9f}
#aufstieg .ah-fremd{position:relative;z-index:1;grid-column:var(--hs) / span 2;grid-row:var(--hz);align-self:start;justify-self:center;margin:-22px -20px 0;padding:0 5px;border-radius:7px;background:rgba(21,16,14,.82);font-size:12px;line-height:16px;font-weight:800;color:#cbbb9f;white-space:nowrap;pointer-events:none}
#aufstieg .ah-fremd.rechts{justify-self:end;margin-right:-6px}#aufstieg .ah-fremd.unten{align-self:end;margin-top:0;margin-bottom:-22px}#aufstieg .ah-fremd.da{color:#f0c960}
#aufstieg .ah-tor{grid-column:var(--hs) / span var(--hb);grid-row:var(--hz);align-self:center;min-width:0;min-height:52px;margin-left:14px;padding:4px 6px;border-radius:12px;border:2px dashed var(--nm);background:rgba(12,9,8,.5);line-height:1.1}#aufstieg .ah-tor.darunter{margin-left:0}
#aufstieg .ah-tor small{display:block;font-size:12px;font-weight:800;color:#cbbb9f}#aufstieg .ah-tor b{display:block;font:800 19px/1.1 'Grenze Gotisch',Georgia,serif;color:var(--nm)}
@media (max-height:700px){#aufstieg .ah-baum{grid-template-rows:repeat(var(--z),minmax(64px,1fr));gap:25px 14px;padding-bottom:10px}#aufstieg .ah-baum.beschriftet{padding-top:26px}}
#aufstieg.handy .af-fussin{flex-wrap:wrap;gap:8px 10px;padding:9px max(14px,var(--sar)) calc(9px + var(--sab)) max(14px,var(--sal))}
#aufstieg.handy .af-fussin img{width:50px;height:46px}#aufstieg.handy h3{font-size:20px}
#aufstieg.handy .af-wort{flex:1 1 60%;min-height:71px}#aufstieg.handy .af-wort p{font-size:13px;line-height:1.24;margin-top:1px}
#aufstieg.handy .af-los,#aufstieg.handy .af-ziel{flex:1 1 40%;min-height:46px;padding:2px 8px;line-height:1.15}
#aufstieg.handy.quer{display:grid;grid-template-columns:auto minmax(0,1fr) clamp(220px,31%,290px);grid-template-rows:auto minmax(0,1fr)}
#aufstieg.handy.quer .af-kopf{padding:calc(5px + var(--sat)) 4px 5px max(12px,var(--sal));width:auto;margin:0}#aufstieg.handy.quer .ah-zahl{display:none}
#aufstieg.handy.quer .ah-reiter{align-items:center;padding:calc(5px + var(--sat)) 10px 5px 6px}#aufstieg.handy.quer .ah-reiter button{min-height:46px}
#aufstieg.handy.quer .ah-seiten{grid-column:1 / span 2;grid-row:2}
#aufstieg.quer .ah-baum{grid-template-columns:repeat(var(--z),minmax(76px,1fr));grid-template-rows:repeat(6,minmax(28px,1fr));gap:19px 30px;padding:14px 16px calc(12px + var(--sab)) max(14px,var(--sal))}#aufstieg.quer .ah-baum.beschriftet{padding-top:26px}
#aufstieg.handy.quer .af-feld,#aufstieg.quer .ah-fremd{grid-column:var(--hz);grid-row:var(--hs) / span 2}#aufstieg.handy.quer .af-feld{max-height:none}
#aufstieg.quer .ah-tor{grid-column:var(--hz);grid-row:var(--hs) / span var(--hb);align-self:stretch;margin:14px 0 0}#aufstieg.quer .ah-tor.darunter{align-self:center;margin:0}#aufstieg.quer .ah-tor b{font-size:17px}
#aufstieg.quer .ah-fremd,#aufstieg.quer .ah-fremd.unten{align-self:start;justify-self:start;margin:-18px -28px 0 -4px}
#aufstieg.handy.quer .af-fuss{grid-column:3;grid-row:1 / span 2;min-height:0;overflow-y:auto;border-top:0;border-left:2px solid rgba(233,192,90,.55)}
#aufstieg.handy.quer .af-fussin{min-height:100%;flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:8px;padding:calc(10px + var(--sat)) max(12px,var(--sar)) calc(10px + var(--sab)) 12px}
#aufstieg.handy.quer .af-fussin img{width:auto;height:64px;align-self:center;flex:0 1 auto}#aufstieg.handy.quer .af-wort{flex:1 0 auto}#aufstieg.handy.quer .af-los,#aufstieg.handy.quer .af-ziel{flex:none}
@media (max-width:760px){#aufstieg.handy.quer{grid-template-columns:auto minmax(0,1fr) 208px}#aufstieg.handy.quer .af-kopf h1{display:none}#aufstieg.quer .ah-baum{column-gap:22px}#aufstieg.quer .ah-fremd{padding:0 2px}}
@media (prefers-reduced-motion:no-preference){#aufstieg.handy .af-feld.bereit:not(.neu){animation:ah-puls 1.5s ease-in-out infinite alternate}@keyframes ah-puls{from{box-shadow:0 0 6px rgba(255,196,70,.4)}to{box-shadow:0 0 0 3px rgba(255,208,96,.4),0 0 24px rgba(255,196,70,.85)}}}`;

const NS = "http://www.w3.org/2000/svg";
function schloss() { const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 20 20"); s.setAttribute("aria-hidden", "true"); s.setAttribute("class", "ah-schloss"); s.innerHTML = '<path d="M6 9V6.5a4 4 0 0 1 8 0V9" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="4" y="9" width="12" height="8.5" rx="2" fill="currentColor"/>'; return s; }

// o: { el, z, karte, bild(f), status(id), farben(rang), hoechster, zielKurz(bedingung), waehle(id) } → { reiter, seiten, zeichne({ wahl, neu, weg }), leer(), pfeile() }
export function handyBaum({ el, z, karte, bild, status, farben, hoechster, zielKurz, waehle }) {
  const reiter = el("div", { class: "ah-reiter", role: "group", "aria-label": t("Rang wählen", "Choose a rank") }), seiten = el("div", { class: "ah-seiten" });
  const raenge = Array.from({ length: hoechster }, (_, i) => i + 1), lagen = new Map(raenge.map((r) => [r, handyLage(r)])), blaetter = raenge.map((r) => el("div", { class: "ah-seite", style: farben(r) })), zuletzt = {};
  seiten.append(...blaetter);
  const frei = () => z.aufstieg.frei, ruhig = matchMedia("(prefers-reduced-motion: reduce)"), quer = () => innerWidth > innerHeight;
  let seite = 0, stand = null, warte = 0, gesperrt = 0;   // seite = gezeigter Rang (0 = noch nichts), stand = zuletzt gezeichnet

  const felderVon = (r) => FELDER.filter((f) => f.rang === r);
  function maleReiter() {
    const R = rang(frei()), rolle = reiter.scrollLeft;
    reiter.replaceChildren(...raenge.map((r) => {
      const l = felderVon(r), n = l.filter((f) => frei().includes(f.id)).length, b = l.filter((f) => status(f.id) === "bereit").length;
      return el("button", { type: "button", style: farben(r), class: r > R ? "zu" : null, "data-rang": r, "aria-pressed": String(seite === r), onclick: () => geh(r),
        "aria-label": t("Rang ", "Rank ") + r + ", " + rangName(r) + ", " + n + t(" von ", " of ") + l.length + t(" frei", " unlocked") + (b ? ", " + b + t(" bereit", " ready") : "") + (r > R ? t(", noch zu", ", locked") : "") },
        el("b", {}, r + " " + rangName(r)), el("small", {}, r > R ? schloss() : null, n + " / " + l.length), b ? el("em", { "aria-hidden": "true" }, String(b)) : null);
    }));
    reiter.scrollLeft = rolle;
    if (reiter.scrollWidth > reiter.clientWidth + 2) { const k = reiter.children[seite - 1]; if (k) reiter.scrollLeft = k.offsetLeft - (reiter.clientWidth - k.offsetWidth) / 2; }   // viele Ränge: der gezeigte bleibt sichtbar
  }
  function geh(r, sanft = true) { seiten.scrollTo({ left: (r - 1) * seiten.clientWidth, behavior: sanft && !ruhig.matches ? "smooth" : "auto" }); }

  function kachel(f, lage) {
    const s = status(f.id), p = fortschritt(f.bedingung, z, karte), [sp, ze] = lage.orte[f.id], fremd = f.braucht.filter((v) => feld(v).rang !== f.rang), fehlen = f.braucht.filter((v) => !frei().includes(v)), da = fremd.every((v) => frei().includes(v));
    const zahl = f.bedingung.art !== "merkmal", wort = s === "frei" ? t("frei", "unlocked") : s === "bereit" ? t("bereit", "ready") : s === "offen" ? (zahl ? p.ist + " / " + p.soll + " " : "") + zielKurz(f.bedingung) : fehlen.length ? t("gesperrt, nach ", "locked, after ") + fehlen.map((v) => tx(feld(v), "name")).join(", ") : t("gesperrt, ab Rang ", "locked, from rank ") + f.rang;
    const ort = `--hs:${sp};--hz:${ze}`, unten = f.braucht.some((v) => feld(v).rang === f.rang);
    return [el("button", { type: "button", class: "af-feld " + s + (stand.weg.has(f.id) && s !== "frei" ? " weg" : "") + (stand.neu === f.id ? " neu" : ""), "data-feld": f.id, style: ort, "aria-pressed": String(stand.wahl === f.id), "aria-label": tx(f, "name") + ", " + wort + (gemerkt(z, f.id) ? t(", dein Ziel", ", your goal") : ""), onclick: () => waehle(f.id) },
      el("img", { alt: "", src: bild(f), draggable: "false", decoding: "sync" }), el("strong", {}, trennbar(tx(f, "name"))), s === "offen" && zahl ? el("span", { class: "af-balken" }, el("i", { style: "width:" + (100 * p.ist) / p.soll + "%" })) : null,
      s === "frei" ? el("em", {}, "✓") : gemerkt(z, f.id) ? el("em", { class: "af-merk" }, "🎯") : s === "bereit" ? el("em", { class: "b" }, "!") : s === "gesperrt" ? el("em", { class: "s" }, schloss()) : null),
      fremd.length ? el("span", { class: "ah-fremd" + (da ? " da" : "") + (unten ? " unten" : "") + (sp === 5 ? " rechts" : ""), style: ort, "aria-hidden": "true" }, (da ? "✓ " : t("nach ", "after ")) + fremd.map((v) => tx(feld(v), "name")).join(", ")) : null];   // Vorgänger aus einem anderen Rang
  }
  function zeichne(neu) {
    stand = neu; const f = feld(neu.wahl), da = document.activeElement, merk = da?.dataset?.feld ? `[data-feld="${da.dataset.feld}"]` : da?.dataset?.rang ? `[data-rang="${da.dataset.rang}"]` : null, R = rang(frei()), wechsel = f.rang !== seite, erstes = !seite;
    zuletzt[f.rang] = f.id; if (wechsel) seite = f.rang;
    maleReiter();
    for (const [i, b] of blaetter.entries()) {
      const r = i + 1, lage = lagen.get(r), svg = document.createElementNS(NS, "svg"), T = lage.tor, rolle = b.scrollTop; svg.setAttribute("aria-hidden", "true");
      const oben = felderVon(r).some((q) => (quer() ? lage.orte[q.id][0] : lage.orte[q.id][1]) === 1 && q.braucht.some((v) => feld(v).rang !== r));
      b.replaceChildren(el("div", { class: "ah-baum" + (oben ? " beschriftet" : ""), style: "--z:" + lage.zeilen }, svg, felderVon(r).flatMap((q) => kachel(q, lage)),
        T ? el("button", { type: "button", class: "ah-tor" + (T.ze > lage.orte[T.von][1] ? " darunter" : ""), "data-tor": T.zu, style: `--hs:${T.sp};--hz:${T.ze};--hb:${T.breit};--nm:${farben(T.zu).match(/#\w+/)[0]}`, onclick: () => geh(T.zu) }, el("small", {}, R >= T.zu ? t("Weiter zu", "On to") : t("Öffnet", "Opens")), el("b", {}, t("Rang ", "Rank ") + T.zu + " " + rangName(T.zu))) : null));
      b.scrollTop = rolle;
    }
    pfeile();
    if (Math.abs(seiten.scrollLeft - (seite - 1) * seiten.clientWidth) > 2) { if (wechsel) gesperrt = performance.now() + 700; geh(seite, wechsel && !erstes); }
    if (wechsel) blaetter[seite - 1].querySelector(`[data-feld="${f.id}"]`)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
    if (merk && !da.isConnected) (reiter.querySelector(merk) || seiten.querySelector(merk))?.focus({ preventScroll: true });
  }

  // Pfeile: gerechnet wird immer wie im Hochformat (Zeilen von oben nach unten), quer werden nur die Achsen getauscht
  function pfeile() {
    const q = quer(), m = (x, y) => (q ? y + " " + x : x + " " + y);
    for (const [i, b] of blaetter.entries()) {
      const r = i + 1, baum = b.firstChild, svg = baum?.firstChild; if (!svg) continue;
      const kasten = (e) => { const l = e.offsetLeft, o = e.offsetTop, w = e.offsetWidth, h = e.offsetHeight, k = q ? { l: o, o: l, w: h, h: w } : { l, o, w, h }; return { ...k, r: k.l + k.w, u: k.o + k.h, x: k.l + k.w / 2, y: k.o + k.h / 2 }; };
      const lage = lagen.get(r), liste = felderVon(r), K = new Map(liste.map((f) => [f.id, kasten(baum.querySelector(`[data-feld="${f.id}"]`))])), tor = lage.tor && kasten(baum.querySelector("[data-tor]")), unten = [], oben = [];
      const zieh = (a, z, an, gewaehlt, versatz = 0) => {
        const pkt = [], S = 8; let ri = "u";
        if (z.o < a.u - 4) { ri = z.l >= a.r ? "r" : "l"; const y = Math.max(z.o + 12, Math.min(z.u - 12, a.y)); pkt.push([ri === "r" ? a.r : a.l, a.y], [ri === "r" ? a.r + 6 : a.l - 6, a.y], [ri === "r" ? a.r + 6 : a.l - 6, y], [ri === "r" ? z.l - S : z.r + S, y]); }
        else {
          const zx = z.l + 14 < a.x && a.x < z.r - 14 && !versatz ? a.x : z.x + versatz, zw = [...K.values()].some((k) => k !== a && k !== z && k.o >= a.u - 4 && k.u <= z.o + 4 && k.l < zx && zx < k.r), y1 = a.u + 11;
          if (zw) { const gx = z.l - 7; pkt.push([a.x, a.u], [a.x, y1], [gx, y1], [gx, z.o - 15], [zx, z.o - 15], [zx, z.o - S]); }   // ein Feld liegt dazwischen: durch die Lücke daneben
          else if (Math.abs(a.x - zx) < 2) pkt.push([a.x, a.u], [a.x, z.o - S]); else pkt.push([a.x, a.u], [a.x, y1], [zx, y1], [zx, z.o - S]);
        }
        const [ex, ey] = pkt[pkt.length - 1], sp = ri === "u" ? [[ex, ey + 7], [ex - 7, ey - 3], [ex + 7, ey - 3]] : ri === "r" ? [[ex + 7, ey], [ex - 3, ey - 7], [ex - 3, ey + 7]] : [[ex - 7, ey], [ex + 3, ey - 7], [ex + 3, ey + 7]];
        const p = "M" + pkt.map((o) => m(...o)).join("L"), f = gewaehlt ? "#8fd3f4" : an ? "#f0c960" : "#86725a";
        (gewaehlt ? oben : unten).push(`<path d="${p}" fill="none" stroke="#0a0706" stroke-width="8" stroke-linejoin="round"/><path d="${p}" fill="none" stroke="${f}" stroke-width="3.5" stroke-linejoin="round"/><path d="M${sp.map((o) => m(...o)).join("L")}Z" fill="${f}" stroke="#0a0706" stroke-width="1.5"/>`);
      };
      for (const f of liste) {
        const eigene = f.braucht.filter((v) => K.has(v));
        for (const v of eigene) { const a = K.get(v), b2 = K.get(f.id); zieh(a, b2, frei().includes(v), stand.wahl === v || stand.wahl === f.id, eigene.length > 1 ? Math.sign(a.x - b2.x) * 14 : 0); }
      }
      if (tor) zieh(K.get(lage.tor.von), tor, frei().includes(lage.tor.von), stand.wahl === lage.tor.von);
      svg.innerHTML = unten.join("") + oben.join("");
    }
  }

  // Kommt eine Seite zur Ruhe, zeigt die Fußleiste ein Feld dieses Rangs: das zuletzt gewählte, sonst ein bereites, sonst das erste offene
  seiten.addEventListener("scroll", () => {
    if (!stand || !seiten.clientWidth) return;
    clearTimeout(warte); warte = setTimeout(ruht, 140); if (performance.now() < gesperrt) return;
    const n = Math.max(1, Math.min(hoechster, Math.round(seiten.scrollLeft / seiten.clientWidth) + 1)); if (n !== seite) { seite = n; const a = document.activeElement?.dataset?.rang; maleReiter(); if (a) reiter.querySelector(`[data-rang="${a}"]`)?.focus({ preventScroll: true }); }
  }, { passive: true });
  function ruht() {
    if (!stand || !seiten.isConnected || !seiten.clientWidth) return;
    gesperrt = 0; const n = Math.round(seiten.scrollLeft / seiten.clientWidth) + 1; if (Math.abs(seiten.scrollLeft - (n - 1) * seiten.clientWidth) > 2) { warte = setTimeout(ruht, 140); return; }   // Finger liegt noch auf
    if (n !== seite) { seite = n; maleReiter(); } if (feld(stand.wahl).rang === n) return;
    const l = felderVon(n), von = (s) => l.find((f) => status(f.id) === s)?.id, alt = zuletzt[n];
    waehle(von("bereit") || (alt && status(alt) !== "frei" ? alt : null) || von("offen") || l[0].id);
  }
  // Wischen mit der Maus; der Klick am Ende soll dabei kein Feld wählen
  let ab = null;
  seiten.addEventListener("pointerdown", (e) => { ab = e.pointerType === "mouse" ? e.clientX : null; });
  seiten.addEventListener("click", (e) => { const d = ab == null ? 0 : e.clientX - ab; ab = null; if (Math.abs(d) < 50) return; e.stopPropagation(); e.preventDefault(); geh(Math.max(1, Math.min(hoechster, seite + (d < 0 ? 1 : -1)))); }, true);

  return { reiter, seiten, zeichne, pfeile, leer() { clearTimeout(warte); if (!stand) return; stand = null; seite = 0; reiter.replaceChildren(); for (const b of blaetter) b.replaceChildren(); } };
}
