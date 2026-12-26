/* Skaldenfeld – eigene Besucher-Zählung (ohne Cookies, ohne Fremdanbieter).
   Wird auf der Landingpage (skaldenfeld.com) und im Spiel (spiel.skaldenfeld.com) geladen und meldet kleine Ereignisse an
   /api/zaehler (server/statistik.js). Gespeichert wird auf dem Gerät nur die Herkunft im sessionStorage (verschwindet mit dem Tab).
   Zählt nicht: Automaten (navigator.webdriver, Bot-Kennungen), den Zuschauer-Modus (?zuschauen=) und Admin-Seiten.
   Eigene Geräte: ?meingeraet=1 (Knopf „Das ist mein Gerät“ im Admin, Statistik-Website) merkt sich NUR auf diesem Gerät im localStorage,
   dass es dem Betreiber gehört; ebenso, wenn sich hier ein Testkonto anmeldet (src/darstellung/konto.js). Solche Geräte zählt der Server
   getrennt. ?meingeraet=0 hebt es auf. Der Merker gilt je Adresse, darum geht es reihum: Website → Spiel → zurück in den Admin.
   Testschalter: ?zaehlen=test hebt die webdriver-Sperre auf – nur außerhalb von skaldenfeld.com (für Browser-Prüfungen). */
