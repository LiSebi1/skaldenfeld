// Skaldenfeld als App (Web-App, siehe manifest.webmanifest):
// - Einladung erscheint von selbst (Startseite/Kampagne), wie bei anderen Webseiten: unten ein Hinweis mit Logo.
//   iPhone/iPad (Safari): Apple erlaubt keinen Installieren-Knopf – Pfeil auf den Teilen-Knopf von Safari +
//   „Teilen-Menü öffnen“ (navigator.share) + Schritte. Android/Chrome/Edge: echter „Installieren“-Knopf.
// - „📲“-Knopf in der Kopfzeile öffnet dieselbe Einladung jederzeit.
// - „Später“ = 7 Tage Ruhe, „Nicht mehr zeigen“ = nie wieder automatisch. Als App geöffnet: nichts davon.

const istApp = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
const istIPad = () => /iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const istApple = () => istIPad() || /iPhone|iPod/.test(navigator.userAgent);
const istSafari = () => istApple() && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent) && !navigator.brave;
// Brave auf iPhone/iPad gibt sich als Safari aus (gleicher Kennungs-Text) – erkennbar nur, wenn navigator.brave da ist
// (Meldung 18.12.2026: am iPad in Brave stand „oben rechts“ + Pfeil, der Teilen-Knopf ist dort aber oben links)
export function teilenOrt(ua, ipad, brave) {
  if (brave) return ipad ? "oben links" : "in der Leiste unten";
  if (/CriOS/.test(ua)) return "in der Adressleiste rechts";
  if (/EdgiOS|FxiOS|OPiOS/.test(ua)) return "im Menü ⋯ des Browsers";
  return ipad ? "oben rechts (Safari)" : "unten in der Mitte (Safari)";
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
  window.addEventListener("appinstalled", () => { angebot = null; if (knopf) knopf.hidden = true; schliesse(); meldung?.("📲 Skaldenfeld ist jetzt als App installiert"); });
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
  box.id = "app-einladung"; box.className = "app-einladung" + (ipad ? " ipad" : ""); box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Skaldenfeld als App");
  let schritte, knoepfe = "";
  if (angebot) {
    schritte = `<p>Installiere Skaldenfeld als App – mit eigenem Symbol auf dem Startbildschirm, im Vollbild ohne Browserleiste.</p>`;
    knoepfe = `<button type="button" class="knopf" data-tun="installieren">📲 Installieren</button>`;
  } else if (apple) {
    // Wo der Teilen-Knopf sitzt, hängt vom Browser ab. Einen Knopf „Teilen-Menü öffnen“ gibt es hier nicht mehr: das
    // Teilen-Fenster der Seite (navigator.share) bietet „Zum Home-Bildschirm“ gar nicht an – nur der Browser selbst
    const ort = teilenOrt(navigator.userAgent, ipad, !!navigator.brave);
    schritte = `<ol>
        <li>Tippe im Browser auf <b>Teilen</b> <span class="sym">${TEILEN_SYM}</span> – ${ort}.<br><span class="dim kl">Safari am iPad: oben rechts · Brave am iPad: oben links · am iPhone meist unten.</span></li>
        <li>Wähle <b>„Zum Home-Bildschirm“</b> (evtl. nach unten wischen).</li>
        <li>Tippe auf <b>„Hinzufügen“</b> – fertig, Skaldenfeld startet wie eine App.</li></ol>`;
  } else {
    schritte = `<ol><li>Öffne das Browser-Menü <b>⋮</b> (oben rechts).</li><li>Wähle <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b>.</li><li>Bestätigen – fertig.</li></ol>`;
    if (navigator.share) knoepfe = `<button type="button" class="knopf sek" data-tun="teilen"><span class="sym">${TEILEN_SYM}</span> Link teilen</button>`;
  }
  box.innerHTML = `<div class="ae-karte">
      <button type="button" class="ae-zu" data-tun="spaeter" aria-label="Schließen">✕</button>
      <div class="kopf"><img src="icons/icon-192.png" alt="" width="52" height="52"><div><b>Skaldenfeld als App</b><div class="dim">Auf den Home-Bildschirm – mit Logo, im Vollbild</div></div></div>
      ${schritte}
      <div class="ae-knoepfe">${knoepfe}<button type="button" class="knopf sek" data-tun="spaeter">Später</button></div>
      ${auto ? `<button type="button" class="ae-nie" data-tun="nie">Nicht mehr zeigen</button>` : ""}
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
      try { await navigator.share({ title: "Skaldenfeld", text: "Skaldenfeld – Glut unter dem Frost", url: new URL("./", location.href).href }); } catch (_) { /* abgebrochen */ }
    } else if (tun === "spaeter") { merke({ bis: Date.now() + 7 * 864e5 }); schliesse(); }
    else if (tun === "nie") { merke({ nie: true }); schliesse(); meldungFn?.("Du findest „Als App“ jederzeit oben über 📲."); }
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
