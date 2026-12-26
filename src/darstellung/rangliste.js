// Wochen-Rangliste: Fenster „Rangliste“ (Vorlage Ansicht 1), Ergebnis-Fenster nach dem Versuch (Ansicht 2) und das Senden ans
// Server-API (server/rangliste.js). Reine Anzeige – Wertung, Plausibilität und Zeit stehen in ../logik/herausforderung.js bzw. am Server.
// Der Server liefert Herausforderung + Tabelle in GET /api/rangliste; Texte kommen zweisprachig (titel/titel_en …) und werden mit tx() gelesen.

import { menueKopf } from "./menuekopf.js";
import { t, tx, SPRACHE } from "../sprache.js";
import { wertText, restZerlegt } from "../logik/herausforderung.js";
import { LAENDER } from "../logik/laender.js";

const KOPF = { "Content-Type": "application/json", "X-Skaldenfeld": "1", "X-Sprache": SPRACHE };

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

// ---------- Land und Flagge ----------
// Land des Spielers aus der Spracheinstellung des Browsers: das erste Element mit Region (de-AT → AT); ohne Region: de → DE, en → GB; sonst null
export function landAusSprachen(liste) {
  const l = (Array.isArray(liste) ? liste : []).map((x) => String(x || "").trim().replace(/_/g, "-"));
  for (const x of l) { const m = /^[A-Za-z]{2,3}(?:-[A-Za-z]{4})?-([A-Za-z]{2})$/.exec(x); if (m) return m[1].toUpperCase(); }
  const erste = (l[0] || "").slice(0, 2).toLowerCase();
  return erste === "de" ? "DE" : erste === "en" ? "GB" : null;
}
export function browserLand() {
  try { return landAusSprachen(typeof navigator !== "undefined" ? (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]) : []); } catch (_) { return null; }
}
// Flaggen-Emoji aus dem Zwei-Buchstaben-Code (Regionalanzeiger); null bei ungültigem Code
export const flaggeEmoji = (code) => (/^[A-Z]{2}$/.test(String(code || "")) ? String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0))) : null);
// Ländername in der Sprache des Spiels (Intl.DisplayNames), sonst der Code
export function landName(code) {
  try { return new Intl.DisplayNames([SPRACHE], { type: "region" }).of(code) || code; } catch (_) { return code; }
}
// Zeigt dieses Gerät Flaggen-Emojis? Windows zeigt sie nur als Buchstaben (graue Zeichen) – per Canvas geprüft: eine echte Flagge hat Farbe.
let flaggenOk = null;
export function flaggenUnterstuetzt() {
  if (flaggenOk != null) return flaggenOk;
  flaggenOk = false;
  try {
    const c = document.createElement("canvas"); c.width = 64; c.height = 32;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.textBaseline = "top"; g.font = "24px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif"; g.fillStyle = "#000";
    g.fillText(flaggeEmoji("DE"), 2, 2);
    const d = g.getImageData(0, 0, 64, 32).data;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && (Math.abs(d[i] - d[i + 1]) > 40 || Math.abs(d[i + 1] - d[i + 2]) > 40)) { flaggenOk = true; break; }
  } catch (_) { /* ohne Canvas: Kürzel */ }
  return flaggenOk;
}
// Das kleine Land-Zeichen vor dem Namen: Flagge (title = Ländername) oder dezentes Kürzel-Abzeichen; ohne Land nichts
export function landZeichen(code, ok = flaggenUnterstuetzt()) {
  if (!flaggeEmoji(code)) return null;
  return el("span", { class: ok ? "rl-flagge" : "rl-land", title: landName(code), "aria-label": landName(code) }, ok ? flaggeEmoji(code) : code);
}

// Alle wählbaren Länder in der Spielsprache, nach Name sortiert: [{ code, name }]
export function landListe() {
  const lk = SPRACHE === "en" ? "en" : "de";
  return [...LAENDER].map((code) => ({ code, name: landName(code) })).sort((a, b) => a.name.localeCompare(b.name, lk));
}
// POST /api/rangliste/land: { art: "raten" | "wahl", land }; Antwort { ok, land, kein, gespeichert? } oder null (Fehler werden still geschluckt)
async function landSenden(art, land) {
  try {
    const r = await fetch("/api/rangliste/land", { method: "POST", credentials: "same-origin", headers: KOPF, body: JSON.stringify({ art, land }) });
    return r.ok ? await r.json() : null;
  } catch (_) { return null; }
}
// Erratenes Land beim Öffnen der Rangliste merken – höchstens einmal je Seitenaufruf; hat das Konto schon ein Land oder „Kein Land“, geschieht nichts
let landVersucht = false;
export async function landMerken(ich) {
  if (landVersucht || !ich || ich.land || ich.landKein) return null;
  const c = browserLand();
  if (!c) return null;
  landVersucht = true;
  const j = await landSenden("raten", c);
  return j && j.land ? j.land : null;
}

