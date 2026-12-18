// Mitschauen (Zuschau-Bot, Etappe 2): dieses Gerät ist ZUSCHAUER (Adresse ?zuschauen=CODE, kein Konto nötig).
// Der Leiter (zuschaubot.js) schickt alle ~4 s einen Schnappschuss seines Spielstands und sofort Ereignisse (Zeiger, Klick, Absicht,
// Tempo, Kamera). Hier läuft das Spiel zwischen den Schnappschüssen mit dem Tempo des Leiters selbst weiter (flüssig) und übernimmt bei
// jedem neuen den Stand des Leiters – nie zurückspulen, einfach übernehmen. Die Abweichung vorher (Spielzeit, Zahl der Einheiten und
// Gebäude) geht als Prüfwert an den Server und zeigt sich im Admin unter „Testläufe“.
//
// Zuschauer-Modus: nichts speichern (konto.js zuschauerAn: weder lokal noch zum Server, kein /api/aktiv – das spielende Gerät bekommt nie
// ein 409), kein Kampagnenfortschritt (missionEnde in heerfahrt.js tut hier nichts), keine Bedienung (Klicks auf Karte und Knöpfe werden
// geschluckt; Zoom, Verschieben, Vollbild bleiben).
import * as W from "../logik/wirtschaft.js";
import * as A from "../logik/armee.js";
import { begrenze } from "../logik/zoomkamera.js";
import { geraeteArt } from "./melder.js";
import { ZEIGER_SVG, ZEIGER_CSS, HOTSPOT } from "./zuschaubot.js";
import { zuschauParam, kameraFuer, zeigerZiel, standDiagnose, bandText, ankerSelektor, auswahlAusEreignis } from "./mitschauen.js";

export { zuschauParam };

const KOPF = { "Content-Type": "application/json", "X-Skaldenfeld": "1" };
const el = (tag, attr, ...kinder) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attr || {})) { if (k === "class") e.className = v; else e.setAttribute(k, v); } for (const c of kinder) e.append(c.nodeType ? c : document.createTextNode(String(c))); return e; };

// Zufällige Kennung dieses Geräts (der Server zählt Zuschauer je Gerät); pro Tab-Sitzung gleich, damit Neuladen nicht doppelt zählt
function geraetKennung() {
  try {
    let g = sessionStorage.getItem("skaldenfeld-zuschau-geraet");
    if (!g || !/^[A-Za-z0-9_-]{8,64}$/.test(g)) { g = Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => b.toString(16).padStart(2, "0")).join(""); sessionStorage.setItem("skaldenfeld-zuschau-geraet", g); }
    return g;
  } catch (_) { return "z" + Math.random().toString(16).slice(2, 12).padEnd(10, "0"); }
}
const KENNUNG = geraetKennung();

function seitenText(titel, text) {
  document.getElementById("zs-fehler")?.remove();
  document.body.append(el("div", { id: "zs-fehler", role: "alert", style: "position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:20px;background:#100d0b;color:#f0e7d6;font:700 16px/1.5 Nunito,sans-serif;text-align:center" },
    el("div", { style: "max-width:420px" }, el("div", { style: "font-size:40px" }, "👀"), el("h2", { style: "margin:8px 0;color:#e6bc52" }, titel), el("p", {}, text),
      el("a", { href: "./", style: "display:inline-block;margin-top:14px;color:#7fb4d4" }, "🗺 Zur Kampagne"))));
}

