// Startbildschirm (Variante C · Bildkarten): erscheint nach dem Laden/Anmelden vor der Kampagnenkarte.
// Oben Logo + Konto/Einstellungen, der Spruch, drei Bildkarten (Weiterspielen · Kampagne · Wochen-Rangliste), unten eine leise Zeile
// (mit „Mehrspieler“: die vier geplanten Arten, die Rangliste ist schon da, die anderen drei „bald“).
// Nur Darstellung – Auswahl und Texte stehen in ../logik/startseite.js. Wiederverwendet: Konto-Menü (kampagne.js), Neuigkeiten,
// Melder, Ton, Vollbild, App-Einladung.

import { startTexte, weiterspielen, spruch, mehrspielerArten, DISCORD_LINK } from "../logik/startseite.js";
import { kontoMenue } from "./kampagne.js";
import { zeigeNeuigkeiten, neuesSeitLetztemOeffnen, neuigkeitenGesehen } from "./neuigkeiten.js";
import { melderKnopfAn } from "./melder.js";
import { sprachUmschalter } from "./konto.js";
import { zeigeEinladung } from "./installieren.js";
import { t } from "../sprache.js";
import { ranglisteHolen, zeigeRangliste } from "./rangliste.js";
import { julAktiv, julWert, julSetzen } from "./schnee.js";
import { julZeit } from "../logik/weihnachten.js";

