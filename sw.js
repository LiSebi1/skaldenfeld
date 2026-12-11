// Service Worker von Skaldenfeld – nur damit sich das Spiel als App installieren lässt (Android/Chrome).
// Er speichert absichtlich NICHTS zwischen: jede Anfrage geht wie bisher an den Server, damit immer die
// neueste Version läuft (der Server liefert ohnehin „no-cache“ und hängt Versionsnummern an die Skripte).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== self.location.origin) return;   // Fremdes (z. B. Schriften) unberührt
  e.respondWith(fetch(r));
});
