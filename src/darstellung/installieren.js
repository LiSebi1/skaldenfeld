// Skaldenfeld als App (Web-App, siehe manifest.webmanifest):
// - Einladung erscheint von selbst (Startseite/Kampagne), wie bei anderen Webseiten: unten ein Hinweis mit Logo.
//   iPhone/iPad (Safari): Apple erlaubt keinen Installieren-Knopf – Pfeil auf den Teilen-Knopf von Safari +
//   „Teilen-Menü öffnen“ (navigator.share) + Schritte. Android/Chrome/Edge: echter „Installieren“-Knopf.
// - „📲“-Knopf in der Kopfzeile öffnet dieselbe Einladung jederzeit.
// - „Später“ = 7 Tage Ruhe, „Nicht mehr zeigen“ = nie wieder automatisch. Als App geöffnet: nichts davon.

import { t } from "../sprache.js";

const istApp = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
const istIPad = () => /iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const istApple = () => istIPad() || /iPhone|iPod/.test(navigator.userAgent);
const istSafari = () => istApple() && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent) && !navigator.brave;
// Brave auf iPhone/iPad gibt sich als Safari aus (gleicher Kennungs-Text) – erkennbar nur, wenn navigator.brave da ist
// (Meldung 18.12.2026: am iPad in Brave stand „oben rechts“ + Pfeil, der Teilen-Knopf ist dort aber oben links)
export function teilenOrt(ua, ipad, brave) {
  if (brave) return ipad ? t("oben links", "top left") : t("in der Leiste unten", "in the bar at the bottom");
  if (/CriOS/.test(ua)) return t("in der Adressleiste rechts", "in the address bar, on the right");
  if (/EdgiOS|FxiOS|OPiOS/.test(ua)) return t("im Menü ⋯ des Browsers", "in the browser's ⋯ menu");
  return ipad ? t("oben rechts (Safari)", "top right (Safari)") : t("unten in der Mitte (Safari)", "bottom centre (Safari)");
}
const istHandyOderTablet = () => istApple() || /Android/.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
const MERKER = "skaldenfeld-app-einladung";
const TEILEN_SYM = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

let angebot = null;   // gemerktes beforeinstallprompt-Ereignis (Android/Chrome)
let meldungFn = null;

export function richteInstallierenEin(knopf, meldung) {
  meldungFn = meldung;
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* ohne Service Worker geht nur die Anleitung */ });
  }
  const zeigen = () => { if (knopf) knopf.hidden = istApp(); };
  zeigen();
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); angebot = e; zeigen();
    if (document.getElementById("app-einladung")) zeigeEinladung({ auto: false });   // Knopf „Installieren“ nachrüsten
  });
  window.addEventListener("appinstalled", () => { angebot = null; if (knopf) knopf.hidden = true; schliesse(); meldung?.(t("📲 Skaldenfeld ist jetzt als App installiert", "📲 Skaldenfeld is now installed as an app")); });
  knopf?.addEventListener("click", () => zeigeEinladung({ auto: false }));
}

// Automatisch einladen (auf der Startseite aufrufen): nur Handy/Tablet, nicht als App, nicht kürzlich weggeklickt
export function ladeEvtlEin(verzoegerungMs = 1200) {
  if (istApp() || !istHandyOderTablet()) return;
  let m = null; try { m = JSON.parse(localStorage.getItem(MERKER) || "null"); } catch (_) { /* egal */ }
  if (m?.nie || (m?.bis && Date.now() < m.bis)) return;
  // nur auf der Kampagnenkarte: ist man inzwischen (ohne Seitenwechsel) in einer Mission, stört sie dort nicht
  setTimeout(() => { if (!istApp() && document.body.classList.contains("auf-kampagne")) zeigeEinladung({ auto: true }); }, verzoegerungMs);
}

function merke(wert) { try { localStorage.setItem(MERKER, JSON.stringify(wert)); } catch (_) { /* egal */ } }
function schliesse() { document.getElementById("app-einladung")?.remove(); document.getElementById("app-pfeil")?.remove(); }