// ---------- Server ----------
// Aktuelle Rangliste holen; null bei Netzfehler (die Startkarte zeigt dann einen neutralen Text)
export async function ranglisteHolen() {
  try {
    const r = await fetch("/api/rangliste", { credentials: "same-origin", headers: { "X-Sprache": SPRACHE }, cache: "no-store" });
    if (!r.ok) return null;
    return await r.json();
  } catch (_) { return null; }
}
// Ergebnis senden: { ok: true, … Antwort } oder { ok: false, fehler: Text, netz?: true }
export async function ergebnisSenden(body) {
  try {
    const r = await fetch("/api/rangliste/ergebnis", { method: "POST", credentials: "same-origin", headers: KOPF, body: JSON.stringify({ ...body, land: browserLand() }) });
    let j = null; try { j = await r.json(); } catch (_) { /* kein JSON */ }
    if (!r.ok) return { ok: false, status: r.status, fehler: (j && j.fehler) || t("Das Ergebnis konnte nicht gesendet werden.", "The result could not be sent.") };
    return { ok: true, ...j };
  } catch (_) { return { ok: false, netz: true, fehler: t("Keine Verbindung zum Server.", "No connection to the server.") }; }
}

// ---------- Texte ----------
export function wertungText(w) {
  if (!w) return "";
  if (w.art === "ruhm_in_zeit") { const min = Math.round((w.limit_s || 0) / 60); return t("⭐ Es zählt: möglichst viel Ruhm nach " + min + " Minuten", "⭐ Scored by: most Renown after " + min + " minutes"); }
  return t("⏱ Es zählt: schnellster Sieg", "⏱ Scored by: fastest victory");
}
// Kurz für die Spielanzeige: „Es zählt: …“ ohne Symbol
export function wertungKurz(w) {
  if (w?.art === "ruhm_in_zeit") return t("der meiste Ruhm nach " + Math.round((w.limit_s || 0) / 60) + " Min.", "most Renown after " + Math.round((w.limit_s || 0) / 60) + " min");
  return t("schnellster Sieg", "fastest victory");
}
// „endet So 23:59 · noch 4 T 6 h“
export function restText(restMs) {
  const r = restZerlegt(restMs);
  return r.tage > 0 ? t("noch " + r.tage + " T " + r.stunden + " h", r.tage + " d " + r.stunden + " h left") : t("noch " + r.stunden + " h", r.stunden + " h left");
}
// Für die Startkarte: „noch 4 Tage“ / „noch 5 Std.“ / „Startet Montag“
export function kartenZeile(rl) {
  if (!rl) return t("Jede Woche neu", "New every week");
  if (rl.zustand === "startet") return t("Startet Montag", "Starts Monday");
  if (rl.zustand !== "laeuft") return t("Bald wieder", "Back soon");
  const r = restZerlegt(rl.restMs);
  if (r.tage >= 1) return t("noch " + r.tage + (r.tage === 1 ? " Tag" : " Tage"), r.tage + (r.tage === 1 ? " day" : " days") + " left");
  return t("noch " + Math.max(1, r.stunden) + " Std.", Math.max(1, r.stunden) + " h left");
}
const platzZeichen = (p) => (p === 1 ? "🥇" : p === 2 ? "🥈" : p === 3 ? "🥉" : String(p));
const versucheText = (n) => t(n + (n === 1 ? " Versuch" : " Versuche"), n + (n === 1 ? " attempt" : " attempts"));

// ---------- Preise (Platz 1–3, nur Spiel-Belohnungen) ----------
const ruhmText = (n) => t("+" + n + " Clan-Ruhm", "+" + n + " Clan Renown");
// Eine Zeile je Preis: „+30 Clan-Ruhm · Titel „Wochensieger““ (Titel nur, wenn es einen gibt)
export function preisText(p) {
  if (!p) return "";
  const titel = tx(p, "titel");
  return ruhmText(p.ruhm || 0) + (titel ? " · " + t("Titel „" + titel + "“", "Title “" + titel + "”") : "");
}
// Podest-Leiste „Zu gewinnen“ mit drei Feldern; null, wenn der Plan keine Preise hat
export function podestLeiste(preise) {
  const liste = (Array.isArray(preise) ? preise : []).slice(0, 3);
  if (!liste.length) return null;
  return el("div", { class: "rl-preise", "data-podest": "" },
    el("div", { class: "rl-k" }, t("Zu gewinnen", "Prizes")),
    el("div", { class: "rl-podest" }, ...liste.map((p) => el("div", { class: "rl-pr p" + p.platz, title: preisText(p) },
      el("span", { class: "s" }, p.symbol || platzZeichen(p.platz)), el("span", { class: "r" }, ruhmText(p.ruhm || 0)),
      tx(p, "titel") ? el("span", { class: "tt" }, t("Titel ", "Title ") + tx(p, "titel")) : null))));
}
// Zeile im Gewinn-Fenster: „🥇 Platz 1 in KW 52! +30 Clan-Ruhm · Titel „Wochensieger““
export const gewinnZeile = (g) => platzZeichen(g.platz) + " " + t("Platz " + g.platz + " in KW " + g.kw + "! ", "Rank " + g.platz + " in week " + g.kw + "! ") + preisText(g);
// Konto-Menü: „🏆 Wochensieger KW 52“ (neuester Titel) oder null
export function titelAbzeichen(titel) { return titel ? "🏆 " + tx(titel, "titel") + t(" KW ", " wk ") + titel.kw : null; }
// Kleines Fenster nach dem Einlösen; neu = Liste aus gewinneEinloesen(); opts.onZu() beim Schließen
export function zeigeGewinne(neu, opts = {}) {
  stil();
  document.getElementById("gw-fenster")?.remove();
  if (!Array.isArray(neu) || !neu.length) return null;
  const zu = () => { document.removeEventListener("keydown", esc); wurzel.remove(); opts.onZu?.(); };
  const esc = (e) => { if (e.key === "Escape") zu(); };
  const ok = el("button", { type: "button", class: "gw-ok", onclick: zu }, t("Weiter", "Continue"));
  const wurzel = el("div", { id: "gw-fenster", role: "dialog", "aria-modal": "true", "aria-label": t("Dein Gewinn", "Your prize") },
    el("div", { class: "gw-box" }, el("div", { class: "gw-schild" }, platzZeichen(Math.min(...neu.map((g) => g.platz)))),
      el("h2", {}, neu.length === 1 ? t("Gewinn der Wochen-Herausforderung", "Weekly challenge prize") : t("Deine Gewinne", "Your prizes")),
      el("ul", { class: "gw-liste" }, ...neu.map((g) => el("li", { class: "p" + g.platz }, gewinnZeile(g)))), ok));
  document.addEventListener("keydown", esc);
  document.body.appendChild(wurzel);
  ok.focus?.({ preventScroll: true });
  return { zu };
}