// Vor dem Spielstart: Lauf beim Server holen (Mission + neuester Schnappschuss). Gibt { code, mission, stand, ereignisNr, ende } zurück
// oder null (dann steht eine Fehlerseite da).
export async function zuschauerLaden(param) {
  if (!param || param.ungueltig) { seitenText("Ungültiger Code", "Der Code zum Mitschauen besteht aus 6 Zeichen (Buchstaben und Ziffern, ohne 0, O, 1, I)."); return null; }
  const art = geraeteArt();
  for (let i = 0; i < 20; i++) {
    let r;
    try { r = await fetch("/api/lauf/" + param.code + "?geraet=" + KENNUNG + "&art=" + encodeURIComponent(art), { cache: "no-store" }); }
    catch (_) { seitenText("Keine Verbindung", "Der Server ist gerade nicht erreichbar."); return null; }
    if (r.status === 404) { seitenText("Lauf nicht gefunden", "Zu diesem Code gibt es keinen Lauf (mehr). Läufe enden 30 Minuten nach dem letzten Lebenszeichen des Spielenden."); return null; }
    if (!r.ok) { seitenText("Fehler", "Der Server meldet " + r.status + "."); return null; }
    const j = await r.json().catch(() => null);
    if (j && j.stand && j.mission) return { code: param.code, mission: j.mission, stand: j.stand, ereignisNr: j.ereignisNr | 0, ende: j.ende };
    if (j && j.ende) { seitenText("Lauf beendet", "Dieser Lauf ist beendet" + (j.ende.grund ? " (" + j.ende.grund + ")" : "") + ", und es liegt kein Stand mehr bereit."); return null; }
    seitenText("Warte auf den Lauf …", "Der Lauf " + param.code + " ist angelegt, es kam aber noch kein Stand an. Das dauert meist nur ein paar Sekunden.");
    await new Promise((ok) => setTimeout(ok, 1000));
  }
  seitenText("Kein Stand", "Vom Lauf " + param.code + " kam in 20 Sekunden kein Stand an. Bitte später noch einmal öffnen.");
  return null;
}

const CSS = ZEIGER_CSS + `
#zs-band{position:fixed;z-index:40;left:0;right:0;top:var(--sat,0px);display:flex;flex-direction:column;gap:1px;padding:4px 10px 5px;background:rgba(18,28,38,.96);border-bottom:1px solid #3d5a70;color:#e6f1f8;font:700 13px/1.25 'Nunito',sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.45)}
#zs-band .zs-z1{display:flex;align-items:center;gap:8px;min-height:28px}
#zs-band .zs-titel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
@media (max-width:600px){#zs-band .zs-titel{white-space:normal;font-size:12px;line-height:1.2}}
#zs-band .zs-text{font-weight:600;font-size:12px;color:#b9d3e4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:15px}
#zs-band button{flex:none;min-height:30px;padding:0 10px;font:800 12px/1 'Nunito',sans-serif;color:#e6f1f8;background:#24384a;border:1px solid #4f7490;border-radius:8px;cursor:pointer}
#zs-band button.an{color:#10202c;background:linear-gradient(180deg,#9fd0ec,#6aa9cf)}
#zs-band.ende{background:rgba(60,32,24,.96);border-color:#a0564a}
body.zuschauer .kopfzeile{top:calc(var(--zs-h,48px) + var(--sat,0px) + 6px)}
body.zuschauer #tempo,body.zuschauer #b-neu,body.zuschauer #b-melder,body.zuschauer #b-app{opacity:.35}
body.zuschauer #karte{cursor:grab}
#zb-zeiger{transition:transform .35s cubic-bezier(.3,.1,.3,1),opacity .2s}
body.zuschauer .info .knopf,body.zuschauer .info .zurueck,body.zuschauer .info .p-link{opacity:.82;filter:saturate(.85)}   /* Bedienen geht nicht: leicht gedimmt */
body.zuschauer .info .inhalt{overscroll-behavior:contain}
`;
// Was darf ein Zuschauer bedienen? Alles andere wird geschluckt.
const ERLAUBT = "#zs-band, .zoom, #b-mehr, .me-menue, .vollbild-knopf, #ziele, #b-ziele, .titel a[href='./'], #versionshinweis, #zs-fehler";   // Hinweise (Version, Fehlerseite) nie sperren: die Sperre gilt nur für Karte und Spielknöpfe
const WISCHEN = /^(touchstart|touchend|pointerdown|pointerup|mousedown|mouseup)$/;   // im Info-Fenster darf man scrollen (Klicks bleiben tot)

