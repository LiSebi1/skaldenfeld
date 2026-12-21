// Update-Verlauf für Spieler („📜 Neuigkeiten“, Wunsch 18.12.2026: „professionell, was sich geändert hat, dass es für
// Spieler/Kunden passt“). Inhalt: src/daten/neuigkeiten.json (wird bei jedem Release mitgepflegt).
// - zeigeNeuigkeiten(): Fenster mit allen Versionen (Neu / Verbessert / Behoben)
// - nachUpdateZeigen(version): einmal nach einem Update automatisch „Was ist neu“ – nur die Versionen seit dem letzten Besuch
import { VERSION } from "../version.js";
import { t, tx, istEnglisch } from "../sprache.js";

const MERKER = "skaldenfeld-gesehene-version";
const rubriken = () => [["neu", t("✨ Neu", "✨ New")], ["verbessert", t("🔧 Verbessert", "🔧 Improved")], ["behoben", t("🐞 Behoben", "🐞 Fixed")]];
const teile = (v) => String(v || "0").split(".").map((x) => parseInt(x, 10) || 0);
// a neuer als b?  (MAJOR.MINOR.PATCH)
export function neuer(a, b) {
  const x = teile(a), y = teile(b);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
// Versionen, die seit „gesehen“ dazugekommen sind (höchstens bis „jetzt“), neueste zuerst
export function seit(versionen, gesehen, jetzt = VERSION) {
  return (versionen || []).filter((v) => neuer(v.version, gesehen) && !neuer(v.version, jetzt));
}
const MONATE_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const datumText = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || "")); return !m ? "" : istEnglisch() ? Number(m[3]) + " " + (MONATE_EN[Number(m[2]) - 1] || m[2]) + " " + m[1] : Number(m[3]) + "." + Number(m[2]) + "." + m[1]; };
// „Version 0.7.112 · 18.12.2026, 17:57 Uhr“ (Uhrzeit = Veröffentlichung, Wunsch 18.12.2026)
export function kopfText(v) {
  const d = v && v.datum ? datumText(v.datum) : "";
  const u = v && /^\d{2}:\d{2}$/.test(String(v.uhrzeit || "")) ? v.uhrzeit + t(" Uhr", "") : "";
  return t("Version ", "Version ") + (v && v.version) + (d ? " · " + d + (u ? ", " + u : "") : "");
}

let daten = null;
async function laden() {
  if (daten) return daten;
  const r = await fetch("src/daten/neuigkeiten.json?_=" + Date.now(), { cache: "no-store" });
  daten = await r.json();
  return daten;
}

function stil() {
  if (document.getElementById("neuigkeiten-css")) return;
  const st = document.createElement("style"); st.id = "neuigkeiten-css";
  st.textContent = `#neuigkeiten .k-fenster{max-width:560px}
    #neuigkeiten h2{margin:0 0 4px} #neuigkeiten .nk-unter{color:var(--text-dim,#a99a82);font-size:13px;margin-bottom:10px}
    #neuigkeiten .nk-version{border-top:1px solid rgba(255,255,255,.08);padding:12px 0 4px}
    #neuigkeiten .nk-version:first-of-type{border-top:0}
    #neuigkeiten .nk-kopf{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
    #neuigkeiten .nk-kopf b{font-size:16px;color:var(--gold,#e6bc52)} #neuigkeiten .nk-kopf span{color:var(--text-dim,#a99a82);font-size:12px}
    #neuigkeiten .nk-jetzt{font-size:11px;font-weight:800;color:#1b130b;background:var(--gold,#e6bc52);border-radius:6px;padding:1px 6px}
    #neuigkeiten h4{margin:8px 0 2px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--text-dim,#a99a82)}
    #neuigkeiten ul{margin:0;padding-left:20px} #neuigkeiten li{margin:3px 0;line-height:1.45}
    #neuigkeiten .nk-knoepfe{display:flex;justify-content:flex-end;margin-top:12px}
    #neuigkeiten.k-overlay{padding:calc(12px + var(--sat,0px)) 12px calc(12px + var(--sab,0px))}
    #neuigkeiten .k-fenster{max-height:calc(100dvh - 24px - var(--sat,0px) - var(--sab,0px));padding-top:0}
    #neuigkeiten .nk-oben{position:sticky;top:0;z-index:2;margin:0 -18px 6px;padding:14px 58px 8px 18px;background:var(--wood-light,#3a2c1f);border-bottom:1px solid rgba(255,255,255,.08)}
    #neuigkeiten .nk-oben .nk-unter{margin-bottom:0}
    #neuigkeiten .nk-x{position:absolute;right:10px;top:10px;width:40px;height:40px;border-radius:50%;border:1px solid rgba(240,231,214,.25);background:rgba(11,9,8,.75);color:#f0e7d6;font-size:18px;line-height:1;cursor:pointer;padding:0}
    #neuigkeiten .nk-x:focus-visible{outline:3px solid var(--frost,#7fb4d4);outline-offset:2px}`;
  document.head.appendChild(st);
}

