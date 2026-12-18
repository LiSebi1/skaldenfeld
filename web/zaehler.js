/* Skaldenfeld – eigene Besucher-Zählung (ohne Cookies, ohne Fremdanbieter).
   Wird auf der Landingpage (skaldenfeld.com) und im Spiel (spiel.skaldenfeld.com) geladen und meldet kleine Ereignisse an
   /api/zaehler (server/statistik.js). Gespeichert wird auf dem Gerät nur die Herkunft im sessionStorage (verschwindet mit dem Tab).
   Zählt nicht: Automaten (navigator.webdriver, Bot-Kennungen), den Zuschauer-Modus (?zuschauen=) und Admin-Seiten.
   Testschalter: ?zaehlen=test hebt die webdriver-Sperre auf – nur außerhalb von skaldenfeld.com (für Browser-Prüfungen). */
(function () {
  "use strict";
  var KEIN = function () {};
  window.skaldenZaehler = KEIN;
  window.skaldenHerkunft = function () { return { quelle: "", kampagne: "" }; };
  try {
    var loc = location, host = loc.hostname.toLowerCase(), pfad = loc.pathname, such = loc.search;
    var echt = /(^|\.)skaldenfeld\.com$/.test(host);
    var params = new URLSearchParams(such);
    var ua = navigator.userAgent || "";
    var test = !echt && params.get("zaehlen") === "test";
    if (/^\/admin(\/|$)/.test(pfad)) return;
    if (params.has("zuschauen")) return;
    if (navigator.webdriver && !test) return;
    if (/bot\b|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|preview|python-requests|curl\/|wget/i.test(ua)) return;

    var ort = (/^(www\.)?skaldenfeld\.com$/.test(host) || /^\/web(\/|$)/.test(pfad)) ? "web" : "spiel";
    // Von der Landingpage (anderer Host) geht die Zählung an den Spiel-Server; sonst an dieselbe Adresse
    var ZIEL = /^(www\.)?skaldenfeld\.com$/.test(host) ? "https://spiel.skaldenfeld.com/api/zaehler" : "/api/zaehler";
    var fremd = ZIEL.charAt(0) !== "/";

    function sauber(s) { return String(s == null ? "" : s).toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40); }
    function hostVon(url) { try { return new URL(url).hostname.toLowerCase(); } catch (e) { return ""; } }
    function eigen(h) { return !h || /(^|\.)skaldenfeld\.com$/.test(h) || h === host || h === "localhost" || h === "127.0.0.1"; }
    function inApp() {
      if (/Instagram/i.test(ua)) return "instagram";
      if (/FBAN|FBAV/.test(ua)) return "facebook";
      if (/musical_ly|TikTok|Bytedance/i.test(ua)) return "tiktok";
      if (/WhatsApp/i.test(ua)) return "whatsapp";
      return "";
    }
    function lesen(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
    function schreiben(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* privater Modus o. ä. */ } }

    // Herkunft: UTM > „von“ (von der Landingpage mitgegeben) > was dieser Tab schon wusste. Nur im sessionStorage (kein Cookie).
    var her = { q: sauber(params.get("utm_source")), k: sauber(params.get("utm_campaign")) };
    var von = String(params.get("von") || "").split("~");
    if (!her.q && !her.k) { her.q = sauber(von[0]); her.k = sauber(von[1]); }
    if (her.q || her.k) schreiben("skf-herkunft", her.q + "~" + her.k);
    else { var alt = String(lesen("skf-herkunft") || "").split("~"); her.q = sauber(alt[0]); her.k = sauber(alt[1]); }
    var refHost = hostVon(document.referrer);
    if (eigen(refHost)) refHost = "";

    // Die Adresse im Spiel sauber halten (das Spiel wertet die Adresse aus): von= und utm_* wieder entfernen
    if (ort === "spiel" && (params.has("von") || params.has("utm_source") || params.has("utm_campaign"))) {
      ["von", "utm_source", "utm_campaign"].forEach(function (n) { params["delete"](n); });
      var rest = params.toString();
      try { history.replaceState(history.state, "", pfad + (rest ? "?" + rest : "") + loc.hash); } catch (e) { /* egal */ }
    }

    var klasse = (window.innerWidth || 1024) < 600 ? "klein" : (window.innerWidth || 1024) < 1100 ? "mittel" : "gross";
    function senden(art, extra) {
      var d = { e: art, o: ort, s: pfad, q: her.q, k: her.k, ref: refHost, l: navigator.language || "", b: klasse, tp: navigator.maxTouchPoints | 0 };
      if (extra) for (var n in extra) if (Object.prototype.hasOwnProperty.call(extra, n)) d[n] = extra[n];
      var text = JSON.stringify(d);   // als text/plain: einfache Anfrage ohne Vorabprüfung (CORS-„preflight“)
      // sendBeacon schickt immer Cookies mit (credentials: include) – bei fremder Adresse darum zuerst fetch ohne Credentials
      if (fremd && window.fetch) {
        try { fetch(ZIEL, { method: "POST", body: text, headers: { "Content-Type": "text/plain;charset=UTF-8" }, keepalive: true, credentials: "omit", mode: "cors" })["catch"](KEIN); return; } catch (e) { /* unten */ }
      }
      try { if (navigator.sendBeacon && navigator.sendBeacon(ZIEL, text)) return; } catch (e) { /* unten */ }
      try { fetch(ZIEL, { method: "POST", body: text, headers: { "Content-Type": "text/plain;charset=UTF-8" }, keepalive: true, credentials: "omit" })["catch"](KEIN); } catch (e) { /* egal */ }
    }
    window.skaldenZaehler = senden;
    window.skaldenHerkunft = function () { return { quelle: her.q, kampagne: her.k }; };

    // Landingpage: „Jetzt spielen“-Links bekommen die Herkunft als ?von= mit (sessionStorage gilt nur je Adresse – sie kommt sonst nicht ins Spiel)
    function istSpielLink(a) { return a && a.href && hostVon(a.href) === "spiel.skaldenfeld.com"; }
    function vonWert() {
      var q = her.q || refHost || inApp();
      return q ? (sauber(q.replace(/^www\./, "")) + (her.k ? "~" + her.k : "")) : "";
    }
    function linksMarkieren() {
      if (ort !== "web") return;
      var v = vonWert(); if (!v) return;
      var l = document.querySelectorAll("a[href]");
      for (var i = 0; i < l.length; i++) if (istSpielLink(l[i])) { try { var u = new URL(l[i].href); u.searchParams.set("von", v); l[i].href = u.toString(); } catch (e) { /* egal */ } }
    }
    if (ort === "web") {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", linksMarkieren); else linksMarkieren();
      document.addEventListener("click", function (e) {
        var a = e.target && e.target.closest ? e.target.closest("a") : null;
        if (istSpielLink(a)) { linksMarkieren(); senden("jetzt_spielen"); }
      }, true);
    }

    // Seitenaufruf (erst, wenn der Tab sichtbar ist) und „noch da“-Signal alle 45 s, solange die Seite sichtbar ist
    var gemeldet = false;
    function aufruf() { if (!gemeldet && !document.hidden) { gemeldet = true; senden("seite"); } }
    aufruf();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { if (gemeldet) senden("online"); else aufruf(); } });
    setInterval(function () { if (!document.hidden && gemeldet) senden("online"); }, 45000);
  } catch (e) { /* Zählen darf nie etwas kaputt machen */ }
})();