// Zuschauer-Betrieb. ctx: { karte, ansicht, E, zustand(), setzeZustand(z), tempo(), setzeTempo(n) }; lauf: Ergebnis von zuschauerLaden
export function zuschauerStart(ctx, lauf) {
  const { ansicht } = ctx;
  const S = { code: lauf.code, standNr: lauf.stand.nr, seit: lauf.ereignisNr, folgen: true, bot: lauf.stand.bot || null, absicht: lauf.stand.absicht || "", ende: lauf.ende || null,
    fehler: "", fehlschlaege: 0, aus: false, holt: false, zeigerZeit: 0, zeigerE: null, auswahlSig: "", uebernommen: 0, diag: null, zustandEnde: false };

  document.body.classList.add("zuschauer");
  document.head.append(el("style", {}, CSS));

  // ---------- Band ----------
  const titel = el("span", { class: "zs-titel" }), text = el("div", { class: "zs-text", "aria-live": "polite" });
  const folgenKn = el("button", { type: "button", id: "zs-folgen", "aria-pressed": "true" });
  const band = el("div", { id: "zs-band", role: "status" }, el("div", { class: "zs-z1" }, titel, folgenKn), text);
  document.body.append(band);
  const hoehe = () => document.documentElement.style.setProperty("--zs-h", band.offsetHeight + "px");
  function anzeige() {
    titel.textContent = bandText({ code: S.code, bot: S.bot, tempo: ctx.tempo(), ende: S.ende || (S.zustandEnde ? { grund: "Mission beendet" } : null), fehler: S.fehler });
    titel.title = titel.textContent;
    text.textContent = S.ende ? "" : S.absicht;
    folgenKn.textContent = "📷 Kamera folgen: " + (S.folgen ? "ein" : "aus");
    folgenKn.classList.toggle("an", S.folgen); folgenKn.setAttribute("aria-pressed", String(S.folgen));
    band.classList.toggle("ende", !!(S.ende || S.zustandEnde));
    hoehe();
  }
  folgenKn.onclick = () => { S.folgen = !S.folgen; if (S.folgen && S.kamera) kameraSetzen(S.kamera, false); anzeige(); };
  const folgenAus = () => { if (S.folgen) { S.folgen = false; anzeige(); } };
  window.addEventListener("resize", hoehe);

  // ---------- Eingaben schlucken ----------
  const schlucken = (e) => {
    const t = e.target;
    if (t && t.closest && t.closest(ERLAUBT)) { if (e.type === "click" && t.closest(".zoom")) folgenAus(); return; }
    if (t && t.closest && t.closest("#info .inhalt") && WISCHEN.test(e.type)) return;
    if (t && t.id === "karte" && /^(pointer|mouse|touch|wheel|contextmenu)/.test(e.type)) { if (e.type === "pointerdown" || e.type === "wheel") folgenAus(); return; }   // Verschieben und Zoomen
    if ((e.type === "keydown" || e.type === "keyup") && !/^(Space|Enter)$/.test(e.code)) return;   // Tasten außer Leertaste/Enter stören nicht (Tab …)
    e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault();
  };
  for (const ev of ["click", "dblclick", "pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "keydown", "keyup", "contextmenu"])
    document.addEventListener(ev, schlucken, true);
  // Tippen auf die Karte wählt nichts aus (sonst ginge das Info-Fenster mit Bau-Knöpfen auf); Befehlsmodus gibt es nicht
  ansicht._tippe = () => {};
  const waehleEcht = ansicht.waehle.bind(ansicht);   // nur Ereignisse des Leiters öffnen Fenster; eigene Aufrufe tun nichts
  ansicht.waehle = () => {};

  // ---------- Zeiger ----------
  // Bleibt immer an seiner letzten Stelle stehen (kein Ausblenden nach Zeit, auch nicht bei Bot aus / Schnappschuss) und gleitet zur nächsten.
  // Über Fenstern/Knöpfen gilt der Anker (data-bot bzw. id): Mitte desselben Elements im eigenen Layout; über der Karte die Kachel.
  const zeigerEl = el("div", { id: "zb-zeiger" }); zeigerEl.innerHTML = ZEIGER_SVG; zeigerEl.hidden = true; document.body.append(zeigerEl);
  const kartenRect = () => ansicht.cv.getBoundingClientRect();
  const ankerEl = (e) => { const sel = ankerSelektor(e); if (!sel) return null; try { return document.querySelector(sel); } catch (_) { return null; } };
  function ankerMitte(e) {
    const t = ankerEl(e); if (!t) return null;
    const r = t.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
  }
  function zeigerPunkt(e) { return zeigerZiel(e, window.innerWidth, window.innerHeight, kartenRect(), (x, y) => ansicht.pixelVonKachel(x, y), ankerMitte); }
  function zeigerLege(p) {
    if (!p) return;
    zeigerEl.hidden = false;
    const t = "translate(" + Math.round(p.x - HOTSPOT.x) + "px," + Math.round(p.y - HOTSPOT.y) + "px)";
    if (zeigerEl.style.transform !== t) zeigerEl.style.transform = t;
  }
  function zeigerSetzen(e, ring) {
    S.zeigerE = e;
    // Knopf weiter unten im Fenster: dorthin scrollen, damit man genau den Knopf sieht, den der Bot drückt
    if (e.knopf) { const t = ankerEl(e); if (t) { try { t.scrollIntoView({ block: "nearest" }); } catch (_) { /* egal */ } } }
    const p = zeigerPunkt(e);
    if (!p) return;
    zeigerLege(p); S.zeigerZeit = performance.now();
    if (ring) {
      const r = el("div", { class: "zb-ring" }); r.style.left = p.x + "px"; r.style.top = p.y + "px"; document.body.append(r); setTimeout(() => r.remove(), 600);
      zeigerEl.classList.add("druck"); setTimeout(() => zeigerEl.classList.remove("druck"), 160);
    }
  }
  // Kamera, Fenster oder Bildschirmdrehung ändern, wo die Stelle liegt: letzte Zeigerangabe regelmäßig neu auf den Bildschirm rechnen
  setInterval(() => { if (S.zeigerE) zeigerLege(zeigerPunkt(S.zeigerE)); }, 250);

  // ---------- Fenster (Gebiet, Bauplatz/Baumenü, Gebäude …) spiegeln ----------
  function auswahlSetzen(e) {
    const a = auswahlAusEreignis(e, ctx.karte), sig = a ? a.typ + ":" + a.id + ":" + (a.nr ?? "") : "";
    if (sig === S.auswahlSig) return;   // der Leiter meldet die Auswahl alle 4 s erneut; unverändert = nichts tun (sonst springt das Fenster nach oben)
    S.auswahlSig = sig;
    try { waehleEcht(a); } catch (_) { /* Fenster ist nur Beigabe */ }
  }

  // ---------- Kamera ----------
  function kameraSetzen(d, sofort) {
    S.kamera = d;
    if (!S.folgen) return;
    try {
      const ziel = kameraFuer(ansicht.kamera, d, begrenze, ansicht.vw, ansicht.vh, ansicht.rahmen);
      if (sofort) { ansicht.tw = null; ansicht.kamera = ziel; ansicht.zeichneNeu(); } else ansicht._fahre(ziel, 450);
    } catch (_) { /* Kamera ist nur Beigabe */ }
  }

  // ---------- Schnappschuss übernehmen ----------
  // alterS = so viele Sekunden (Echtzeit) lag der Schnappschuss beim Server schon, als wir ihn geholt haben (Abfrage-Takt, Netz)
  function uebernehmen(st, erster, alterS = 0) {
    const neu = W.laden(st.stand, ctx.karte);
    if (!neu) { S.fehler = "Stand nicht lesbar"; return; }
    S.fehler = "";
    const eigen = ctx.zustand();
    // Der Leiter hat seitdem weitergespielt: um das Alter nachrechnen (Tempo × Sekunden), damit wir nicht hinterherhinken.
    // Prüfwert = Abweichung unserer eigenen Rechnung von dem, was der Leiter jetzt haben müsste.
    const nachholen = typeof ctx.vorspulen === "function" && st.tempo > 0 ? Math.min(12, Math.max(0, alterS) * st.tempo) : 0;
    const d = standDiagnose(W, A, eigen, neu);
    d.dSpielzeit = Math.round((d.dSpielzeit - nachholen) * 10) / 10;
    ctx.setzeZustand(neu);   // nie zurückspulen: der Stand des Leiters gilt, egal ob unsere Spielzeit vorne oder hinten lag
    if (nachholen > 0.2) { try { ctx.vorspulen(nachholen); } catch (_) { /* nur Feinschliff */ } }
    S.standNr = st.nr; S.uebernommen++; S.diag = d;
    if (st.bot !== undefined) S.bot = st.bot;
    S.absicht = st.absicht || "";
    if (typeof st.tempo === "number" && st.tempo !== ctx.tempo()) ctx.setzeTempo(st.tempo);
    if (st.kamera) { S.kamera = st.kamera; if (erster || S.folgen) kameraSetzen(st.kamera, !!erster); }
    if (!erster) fetch("/api/lauf/" + S.code + "/diagnose", { method: "POST", headers: KOPF, body: JSON.stringify({ geraet: KENNUNG, art: geraeteArt(), ...d }), keepalive: true }).catch(() => {});
    pruefeEnde();
  }
  function pruefeEnde() {
    const z = ctx.zustand();
    if (z?.mission?.ende && !S.zustandEnde) { S.zustandEnde = true; ctx.setzeTempo(0); }
  }

  // ---------- Ereignisse ----------
  function anwenden(e) {
    switch (e.art) {
      case "zeiger": zeigerSetzen(e, false); break;
      case "klick": zeigerSetzen(e, true); break;
      case "absicht": S.absicht = e.text || ""; break;
      case "tempo": if (e.tempo !== ctx.tempo()) ctx.setzeTempo(e.tempo); break;
      case "kamera": kameraSetzen(e, false); break;
      case "auswahl": auswahlSetzen(e); break;
      case "bot": S.bot = { an: !!e.an, stil: e.stil || "" }; break;   // Zeiger bleibt stehen
    }
  }

  // ---------- Abfrage jede Sekunde ----------
  let timer = 0;
  const plane = (ms = 1000) => { clearTimeout(timer); if (!S.aus) timer = setTimeout(abruf, ms); };
  async function abruf() {
    if (S.aus || S.holt) return;
    if (document.hidden) { plane(); return; }   // im Hintergrund nichts holen; beim Zurückkehren sofort (visibilitychange)
    S.holt = true;
    try {
      const r = await fetch("/api/lauf/" + S.code + "?seit=" + S.seit + "&stand=" + S.standNr + "&geraet=" + KENNUNG + "&art=" + encodeURIComponent(geraeteArt()), { cache: "no-store" });
      if (r.status === 404) { S.ende = { grund: "Lauf nicht mehr vorhanden" }; S.aus = true; anzeige(); return; }
      if (!r.ok) throw new Error("Status " + r.status);
      const j = await r.json();
      S.fehlschlaege = 0; if (S.fehler === "Verbindung unterbrochen") S.fehler = "";
      if (j.stand && j.stand.nr > S.standNr) uebernehmen(j.stand, false, typeof j.serverZeit === "number" && typeof j.stand.zeit === "number" ? Math.min(3, (j.serverZeit - j.stand.zeit) / 1000) : 0);
      // Ereignisse mit dem Abstand abspielen, den sie beim Leiter hatten (höchstens 1,5 s): sonst sähe man Fenster auf und zu im selben Augenblick
      const neue = (j.ereignisse || []).filter((e) => e.nr > S.seit);
      for (const e of neue) {
        S.seit = e.nr;
        const d = typeof e.zeit === "number" && typeof neue[0].zeit === "number" ? Math.min(1500, Math.max(0, e.zeit - neue[0].zeit)) : 0;
        if (d > 30) setTimeout(() => { try { anwenden(e); } catch (_) { /* nie stören */ } }, d); else anwenden(e);
      }
      if (typeof j.ereignisNr === "number" && j.ereignisNr < S.seit) S.seit = j.ereignisNr;   // Lauf wurde neu angelegt/gekürzt
      if (j.ende) { S.ende = j.ende; S.aus = true; if (ctx.tempo() !== 0) ctx.setzeTempo(0); }
    } catch (_) { if (++S.fehlschlaege >= 3) S.fehler = "Verbindung unterbrochen"; }
    finally { S.holt = false; anzeige(); plane(); }
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && !S.aus) { clearTimeout(timer); abruf(); } });   // iOS pausiert Seiten im Hintergrund: sofort nachholen
  window.addEventListener("pageshow", () => { if (!S.aus) { clearTimeout(timer); abruf(); } });
  setInterval(() => { pruefeEnde(); anzeige(); }, 500);

  // ---------- Start: Stand des Leiters ist schon geladen (heerfahrt.js); Tempo und Kamera angleichen ----------
  if (typeof lauf.stand.tempo === "number") ctx.setzeTempo(lauf.stand.tempo);
  if (lauf.stand.kamera) kameraSetzen(lauf.stand.kamera, true);
  anzeige();
  if (lauf.ende) { S.aus = true; ctx.setzeTempo(0); } else plane(300);

  return { code: S.code, geraet: KENNUNG, status: () => ({ standNr: S.standNr, seit: S.seit, folgen: S.folgen, bot: S.bot, absicht: S.absicht, ende: S.ende, fehler: S.fehler, uebernommen: S.uebernommen, diag: S.diag }),
    holeJetzt: () => { clearTimeout(timer); return abruf(); } };
}