// nur: Liste von Versionen (z. B. „seit dem letzten Besuch“); ohne = alle
export async function zeigeNeuigkeiten({ nur = null, titel = null } = {}) {
  if (document.getElementById("neuigkeiten")) return;
  let liste;
  try { liste = nur || (await laden()).versionen || []; } catch (_) { liste = []; }
  stil();
  if (titel == null) titel = t("📜 Neuigkeiten", "📜 News");
  const box = document.createElement("div");
  box.id = "neuigkeiten"; box.className = "k-overlay"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", t("Neuigkeiten", "News"));
  const fenster = document.createElement("div"); fenster.className = "k-fenster";
  const h = document.createElement("h2"); h.textContent = titel;
  const unter = document.createElement("div"); unter.className = "nk-unter"; unter.textContent = t("Was sich in Skaldenfeld geändert hat · deine Version ", "What has changed in Skaldenfeld · your version ") + VERSION;
  const x = document.createElement("button"); x.type = "button"; x.className = "nk-x"; x.textContent = "✕"; x.setAttribute("aria-label", t("Schließen", "Close"));
  x.onclick = () => box.remove();
  const oben = document.createElement("div"); oben.className = "nk-oben";   // bleibt beim Scrollen oben stehen – am Handy ist „Schließen“ unten sonst weit weg
  oben.append(h, unter, x);
  fenster.append(oben);
  if (!liste.length) { const p = document.createElement("p"); p.textContent = t("Gerade keine Neuigkeiten.", "No news right now."); fenster.append(p); }
  for (const v of liste) {
    const abschnitt = document.createElement("section"); abschnitt.className = "nk-version";
    const kopf = document.createElement("div"); kopf.className = "nk-kopf";
    const tb = document.createElement("b"); tb.textContent = tx(v, "titel") || "Version " + v.version;
    const s = document.createElement("span"); s.textContent = kopfText(v);
    kopf.append(tb, s);
    if (v.version === VERSION) { const j = document.createElement("span"); j.className = "nk-jetzt"; j.textContent = t("aktuell", "current"); kopf.append(j); }
    abschnitt.append(kopf);
    for (const [schluessel, name] of rubriken()) {
      const punkte = tx(v, schluessel);
      if (!Array.isArray(punkte) || !punkte.length) continue;
      const h4 = document.createElement("h4"); h4.textContent = name;
      const ul = document.createElement("ul");
      for (const p of punkte) { const li = document.createElement("li"); li.textContent = p; ul.append(li); }
      abschnitt.append(h4, ul);
    }
    fenster.append(abschnitt);
  }
  const knoepfe = document.createElement("div"); knoepfe.className = "nk-knoepfe";
  const zu = document.createElement("button"); zu.type = "button"; zu.className = "k-knopf"; zu.textContent = t("Schließen", "Close");
  zu.onclick = () => box.remove();
  knoepfe.append(zu); fenster.append(knoepfe);
  box.append(fenster);
  box.addEventListener("click", (e) => { if (e.target === box) box.remove(); });
  document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { box.remove(); document.removeEventListener("keydown", esc); } });
  // Auf der Kampagnenkarte blendet die Seite alles direkt im <body> aus – dort ins Kampagnen-Element hängen
  (document.getElementById("kampagne") || document.getElementById("startseite") || document.body).appendChild(box);   // auch im Startbildschirm

}

// Startbildschirm: gibt es Neues seit dem letzten Öffnen von „Neuigkeiten“? Beim allerersten Besuch nicht (der Stand wird gemerkt).
export function neuesSeitLetztemOeffnen() {
  try {
    const gesehen = localStorage.getItem(MERKER);
    if (!gesehen) { localStorage.setItem(MERKER, VERSION); return false; }
    return neuer(VERSION, gesehen);
  } catch (_) { return false; }
}
export function neuigkeitenGesehen() { try { localStorage.setItem(MERKER, VERSION); } catch (_) { /* privater Modus */ } }

// Einmal nach einem Update: „Was ist neu“ mit den Versionen seit dem letzten Besuch. Beim allerersten Besuch nichts zeigen.
export async function nachUpdateZeigen() {
  let gesehen = null;
  try { gesehen = localStorage.getItem(MERKER); localStorage.setItem(MERKER, VERSION); } catch (_) { return; }
  if (!gesehen || !neuer(VERSION, gesehen)) return;
  try {
    const neu = seit((await laden()).versionen, gesehen);
    if (neu.length) zeigeNeuigkeiten({ nur: neu, titel: t("✨ Was ist neu", "✨ What's new") });
  } catch (_) { /* ohne Neuigkeiten-Datei: still */ }
}