// ---------- Fenster: Land wählen (im Konto-Menü) ----------
// Auswahl „Land“ mit allen Ländern in der Spielsprache und „Kein Land zeigen“; jede Auswahl wird sofort gespeichert und hält.
export async function zeigeLandWahl() {
  stil();
  document.getElementById("lw-fenster")?.remove();
  const zu = () => { document.removeEventListener("keydown", esc); wurzel.remove(); };
  const esc = (e) => { if (e.key === "Escape") zu(); };
  const meldung = el("p", { class: "lw-meldung", role: "status", "aria-live": "polite" }, "");
  const wahl = el("select", { id: "lw-wahl", class: "lw-wahl", "aria-label": t("Land", "Country"), disabled: true },
    el("option", { value: "-" }, t("Kein Land zeigen", "Don't show a country")),
    ...landListe().map((l) => el("option", { value: l.code }, l.name)));
  const wurzel = el("div", { id: "lw-fenster", role: "dialog", "aria-modal": "true", "aria-label": t("Land", "Country"), onclick: (e) => { if (e.target === wurzel) zu(); } },
    el("div", { class: "gw-box lw-box" }, el("h2", {}, t("🌍 Land", "🌍 Country")),
      el("p", { class: "lw-text" }, t("Dein Land erscheint als Flagge vor deinem Namen in der Rangliste. Du kannst es hier ändern oder ausblenden.", "Your country shows as a flag before your name on the leaderboard. You can change or hide it here.")),
      el("label", { for: "lw-wahl", class: "lw-label" }, t("Land", "Country")), wahl, meldung,
      el("button", { type: "button", class: "gw-ok", onclick: zu }, t("Fertig", "Done"))));
  document.addEventListener("keydown", esc);
  document.body.appendChild(wurzel);
  const rl = await ranglisteHolen();
  if (!rl || !rl.ich) { meldung.textContent = t("Die Rangliste ist gerade nicht erreichbar. Versuch es gleich noch einmal.", "The leaderboard is not reachable right now. Please try again in a moment."); return { zu }; }
  wahl.value = rl.ich.landKein ? "-" : rl.ich.land && LAENDER.has(rl.ich.land) ? rl.ich.land : (browserLand() && LAENDER.has(browserLand()) ? browserLand() : "-");
  wahl.disabled = false;
  wahl.addEventListener("change", async () => {
    const v = wahl.value; wahl.disabled = true; meldung.textContent = "";
    const j = await landSenden("wahl", v === "-" ? null : v);
    wahl.disabled = false;
    meldung.textContent = j ? (v === "-" ? t("Gespeichert: kein Land.", "Saved: no country.") : t("Gespeichert.", "Saved.")) : t("Das hat nicht geklappt – versuch es noch einmal.", "That did not work – please try again.");
  });
  wahl.focus?.({ preventScroll: true });
  return { zu };
}