export function zeigeEinladung({ auto }) {
  schliesse();
  const apple = istApple(), ipad = istIPad(), safari = istSafari();
  const box = document.createElement("div");
  box.id = "app-einladung"; box.className = "app-einladung" + (ipad ? " ipad" : ""); box.setAttribute("role", "dialog"); box.setAttribute("aria-label", t("Skaldenfeld als App", "Skaldenfeld as an app"));
  let schritte, knoepfe = "";
  if (angebot) {
    schritte = `<p>${t("Installiere Skaldenfeld als App – mit eigenem Symbol auf dem Startbildschirm, im Vollbild ohne Browserleiste.", "Install Skaldenfeld as an app – with its own icon on your home screen, in full screen without the browser bar.")}</p>`;
    knoepfe = `<button type="button" class="knopf" data-tun="installieren">${t("📲 Installieren", "📲 Install")}</button>`;
  } else if (apple) {
    // Wo der Teilen-Knopf sitzt, hängt vom Browser ab. Einen Knopf „Teilen-Menü öffnen“ gibt es hier nicht mehr: das
    // Teilen-Fenster der Seite (navigator.share) bietet „Zum Home-Bildschirm“ gar nicht an – nur der Browser selbst
    const ort = teilenOrt(navigator.userAgent, ipad, !!navigator.brave);
    schritte = `<ol>
        <li>${t("Tippe im Browser auf <b>Teilen</b>", "In your browser, tap <b>Share</b>")} <span class="sym">${TEILEN_SYM}</span> – ${ort}.<br><span class="dim kl">${t("Safari am iPad: oben rechts · Brave am iPad: oben links · am iPhone meist unten.", "Safari on iPad: top right · Brave on iPad: top left · on iPhone usually at the bottom.")}</span></li>
        <li>${t("Wähle <b>„Zum Home-Bildschirm“</b> (evtl. nach unten wischen).", "Choose <b>“Add to Home Screen”</b> (you may need to scroll down).")}</li>
        <li>${t("Tippe auf <b>„Hinzufügen“</b> – fertig, Skaldenfeld startet wie eine App.", "Tap <b>“Add”</b> – done, Skaldenfeld starts like an app.")}</li></ol>`;
  } else {
    schritte = `<ol><li>${t("Öffne das Browser-Menü <b>⋮</b> (oben rechts).", "Open the browser menu <b>⋮</b> (top right).")}</li><li>${t("Wähle <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b>.", "Choose <b>“Install app”</b> or <b>“Add to Home screen”</b>.")}</li><li>${t("Bestätigen – fertig.", "Confirm – done.")}</li></ol>`;
    if (navigator.share) knoepfe = `<button type="button" class="knopf sek" data-tun="teilen"><span class="sym">${TEILEN_SYM}</span> ${t("Link teilen", "Share link")}</button>`;
  }
  box.innerHTML = `<div class="ae-karte">
      <button type="button" class="ae-zu" data-tun="spaeter" aria-label="${t("Schließen", "Close")}">✕</button>
      <div class="kopf"><img src="icons/icon-192.png" alt="" width="52" height="52"><div><b>${t("Skaldenfeld als App", "Skaldenfeld as an app")}</b><div class="dim">${t("Auf den Home-Bildschirm – mit Logo, im Vollbild", "On your home screen – with its icon, in full screen")}</div></div></div>
      ${schritte}
      <div class="ae-knoepfe">${knoepfe}<button type="button" class="knopf sek" data-tun="spaeter">${t("Später", "Later")}</button></div>
      ${auto ? `<button type="button" class="ae-nie" data-tun="nie">${t("Nicht mehr zeigen", "Don't show again")}</button>` : ""}
    </div>`;
  box.addEventListener("click", async (e) => {
    const tun = e.target.closest("[data-tun]")?.dataset.tun;
    if (!tun) return;
    if (tun === "installieren" && angebot) {
      angebot.prompt();
      const wahl = await angebot.userChoice.catch(() => null);
      angebot = null; schliesse();
      if (wahl?.outcome !== "accepted") merke({ bis: Date.now() + 7 * 864e5 });
    } else if (tun === "teilen") {
      try { await navigator.share({ title: "Skaldenfeld", text: t("Skaldenfeld – Glut unter dem Frost", "Skaldenfeld – Embers Beneath the Frost"), url: new URL("./", location.href).href }); } catch (_) { /* abgebrochen */ }
    } else if (tun === "spaeter") { merke({ bis: Date.now() + 7 * 864e5 }); schliesse(); }
    else if (tun === "nie") { merke({ nie: true }); schliesse(); meldungFn?.(t("Du findest „Als App“ jederzeit oben über 📲.", "You can find “As an app” any time at the top via 📲.")); }
  });
  document.body.appendChild(box);
  // Pfeil auf den Teilen-Knopf: nur noch am iPhone in echtem Safari (iPad: je nach Browser woanders – kein Pfeil)
  if (apple && safari && !ipad && !angebot) {
    const pfeil = document.createElement("div");
    pfeil.id = "app-pfeil"; pfeil.className = "app-pfeil" + (ipad ? " ipad" : ""); pfeil.setAttribute("aria-hidden", "true");
    pfeil.textContent = ipad ? "↗" : "↓";
    document.body.appendChild(pfeil);
  }
}