function el(tag, attr = {}, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attr || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kinder.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

// Bilder liegen unter web/bilder (Handy: die kleinen Fassungen)
const CSS = `
#startseite{--holz:#161311;--holz2:#221b17;--holz3:#31261f;--dim:#b3a58d;--glut:#f0872c;--glut2:#ffb35c;--fr:#8fd3f4;
  position:fixed;inset:0;z-index:40;overflow:auto;overflow-x:hidden;isolation:isolate;display:flex;flex-direction:column;background:var(--holz);color:var(--text);font:15px/1.45 'Nunito',system-ui,-apple-system,'Segoe UI',sans-serif}
#startseite *{box-sizing:border-box}
#startseite .st-bild{position:fixed;inset:0;z-index:-2;background:#0b1626 url(web/bilder/szene-fjord-poster.webp) center 35%/cover no-repeat}
#startseite::after{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:linear-gradient(180deg,rgba(11,9,8,.55) 0%,rgba(11,9,8,.05) 30%,rgba(11,9,8,.3) 55%,rgba(11,9,8,.96) 78%)}
#startseite .st-innen{width:100%;max-width:1100px;margin:0 auto;flex:none;padding-left:max(18px,var(--sal));padding-right:max(18px,var(--sar))}
#startseite .st-oben{display:flex;align-items:center;gap:10px;padding-top:calc(14px + var(--sat));padding-bottom:14px}
#startseite .st-oben img{width:42px;height:42px;border-radius:11px;flex:none}
#startseite .st-oben b{font:800 28px 'Grenze Gotisch',Georgia,serif;color:var(--gold);letter-spacing:.03em;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#startseite .st-alpha{font-size:10.5px;font-weight:900;letter-spacing:.12em;color:#1a0d02;background:linear-gradient(180deg,var(--glut2),var(--glut));border-radius:999px;padding:2px 8px;margin-right:auto}
#startseite .st-rund{flex:none;width:42px;height:42px;border-radius:50%;border:1px solid rgba(240,231,214,.2);background:rgba(22,19,17,.7);color:var(--text);font-size:18px;cursor:pointer;display:grid;place-items:center;padding:0}
#startseite .st-rund.an{border-color:rgba(104,194,88,.6)}
#startseite .st-rund:hover{border-color:var(--gold)}
#startseite .st-spruch{flex:1 0 auto;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;padding-top:24px;padding-bottom:18px}
#startseite .st-jul{margin:12px 0 0;font:700 clamp(17px,2.2vw,22px)/1.2 'Grenze Gotisch',Georgia,serif;letter-spacing:.03em;color:#e9f4fb;text-shadow:0 2px 14px rgba(0,0,0,.9),0 0 3px rgba(0,0,0,.7)}
#startseite .st-jul[hidden]{display:none}
#startseite .st-spruch h1{font:800 clamp(34px,5vw,58px)/1 'Grenze Gotisch',Georgia,serif;margin:0;text-shadow:0 4px 30px rgba(0,0,0,.8);max-width:12em;text-wrap:balance}
#startseite .st-spruch h1 em{font-style:normal;color:var(--glut2)}
#startseite .st-karten{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:14px;padding-bottom:18px}
#startseite .st-karte{position:relative;min-height:190px;border-radius:18px;overflow:hidden;border:1px solid rgba(240,231,214,.16);background:#0b1626 center/cover no-repeat;cursor:pointer;text-align:left;color:var(--text);font:inherit;padding:0;display:flex;align-items:flex-end;box-shadow:0 18px 50px rgba(0,0,0,.5);transition:transform .15s,border-color .15s}
#startseite .st-karte::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,9,8,.3) 0%,rgba(11,9,8,.42) 35%,rgba(11,9,8,.92) 100%);-webkit-backdrop-filter:blur(2px) saturate(.85);backdrop-filter:blur(2px) saturate(.85)}
#startseite .st-karte:hover,#startseite .st-karte:focus-visible{transform:translateY(-3px);border-color:var(--gold);outline:none}
#startseite .st-inh{position:relative;padding:16px;min-width:0}
#startseite .st-klein{display:block;font-size:11.5px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)}
#startseite .st-karte b{display:block;font:800 30px/1.05 'Grenze Gotisch',Georgia,serif;margin-top:2px}
#startseite .st-karte small{display:block;color:var(--dim);font-weight:700;font-size:13.5px;margin-top:2px}
#startseite .st-karte.haupt{border-color:rgba(230,188,82,.6);background-image:url(web/bilder/szene-start-klein-poster.webp)}
#startseite .st-karte.k2{background-image:url(web/bilder/karte.webp)}
#startseite .st-karte.k3{background-image:url(web/bilder/szene-hafen-klein-poster.webp)}
#startseite .st-karte.k4{background-image:url(web/bilder/frei-dreibund-klein.webp)}
#startseite .st-karten.vier{grid-template-columns:1.35fr 1fr 1fr 1fr}
#startseite .st-karte.rang b{font-size:26px}
#startseite .st-los{display:inline-block;margin-top:10px;background:linear-gradient(180deg,#f2cf6a,#d99a2b);color:#2a1606;font-weight:900;border-radius:10px;padding:8px 14px;font-size:15px}
#startseite .st-bald,#st-fenster .st-bald{font-size:10.5px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:var(--fr,#8fd3f4);background:rgba(11,9,8,.7);border:1px solid rgba(143,211,244,.45);border-radius:999px;padding:3px 9px;white-space:nowrap}
#startseite .st-karte .st-bald{position:absolute;top:12px;right:12px;z-index:1}
#startseite .st-unten{display:flex;align-items:center;gap:4px;flex-wrap:wrap;padding-bottom:calc(16px + var(--sab))}
#startseite .st-ruhig{background:none;border:0;color:var(--dim);font:800 14px 'Nunito',system-ui,sans-serif;cursor:pointer;display:inline-flex;align-items:center;gap:6px;padding:8px 6px;border-radius:8px;text-decoration:none;min-height:40px}
#startseite .st-ruhig:hover,#startseite .st-ruhig:focus-visible{color:var(--text);outline:none}
#startseite .st-punkt{width:8px;height:8px;border-radius:50%;background:var(--glut);box-shadow:0 0 6px var(--glut)}
#startseite .st-ver{margin-left:auto;color:var(--dim);font-size:12px;font-weight:700;opacity:.7}
#startseite button:focus-visible,#startseite a:focus-visible{outline:3px solid var(--fr);outline-offset:3px}
#st-fenster .k-fenster{max-width:480px}
#st-fenster h2{margin:0 0 8px;font:700 26px/1.1 'Grenze Gotisch',serif;color:var(--gold)}
#st-fenster .st-art{display:flex;gap:12px;align-items:flex-start;padding:10px 0;border-top:1px solid rgba(255,255,255,.08)}
#st-fenster .st-art:first-of-type{border-top:0}
#st-fenster .st-ik{font-size:26px;flex:none;width:34px;text-align:center}
#st-fenster .st-art b{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:16px}
#st-fenster .st-art span.st-t{display:block;color:var(--text-dim);font-size:13.5px;margin-top:2px}
#st-fenster .st-da{font-size:10.5px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:#7ccf6f;background:rgba(11,9,8,.7);border:1px solid rgba(124,207,111,.5);border-radius:999px;padding:3px 9px;white-space:nowrap}
#st-fenster button.st-art{width:100%;background:none;border:0;border-top:1px solid rgba(255,255,255,.08);color:inherit;font:inherit;text-align:left;cursor:pointer;padding:10px 0}
#st-fenster .st-zeile{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-top:1px solid rgba(255,255,255,.08);font-weight:800}
#st-fenster .st-zeile:first-of-type{border-top:0}
#st-fenster .st-zeile .k-konto{margin:0;min-width:44px;align-self:center}
#st-fenster .st-link{display:inline-block;margin-top:8px;color:var(--gold);font-weight:800}
#st-fenster .k-knoepfe{display:flex;justify-content:flex-end;margin-top:12px}
@media (max-width:520px){   /* Handy: 3 runde Buttons (📖 👤 ⚙️) kleiner, damit der Name ganz sichtbar bleibt */
  #startseite .st-oben{gap:6px}
  #startseite .st-oben img{width:36px;height:36px;border-radius:9px}
  #startseite .st-rund{width:36px;height:36px;font-size:16px}
  #startseite .st-alpha{font-size:9px;padding:2px 6px;letter-spacing:.08em}
}
@media (max-width:400px){#startseite .st-oben b{font-size:21px !important}}
@media (max-width:370px){#startseite .st-oben{gap:4px}#startseite .st-oben b{font-size:18px !important;letter-spacing:0}#startseite .st-rund{width:34px;height:34px}}
@media (max-width:1000px){#startseite .st-karten.vier{grid-template-columns:1fr 1fr}}
@media (max-width:760px){
  #startseite .st-karten.vier .rang{grid-column:1 / -1;min-height:112px}
  #startseite .st-oben b{font-size:24px}
  #startseite .st-bild{background-image:url(web/bilder/szene-fjord-klein-poster.webp)}
  #startseite .st-karten{grid-template-columns:1fr 1fr}
  #startseite .st-karte.haupt{grid-column:1 / -1;min-height:200px}
  #startseite .st-karte{min-height:150px}
  #startseite .st-karte b{font-size:24px}
  #startseite .st-karte.rang b{font-size:22px}
}
@media (max-height:520px) and (orientation:landscape){#startseite .st-spruch{padding-top:6px;padding-bottom:10px}#startseite .st-spruch h1{font-size:28px}#startseite .st-karte{min-height:120px}#startseite .st-karte.haupt{min-height:120px}}
@media (prefers-reduced-motion:reduce){#startseite .st-karte{transition:none}#startseite .st-karte:hover{transform:none}}`;

function stil() {
  if (document.getElementById("startseite-css")) return;
  const st = el("style", { id: "startseite-css" }); st.textContent = CSS; document.head.appendChild(st);
}

// Kleines Fenster (Einstellungen, Mehrspieler) – schließt mit Schließen, Esc und Tipp daneben
function fenster(wurzel, titel, inhalt) {
  document.getElementById("st-fenster")?.remove();
  const zu = () => { box.remove(); document.removeEventListener("keydown", esc); };
  const esc = (e) => { if (e.key === "Escape") zu(); };
  const box = el("div", { id: "st-fenster", class: "k-overlay", role: "dialog", "aria-modal": "true", "aria-label": titel },
    el("div", { class: "k-fenster" }, el("h2", {}, titel), ...inhalt,
      el("div", { class: "k-knoepfe" }, el("button", { type: "button", class: "k-knopf", onclick: zu }, t("Schließen", "Close")))));
  box.addEventListener("click", (e) => { if (e.target === box) zu(); });
  document.addEventListener("keydown", esc);
  wurzel.appendChild(box);
  return zu;
}

const alsAppSchonInstalliert = () => !!(window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);

// opts: { K, kamp, version, konto: {name|null, anmelden(), abmelden()}, tonKnopf: () => Knopf|null, vollbildKnopf: () => Knopf|null,
//         onWeiter(missionId), onKampagne(), onHerausforderung(woche), onEinfuehrung() (runder Knopf „📖“ oben neben dem Konto, nur wenn gesetzt),
//         onFrei() (Karte „Freies Spiel“, nur wenn gesetzt), ranglisteOffen?: true (Rangliste-Fenster gleich öffnen) }
export function zeigeStartseite(opts) {
  stil();
  document.getElementById("startseite")?.remove();
  const { K, kamp, konto } = opts;
  const tt = startTexte(K, kamp), sp = spruch(), status = weiterspielen(K, kamp);

  const kontoKnopf = el("button", { type: "button", class: "st-rund" + (konto?.name ? " an" : ""), "aria-label": t("Konto", "Account"),
    title: konto?.name ? konto.name + t(" – Neuigkeiten, Abmelden", " – News, Log out") : t("Anmelden", "Log in"),
    onclick: (e) => { if (konto?.name) kontoMenue(e.currentTarget, konto); else konto?.anmelden?.(); } }, "👤");
  const einstKnopf = el("button", { type: "button", class: "st-rund", "aria-label": t("Einstellungen", "Settings"), title: t("Einstellungen", "Settings"), onclick: () => einstellungen() }, "⚙️");

  const karte = (klasse, tex, auf, extra) => el("button", { type: "button", class: "st-karte " + klasse, onclick: auf },
    extra || null, el("span", { class: "st-inh" }, el("span", { class: "st-klein" }, tex.klein), el("b", {}, tex.titel), el("small", {}, tex.zeile.replace(" ★", " ★")   /* kein Zeilenumbruch vor dem Stern */),
      tex.knopf ? el("span", { class: "st-los" }, tex.knopf) : null));
  const w = tt.haupt;
  const hauptKarte = karte("haupt k1", w, () => (status.abgeschlossen ? opts.onKampagne() : opts.onWeiter(status.mission.id)));
  const kampagneKarte = karte("k2", tt.kampagne, () => opts.onKampagne());
  const freiKarte = opts.onFrei ? karte("k4", tt.frei, () => opts.onFrei()) : null;   // Freies Spiel: öffnet den Kriegsrat
  const rangKarte = karte("k3 rang", tt.rangliste, () => ranglisteOeffnen());

  // unten: leise Zeile
  const neuPunkt = el("span", { class: "st-punkt", role: "img", "aria-label": t("Neues", "New") });
  const hatNeues = neuesSeitLetztemOeffnen();
  const neuKnopf = el("button", { type: "button", class: "st-ruhig", onclick: () => { neuigkeitenGesehen(); neuPunkt.remove(); zeigeNeuigkeiten(); } }, t("📜 Neuigkeiten", "📜 News"), hatNeues ? neuPunkt : null);
  const melder = melderKnopfAn(null, { klasse: "st-ruhig", id: "st-melder" });
  melder.textContent = t("💡 Melden", "💡 Report");
  const mehrKnopf = el("button", { type: "button", class: "st-ruhig", onclick: () => mehrspieler() }, t("🤝 Mehrspieler", "🤝 Multiplayer"));
  const discord = el("a", { class: "st-ruhig", href: DISCORD_LINK, target: "_blank", rel: "noopener" }, "💬 Discord");
  const einfKnopf = el("button", { type: "button", class: "st-rund", id: "st-einfuehrung", "aria-label": t("Einführung", "Introduction"), title: t("Einführung wiederholen", "Replay the introduction"), onclick: () => opts.onEinfuehrung?.() }, "📖");   // Wiederholen der geführten Einführung – oben neben Konto (Wunsch Sebastian 21.12.2026)

  const julGruss = el("p", { class: "st-jul", id: "st-jul" }, t("❄️ Gleðileg jól – Frohe Weihnachten", "❄️ Gleðileg jól – Merry Christmas"));   // nur in der Julzeit und solange der Schmuck an ist
  julGruss.hidden = !julAktiv();
  const wurzel = el("section", { id: "startseite", class: "startseite", "aria-label": "Skaldenfeld" },
    el("div", { class: "st-bild" }),
    el("div", { class: "st-innen st-oben" }, el("img", { src: "web/logo.svg", alt: "", width: 42, height: 42 }), el("b", {}, "Skaldenfeld"), el("span", { class: "st-alpha" }, "ALPHA"), opts.onEinfuehrung ? einfKnopf : null, kontoKnopf, einstKnopf),
    el("div", { class: "st-innen st-spruch" }, el("h1", {}, sp[0], el("em", {}, sp[1])), julGruss),
    el("div", { class: "st-innen st-karten" + (freiKarte ? " vier" : "") }, hauptKarte, kampagneKarte, freiKarte, rangKarte),
    el("div", { class: "st-innen st-unten" }, neuKnopf, mehrKnopf, melder, discord, el("span", { class: "st-ver" }, opts.version ? "v" + opts.version : "")));
  document.body.appendChild(wurzel);

  function einstellungen() {
    const zeilen = [];
    const ton = opts.tonKnopf?.(); if (ton) zeilen.push(el("div", { class: "st-zeile" }, el("span", {}, t("Ton und Lautstärke", "Sound and volume")), ton));
    zeilen.push(el("div", { class: "st-zeile" }, el("span", {}, t("Sprache", "Language")), sprachUmschalter()));
    const vb = opts.vollbildKnopf?.(); if (vb) zeilen.push(el("div", { class: "st-zeile" }, el("span", {}, t("Vollbild", "Full screen")), vb));
    let zu = null;
    if (!alsAppSchonInstalliert()) zeilen.push(el("div", { class: "st-zeile" }, el("span", {}, t("Als App installieren", "Install as an app")),
      el("button", { type: "button", class: "k-knopf sek", onclick: () => { zu?.(); zeigeEinladung({ auto: false }); } }, t("📲 Anleitung", "📲 How to"))));
    if (julZeit()) {   // Weihnachtsschmuck (Schnee, Gruß, Mützen, Baum): nur in der Julzeit zeigen, wirkt sofort
      const jul = el("button", { type: "button", class: "k-knopf sek", id: "st-jul-schalter", role: "switch" });
      const zeige = () => { const an = julAktiv(); jul.setAttribute("aria-checked", an ? "true" : "false"); jul.textContent = an ? t("An", "On") : t("Aus", "Off"); julGruss.hidden = !an; };
      jul.onclick = () => { julSetzen(julAktiv() ? "0" : null); zeige(); };   // aus = "0", an = Wert entfernen (dann gilt das Datum)
      zeige();
      zeilen.push(el("div", { class: "st-zeile" }, el("span", {}, t("❄️ Weihnachtsschmuck", "❄️ Christmas decorations")), jul));
    }
    zu = fenster(wurzel, t("⚙️ Einstellungen", "⚙️ Settings"), zeilen);
  }
  // Wochen-Rangliste: Daten frisch vom Server holen, Karte auffrischen, Fenster zeigen
  let rlDaten = null;
  function karteAuffrischen(rl) {
    rlDaten = rl;
    const n = startTexte(K, kamp, rl).rangliste;
    rangKarte.querySelector(".st-klein").textContent = n.klein; rangKarte.querySelector("b").textContent = n.titel; rangKarte.querySelector("small").textContent = n.zeile;
  }
  async function ranglisteOeffnen() {
    document.getElementById("st-fenster")?.remove();
    const rl = await ranglisteHolen();
    karteAuffrischen(rl);
    zeigeRangliste({ rl, angemeldet: !!konto?.name, onSpielen: () => opts.onHerausforderung?.(rl.woche), onAnmelden: () => { document.getElementById("rl-fenster")?.remove(); (konto?.anmeldenRangliste || konto?.anmelden)?.call(konto); } });
  }
  ranglisteHolen().then((rl) => { karteAuffrischen(rl); opts.onRangliste?.(rl); }).catch(() => {});   // nur die Karte beschriften; ohne Netz bleibt der neutrale Text
  if (opts.ranglisteOffen) ranglisteOeffnen();
  function mehrspieler() {
    const arten = mehrspielerArten().map((a) => {
      const inh = [el("span", { class: "st-ik", "aria-hidden": "true" }, a.icon),
        el("div", {}, el("b", {}, a.name, a.verfuegbar ? el("span", { class: "st-da" }, t("verfügbar", "available")) : el("span", { class: "st-bald" }, tt.mehrspieler.bald)), el("span", { class: "st-t" }, a.text))];
      return a.verfuegbar ? el("button", { type: "button", class: "st-art", onclick: () => ranglisteOeffnen() }, ...inh) : el("div", { class: "st-art" }, ...inh);
    });
    fenster(wurzel, t("🤝 Mehrspieler", "🤝 Multiplayer"), [...arten,
      el("a", { class: "st-link", href: DISCORD_LINK, target: "_blank", rel: "noopener" }, t("💬 Auf Discord als Erster erfahren", "💬 Be the first to know on Discord"))]);
  }
  return wurzel;
}