// ---------- Stil ----------
const CSS = `
#rl-fenster{--holz:#161311;--holz2:#221b17;--holz3:#31261f;--dim:#b3a58d;--gold:#e6bc52;--glut2:#ffb35c;--frost:#8fd3f4;--gut:#7ccf6f;--rot:#f08a76;
  position:fixed;inset:0;z-index:60;overflow:auto;overflow-x:hidden;isolation:isolate;color:#f0e7d6;font:15px/1.45 'Nunito',system-ui,-apple-system,'Segoe UI',sans-serif;
  padding:calc(12px + var(--sat,0px)) calc(14px + var(--sar,0px)) calc(40px + var(--sab,0px)) calc(14px + var(--sal,0px))}
#rl-fenster *{box-sizing:border-box}
#rl-fenster::before{content:"";position:fixed;inset:0;z-index:-2;background:#0b1626 url(web/bilder/szene-fjord-poster.webp) center 35%/cover}
#rl-fenster::after{content:"";position:fixed;inset:0;z-index:-1;background:rgba(11,9,8,.72)}
#rl-fenster .rl-box{max-width:760px;margin:0 auto;background:linear-gradient(180deg,rgba(40,31,25,.97),rgba(22,18,15,.97));border:1px solid rgba(230,188,82,.35);border-radius:20px;box-shadow:0 30px 80px rgba(0,0,0,.6);overflow:hidden}
#rl-fenster .rl-kopf{height:150px;background:#0b1626 center 40%/cover;position:relative}
#rl-fenster .rl-kopf::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(22,18,15,0) 30%,rgba(30,23,19,1))}
#rl-fenster .rl-marken{position:absolute;left:14px;right:14px;top:12px;z-index:1;display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between}
#rl-fenster .rl-woche{font-size:12px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;background:rgba(11,9,8,.75);border:1px solid rgba(230,188,82,.4);color:var(--gold);border-radius:999px;padding:4px 11px}
#rl-fenster .rl-frist{font-size:12.5px;font-weight:800;background:rgba(11,9,8,.75);border-radius:999px;padding:4px 11px;color:var(--frost)}
#rl-fenster .rl-zu{position:absolute;right:12px;top:10px;z-index:2;width:38px;height:38px;border-radius:50%;border:1px solid rgba(240,231,214,.25);background:rgba(11,9,8,.75);color:#f0e7d6;font-size:18px;cursor:pointer;padding:0}
#rl-fenster .rl-inh{padding:0 20px 20px;margin-top:-34px;position:relative;z-index:1}
#rl-fenster .m-kopf{margin-bottom:14px}
#rl-fenster .rl-box h1{font:700 clamp(32px,5vw,44px)/1 'Grenze Gotisch',Georgia,serif;margin:0 0 6px;color:#f0e7d6}
#rl-fenster .rl-regel{color:var(--dim);font-weight:700;margin:0 0 12px;max-width:42em}
#rl-fenster .rl-wertung{display:inline-flex;gap:8px;align-items:center;background:rgba(240,135,44,.12);border:1px solid rgba(240,135,44,.4);color:var(--glut2);border-radius:10px;padding:6px 11px;font-weight:900;font-size:14px;margin-bottom:14px}
#rl-fenster .rl-zeile2{display:flex;gap:12px;align-items:stretch;flex-wrap:wrap;margin-bottom:16px}
#rl-fenster .rl-los{flex:1 1 240px;min-height:52px;border:0;border-radius:14px;padding:14px 18px;font:900 18px 'Nunito',system-ui,sans-serif;color:#2a1606;cursor:pointer;background:linear-gradient(180deg,#f2cf6a,#d99a2b);box-shadow:0 5px 0 #8a5b16,0 12px 30px rgba(240,135,44,.3)}
#rl-fenster .rl-mein{flex:1 1 200px;background:rgba(11,9,8,.45);border:1px solid var(--holz3);border-radius:14px;padding:10px 14px;min-width:0}
#rl-fenster .rl-k{font-size:11.5px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:var(--dim)}
#rl-fenster .rl-w{font-size:22px;font-weight:900;font-variant-numeric:tabular-nums}
#rl-fenster .rl-w small{font-size:14px;color:var(--dim);font-weight:800}
#rl-fenster .rl-hinweis{color:var(--dim);font-size:13px;font-weight:700;margin:-8px 0 12px}
#rl-fenster h3{font-size:12px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:var(--dim);margin:6px 0 8px}
#rl-fenster table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
#rl-fenster td{padding:8px 6px;border-bottom:1px solid var(--holz3)}
#rl-fenster .rl-flagge{margin-right:7px;font-size:1.05em}
#rl-fenster .rl-land{display:inline-block;margin-right:7px;padding:0 5px;border:1px solid var(--holz3);border-radius:5px;color:var(--dim);font-size:10.5px;font-weight:900;letter-spacing:.06em;line-height:16px;vertical-align:1px}
#rl-fenster td.p{width:44px;font-weight:900;color:var(--dim);text-align:center}
#rl-fenster td.n{font-weight:800;overflow-wrap:anywhere}
#rl-fenster td.r{text-align:right;font-weight:900;white-space:nowrap}
#rl-fenster td.v{text-align:right;color:var(--dim);font-size:13px;width:96px}
#rl-fenster tr.ich td{background:rgba(230,188,82,.1)}
#rl-fenster tr.ich td.n{color:var(--gold)}
#rl-fenster tr.luecke td{text-align:center;color:var(--dim);padding:2px}
#rl-fenster .rl-abz{font-size:12px;margin-left:6px}
#rl-fenster .rl-leer{color:var(--dim);font-weight:700;padding:14px 0}
#rl-fenster .rl-fuss{display:flex;gap:10px;flex-wrap:wrap;justify-content:space-between;color:var(--dim);font-size:13px;font-weight:700;margin-top:12px}
#rl-fenster .rl-fuss b{color:#f0e7d6}
#rl-fenster .rl-ergebnis{max-width:520px;margin:6vh auto 0;text-align:center;background:linear-gradient(180deg,rgba(40,31,25,.97),rgba(22,18,15,.97));border:1px solid rgba(230,188,82,.5);border-radius:20px;padding:24px 20px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
#rl-fenster .rl-glanz{font-size:12px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:var(--gut)}
#rl-fenster .rl-glanz.neutral{color:var(--dim)}#rl-fenster .rl-glanz.rot{color:var(--rot)}
#rl-fenster h2{font:700 40px/1.05 'Grenze Gotisch',Georgia,serif;margin:6px 0 2px;color:#f0e7d6}
#rl-fenster .rl-gross{font-size:46px;font-weight:900;font-variant-numeric:tabular-nums;color:var(--gold);line-height:1.1}
#rl-fenster .rl-vorher{color:var(--dim);font-weight:800;margin-bottom:14px;overflow-wrap:anywhere}
#rl-fenster .rl-platz{display:inline-flex;align-items:center;gap:8px;background:rgba(124,207,111,.12);border:1px solid rgba(124,207,111,.45);color:var(--gut);border-radius:999px;padding:6px 14px;font-weight:900;margin-bottom:16px}
#rl-fenster .rl-platz.neutral{background:rgba(179,165,141,.1);border-color:rgba(179,165,141,.4);color:var(--dim)}
#rl-fenster .rl-knoepfe{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#rl-fenster .rl-knoepfe button{min-height:48px;border-radius:12px;padding:12px;font:900 15px 'Nunito',system-ui,sans-serif;cursor:pointer}
#rl-fenster .rl-knoepfe .a{border:0;color:#2a1606;background:linear-gradient(180deg,#f2cf6a,#d99a2b)}
#rl-fenster .rl-knoepfe .b{background:var(--holz2);border:1px solid var(--holz3);color:#f0e7d6}
#rl-fenster .rl-klein{color:var(--dim);font-size:12.5px;margin-top:12px}
#rl-fenster .rl-fehler{color:var(--rot);font-weight:800;margin:0 0 14px}
#rl-fenster button:focus-visible{outline:3px solid var(--frost);outline-offset:3px}
#rl-fenster .rl-preise{margin:0 0 14px}
#rl-fenster .rl-preise .rl-k{font-size:10.5px;margin:0 0 5px}
#rl-fenster .rl-podest{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;align-items:end}
#rl-fenster .rl-pr{min-width:0;text-align:center;background:rgba(11,9,8,.45);border:1px solid var(--holz3);border-radius:11px;padding:6px 4px 7px}
#rl-fenster .rl-pr .s{display:block;font-size:20px;line-height:1.15}
#rl-fenster .rl-pr .r{display:block;font-size:12.5px;font-weight:900;color:#f0e7d6;overflow-wrap:anywhere}
#rl-fenster .rl-pr .tt{display:block;font-size:11.5px;font-weight:800;color:var(--dim);overflow-wrap:anywhere}
#rl-fenster .rl-pr.p1{background:linear-gradient(180deg,rgba(230,188,82,.2),rgba(230,188,82,.07));border-color:rgba(230,188,82,.7);padding-top:9px;padding-bottom:9px;box-shadow:0 0 18px rgba(230,188,82,.18)}
#rl-fenster .rl-pr.p1 .s{font-size:26px}
#rl-fenster .rl-pr.p1 .r{color:var(--gold);font-size:13.5px}
#rl-fenster .rl-pr.p1 .tt{color:var(--glut2)}
#rl-fenster .rl-kurz{display:none}
@media (max-width:520px){#rl-fenster .rl-lang{display:none}#rl-fenster .rl-kurz{display:inline}#rl-fenster .rl-woche{font-size:11px;letter-spacing:.08em}#rl-fenster .rl-frist{font-size:12px}#rl-fenster td.v{display:none}#rl-fenster .rl-knoepfe{grid-template-columns:1fr}#rl-fenster h2{font-size:32px}#rl-fenster .rl-gross{font-size:40px}#rl-fenster .rl-inh{padding:0 12px 16px}#rl-fenster .rl-podest{gap:4px;align-items:stretch}#rl-fenster .rl-pr{display:flex;flex-direction:column;justify-content:center}#rl-fenster .rl-pr{padding:5px 2px 6px;border-radius:9px}#rl-fenster .rl-pr .s{font-size:18px}#rl-fenster .rl-pr.p1 .s{font-size:22px}#rl-fenster .rl-pr .r{font-size:11.5px}#rl-fenster .rl-pr.p1 .r{font-size:12px}#rl-fenster .rl-pr .tt{font-size:10.5px}}

/* Fenster Gewinne */
#gw-fenster{position:fixed;inset:0;z-index:70;display:grid;place-items:center;padding:16px;overflow:auto;background:rgba(11,9,8,.72);font:15px/1.45 'Nunito',system-ui,-apple-system,'Segoe UI',sans-serif;color:#f0e7d6}
#gw-fenster *{box-sizing:border-box}
#gw-fenster .gw-box{width:min(440px,100%);background:linear-gradient(180deg,rgba(43,33,26,.98),rgba(24,19,16,.98));border:1px solid rgba(230,188,82,.55);border-radius:18px;padding:20px;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.7)}
#gw-fenster .gw-schild{width:72px;height:82px;margin:2px auto 10px;display:grid;place-items:center;font-size:34px;background:linear-gradient(180deg,#f6dc8e,#d9a43a);clip-path:polygon(50% 0,100% 14%,100% 62%,50% 100%,0 62%,0 14%)}
#gw-fenster h2{font:700 30px/1.1 'Grenze Gotisch',Georgia,serif;margin:0 0 12px}
#gw-fenster .gw-liste{display:grid;gap:8px;margin:0 0 16px;padding:0;list-style:none}
#gw-fenster .gw-liste li{background:rgba(124,207,111,.1);border:1px solid rgba(124,207,111,.4);border-radius:12px;padding:9px 12px;font-weight:800;text-align:left;overflow-wrap:anywhere}
#gw-fenster .gw-liste li.p1{background:rgba(230,188,82,.12);border-color:rgba(230,188,82,.6)}
#gw-fenster .gw-liste b{color:#e6bc52}
#gw-fenster .gw-ok{width:100%;min-height:48px;border:0;border-radius:12px;padding:12px;font:900 16px 'Nunito',system-ui,sans-serif;color:#2a1606;background:linear-gradient(180deg,#f2cf6a,#d99a2b);cursor:pointer}
#gw-fenster button:focus-visible{outline:3px solid #8fd3f4;outline-offset:3px}
#lw-fenster{position:fixed;inset:0;z-index:70;display:grid;place-items:center;padding:calc(16px + var(--sat,0px)) 16px 16px;overflow:auto;background:rgba(11,9,8,.72);font:15px/1.45 'Nunito',system-ui,-apple-system,'Segoe UI',sans-serif;color:#f0e7d6}
#lw-fenster *{box-sizing:border-box}
#lw-fenster .gw-box{width:min(440px,100%);background:linear-gradient(180deg,rgba(43,33,26,.98),rgba(24,19,16,.98));border:1px solid rgba(230,188,82,.55);border-radius:18px;padding:20px;text-align:center;box-shadow:0 24px 70px rgba(0,0,0,.7)}
#lw-fenster h2{font:700 30px/1.1 'Grenze Gotisch',Georgia,serif;margin:0 0 10px}
#lw-fenster .lw-text{color:#b3a58d;font-weight:700;margin:0 0 14px}
#lw-fenster .lw-label{display:block;text-align:left;font-size:12px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:#b3a58d;margin-bottom:6px}
#lw-fenster .lw-wahl{width:100%;min-height:48px;border-radius:12px;padding:10px 12px;font:800 16px 'Nunito',system-ui,sans-serif;color:#f0e7d6;background:#221b17;border:1px solid #31261f}
#lw-fenster .lw-meldung{min-height:22px;margin:8px 0 12px;color:#7ccf6f;font-weight:800;font-size:14px}
#lw-fenster .gw-ok{width:100%;min-height:48px;border:0;border-radius:12px;padding:12px;font:900 16px 'Nunito',system-ui,sans-serif;color:#2a1606;background:linear-gradient(180deg,#f2cf6a,#d99a2b);cursor:pointer}
#lw-fenster select:focus-visible,#lw-fenster button:focus-visible{outline:3px solid #8fd3f4;outline-offset:3px}`;
function stil() {
  if (document.getElementById("rl-css")) return;
  const s = el("style", { id: "rl-css" }); s.textContent = CSS; document.head.appendChild(s);
}
const BILD = /^[a-z0-9_-]+\.(webp|jpg|png)$/i;
const kopfBild = (rl) => "url(web/bilder/" + (rl.bild && BILD.test(rl.bild) ? rl.bild : "szene-fjord-klein-poster.webp") + ")";
function schliessbar(wurzel, zu) {
  const esc = (e) => { if (e.key === "Escape") zu(); };
  document.addEventListener("keydown", esc);
  return () => document.removeEventListener("keydown", esc);
}

