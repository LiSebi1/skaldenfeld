// „📲 App“-Knopf: Skaldenfeld auf dem Startbildschirm installieren (Web-App, siehe manifest.webmanifest).
// - Android / Chrome / Edge (auch Desktop): echter Installationsdialog über das Ereignis „beforeinstallprompt“.
// - iPhone / iPad (Safari): Apple erlaubt keinen Installationsknopf – wir zeigen die Schritte über das Teilen-Menü.
// - Läuft das Spiel schon als App (standalone), ist der Knopf ausgeblendet.

const istApp = () => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
const istApple = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

let angebot = null;   // gemerktes beforeinstallprompt-Ereignis

export function richteInstallierenEin(knopf, meldung) {
  if (!knopf) return;
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* ohne Service Worker geht nur die Anleitung */ });
  }
  const zeigen = () => { knopf.hidden = istApp(); };
  zeigen();
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); angebot = e; zeigen(); });
  window.addEventListener("appinstalled", () => { angebot = null; knopf.hidden = true; meldung?.("📲 Skaldenfeld ist jetzt als App installiert"); });
  knopf.addEventListener("click", async () => {
    if (angebot) {
      angebot.prompt();
      const wahl = await angebot.userChoice.catch(() => null);
      if (wahl?.outcome === "accepted") knopf.hidden = true;
      angebot = null;
      return;
    }
    zeigeAnleitung();
  });
}

function zeigeAnleitung() {
  document.getElementById("app-hilfe")?.remove();
  const apple = istApple();
  const box = document.createElement("div");
  box.id = "app-hilfe"; box.className = "app-hilfe"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Als App installieren");
  const teilen = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  const schritte = apple
    ? [`Tippe in Safari auf <b>Teilen</b> <span class="sym">${teilen}</span> (iPad: oben rechts, iPhone: unten in der Mitte).`,
       `Wähle <b>„Zum Home-Bildschirm“</b> (evtl. nach unten wischen).`,
       `Tippe auf <b>„Hinzufügen“</b> – Skaldenfeld erscheint mit seinem Logo als App.`]
    : [`Öffne das Browser-Menü <b>⋮</b> (oben rechts).`,
       `Wähle <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b>.`,
       `Bestätige – Skaldenfeld erscheint mit seinem Logo als App.`];
  box.innerHTML = `<div class="karte-hilfe">
      <div class="kopf"><img src="icons/icon-192.png" alt="" width="48" height="48"><div><b>Skaldenfeld als App</b><div class="dim">${apple ? "iPad / iPhone (Safari)" : "Android / Chrome"}</div></div></div>
      <ol>${schritte.map((s) => `<li>${s}</li>`).join("")}</ol>
      ${apple ? `<div class="dim kl">Nur in Safari möglich – in anderen Browsern auf dem iPad gibt es diesen Punkt evtl. nicht.</div>` : ""}
      <button type="button" class="knopf">Verstanden</button></div>`;
  box.addEventListener("click", (e) => { if (e.target === box || e.target.closest("button")) box.remove(); });
  document.body.appendChild(box);
}