(function () {
  "use strict";
  var KEIN = function () {};
  // Reine Entscheidungen für „echte Besucher“ (ohne Browser-Zugriff, darum einzeln testbar – tests/statistik-echt.test.js)
  var Logik = {
    // Anteil der Seite, der unten im Bildschirm schon gesehen wurde (0–100); passt die Seite ganz auf den Bildschirm → 100
    anteil: function (y, ansichtH, docH) {
      if (!(docH > 0) || docH <= ansichtH * 1.02) return 100;
      var a = (y + ansichtH) / docH * 100;
      return a < 0 ? 0 : a > 100 ? 100 : a;
    },
    // Schwellen, die bei diesem Anteil erreicht sind (100 = innerhalb von ~2 % vom Ende)
    schwellen: function (anteil) {
      var l = [25, 50, 75].filter(function (t) { return anteil >= t; });
      if (anteil >= 98) l.push(100);
      return l;
    },
    // „aktiv“ (echter Besucher): mindestens eine echte Interaktion UND insgesamt ≥ 5 s sichtbar; nur einmal je Seitenaufruf
    bereitAktiv: function (interaktion, sichtbarMs, schonGesendet) { return !!interaktion && !schonGesendet && sichtbarMs >= 5000; },
    // Sichtbare Zeit in ganzen Sekunden, höchstens 3600
    dauerSek: function (ms) { var s = Math.round(ms / 1000); return !(s > 0) ? 0 : s > 3600 ? 3600 : s; }
  };
  window.skaldenZaehlerLogik = Logik;
  window.skaldenZaehler = KEIN;
  window.skaldenHerkunft = function () { return { quelle: "", kampagne: "" }; };
  // Merker „eigenes Gerät“ lesen bzw. setzen (darf ohne Speicher nie stören)
  var EIGEN = "skf-eigenes-geraet";
  function istEigen() { try { return localStorage.getItem(EIGEN) === "1"; } catch (e) { return false; } }
  window.skaldenEigenesGeraet = function (an) {
    try { if (an === true) localStorage.setItem(EIGEN, "1"); else if (an === false) localStorage.removeItem(EIGEN); } catch (e) { /* ohne Speicher */ }
    return istEigen();
  };
  try {
    var loc = location, host = loc.hostname.toLowerCase(), pfad = loc.pathname, such = loc.search;
    var echt = /(^|\.)skaldenfeld\.com$/.test(host);
    var params = new URLSearchParams(such);
    var ua = navigator.userAgent || "";
    var test = !echt && params.get("zaehlen") === "test";
    if (/^\/admin(\/|$)/.test(pfad)) return;
    var mein = params.get("meingeraet");
    if (mein === "1" || mein === "0") {   // nur feste Ziele, nichts davon zählt als Besuch
      window.skaldenEigenesGeraet(mein === "1");
      var vonWeb = /^(www\.)?skaldenfeld\.com$/.test(host) || (!echt && /^\/web(\/|$)/.test(pfad));
      loc.replace((vonWeb ? (echt ? "https://spiel.skaldenfeld.com/" : "/") : (echt ? "https://admin.skaldenfeld.com/admin/" : "/admin/")) + "?meingeraet=" + mein + (vonWeb ? "" : "#statistik"));
      return;
    }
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
      if (istEigen()) d.eg = 1;   // eigenes Gerät: der Server zählt es getrennt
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
    window.skaldenHerkunft = function () { var h = { quelle: her.q, kampagne: her.k }; if (istEigen()) h.eigen = true; return h; };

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
    var dauerSenden = function () {};   // wird unten (nur Website) gesetzt; beim Klick auf „Play now“ vor dem Seitenwechsel aufgerufen
    if (ort === "web") {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", linksMarkieren); else linksMarkieren();
      document.addEventListener("click", function (e) {
        var a = e.target && e.target.closest ? e.target.closest("a") : null;
        if (istSpielLink(a)) { linksMarkieren(); dauerSenden(); senden("jetzt_spielen"); }
      }, true);
    }

    // Seitenaufruf (erst, wenn der Tab sichtbar ist) und „noch da“-Signal alle 45 s, solange die Seite sichtbar ist
    var gemeldet = false;
    function aufruf() { if (!gemeldet && !document.hidden) { gemeldet = true; senden("seite"); } }
    aufruf();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) { if (gemeldet) senden("online"); else aufruf(); } });
    setInterval(function () { if (!document.hidden && gemeldet) senden("online"); }, 45000);

    // „Echte Besucher“ (nur Website): Scrollen/Tippen + ≥ 5 s sichtbar → „aktiv“; danach Scrolltiefe 25/50/75/100 (je einmal) und
    // beim Verlassen die sichtbare Zeit („dauer“). Gesendet werden nur diese Ereignisse – keine Mausdaten, nichts auf dem Gerät gespeichert.
    if (ort === "web") {
      var jetztMs = function () { return Date.now(); };
      var sichtMs = 0, seit = document.hidden ? 0 : jetztMs(), inter = false, aktivGes = false, aktivT = 0, maxAnteil = 0, tiefeGes = {}, dauerGes = false, lastX = null, lastY = null;
      var scrollPos = function () { return window.pageYOffset || (document.documentElement && document.documentElement.scrollTop) || 0; };
      var docHoehe = function () { var d = document.documentElement, b = document.body; return Math.max(d ? d.scrollHeight : 0, b ? b.scrollHeight : 0); };
      var startY = scrollPos();
      var sichtbar = function () { return sichtMs + (seit ? jetztMs() - seit : 0); };
      var messen = function () { var a = Logik.anteil(scrollPos(), window.innerHeight || 0, docHoehe()); if (a > maxAnteil) maxAnteil = a; };
      var tiefeSenden = function (sofort) {   // erst nach „aktiv“ (und kurz danach, damit die Reihenfolge beim Server stimmt)
        if (!aktivGes || (!sofort && jetztMs() - aktivT < 700)) return;
        Logik.schwellen(maxAnteil).forEach(function (t) { if (!tiefeGes[t]) { tiefeGes[t] = true; senden("tiefe", { t: t }); } });
      };
      var pruefen = function () {
        messen();
        if (!aktivGes && Logik.bereitAktiv(inter, sichtbar(), false)) { aktivGes = true; aktivT = jetztMs(); senden("aktiv"); return; }
        tiefeSenden(false);
      };
      var anhalten = function () { if (seit) { sichtMs += jetztMs() - seit; seit = 0; } };
      dauerSenden = function () {   // höchstens einmal je Seitenaufruf, nur für echte Besucher
        if (!aktivGes || dauerGes) return;
        dauerGes = true; anhalten(); messen();
        if (jetztMs() - aktivT >= 700) tiefeSenden(true);
        senden("dauer", { d: Logik.dauerSek(sichtbar()) });
      };
      var regung = function () { inter = true; };
      var ev = function (n, f) { try { window.addEventListener(n, f, { capture: true, passive: true }); } catch (e) { /* alter Browser */ } };
      ev("scroll", function () { if (scrollPos() !== startY) inter = true; messen(); });
      ev("wheel", regung); ev("pointerdown", regung); ev("touchstart", regung); ev("keydown", regung);
      ev("pointermove", function (e) {   // nur echte Bewegung zählt
        var x = e.clientX, y = e.clientY;
        if (lastX !== null && Math.abs(x - lastX) + Math.abs(y - lastY) >= 3) inter = true;
        lastX = x; lastY = y;
      });
      document.addEventListener("visibilitychange", function () { if (document.hidden) { anhalten(); dauerSenden(); } else if (!seit) seit = jetztMs(); });
      ev("pagehide", function () { dauerSenden(); });
      setInterval(pruefen, 1000);
    }
  } catch (e) { /* Zählen darf nie etwas kaputt machen */ }
})();