// ---------- Fenster 1: Rangliste ----------
// opts: { rl (Antwort von GET /api/rangliste), angemeldet: bool, onSpielen(), onAnmelden(), onZu() }
export function zeigeRangliste(opts) {
  stil();
  document.getElementById("rl-fenster")?.remove();
  const rl = opts.rl;
  let ab = () => {};
  const zu = () => { ab(); wurzel.remove(); opts.onZu?.(); };
  const kopf = menueKopf({ titel: t("Rangliste", "Leaderboard"), unter: t("Wochen-Herausforderung", "Weekly challenge"), onStart: zu });
  let inhalt;
  if (!rl || rl.zustand === "keine" || rl.zustand === "startet") {
    const text = !rl ? t("Die Rangliste ist gerade nicht erreichbar. Versuch es gleich noch einmal.", "The leaderboard is not reachable right now. Please try again in a moment.")
      : rl.zustand === "startet" ? t("Die nächste Herausforderung startet am Montag um 00:00 Uhr (Wiener Zeit). Dann könnt ihr euch eine Woche lang um den ersten Platz streiten.", "The next challenge starts on Monday at 00:00 (Vienna time). Then you have a week to fight for first place.")
      : t("Gerade läuft keine Herausforderung – bald geht es weiter.", "No challenge is running right now – back soon.");
    inhalt = el("div", { class: "rl-box" },
      el("div", { class: "rl-kopf", style: "background-image:" + kopfBild(rl || {}) }, el("div", { class: "rl-marken" }, el("span", { class: "rl-woche" }, t("🏆 Wochen-Rangliste", "🏆 Weekly leaderboard")))),
      el("div", { class: "rl-inh" }, el("h1", {}, rl && rl.zustand === "startet" ? t("Startet Montag", "Starts Monday") : t("Wochen-Rangliste", "Weekly leaderboard")), el("p", { class: "rl-regel" }, text),
        vorwocheFuss(rl)));
  } else {
    const ich = rl.ich, w = rl.wertung, art = w.art;
    const kw = rl.woche.split("-W")[1].replace(/^0/, "");
    let mein;
    if (!opts.angemeldet) mein = el("div", { class: "rl-w" }, "–");
    else if (ich && ich.bestwert != null) mein = el("div", { class: "rl-w" }, wertText(art, ich.bestwert) + " ", el("small", {}, "· " + t("Platz " + ich.platz + " von " + rl.teilnehmer, "Rank " + ich.platz + " of " + rl.teilnehmer)));
    else if (ich && ich.wirdGeprueft) mein = el("div", { class: "rl-w" }, el("small", {}, t("wird geprüft", "under review")));
    else mein = el("div", { class: "rl-w" }, el("small", {}, t("noch kein Ergebnis", "no result yet")));
    const geprueft = opts.angemeldet && ich && ich.bestwert != null && ich.wirdGeprueft ? el("div", { class: "rl-hinweis" }, t("Ein weiteres Ergebnis von dir wird noch geprüft.", "Another result of yours is still under review.")) : null;
    const zeilen = rl.top.map((z) => {
      const meins = opts.angemeldet && ich && z.name === ich.name;
      return el("tr", { class: meins ? "ich" : "" }, el("td", { class: "p" }, platzZeichen(z.platz)), el("td", { class: "n" }, landZeichen(z.land), z.name, z.abzeichen ? el("span", { class: "rl-abz", title: t("Top 3 der Vorwoche", "Top 3 last week") }, z.abzeichen) : null),
        el("td", { class: "v" }, versucheText(z.versuche)), el("td", { class: "r" }, wertText(art, z.wert)));
    });
    if (opts.angemeldet && ich && ich.platz != null && ich.platz > rl.top.length) {
      const dazwischen = ich.platz - rl.top.length - 1;
      if (dazwischen > 0) zeilen.push(el("tr", { class: "luecke" }, el("td", { colspan: 4 }, "· · · " + t(dazwischen + " weitere", dazwischen + " more"))));
      zeilen.push(el("tr", { class: "ich" }, el("td", { class: "p" }, String(ich.platz)), el("td", { class: "n" }, landZeichen(ich.land), ich.name, ich.abzeichen ? el("span", { class: "rl-abz" }, ich.abzeichen) : null),
        el("td", { class: "v" }, versucheText(ich.versuche)), el("td", { class: "r" }, wertText(art, ich.bestwert))));
    }
    inhalt = el("div", { class: "rl-box" },
      el("div", { class: "rl-kopf", style: "background-image:" + kopfBild(rl) },
        el("div", { class: "rl-marken" }, el("span", { class: "rl-woche" }, el("span", { class: "rl-lang" }, t("🏆 Wochen-Herausforderung · ", "🏆 Weekly challenge · ")), el("span", { class: "rl-kurz" }, "🏆 "), t("KW " + kw, "Week " + kw)),
          el("span", { class: "rl-frist" }, t("endet So 23:59 · ", "ends Sun 23:59 · ") + restText(rl.restMs)))),
      el("div", { class: "rl-inh" },
        el("h1", {}, tx(rl, "titel")), el("p", { class: "rl-regel" }, tx(rl, "regel")),
        el("div", { class: "rl-wertung" }, wertungText(w)),
        podestLeiste(rl.preise),
        el("div", { class: "rl-zeile2" },
          el("button", { type: "button", class: "rl-los", onclick: () => (opts.angemeldet ? opts.onSpielen?.() : opts.onAnmelden?.()) }, t("▶ Herausforderung spielen", "▶ Play challenge")),
          el("div", { class: "rl-mein" }, el("div", { class: "rl-k" }, t("Dein Bestes", "Your best")), mein)),
        !opts.angemeldet ? el("div", { class: "rl-hinweis" }, t("Zum Mitspielen brauchst du ein Konto – melde dich an oder werde Alpha-Tester.", "You need an account to take part – log in or become an alpha tester.")) : null,
        geprueft,
        el("h3", {}, t("Rangliste", "Leaderboard") + " · " + t(rl.teilnehmer + (rl.teilnehmer === 1 ? " Teilnehmer" : " Teilnehmer"), rl.teilnehmer + (rl.teilnehmer === 1 ? " player" : " players"))),
        zeilen.length ? el("table", {}, el("tbody", {}, zeilen)) : el("div", { class: "rl-leer" }, t("Noch niemand dabei – sei der Erste!", "Nobody yet – be the first!")),
        vorwocheFuss(rl)));
  }
  const wurzel = el("div", { id: "rl-fenster", role: "dialog", "aria-modal": "true", "aria-label": t("Wochen-Rangliste", "Weekly leaderboard") }, kopf, inhalt);
  ab = schliessbar(wurzel, zu);
  document.body.appendChild(wurzel);
  wurzel.scrollTop = 0;
  wurzel.querySelector(".rl-los")?.focus?.({ preventScroll: true });
  // Konto ohne Land: das erratene Land merken, die eigene Zeile zeigt sofort die Flagge
  if (opts.angemeldet && rl && rl.ich) landMerken(rl.ich).then((c) => {
    if (!c) return;
    rl.ich.land = c;
    for (const n of wurzel.querySelectorAll("tr.ich td.n")) if (!n.querySelector(".rl-flagge,.rl-land")) { const z = landZeichen(c); if (z) n.prepend(z); }
  }).catch(() => {});
  return { zu };
}
function vorwocheFuss(rl) {
  const vw = rl && rl.vorwoche;
  const links = vw && vw.top && vw.top.length ? el("span", { class: "rl-letzte" }, t("Letzte Woche „" + (vw.titel || "") + "“: ", "Last week “" + (tx(vw, "titel") || "") + "”: "),
    ...vw.top.flatMap((x, i) => [i ? " · " : null, platzZeichen(x.platz) + " ", landZeichen(x.land), el("b", {}, x.name)])) : null;
  return el("div", { class: "rl-fuss" }, links, el("span", {}, t("Beliebig viele Versuche – der beste zählt.", "Unlimited attempts – your best counts.")));
}

// ---------- Fenster 2: Ergebnis ----------
// opts: { rl (Herausforderung: titel/art), wert (oder null: kein Ergebnis, z. B. verloren), grund, onNochmal(), onRangliste() }
// Das Senden läuft hier: bei Fehler „Erneut senden“. sendeFn() → Promise<Antwort von ergebnisSenden>
export function zeigeHfErgebnis(opts) {
  stil();
  document.getElementById("rl-fenster")?.remove();
  const art = opts.art;
  const box = el("div", { class: "rl-ergebnis" });
  const wurzel = el("div", { id: "rl-fenster", role: "dialog", "aria-modal": "true", "aria-label": opts.titel }, box);
  document.body.appendChild(wurzel);
  const knoepfe = (erneut) => el("div", { class: "rl-knoepfe" },
    erneut ? el("button", { type: "button", class: "a", onclick: erneut }, t("↻ Erneut senden", "↻ Send again")) : el("button", { type: "button", class: "a", onclick: opts.onNochmal }, t("↻ Noch ein Versuch", "↻ Try again")),
    el("button", { type: "button", class: "b", onclick: opts.onRangliste }, t("🏆 Zur Rangliste", "🏆 To the leaderboard")));
  const hinweis = el("p", { class: "rl-klein" }, t("Die Wertung endet Sonntag 23:59 (Wiener Zeit). Die Top 3 bekommen nach Wochenende ihren Gewinn beim nächsten Spielstart – und ein Abzeichen am Namen.", "Scoring ends Sunday 23:59 (Vienna time). After the weekend, the top 3 receive their prize the next time they start the game – plus a badge next to their name."));
  if (opts.wert == null) {   // nichts zu werten (Niederlage)
    box.replaceChildren(el("div", { class: "rl-glanz rot" }, t("✕ Kein Ergebnis", "✕ No result")), el("h2", {}, opts.titel),
      el("div", { class: "rl-vorher" }, opts.grund || t("Diesmal hat es nicht gereicht.", "Not quite this time.")), knoepfe(null), hinweis);
    wurzel.querySelector(".a")?.focus?.();
    return { zu: () => wurzel.remove() };
  }
  const zeichne = (stand) => {
    if (stand.laeuft) { box.replaceChildren(el("div", { class: "rl-glanz neutral" }, t("Ergebnis wird gesendet …", "Sending your result …")), el("h2", {}, opts.titel), el("div", { class: "rl-gross" }, wertText(art, opts.wert))); return; }
    if (stand.fehler) {
      box.replaceChildren(el("div", { class: "rl-glanz rot" }, t("Nicht gesendet", "Not sent")), el("h2", {}, opts.titel), el("div", { class: "rl-gross" }, wertText(art, opts.wert)),
        el("p", { class: "rl-fehler" }, stand.fehler), knoepfe(sende), el("p", { class: "rl-klein" }, t("Dein Ergebnis geht erst in die Rangliste, wenn es gesendet ist.", "Your result only counts once it has been sent.")));
      return;
    }
    const a = stand.antwort;
    const glanz = a.wirdGeprueft && !a.neuerBestwert ? el("div", { class: "rl-glanz neutral" }, t("Wird geprüft", "Under review")) : a.neuerBestwert ? el("div", { class: "rl-glanz" }, t("✓ Neuer Bestwert", "✓ New personal best")) : el("div", { class: "rl-glanz neutral" }, t("Kein neuer Bestwert", "No new best"));
    const vorher = a.neuerBestwert ? (a.platzVorher != null ? t("vorher " + wertText(art, a.vorherWert), "previously " + wertText(art, a.vorherWert)) : t("dein erstes Ergebnis diese Woche", "your first result this week"))
      : a.bestwert != null ? t("dein Bestes: " + wertText(art, a.bestwert), "your best: " + wertText(art, a.bestwert)) : "";
    let platz = null;
    if (a.wirdGeprueft && a.bestwert == null) platz = el("div", { class: "rl-platz neutral" }, t("Dein Ergebnis wird geprüft – danach erscheint es in der Rangliste.", "Your result is being checked – then it appears on the leaderboard."));
    else if (a.platzNachher != null) {
      const pfeil = a.platzVorher == null ? "★" : a.platzNachher < a.platzVorher ? "▲" : a.platzNachher > a.platzVorher ? "▼" : "＝";
      platz = el("div", { class: "rl-platz" + (a.neuerBestwert ? "" : " neutral") }, pfeil + " " + t("Platz " + a.platzNachher + " von " + a.teilnehmer, "Rank " + a.platzNachher + " of " + a.teilnehmer) + (a.platzVorher != null && a.neuerBestwert && a.platzVorher !== a.platzNachher ? t(" (vorher " + a.platzVorher + ")", " (was " + a.platzVorher + ")") : ""));
    }
    box.replaceChildren(glanz, el("h2", {}, opts.titel), el("div", { class: "rl-gross" }, wertText(art, opts.wert)), el("div", { class: "rl-vorher" }, vorher), platz, knoepfe(null), hinweis);
    wurzel.querySelector(".a")?.focus?.();
  };
  async function sende() {
    zeichne({ laeuft: true });
    const r = await opts.sendeFn();
    if (!r.ok) { zeichne({ fehler: r.fehler }); return; }
    zeichne({ antwort: r });
  }
  sende();
  return { zu: () => wurzel.remove() };
}
