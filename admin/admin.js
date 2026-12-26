// Nicht auf skaldenfeld.com (PC/Tailscale) = Testserver – im Tab sichtbar
if (!/(^|\.)skaldenfeld\.com$/.test(location.hostname)) document.title += " – Testserver";
/* Skaldenfeld Verwaltung – Oberfläche (arbeitet gegen /admin/api/*, siehe server/ADMIN-API.md)
   Keine Fremdbibliotheken. Alle Server-Texte werden vor dem Einfügen escaped. */
(function () {
  "use strict";

  var BASE = "/admin/api/";
  var MIN = 60000, STD = 60 * MIN, TAG = 24 * STD;
  var MONATE = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
  var STATUS = { neu: "Neu", in_arbeit: "In Arbeit", erledigt: "Erledigt", verworfen: "Verworfen" };
  var GERAET_ICON = { iPhone: "📱", "Android-Handy": "📱", iPad: "📲", "Android-Tablet": "📲", Windows: "🖥️", Mac: "💻", Linux: "🐧" };
  var RSTATUS = ["bezahlt", "fehlgeschlagen", "erstattet"];

  // ---------- Zustand ----------
  var D = { ich: null, uebersicht: null, aufgaben: null, spieler: [], missionen: null, meldungen: [], rechnungen: [], rechnungenGeladen: false, laeufe: [] };
  var spielerFilter = "alle", spielerArt = "alle", rFilter = "alle", mStatus = "offen", mArt = "alle", mQuelle = "alle";
  var anmeldung = { name: "", passwort: "" };
  var timer = null;

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function jetzt() { return Date.now(); }
  function euro(w) { return Number(w || 0).toLocaleString("de-AT", { style: "currency", currency: "EUR" }); }
  function zeitMs(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return v;
    var s = String(v), m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12, 0).getTime();
    var t = Date.parse(s);
    return isNaN(t) ? null : t;
  }
  function wann(t) {
    if (t == null) return "nie";
    var d = jetzt() - t;
    if (d < 5 * MIN) return "gerade eben";
    if (d < STD) return "vor " + Math.round(d / MIN) + " min";
    if (d < TAG) return "vor " + Math.round(d / STD) + " h";
    if (d < 2 * TAG) return "gestern";
    var x = new Date(t); return x.getDate() + "." + (x.getMonth() + 1) + ".";
  }
  function datum(t) {
    if (t == null) return "–";
    var x = new Date(t);
    return x.getDate() + "." + (x.getMonth() + 1) + "." + x.getFullYear() + ", " + String(x.getHours()).padStart(2, "0") + ":" + String(x.getMinutes()).padStart(2, "0");
  }
  function datumKurz(t) { if (t == null) return "–"; var x = new Date(t); return x.getDate() + "." + (x.getMonth() + 1) + "." + x.getFullYear(); }
  function isoTag(t) { var x = new Date(t); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); }
  function dauer(ms) {
    if (ms == null || ms < 0) return "–";
    var m = Math.floor(ms / MIN), t = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    if (t > 0) return t + " d " + h + " h";
    if (h > 0) return h + " h " + (m % 60) + " min";
    return m + " min";
  }
  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }
  function missLabel(m) {
    if (!m) return "–";
    var r = /^m(\d+)/i.exec(String(m));
    return r ? "M" + r[1] : String(m);
  }

  function hinweis(t, fehler) {
    var h = $("hinweis"); h.textContent = t; h.classList.toggle("fehler", !!fehler); h.classList.add("an");
    clearTimeout(h._t); h._t = setTimeout(function () { h.classList.remove("an"); }, fehler ? 4200 : 2200);
  }

  // ---------- Schnittstelle ----------
  // Ergebnis: { status, daten } – bei 401 (ausser ohne401) zurück zur Anmeldung.
  function api(pfad, body, opt) {
    opt = opt || {};
    var o = { credentials: "same-origin", cache: "no-store" };
    if (body !== undefined) {
      o.method = "POST";
      o.headers = { "X-Skaldenfeld": "1", "Content-Type": "application/json" };
      o.body = JSON.stringify(body);
    }
    return fetch(BASE + pfad, o).then(function (r) {
      return r.text().then(function (t) {
        var d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { d = null; }
        if (r.status === 401 && !opt.ohne401) zeigeAnmeldung();
        return { status: r.status, ok: r.ok, daten: d || {} };
      });
    }, function () { return { status: 0, ok: false, daten: { fehler: "Server nicht erreichbar." } }; });
  }
  function fehlerText(r) {
    if (r.status === 429) return "Zu viele Versuche – bitte 15 Minuten warten.";
    return (r.daten && r.daten.fehler) || "Fehler (" + r.status + ")";
  }

  // ---------- Anmeldung ----------
  function ansicht(was) {   // "anmeldung" | "app"
    $("anmeldung").hidden = was !== "anmeldung";
    $("app").hidden = was !== "app";
  }
  function zeigeAnmeldung() {
    clearInterval(timer); timer = null;
    D.ich = null; detailZu(); dialogZu();
    ansicht("anmeldung");
    $("form-einrichten").hidden = true; $("form-anmelden").hidden = false;
    $("anm-pw").value = ""; $("anm-code").value = ""; anmeldung.passwort = "";
    fehlerZeile("anm-fehler", "");
  }
  function fehlerZeile(id, text) { var e = $(id); e.textContent = text || ""; e.hidden = !text; }

  function anmelden(ev) {
    ev.preventDefault();
    var f = $("form-anmelden"), name = f.name.value.trim(), pw = f.passwort.value, code = f.code.value.trim();
    var body = { name: name, passwort: pw };
    if (!$("anm-code-feld").hidden && code) body.code = code;
    $("anm-knopf").disabled = true;
    api("anmelden", body, { ohne401: true }).then(function (r) {
      $("anm-knopf").disabled = false;
      var d = r.daten;
      if (r.status === 200 && d.einrichten) {
        anmeldung = { name: name, passwort: pw };
        einrichtenZeigen(d);
      } else if (r.status === 200) {
        starten(d.name || name);
      } else if (r.status === 401 && d.codeNoetig) {
        $("anm-code-feld").hidden = false;
        fehlerZeile("anm-fehler", d.fehler || "Bitte den 6-stelligen Code eingeben.");
        $("anm-code").value = ""; $("anm-code").focus();
      } else {
        fehlerZeile("anm-fehler", fehlerText(r));
      }
    });
  }
  function gruppen(s) { return String(s || "").replace(/\s+/g, "").replace(/(.{4})/g, "$1 ").trim(); }
  function einrichtenZeigen(d) {
    $("form-anmelden").hidden = true; $("form-einrichten").hidden = false;
    $("ein-schluessel").textContent = gruppen(d.geheimnis);
    $("ein-schluessel").dataset.roh = String(d.geheimnis || "").replace(/\s+/g, "");
    var l = $("ein-link"), ok = typeof d.otpauth === "string" && /^otpauth:\/\//i.test(d.otpauth);
    l.hidden = !ok; if (ok) l.setAttribute("href", d.otpauth); else l.removeAttribute("href");
    // QR-Code zum Scannen mit Google Authenticator (Bibliothek admin/qrcode.js, MIT, ohne Verbindung nach außen)
    var qrBox = $("ein-qr");
    qrBox.hidden = true; qrBox.textContent = "";
    if (ok && typeof window.qrcode === "function") {
      try {
        var qr = window.qrcode(0, "M"); qr.addData(d.otpauth); qr.make();
        qrBox.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 4, scalable: true });
        qrBox.setAttribute("aria-label", "QR-Code für die Code-App"); qrBox.hidden = false;
      } catch (e) { qrBox.hidden = true; }
    }
    $("ein-code").value = ""; fehlerZeile("ein-fehler", "");
    $("ein-code").focus();
  }
  function einrichten(ev) {
    ev.preventDefault();
    var code = $("ein-code").value.trim();
    api("einrichten", { name: anmeldung.name, passwort: anmeldung.passwort, code: code }, { ohne401: true }).then(function (r) {
      if (r.status === 200) starten(r.daten.name || anmeldung.name);
      else fehlerZeile("ein-fehler", fehlerText(r));
    });
  }
  function abmelden() {
    api("abmelden", {}, { ohne401: true }).then(function () { zeigeAnmeldung(); $("anm-code-feld").hidden = true; });
  }

  // ---------- Start ----------
  function starten(name) {
    D.ich = name; anmeldung.passwort = "";
    $("wer-name").textContent = name;
    document.querySelectorAll(".wer-name2").forEach(function (e) { e.textContent = name; });
    ansicht("app");
    zeige();
    ladeAlles();
    // Meldungen alle 5 s (Wunsch 18.12.2026: „alle paar Sekunden aktualisieren, damit ich die Bugs und Features bekomme“),
    // alles andere alle 30 s; beim Zurückkehren zum Tab sofort
    clearInterval(timer); timer = setInterval(function () { if (!document.hidden) { meldungenPruefen(); laeufePruefen(); } }, 5000);
    clearInterval(timer2); timer2 = setInterval(function () { if (!document.hidden) ladeAlles(); }, 30000);
  }
  var timer2 = 0, meldSig = null, titelBasis = document.title;
  document.addEventListener("visibilitychange", function () { if (!document.hidden && D.ich) meldungenPruefen(); });
  function meldungsSig() { return JSON.stringify((D.meldungen || []).map(function (m) { return [m.id, m.status, m.anzahl, m.zuletzt, (m.kommentare || []).length]; })); }
  function titelZaehler() {
    var offen = (D.meldungen || []).filter(function (m) { return m.status === "neu"; }).length;
    document.title = (offen ? "(" + offen + ") " : "") + titelBasis;
  }
  function meldungenPruefen() {
    var vorher = meldSig;
    return ladeMeldungen().then(function () {
      var sig = meldungsSig();
      if (sig === vorher) return;
      meldSig = sig;
      if (vorher) {   // neue Meldungen seit der letzten Abfrage → Hinweis
        var alt = {}; JSON.parse(vorher).forEach(function (x) { alt[x[0]] = 1; });
        var neu = (D.meldungen || []).filter(function (m) { return !alt[m.id]; });
        if (neu.length) hinweis((neu[0].art === "fehler" ? "🐞 Neuer Fehler: " : "💡 Neue Idee: ") + String(neu[0].text || "").slice(0, 70) + (neu.length > 1 ? " (+" + (neu.length - 1) + " weitere)" : ""));
      }
      meldungenZeigen(); titelZaehler();
      ladeUebersicht().then(dashboardZeigen);
    });
  }
  function pruefeSitzung() {
    api("ich", undefined, { ohne401: true }).then(function (r) {
      if (r.status === 200 && r.daten.name) starten(r.daten.name); else zeigeAnmeldung();
    });
  }

  // ---------- Daten laden ----------
  function ladeAlles() {
    return Promise.all([ladeUebersicht(), ladeSpieler(), ladeRechnungen(), ladeMeldungen(), ladeLaeufe(), ladeExtern(), ladeRangliste(), ladeSocial(), ladeStatus()]).then(function () { if (meldSig === null) meldSig = meldungsSig(); alleZeigen(); titelZaehler(); });
  }
  function ladeUebersicht() {
    return Promise.all([
      api("uebersicht").then(function (r) { if (r.ok) D.uebersicht = r.daten; }),
      api("aufgaben").then(function (r) { if (r.ok) D.aufgaben = r.daten; })   // Kasten „Aufgaben“: bei jedem Auffrischen des Dashboards mitladen
    ]);
  }
  function ladeSpieler() {
    return api("spieler").then(function (r) {
      if (r.ok) { D.spieler = Array.isArray(r.daten.spieler) ? r.daten.spieler : []; D.missionen = r.daten.missionen != null ? num(r.daten.missionen) : null; }
    });
  }
  function ladeRechnungen() {
    return api("rechnungen").then(function (r) {
      if (r.ok) {
        D.rechnungen = (Array.isArray(r.daten.rechnungen) ? r.daten.rechnungen : []).map(function (x) {
          return { nr: String(x.nr == null ? "" : x.nr), zeit: zeitMs(x.zeit), spieler: String(x.spieler == null ? "" : x.spieler), produkt: String(x.produkt == null ? "" : x.produkt), betrag: num(x.betrag), status: String(x.status || "bezahlt"), zahlart: String(x.zahlart || "–") };
        });
        D.rechnungenGeladen = true;
      }
    });
  }
  function ladeMeldungen() { return api("meldungen").then(function (r) { if (r.ok) D.meldungen = Array.isArray(r.daten.meldungen) ? r.daten.meldungen : []; }); }
  function alleZeigen() { dashboardZeigen(); spielerZeigen(); rechnungenZeigen(); meldungenZeigen(); laeufeZeigen(); }

  // ---------- Dashboard ----------
  var tipp = $("tipp");
  function tippZeigen(e, label, wert) {
    tipp.innerHTML = wert === undefined ? esc(label) : esc(label) + " · <b>" + esc(wert) + "</b>";   // ohne Wert: ganzer Text im Label (Wärmekarte)
    tipp.style.display = "block";
    tipp.style.left = Math.max(4, Math.min(e.clientX + 12, innerWidth - 180)) + "px";
    tipp.style.top = Math.max(4, e.clientY - 34) + "px";
  }
  function tippWeg() { tipp.style.display = "none"; }
  function tagKurz(iso) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso)); return m ? (+m[3]) + "." + (+m[2]) + "." : String(iso || ""); }
  function balken(id, tage, feld, text) {
    var b = $("balken-" + id), a = $("achse-" + id), werte = tage.map(function (t) { return num(t[feld]); });
    var max = Math.max.apply(null, werte.concat([0])) || 1, h = "", ax = "";
    werte.forEach(function (w, i) {
      var tag = tagKurz(tage[i].tag);
      h += '<div style="height:' + (w / max * 100) + '%" data-tl="' + esc(tag) + '" data-tb="' + esc(text(w)) + '"></div>';
      ax += "<span>" + ((i % 3 === 1 || i === werte.length - 1) ? esc(tag) : "") + "</span>";
    });
    b.innerHTML = h; a.innerHTML = ax;
    b.style.gridTemplateColumns = a.style.gridTemplateColumns = "repeat(" + Math.max(werte.length, 1) + ",1fr)";
    return werte.reduce(function (x, y) { return x + y; }, 0);
  }
  function meldungsZeile(m) {
    return '<li><span class="art ' + (m.art === "fehler" ? "fehler" : "idee") + '">' + (m.art === "fehler" ? "Fehler" : "💡 Idee") + '</span><span class="t">' + quelleAbzeichen(m) + esc(kopfText(m)) + '</span><span class="z">' + esc(wann(zeitMs(m.zuletzt || m.zeit))) + '</span>' +
      '<span class="m">' + esc(missLabel(m.mission)) + " · " + esc(m.geraet || "–") + (num(m.anzahl) > 1 ? ' · <span class="x">' + num(m.anzahl) + "×</span>" : "") + " · " + esc(meldungsWer(m)) + ((m.kommentare || []).length ? " · 💬 " + (m.kommentare || []).length : "") + "</span></li>";
  }
  function dashboardZeigen() {
    var u = D.uebersicht; if (!u) return;
    var heute = new Date();
    $("d-datum").textContent = heute.toLocaleDateString("de-AT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    var sv = u.server || {};
    $("d-chip").textContent = "Server läuft" + (sv.version ? " · v" + sv.version : "");
    var offen = u.offen || {}, nOffen = num(offen.fehler) + num(offen.idee);
    var abosB = num(u.abosBezahlt), abosG = num(u.abosGeschenkt);
    var w = u.registrierWarnung, wb = $("d-warnung");   // viele Registrierungen in einer Stunde: möglicherweise Bots
    wb.hidden = !w;
    if (w) wb.innerHTML = "⚠️ <b>" + num(w.anzahl) + " neue Registrierungen in der letzten Stunde</b> (Warnschwelle " + num(w.schwelle) + ") – möglicherweise Bots. " +
      '<a href="#spieler" data-a="neu-filter">Neue Spieler ansehen →</a>';
    $("d-kacheln").innerHTML =
      '<div class="kachel"><div class="was">Spieler</div><div class="wert">' + num(u.spieler) + '</div><div class="neben"><b>+' + num(u.neuDieseWoche) + '</b> diese Woche' + (num(u.testKonten) ? ' · ohne <b>' + num(u.testKonten) + '</b> Test' : "") + '<br><b>' + num(u.alphaGesamt) + '</b> Alpha-Tester · <b>+' + num(u.neueAlpha7Tage) + '</b> neu (7 Tage)</div></div>' +
      '<div class="kachel"><div class="was">Heute aktiv</div><div class="wert">' + num(u.heuteAktiv) + '</div><div class="neben"><b>' + num(u.aktiv7Tage) + '</b> in den letzten 7 Tagen</div></div>' +
      '<div class="kachel"><div class="was">Offene Meldungen</div><div class="wert">' + nOffen + '</div><div class="neben"><b>' + num(offen.fehler) + '</b> Fehler · <b>' + num(offen.idee) + '</b> Ideen</div></div>' +
      '<div class="kachel"><div class="was">Einnahmen ' + esc(MONATE[heute.getMonth()]) + '</div><div class="wert">' + esc(euro(u.einnahmenMonat)) + '</div><div class="neben"><b>' + (abosB + abosG) + '</b> ' + ((abosB + abosG) === 1 ? 'Abo' : 'Abos') + ' aktiv' + (abosG ? ' (<b>' + abosG + '</b> geschenkt)' : "") + '</div></div>';
    var tage = Array.isArray(u.tage) ? u.tage : [];
    balken("spieler", tage, "aktiv", function (w) { return w + " aktiv"; });
    $("summe-einnahmen").textContent = euro(balken("einnahmen", tage, "einnahmen", euro));
    var nm = Array.isArray(u.neueMeldungen) ? u.neueMeldungen : [];
    $("d-meldungen").innerHTML = nm.length ? nm.slice(0, 5).map(meldungsZeile).join("") : '<li class="leer-klein" style="display:block">Keine neuen Meldungen. 🎉</li>';
    serverZeigen(sv);
    aufgabenZeigen();
  }
  // ---------- Kasten „⚙️ Aufgaben“ (zugeklappt = eine Zeile; Zustand wird gemerkt) ----------
  var AU_SCHLUESSEL = "skaldenfeld-admin-aufgaben-offen";
  var AU = { offen: false, verlauf: false };
  try { AU.offen = window.localStorage.getItem(AU_SCHLUESSEL) === "1"; } catch (e) { /* ohne Speicher: zugeklappt */ }
  function auKurz(t) {   // „09:20“ / „gestern 09:20“ / „morgen 08:12“ / „19.12. 09:20“
    if (t == null) return "";
    var x = new Date(t), h = String(x.getHours()).padStart(2, "0") + ":" + String(x.getMinutes()).padStart(2, "0");
    var tag = Math.round((new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime() - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime()) / TAG);
    if (tag === 0) return h;
    if (tag === 1) return "morgen " + h;
    if (tag === -1) return "gestern " + h;
    return x.getDate() + "." + (x.getMonth() + 1) + ". " + h;
  }
  function auZeit(a) {
    var z = zeitMs(a.zuletzt), n = zeitMs(a.naechste);
    if (z != null && n != null) return auKurz(z) + " → " + auKurz(n);
    if (z != null) return auKurz(z);
    if (n != null) return "→ " + auKurz(n);
    return "–";
  }
  var AU_ICON = { ok: "✓", fehler: "✗", wartet: "◷", aus: "–", unbekannt: "–" };
  function aufgabenZeigen() {
    var box = $("d-aufgaben"), a = D.aufgaben;
    if (!a || !Array.isArray(a.aufgaben)) { box.hidden = true; return; }
    var z = a.zusammenfassung || {}, fehler = Array.isArray(z.fehler) ? z.fehler : [], f = fehler[0];
    box.hidden = false;
    box.classList.toggle("fehl", !!f);
    var kopf = '<div class="au-kopf"><b>⚙️ Aufgaben</b>';
    if (f) kopf += '<span class="au-st schlecht">✗ ' + esc(f.name) + (f.text ? ": " + esc(f.text) : "") + "</span>" + (f.seit ? '<span class="au-rest">· seit ' + esc(auKurz(zeitMs(f.seit))) + "</span>" : "") + (fehler.length > 1 ? '<span class="au-rest">· +' + (fehler.length - 1) + " weitere</span>" : "");
    else {
      kopf += '<span class="au-st gut">✓ alle ' + num(z.anzahl) + " in Ordnung</span>";
      if (!AU.offen && a.naechste) kopf += '<span class="au-rest">· als Nächstes: ' + esc(a.naechste.name) + " " + esc(auKurz(zeitMs(a.naechste.zeit))) + "</span>";
      if (!AU.offen && num(z.aus)) kopf += '<span class="au-rest">· ' + num(z.aus) + " nicht aktiv</span>";
    }
    kopf += '<button type="button" class="au-auf" data-a="aufgaben-auf" aria-expanded="' + (AU.offen ? "true" : "false") + '">' + (AU.offen ? "Zuklappen ▴" : "Details ▾") + "</button></div>";
    var h = kopf;
    if (AU.offen) {
      h += '<ul class="au-liste">' + a.aufgaben.map(function (x) {
        var st = AU_ICON[x.status] ? x.status : "unbekannt";
        var text = x.text && (st !== "ok" || x.id === "release" || x.id === "sicherung" || x.id === "ticket-pruefung") ? x.text : "";
        return '<li><span class="au-ic ' + esc(st) + '">' + AU_ICON[st] + "</span><span>" + esc(x.name) + (x.plan ? " <small>· " + esc(x.plan) + "</small>" : "") + '</span>' + (st === "aus" || st === "unbekannt" ? "" : '<span class="au-z">' + esc(auZeit(x)) + "</span>") +
          (text ? '<span class="au-t ' + esc(st) + '">' + esc(text) + "</span>" : "") + "</li>";
      }).join("") + "</ul>";
      h += '<button type="button" class="au-verl" data-a="aufgaben-verlauf" aria-expanded="' + (AU.verlauf ? "true" : "false") + '">' + (AU.verlauf ? "Verlauf ausblenden ▴" : "Verlauf anzeigen →") + "</button>";
      if (AU.verlauf) {
        var v = Array.isArray(a.verlauf) ? a.verlauf : [];
        h += '<ul class="au-verlauf">' + (v.length ? v.map(function (x) {
          return '<li><span class="au-z">' + esc(auKurz(zeitMs(x.zeit))) + '</span><span class="au-ic ' + (x.ok ? "ok" : "fehler") + '">' + (x.ok ? "✓" : "✗") + '</span><span class="au-w">' + esc(x.name) + (x.text ? " <small>– " + esc(x.text) + "</small>" : "") + "</span></li>";
        }).join("") : '<li class="leer-klein" style="display:block">Noch keine Läufe aufgezeichnet.</li>') + "</ul>";
      }
    }
    box.innerHTML = h;
  }
  function serverZeigen(sv) {
    var h = "", sich = Array.isArray(sv.sicherungen) ? sv.sicherungen : [], akt = Array.isArray(sv.aktualisierungen) ? sv.aktualisierungen : [];
    h += "<dt>Version</dt><dd>" + (sv.version ? "v" + esc(sv.version) : "–") + (sv.commit ? " · <code>" + esc(sv.commit) + "</code>" : "") + "</dd>";
    var a = akt.slice().sort(function (x, y) { return (zeitMs(y.zeit) || 0) - (zeitMs(x.zeit) || 0); })[0];
    h += "<dt>Aktualisiert</dt><dd>" + (a ? esc(datum(zeitMs(a.zeit))) + (a.text ? '<br><span class="sicht-dim">' + esc(String(a.text).slice(0, 100)) + "</span>" : "") : (sv.commitZeit ? esc(datum(zeitMs(sv.commitZeit))) : "keine Angaben")) + "</dd>";
    h += "<dt>Läuft seit</dt><dd>" + (sv.laeuftSeit ? esc(dauer(jetzt() - zeitMs(sv.laeuftSeit))) : "–") + "</dd>";
    var s = sich.slice().sort(function (x, y) { return (zeitMs(y.zeit) || 0) - (zeitMs(x.zeit) || 0); })[0];
    h += "<dt>Sicherung</dt><dd>" + (s ? '<span class="ok">✓</span> ' + esc(datum(zeitMs(s.zeit))) + " · " + sich.length + " vorhanden" : "keine Angaben") + "</dd>";
    var p = sv.platte;
    if (p && num(p.gesamtGB) > 0) {
      var belegt = Math.max(0, num(p.gesamtGB) - num(p.freiGB)), pr = Math.min(100, belegt / num(p.gesamtGB) * 100);
      h += "<dt>Platte</dt><dd>" + Math.round(belegt * 10) / 10 + " von " + num(p.gesamtGB) + ' GB belegt<div class="platte"><i style="width:' + pr.toFixed(1) + '%"></i></div></dd>';
    } else h += "<dt>Platte</dt><dd>–</dd>";
    $("d-server").innerHTML = h;
  }

  // ---------- Spieler ----------
  function geschenkEnde(s) { var g = s.geschenkt; if (!g || !g.bis) return null; var t = zeitMs(g.bis); return t == null ? null : new Date(new Date(t).getFullYear(), new Date(t).getMonth(), new Date(t).getDate(), 23, 59, 59).getTime(); }
  function geschenkAktiv(s) { var e = geschenkEnde(s); return e != null && e >= jetzt(); }
  function aboName(s) { return !s.abo ? "" : (typeof s.abo === "object" ? String(s.abo.art || "Abo") : String(s.abo)); }
  function aboMarke(s) {
    if (geschenkAktiv(s)) return '<span class="marke-s geschenk">🎁 bis ' + esc(datumKurz(geschenkEnde(s))) + "</span>";
    return s.abo ? '<span class="marke-s abo">' + esc(aboName(s)) + "</span>" : '<span class="klein">–</span>';
  }
  function fort(s) { var f = s.fortschritt || {}; return { g: num(f.geschafft), st: num(f.sterne), ruhm: num(f.clanRuhm), m: f.missionen && typeof f.missionen === "object" ? f.missionen : null }; }
  function spielerFinden(name) { return D.spieler.filter(function (x) { return x.name === name; })[0]; }
  function istNeu(s) { var t = zeitMs(s.registriert || s.erstellt); return t != null && jetzt() - t < TAG; }
  function sperrbarNeu(s) { return istNeu(s) && s.herkunft === "registrierung" && !s.test && !s.gesperrt; }   // wie auf dem Server (server/admin.js neueSperren)
  // Land als Flagge (wenn das Gerät Flaggen-Emojis zeigt, Windows nicht) oder als dezentes Kürzel
  var flaggenOk = null;
  function flaggenKann() {
    if (flaggenOk !== null) return flaggenOk;
    flaggenOk = false;
    try {
      var c = document.createElement("canvas"); c.width = 64; c.height = 32; var g = c.getContext("2d");
      g.textBaseline = "top"; g.font = "24px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif"; g.fillStyle = "#000"; g.fillText(String.fromCodePoint(0x1f1e9, 0x1f1ea), 2, 2);
      var dd = g.getImageData(0, 0, 64, 32).data;
      for (var i = 0; i < dd.length; i += 4) if (dd[i + 3] > 200 && (Math.abs(dd[i] - dd[i + 1]) > 40 || Math.abs(dd[i + 1] - dd[i + 2]) > 40)) { flaggenOk = true; break; }
    } catch (e) { /* ohne Canvas: Kürzel */ }
    return flaggenOk;
  }
  function landHtml(code) {
    if (!/^[A-Z]{2}$/.test(code || "")) return "";
    var fl = String.fromCodePoint(0x1f1a5 + code.charCodeAt(0), 0x1f1a5 + code.charCodeAt(1));
    return flaggenKann() ? '<span title="' + esc(code) + '">' + fl + "</span> " : '<span class="marke-s land" title="Land">' + esc(code) + "</span> ";
  }
  // Filter nach Gruppe: Alle / Echte / je weitere Gruppe, die es gibt (nur sichtbar, wenn es welche gibt)
  var gruppenSig = "";
  function gruppenLeiste() {
    var g = {}; D.spieler.forEach(function (s) { var k = s.gruppe || "echt"; if (k !== "echt" && !g[k]) g[k] = s.kennzeichen || ""; });
    var namen = Object.keys(g).sort(), sig = namen.join("|") + "#" + spielerArt, box = $("spieler-art");
    box.hidden = !namen.length;
    if (sig === gruppenSig) return;
    gruppenSig = sig;
    if (namen.indexOf(spielerArt) < 0 && spielerArt !== "alle" && spielerArt !== "echt") spielerArt = "alle";
    box.innerHTML = '<button data-f="alle">Alle</button><button data-f="echt">Echte</button>' + namen.map(function (k) { return '<button data-f="' + esc(k) + '">' + esc((g[k] ? g[k] + " " : "") + k) + "</button>"; }).join("");
    reiterAn("spieler-art", spielerArt);
  }
  function spielerZeigen() {
    var q = $("spieler-suche").value.trim().toLowerCase(), MI = D.missionen || 0;
    var liste = D.spieler.filter(function (s) {
      if (q && String(s.name).toLowerCase().indexOf(q) < 0) return false;
      if (spielerArt !== "alle" && (s.gruppe || "echt") !== spielerArt) return false;
      var a = zeitMs(s.zuletztAktiv);
      if (spielerFilter === "heute") return a != null && jetzt() - a < TAG;
      if (spielerFilter === "abo") return !!s.abo || geschenkAktiv(s);
      if (spielerFilter === "gesperrt") return !!s.gesperrt;
      if (spielerFilter === "test") return !!s.test;
      if (spielerFilter === "alpha") return !!s.alpha;
      if (spielerFilter === "neu") return istNeu(s);
      return true;
    }).sort(function (a, b) { return (zeitMs(b.zuletztAktiv) || 0) - (zeitMs(a.zuletztAktiv) || 0); });
    var fremd = D.spieler.filter(function (s) { return (s.gruppe || "echt") !== "echt"; }), kz = fremd.length && fremd[0].kennzeichen ? " " + fremd[0].kennzeichen : "";
    $("spieler-zahl").textContent = D.spieler.length + " Konten" + (fremd.length ? " (" + fremd.length + kz + ")" : "");
    gruppenLeiste();
    var nl = $("spieler-neu-leiste"), sperrbar = spielerFilter === "neu" ? liste.filter(sperrbarNeu) : [];
    nl.hidden = spielerFilter !== "neu";
    if (spielerFilter === "neu") nl.innerHTML = "<span>" + liste.length + " neu in den letzten 24 Stunden, davon " + sperrbar.length + " sperrbar (Test- und Admin-Konten sowie bereits gesperrte sind ausgenommen).</span>" +
      '<button class="knopf gefahr" data-a="neue-sperren"' + (sperrbar.length ? "" : " disabled") + ">⛔ Alle in dieser Liste sperren (" + sperrbar.length + ")</button>";
    $("spieler-liste").innerHTML = liste.length ? liste.map(function (s) {
      var f = fort(s), a = zeitMs(s.zuletztAktiv), online = a != null && jetzt() - a < 10 * MIN, u = num(s.umsatz);
      return '<tr data-a="spieler-detail" data-name="' + esc(s.name) + '"><td class="t-name">' + landHtml(s.land) + '<span class="name">' + esc(s.name) + "</span>" + (s.kennzeichen ? ' <span class="marke-s kennzeichen" title="' + esc(s.gruppe || "") + ' (nur im Admin sichtbar)">' + esc(s.kennzeichen) + "</span>" : "") +
        (s.gesperrt ? ' <span class="marke-s gesperrt">gesperrt</span>' : "") + (s.test ? ' <span class="marke-s test">🧪 Test</span>' : "") + (s.alpha ? ' <span class="marke-s alpha" title="Alpha-Tester seit ' + esc(datumKurz(zeitMs(s.registriert || s.alphaSeit))) + '">⚔️ Alpha-Tester</span>' : "") + (online ? ' <span class="marke-s online">online</span>' : "") + "</td>" +
        '<td class="t-fort"><div class="fort"><div class="leiste-m"><i style="width:' + (MI ? Math.min(100, f.g / MI * 100) : 0) + '%"></i></div><span>' + f.g + (MI ? "/" + MI : "") + " · " + f.st + " ★</span></div></td>" +
        '<td class="t-zeit">' + esc(wann(a)) + '</td><td class="t-geraet">' + esc(s.geraet || "–") + '</td><td class="t-mobil">' + esc(wann(a)) + " · " + esc(s.geraet || "–") + (u ? " · " + esc(euro(u)) : "") + "</td>" +
        '<td class="t-abo">' + aboMarke(s) + '</td><td class="t-weg zahl-r">' + (u ? esc(euro(u)) : '<span class="klein">–</span>') + '</td><td class="pfeil">›</td></tr>';
    }).join("") : '<tr><td colspan="7" class="leer-klein">Keine Spieler gefunden.</td></tr>';
  }
  function geraeteHtml(s) {
    var n = s.nutzung && typeof s.nutzung === "object" ? s.nutzung : {}, k = Object.keys(n).filter(function (x) { return num(n[x]) > 0; }).sort(function (a, b) { return num(n[b]) - num(n[a]); });
    var ges = k.reduce(function (a, x) { return a + num(n[x]); }, 0);
    if (!ges) return '<p class="klein">Noch nie gespielt.</p>';
    return '<div class="geraete">' + k.map(function (x) {
      return "<span>" + (GERAET_ICON[x] || "❔") + " " + esc(x) + '</span><div class="bar"><i style="width:' + (num(n[x]) / num(n[k[0]]) * 100) + '%"></i></div><span class="n">' + num(n[x]) + "× · " + Math.round(num(n[x]) / ges * 100) + " %</span>";
    }).join("") + '</div><p class="klein" style="margin:6px 0 0">' + ges + " Spielsitzungen insgesamt</p>";
  }
  function missionenHtml(f) {
    var MI = D.missionen, mm = f.m;
    if (!MI || !mm) return "";
    var keys = Object.keys(mm), nach = {}, alleNr = keys.every(function (k) { return /^m(\d+)/i.test(k); });
    keys.forEach(function (k, i) { var r = /^m(\d+)/i.exec(k); nach[alleNr ? +r[1] - 1 : i] = mm[k]; });
    var m = "";
    for (var i = 0; i < MI; i++) {
      var st = nach[i] ? num(nach[i].sterne) : 0;
      m += '<span class="' + (st ? "ja" : "") + '">M' + (i + 1) + "<br><b>" + (st ? "★".repeat(Math.min(st, 5)) : "–") + "</b></span>";
    }
    return '<div class="missionen">' + m + "</div>";
  }
  function monatsBalken(liste, hoehe) {
    var jahr = new Date().getFullYear(), w = MONATE.map(function () { return 0; });
    liste.forEach(function (r) { if (r.zeit == null) return; var d = new Date(r.zeit); if (d.getFullYear() === jahr && r.status === "bezahlt") w[d.getMonth()] += r.betrag; });
    var max = Math.max.apply(null, w) || 1;
    return '<div class="balken gold" style="grid-template-columns:repeat(12,1fr);height:' + hoehe + 'px">' + w.map(function (x, i) {
      return '<div style="height:' + (x / max * 100) + '%" data-tl="' + esc(MONATE[i]) + '" data-tb="' + esc(euro(x)) + '"></div>';
    }).join("") + '</div><div class="achse" style="grid-template-columns:repeat(12,1fr)">' + MONATE.map(function (m, i) { return "<span>" + (i % 3 === 0 || i === 11 ? esc(m.slice(0, 3)) : "") + "</span>"; }).join("") + "</div>";
  }
  function detailAuf(art, html) {
    var d = $("detail"); $("detail-inhalt").innerHTML = html; d.dataset.art = art;
    d.classList.add("an"); d.setAttribute("aria-hidden", "false"); $("schleier").classList.add("an"); d.scrollTop = 0;
  }
  function detailZu() {
    var d = $("detail"); d.classList.remove("an"); d.setAttribute("aria-hidden", "true"); $("schleier").classList.remove("an"); d.dataset.art = "";
  }
  function spielerDetail(name) {
    var s = spielerFinden(name); if (!s) return;
    var f = fort(s), n = esc(s.name), MI = D.missionen;
    var eigene = D.rechnungen.filter(function (r) { return r.spieler === s.name; });
    var u = num(s.umsatz), zahl = eigene.filter(function (r) { return r.status === "bezahlt"; }).length;
    var erst = zeitMs(s.erstellt), monate = Math.max(1, Math.round((jetzt() - (erst || jetzt())) / (30.4 * TAG)));
    var abo, g = s.geschenkt;
    if (geschenkAktiv(s)) {
      abo = '<p class="abo-zeile">🎁 <b>Geschenkt</b> bis <b>' + esc(datumKurz(geschenkEnde(s))) + "</b>" + (g.grund ? " · " + esc(g.grund) : "") + "</p>" +
        '<div class="knoepfe zwei-k"><button class="knopf" data-a="schenken-auf" data-name="' + n + '">🎁 Verlängern</button><button class="knopf gefahr" data-a="geschenk-ende" data-name="' + n + '">Geschenk beenden</button></div>';
    } else if (s.abo) {
      abo = '<p class="abo-zeile"><b>' + esc(aboName(s)) + '</b></p><div class="knoepfe"><button class="knopf" data-a="schenken-auf" data-name="' + n + '">🎁 Gratis-Zeit schenken</button></div>';
    } else {
      abo = '<p class="abo-zeile klein">Kein Abo.' + (g && g.bis ? " Geschenk lief bis " + esc(datumKurz(geschenkEnde(s))) + " (abgelaufen)." : "") + '</p><div class="knoepfe"><button class="knopf" data-a="schenken-auf" data-name="' + n + '">🎁 Abo schenken</button></div>';
    }
    var kopfZeile = f.g + (MI ? "/" + MI : "") + " Missionen · " + f.st + " ★ · Clan-Ruhm " + f.ruhm;
    var html = "<h2>" + n + "</h2>" +
      "<div>" + (s.gesperrt ? '<span class="marke-s gesperrt">gesperrt</span> ' : "") + (s.test ? '<span class="marke-s test">🧪 Testkonto</span> ' : "") + (s.alpha ? '<span class="marke-s alpha">⚔️ Alpha-Tester</span> ' : "") + aboMarke(s) + "</div>" +
      '<h3>Umsatz</h3><div class="mini"><div><span>Gesamt</span><b>' + esc(euro(u)) + "</b></div><div><span>Zahlungen</span><b>" + zahl + "</b></div><div><span>Ø pro Monat</span><b>" + esc(euro(u / monate)) + "</b></div></div>" +
      (u ? monatsBalken(eigene, 70) : '<p class="hinweis-klein">noch kein Zahlungsanbieter</p>') +
      "<h3>Abo</h3>" + abo +
      (eigene.length ? '<h3>Rechnungen</h3><ul class="rliste">' + eigene.slice(0, 5).map(function (r) {
        var ok = r.status === "bezahlt";
        return '<li data-a="rechnung-detail" data-nr="' + esc(r.nr) + '"><span>' + esc(datumKurz(r.zeit)) + '</span><span class="t">' + esc(r.produkt) + '</span><span class="zahl-r' + (ok ? "" : " durch") + '">' + esc(euro(r.betrag)) + "</span>" + (ok ? "" : '<span class="marke-s ' + rklasse(r.status) + '">' + esc(r.status) + "</span>") + "</li>";
      }).join("") + "</ul>" + (eigene.length > 5 ? '<a class="mehr" href="#rechnungen" data-a="rechnung-suche" data-name="' + n + '">alle ' + eigene.length + " Rechnungen →</a>" : "") : "") +
      "<h3>Gespielt auf</h3>" + geraeteHtml(s) +
      '<h3>⏱ Spielzeiten</h3><div id="sz-box"><p class="klein">Lade …</p></div>' +
      '<h3>Konto</h3><dl class="werte"><dt>Angelegt</dt><dd>' + esc(datum(erst)) + "</dd><dt>Zuletzt aktiv</dt><dd>" + (zeitMs(s.zuletztAktiv) ? esc(datum(zeitMs(s.zuletztAktiv))) : "nie") + "</dd>" +
      "<dt>Gerät</dt><dd>" + esc(s.geraet || "–") + "</dd><dt>Angemeldet</dt><dd>auf " + num(s.angemeldeteGeraete) + " Gerät" + (num(s.angemeldeteGeraete) === 1 ? "" : "en") + "</dd>" +
      (s.standKB != null ? "<dt>Spielstand</dt><dd>" + num(s.standKB) + " KB</dd>" : "") +
      (s.alpha ? "<dt>Registriert</dt><dd>" + esc(datum(zeitMs(s.registriert))) + "</dd><dt>E-Mail</dt><dd>" + (s.email ? esc(s.email) : "–") + "</dd><dt>Neuigkeiten</dt><dd>" + (s.neuigkeiten ? "ja (Einwilligung gegeben)" : "nein") + "</dd>" : "") + "</dl>" +
      "<h3>Fortschritt · " + esc(kopfZeile) + "</h3>" + missionenHtml(f) +
      '<h3>Aktionen</h3><div class="knoepfe">' +
      '<button class="knopf" data-a="pw-auf" data-name="' + n + '">🔑 Passwort zurücksetzen</button>' +
      '<button class="knopf" data-a="geraete-abmelden" data-name="' + n + '">🚪 Auf allen Geräten abmelden</button>' +
      '<button class="knopf" data-a="testkonto" data-name="' + n + '">' + (s.test ? "🧪 Testkonto aufheben" : "🧪 Als Testkonto markieren") + "</button>" +
      '<button class="knopf" data-a="alpha" data-name="' + n + '">' + (s.alpha ? "⚔️ Alpha-Tester aufheben" : "⚔️ Als Alpha-Tester markieren") + "</button>" +
      '<p class="hinweis-klein">Testkonten zählen im Dashboard nicht mit und bekommen später Test-Werkzeuge im Spiel (z. B. „🤖 Bot macht weiter“).</p>' +
      '<button class="knopf gefahr" data-a="sperren" data-name="' + n + '">' + (s.gesperrt ? "✓ Entsperren" : "⛔ Sperren") + "</button></div>";
    detailAuf("spieler:" + s.name, html);
    spielzeitenLaden(s.name);
  }
  // ---------- Spielzeiten (Wärmekarte, Tage, Kennzahlen, letzte Sitzungen) ----------
  var WT_LANG = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
  function minText(m) { return dauer(Math.round(num(m)) * MIN); }
  function spielzeitenLaden(name) {
    api("spielzeiten?name=" + encodeURIComponent(name)).then(function (r) {
      var box = $("sz-box"); if (!box || $("detail").dataset.art !== "spieler:" + name) return;   // Fenster inzwischen gewechselt
      box.innerHTML = r.ok ? spielzeitenHtml(r.daten) : '<p class="klein">Spielzeiten konnten nicht geladen werden.</p>';
    });
  }
  function spielzeitenHtml(z) {
    var wt = Array.isArray(z.wochentage) && z.wochentage.length === 7 ? z.wochentage : WT_LANG, karte = Array.isArray(z.waerme) ? z.waerme : [];
    var max = Math.max(num(z.waermeMax), 1), h = "", ax = "", i, j;
    if (!num(z.summeMin) && !num(z.sitzungen)) return '<p class="klein">In den letzten 30 Tagen nicht gespielt.</p>' + sitzungsListe(z);
    // Kennzahlen
    h += '<div class="mini"><div><span>Spielzeit (30 Tage)</span><b>' + esc(minText(z.summeMin)) + '</b></div><div><span>Sitzungen</span><b>' + num(z.sitzungen) + '</b></div><div><span>Ø Sitzung</span><b>' + esc(minText(z.mittelMin)) + "</b></div></div>";
    if (z.tageszeit) h += '<p class="sz-zeit">🕗 ' + esc(z.tageszeit) + "</p>";
    // Wärmekarte Wochentag × Stunde (eine Farbe, je mehr Minuten desto kräftiger)
    for (j = 0; j < 24; j++) ax += "<span>" + (j % 3 === 0 ? j : "") + "</span>";
    h += '<h4>Wann? <span class="dim">Minuten je Stunde, letzte 30 Tage</span></h4><div class="heat-box"><div class="heat">';
    for (i = 0; i < 7; i++) {
      h += '<b class="wt">' + esc(wt[i]) + "</b>";
      for (j = 0; j < 24; j++) {
        var m = num(karte[i] && karte[i][j]), a = m > 0 ? (0.22 + 0.78 * Math.sqrt(m / max)) : 0;
        h += '<i' + (m > 0 ? ' style="background:rgba(230,188,82,' + a.toFixed(2) + ')"' : "") + ' data-tl="' + esc(wt[i] + " " + j + "–" + ((j + 1) % 24) + " Uhr: " + minText(m)) + '"></i>';
      }
    }
    h += '<b class="wt"></b><span class="heat-achse">' + ax + '</span></div></div><p class="heat-legende"><span>wenig</span><i style="background:rgba(230,188,82,.22)"></i><i style="background:rgba(230,188,82,.5)"></i><i style="background:rgba(230,188,82,.78)"></i><i style="background:rgba(230,188,82,1)"></i><span>viel</span></p>';
    // Spielzeit je Tag, 14 Tage
    var t14 = Array.isArray(z.tage14) ? z.tage14 : [], m14 = Math.max.apply(null, t14.map(function (t) { return num(t.min); }).concat([1]));
    h += '<h4>Wie lange? <span class="dim">Spielzeit je Tag, letzte 14 Tage</span></h4><div class="balken sz-balken" style="grid-template-columns:repeat(' + Math.max(t14.length, 1) + ',1fr)">' + t14.map(function (t) {
      return '<div style="height:' + (num(t.min) / m14 * 100) + '%" data-tl="' + esc(tagKurz(t.tag)) + '" data-tb="' + esc(minText(t.min)) + '"></div>';
    }).join("") + '</div><div class="achse" style="grid-template-columns:repeat(' + Math.max(t14.length, 1) + ',1fr)">' + t14.map(function (t, k) { return "<span>" + (k % 3 === 1 || k === t14.length - 1 ? esc(tagKurz(t.tag)) : "") + "</span>"; }).join("") + "</div>";
    return h + sitzungsListe(z);
  }
  function sitzungsListe(z) {
    var l = Array.isArray(z.letzte) ? z.letzte : [];
    if (!l.length) return "";
    return '<h4>Letzte Sitzungen</h4><ul class="sz-liste">' + l.map(function (x) {
      return "<li><span>" + esc(x.wt + " " + tagKurz(x.tag)) + " · " + esc(x.von) + "–" + esc(x.bis) + '</span><span class="sz-dauer">' + esc(num(x.min) < 1 ? "< 1 min" : minText(x.min)) + "</span><span>" + esc((GERAET_ICON[x.art] || "❔") + " " + x.art) + "</span></li>";
    }).join("") + "</ul>";
  }
  function neueSperren() {
    var namen = D.spieler.filter(sperrbarNeu).map(function (s) { return s.name; });
    if (!namen.length) return;
    if (!confirm(namen.length + " neu registrierte Konten (letzte 24 Stunden) sperren?\n\nSie werden auf allen Geräten abgemeldet und können sich nicht mehr anmelden. Test- und Admin-Konten sind ausgenommen. Einzeln kannst du sie später wieder entsperren.")) return;
    api("spieler/neue-sperren", { namen: namen }).then(function (r) {
      if (!r.ok) { if (r.status !== 401) hinweis(fehlerText(r), true); return; }
      hinweis(num(r.daten.gesperrt) + " Konten gesperrt" + (num(r.daten.uebersprungen) ? " (" + num(r.daten.uebersprungen) + " übersprungen)" : ""));
      nachAktion();
    });
  }
  function rklasse(st) { return RSTATUS.indexOf(st) >= 0 ? st : "erstattet"; }
  function nachAktion(name) {   // Daten neu holen, Ansichten und offenes Seitenfenster auffrischen
    return Promise.all([ladeSpieler(), ladeUebersicht(), ladeRechnungen()]).then(function () {
      alleZeigen(); if (name && $("detail").dataset.art === "spieler:" + name) spielerDetail(name);
    });
  }
  function aktion(pfad, body, okText) {
    return api(pfad, body).then(function (r) {
      if (r.ok) { hinweis(okText); return r; }
      if (r.status !== 401) hinweis(fehlerText(r), true);
      return null;
    });
  }
  function sperren(name) {
    var s = spielerFinden(name); if (!s) return;
    if (!s.gesperrt && !confirm(name + " wirklich sperren? Er wird auf allen Geräten abgemeldet und kann sich nicht mehr anmelden.")) return;
    var neu = !s.gesperrt;
    aktion("spieler/sperren", { name: name, gesperrt: neu }, name + (neu ? " gesperrt" : " entsperrt")).then(function (r) { if (r) nachAktion(name); });
  }
  function testkonto(name) {
    var s = spielerFinden(name); if (!s) return;
    var neu = !s.test;
    aktion("spieler/test", { name: name, test: neu }, name + (neu ? " ist jetzt ein Testkonto" : " ist kein Testkonto mehr")).then(function (r) { if (r) nachAktion(name); });
  }
  function alphaTester(name) {
    var s = spielerFinden(name); if (!s) return;
    var neu = !s.alpha;
    aktion("spieler/alpha", { name: name, alpha: neu }, name + (neu ? " ist jetzt Alpha-Tester" : " ist kein Alpha-Tester mehr")).then(function (r) { if (r) nachAktion(name); });
  }
  function schenkenAuf(name) {
    var s = spielerFinden(name), f = $("form-schenken"); if (!s) return;
    dialogAuf("dlg-schenken");
    f.name.value = name; $("schenken-wer").textContent = name;
    var ab = geschenkAktiv(s) ? geschenkEnde(s) : jetzt(); f.dataset.ab = ab;
    f.bis.min = isoTag(jetzt() + TAG);
    var d = new Date(ab); d.setMonth(d.getMonth() + 1); f.bis.value = isoTag(d.getTime());
    f.grund.value = geschenkAktiv(s) ? (s.geschenkt.grund || "") : "";
  }
  function plusMonate(n) { var f = $("form-schenken"), d = new Date(Number(f.dataset.ab) || jetzt()); d.setMonth(d.getMonth() + n); f.bis.value = isoTag(d.getTime()); }
  function schenken(ev) {
    ev.preventDefault();
    var f = $("form-schenken"), name = f.name.value, bis = f.bis.value, grund = f.grund.value.trim();
    aktion("spieler/schenken", { name: name, bis: bis, grund: grund }, "🎁 " + name + ": Abo gratis bis " + datumKurz(zeitMs(bis))).then(function (r) {
      if (r) { dialogZu(); nachAktion(name); }
    });
  }
  function geschenkBeenden(name) {
    if (!confirm("Geschenktes Abo von " + name + " jetzt beenden?")) return;
    aktion("spieler/schenken", { name: name, bis: null }, "Geschenk beendet").then(function (r) { if (r) nachAktion(name); });
  }
  function anlegen(ev) {
    ev.preventDefault();
    var f = $("form-anlegen"), name = f.name.value.trim(), pw = f.pw.value;
    aktion("spieler/anlegen", { name: name, passwort: pw }, "Konto „" + name + "“ angelegt").then(function (r) { if (r) { dialogZu(); nachAktion(); } });
  }
  function pwAuf(name) { dialogAuf("dlg-passwort"); var f = $("form-passwort"); f.name.value = name; $("passwort-wer").textContent = name; }
  function pwSetzen(ev) {
    ev.preventDefault();
    var f = $("form-passwort"), name = f.name.value, pw = f.pw.value;
    aktion("spieler/passwort", { name: name, passwort: pw }, "Passwort geändert, alle Geräte abgemeldet").then(function (r) {
      if (!r) return;
      dialogZu(); dialogAuf("dlg-neupw"); $("neupw-wer").textContent = name; $("neupw-wert").value = pw;
      $("neupw-wert").select(); nachAktion(name);
    });
  }

  // ---------- Rechnungen ----------
  function summe(l) { return l.filter(function (r) { return r.status === "bezahlt"; }).reduce(function (a, r) { return a + r.betrag; }, 0); }
  function rechnungenZeigen() {
    var heute = new Date(), mon = heute.getMonth(), jahr = heute.getFullYear();
    var imJahr = D.rechnungen.filter(function (r) { return r.zeit != null && new Date(r.zeit).getFullYear() === jahr; });
    var dez = imJahr.filter(function (r) { return new Date(r.zeit).getMonth() === mon; });
    var bezahlt = D.spieler.filter(function (s) { return !!s.abo; }).length, geschenkt = D.spieler.filter(geschenkAktiv).length;
    var fehl = D.rechnungen.filter(function (r) { return r.status === "fehlgeschlagen"; }).length, erst = D.rechnungen.filter(function (r) { return r.status === "erstattet"; }).length;
    var zb = function (l) { return l.filter(function (r) { return r.status === "bezahlt"; }).length; };
    $("r-kacheln").innerHTML =
      '<div class="kachel"><div class="was">Einnahmen ' + esc(MONATE[mon]) + '</div><div class="wert">' + esc(euro(summe(dez))) + '</div><div class="neben"><b>' + zb(dez) + '</b> Zahlungen</div></div>' +
      '<div class="kachel"><div class="was">Einnahmen ' + jahr + '</div><div class="wert">' + esc(euro(summe(imJahr))) + '</div><div class="neben"><b>' + zb(imJahr) + '</b> Zahlungen</div></div>' +
      '<div class="kachel"><div class="was">Aktive Abos</div><div class="wert">' + (bezahlt + geschenkt) + '</div><div class="neben"><b>' + bezahlt + '</b> bezahlt · <b>' + geschenkt + '</b> geschenkt</div></div>' +
      '<div class="kachel"><div class="was">Probleme</div><div class="wert">' + (fehl + erst) + '</div><div class="neben"><b>' + fehl + '</b> fehlgeschlagen · <b>' + erst + '</b> erstattet</div></div>';
    $("r-jahr").textContent = String(jahr);
    $("r-monate").innerHTML = monatsBalken(D.rechnungen, 150);
    var q = $("r-suche").value.trim().toLowerCase();
    var liste = D.rechnungen.filter(function (r) {
      if (q && (r.spieler + " " + r.nr + " " + r.produkt).toLowerCase().indexOf(q) < 0) return false;
      return rFilter === "alle" || r.status === rFilter;
    }).sort(function (a, b) { return (b.zeit || 0) - (a.zeit || 0); });
    $("r-liste").innerHTML = liste.length ? liste.map(function (r) {
      var ok = r.status === "bezahlt";
      return '<tr data-a="rechnung-detail" data-nr="' + esc(r.nr) + '"><td class="t-name"><span class="name">' + esc(r.spieler) + '</span> <span class="klein">' + esc(r.nr) + "</span></td>" +
        '<td class="t-weg">' + esc(datumKurz(r.zeit)) + '</td><td class="t-weg">' + esc(r.produkt) + "</td>" +
        '<td class="t-mobil">' + esc(datumKurz(r.zeit)) + " · " + esc(r.produkt) + (ok ? "" : ' · <span class="marke-s ' + rklasse(r.status) + '">' + esc(r.status) + "</span>") + "</td>" +
        '<td class="t-weg">' + (ok ? '<span class="klein">bezahlt</span>' : '<span class="marke-s ' + rklasse(r.status) + '">' + esc(r.status) + "</span>") + "</td>" +
        '<td class="t-abo zahl-r' + (ok ? "" : " durch") + '">' + esc(euro(r.betrag)) + '</td><td class="pfeil">›</td></tr>';
    }).join("") : '<tr><td colspan="6" class="leer-klein">' + (D.rechnungen.length ? "Keine Rechnungen gefunden." : "Noch keine Rechnungen – kommt mit dem Zahlungsanbieter") + "</td></tr>";
  }
  function rechnungDetail(nr) {
    var r = D.rechnungen.filter(function (x) { return x.nr === nr; })[0]; if (!r) return;
    var ok = r.status === "bezahlt";
    detailAuf("rechnung:" + nr, "<h2>" + esc(r.nr) + "</h2><div>" + (ok ? '<span class="marke-s online">bezahlt</span>' : '<span class="marke-s ' + rklasse(r.status) + '">' + esc(r.status) + "</span>") + "</div>" +
      '<p class="betrag-gross' + (ok ? "" : " durch") + '">' + esc(euro(r.betrag)) + "</p>" +
      '<dl class="werte"><dt>Spieler</dt><dd><a href="#spieler" data-a="spieler-von-rechnung" data-name="' + esc(r.spieler) + '">' + esc(r.spieler) + "</a></dd><dt>Produkt</dt><dd>" + esc(r.produkt) + "</dd><dt>Datum</dt><dd>" + esc(datum(r.zeit)) + "</dd><dt>Zahlart</dt><dd>" + esc(r.zahlart) + "</dd></dl>" +
      '<p class="klein">Die Rechnung an den Spieler stellt später der Zahlungsanbieter aus (inkl. Umsatzsteuer). Hier siehst du alles gesammelt.</p>');
  }
  function csvExport() {
    var z = [["Nummer", "Datum", "Spieler", "Produkt", "Betrag", "Status", "Zahlart"]].concat(D.rechnungen.map(function (r) {
      return [r.nr, datumKurz(r.zeit), r.spieler, r.produkt, r.betrag.toFixed(2).replace(".", ","), r.status, r.zahlart];
    }));
    // Zellen, die mit = + - @ beginnen, entschärfen (Tabellenkalkulations-Formeln)
    var csv = "﻿" + z.map(function (zeile) {
      return zeile.map(function (x) { var t = String(x); if (/^[=+@]/.test(t) || (/^-/.test(t) && !/^-?[\d.,]+$/.test(t))) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; }).join(";");
    }).join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "rechnungen-" + new Date().getFullYear() + ".csv";
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // ---------- Testläufe (Mitschauen) ----------
  // Reine Übersicht: laufende und kürzlich beendete Läufe aus dem Spiel (🤖 → 📡 Mitschauen). Alle 5 s neu geholt.
  function ladeLaeufe() { return api("laeufe").then(function (r) { if (r.ok) D.laeufe = Array.isArray(r.daten.laeufe) ? r.daten.laeufe : []; }); }
  function laeufePruefen() {
    return ladeLaeufe().then(function () { laeufeZeigen(); if ($("detail").dataset.art && $("detail").dataset.art.indexOf("lauf:") === 0) laufDetailNeu(); });
  }
  // Das Spiel (Zuschauen): auf skaldenfeld.com die Spielseite, am PC/Testserver der eigene Ursprung
  function spielOrigin() { return /(^|\.)skaldenfeld\.com$/.test(location.hostname) ? "https://spiel.skaldenfeld.com" : location.origin; }
  function zuschauLink(code) { return spielOrigin() + "/?zuschauen=" + encodeURIComponent(code); }
  function vorSek(t) {
    if (t == null) return "–";
    var d = Math.max(0, Math.round((jetzt() - t) / 1000));
    return d < 60 ? "vor " + d + " s" : wann(t);
  }
  function spielzeitText(s) { if (s == null) return "–"; s = Math.round(s); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " min"; }
  function komma(n) { return String(Math.round(num(n) * 10) / 10).replace(".", ","); }
  function abwText(a) {
    if (!a || !num(a.n)) return "noch keine";
    return "Ø " + komma(a.mittelSpielzeit) + " s, höchstens " + komma(a.maxSpielzeit) + " s · Einheiten ±" + num(a.maxEinheiten) + " · Gebäude ±" + num(a.maxGebaeude);
  }
  function geraeteKurz(g) {
    var k = Object.keys(g || {}).filter(function (x) { return num(g[x]) > 0; });
    return k.length ? k.map(function (x) { return (GERAET_ICON[x] || "❔") + (num(g[x]) > 1 ? " " + num(g[x]) + "×" : "") + " " + esc(x); }).join(", ") : "";
  }
  function laeufeZeigen() {
    var l = D.laeufe || [], lauf = l.filter(function (x) { return !x.ende; });
    var nz = $("nav-laeufe"); nz.textContent = lauf.length; nz.hidden = !lauf.length;
    $("l-zahl").textContent = lauf.length + " " + (lauf.length === 1 ? "läuft" : "laufen") + (l.length > lauf.length ? " · " + (l.length - lauf.length) + " beendet" : "");
    $("laeufe-liste").innerHTML = l.length ? l.map(function (x) {
      var ende = !!x.ende, a = x.abweichung;
      return '<li data-a="lauf-detail" data-code="' + esc(x.code) + '"><span class="l-code">' + esc(x.code) + '</span>' +
        '<span class="l-kopf"><b>' + esc(missLabel(x.mission)) + '</b> · ' + esc(x.konto || "ohne Konto") + ' · ' +
        (ende ? '<span class="marke-s beendet">beendet</span>' : '<span class="marke-s laeuft">läuft</span>') +
        (a && num(a.n) ? ' <span class="marke-s abweichung">Ø ' + esc(komma(a.mittelSpielzeit)) + ' s</span>' : "") + '</span>' +
        '<span class="l-knoepfe"><a class="knopf" target="_blank" rel="noopener" href="' + esc(zuschauLink(x.code)) + '">👀 Zuschauen</a></span>' +
        '<span class="m">seit ' + esc(wann(zeitMs(x.beginn))) + ' · letzter Stand ' + esc(vorSek(zeitMs(x.letzterStand))) + ' · Spielzeit ' + esc(spielzeitText(x.spielzeit)) +
        ' · ' + (ende ? esc(x.ende.grund || "beendet") : num(x.zuschauer) + (num(x.zuschauer) === 1 ? " Zuschauer" : " Zuschauer") + (num(x.zuschauer) ? " (" + geraeteKurz(x.geraete) + ")" : "")) +
        ' · Abweichung: ' + esc(abwText(a)) + '</span></li>';
    }).join("") : '<li class="leer-klein" style="display:block;cursor:default">Noch keine Testläufe. Im Spiel: 🤖 → „📡 Mitschauen“.</li>';
  }
  function laufDetail(code) {
    var x = (D.laeufe || []).filter(function (y) { return y.code === code; })[0]; if (!x) return;
    var link = zuschauLink(x.code), ende = !!x.ende;
    detailAuf("lauf:" + x.code, '<span class="marke-s ' + (ende ? "beendet" : "laeuft") + '">' + (ende ? "beendet" : "läuft") + '</span>' +
      '<h2 style="margin-top:8px;font-family:ui-monospace,Consolas,monospace;letter-spacing:.12em">' + esc(x.code) + '</h2>' +
      '<p class="klein">' + esc(missLabel(x.mission)) + ' · ' + esc(x.konto || "ohne Konto") + '</p>' +
      '<div class="l-qr" id="l-qr" aria-label="QR-Code zum Zuschauen"></div><p class="l-link">' + esc(link) + '</p>' +
      '<div class="knoepfe"><a class="knopf link haupt" target="_blank" rel="noopener" href="' + esc(link) + '">👀 Zuschauen</a>' +
      '<button class="knopf" data-a="kopieren-lauflink" data-link="' + esc(link) + '">Link kopieren</button></div>' +
      '<h3>Angaben</h3><dl class="werte">' +
      '<dt>Beginn</dt><dd>' + esc(datum(zeitMs(x.beginn))) + '</dd>' +
      '<dt>Letzter Stand</dt><dd>' + esc(vorSek(zeitMs(x.letzterStand))) + (x.standKB ? ' <span class="klein">· ' + num(x.standKB) + ' KB, Nr. ' + num(x.stand) + '</span>' : '') + '</dd>' +
      '<dt>Spielzeit</dt><dd>' + esc(spielzeitText(x.spielzeit)) + (x.tempo != null ? ' <span class="klein">· Tempo ' + (num(x.tempo) === 0 ? "Pause" : num(x.tempo) + "×") + '</span>' : '') + '</dd>' +
      '<dt>Gerade</dt><dd>' + esc(x.absicht || "–") + '</dd>' +
      '<dt>Zuschauer</dt><dd>' + (ende ? "–" : num(x.zuschauer) + (num(x.zuschauer) ? " · " + geraeteKurz(x.geraete) : "")) + ' <span class="klein">(insgesamt ' + num(x.zuschauerGesamt) + ' Geräte)</span></dd>' +
      '<dt>Abweichung</dt><dd>' + esc(abwText(x.abweichung)) + (x.abweichung ? ' <span class="klein">· ' + num(x.abweichung.n) + ' Messungen</span>' : '') + '</dd>' +
      (ende ? '<dt>Ende</dt><dd>' + esc(datum(zeitMs(x.ende.zeit))) + '<br><span class="klein">' + esc(x.ende.grund || "") + '</span></dd>' : '') + '</dl>' +
      '<p class="hinweis-klein">Abweichung = wie weit das Spiel auf den Zuschauer-Geräten zwischen zwei Schnappschüssen vom Stand des Spielenden abweicht (Spielzeit in Sekunden, Zahl der Einheiten und Gebäude).</p>');
    try {
      var qr = window.qrcode(0, "M"); qr.addData(link); qr.make(); $("l-qr").innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    } catch (e) { $("l-qr").hidden = true; }
  }
  function laufDetailNeu() {   // alle 5 s: Werte im offenen Seitenfenster auffrischen (QR bleibt)
    var art = $("detail").dataset.art; if (!art || art.indexOf("lauf:") !== 0) return;
    var y = $("detail").scrollTop; laufDetail(art.slice(5)); $("detail").scrollTop = y;
  }

  // ---------- Meldungen ----------
  // Meldungen von außen (Muse/Discord) tragen m.extern = { weg, quelle, melder, link }; alles wird nur als Text eingefügt (esc)
  function kopfText(m) { return m.titel ? m.titel : m.text; }
  function quelleAbzeichen(m) { return m.extern ? '<span class="quelle">' + esc(m.extern.quelle || "extern") + "</span>" : ""; }
  function sicherLink(u) { return /^https:\/\//i.test(String(u || "")) ? String(u) : ""; }
  function meldungsWer(m) { return m.extern ? (m.extern.melder ? "von " + m.extern.melder : "extern") : (m.name || "ohne Konto"); }
  function passtStatus(m, f) { return f === "offen" ? m.status === "neu" : m.status === f; }
  function meldungenZeigen() {
    document.querySelectorAll("#m-status button").forEach(function (b) {
      var n = D.meldungen.filter(function (m) { return passtStatus(m, b.dataset.f); }).length;
      b.innerHTML = esc(b.dataset.label || (b.dataset.label = b.textContent.replace(/\s*\d+$/, ""))) + ' <span class="n">' + n + "</span>";
    });
    var offen = D.meldungen.filter(function (m) { return m.status === "neu"; }).length;
    $("nav-zahl").textContent = offen; $("nav-zahl").hidden = false;
    var liste = D.meldungen.filter(function (m) { return passtStatus(m, mStatus) && (mArt === "alle" || m.art === mArt) && (mQuelle === "alle" || (mQuelle === "extern") === !!m.extern); })
      .sort(function (a, b) { return (zeitMs(b.zuletzt || b.zeit) || 0) - (zeitMs(a.zuletzt || a.zeit) || 0); });
    $("meldungen-liste").innerHTML = liste.length ? liste.map(function (m) {
      return '<li data-a="meldung-detail" data-id="' + esc(m.id) + '"><span class="art ' + (m.art === "fehler" ? "fehler" : "idee") + '">' + (m.art === "fehler" ? "Fehler" : "💡 Idee") + '</span><span class="t">' + quelleAbzeichen(m) + esc(kopfText(m)) + '</span><span class="z">' + esc(wann(zeitMs(m.zuletzt || m.zeit))) + "</span>" +
        '<span class="m">' + esc(missLabel(m.mission)) + " · " + esc(m.geraet || "–") + (num(m.anzahl) > 1 ? ' · <span class="x">' + num(m.anzahl) + "×</span>" : "") + " · " + esc(meldungsWer(m)) + " · v" + esc(m.version || "–") + ((m.kommentare || []).length ? " · 💬 " + (m.kommentare || []).length : "") + (mStatus === "offen" ? "" : ' · <span class="st">' + esc(STATUS[m.status] || m.status) + "</span>") + "</span></li>";
    }).join("") : '<li class="leer-klein" style="display:block;cursor:default">Nichts in dieser Liste. 🎉</li>';
  }
  function ticketUrl(m) {
    var titel = (m.art === "fehler" ? "[Fehler] " : "[Idee] ") + String(kopfText(m) || "").slice(0, 80);
    var text = String(m.text || "") + (m.extern ? "\n\n- Quelle: " + (m.extern.quelle || "extern") + (m.extern.melder ? " (" + m.extern.melder + ")" : "") + (sicherLink(m.extern.link) ? "\n- Link: " + m.extern.link : "") : "") + "\n\n- Mission: " + (missLabel(m.mission)) + "\n- Version: " + (m.version || "–") + "\n- Gerät: " + (m.geraet || "–") + "\n- Anzahl: " + num(m.anzahl || 1) + "\n- Gemeldet: " + datum(zeitMs(m.zeit)) + (m.stapel ? "\n\n```\n" + m.stapel + "\n```" : "");
    return "https://github.com/LiSebi1/skaldenfeld/issues/new?title=" + encodeURIComponent(titel) + "&body=" + encodeURIComponent(text) + "&labels=" + (m.art === "fehler" ? "bug" : "enhancement");
  }
  function meldungDetail(id) {
    var m = D.meldungen.filter(function (x) { return String(x.id) === String(id); })[0]; if (!m) return;
    detailAuf("meldung:" + m.id, '<span class="art ' + (m.art === "fehler" ? "fehler" : "idee") + '">' + (m.art === "fehler" ? "Fehler" : "💡 Idee") + "</span>" +
      (m.extern ? " " + quelleAbzeichen(m) : "") +
      '<p class="meldetext">' + (m.titel ? '<b class="titel">' + esc(m.titel) + "</b>" : "") + esc(m.text) + "</p>" +
      '<h3>Status</h3><div class="statuswahl">' + Object.keys(STATUS).map(function (k) { return '<button class="knopf' + (m.status === k ? " an" : "") + '" data-a="status" data-id="' + esc(m.id) + '" data-st="' + k + '">' + STATUS[k] + "</button>"; }).join("") + "</div>" +
      kommentareHtml(m) +
      '<h3>Angaben</h3><dl class="werte">' + (m.extern ? "<dt>Quelle</dt><dd>" + esc(m.extern.quelle || "extern") + (m.extern.weg === "formular" ? " (Formular)" : " (API)") + "</dd><dt>Gemeldet von</dt><dd>" + esc(m.extern.melder || "–") + "</dd>" +
        (sicherLink(m.extern.link) ? '<dt>Link</dt><dd><a href="' + esc(sicherLink(m.extern.link)) + '" target="_blank" rel="noopener noreferrer" class="extern-link">' + esc(sicherLink(m.extern.link)) + "</a></dd>" : "") : "<dt>Spieler</dt><dd>" + esc(m.name || "ohne Konto") + "</dd>") + "<dt>Mission</dt><dd>" + esc(missLabel(m.mission)) + "</dd><dt>Gerät</dt><dd>" + esc(m.geraet || "–") + "</dd><dt>Version</dt><dd>v" + esc(m.version || "–") + "</dd>" +
      "<dt>Gemeldet</dt><dd>" + esc(datum(zeitMs(m.zeit))) + (num(m.anzahl) > 1 ? '<br><span class="klein">' + num(m.anzahl) + "× gemeldet, zuletzt " + esc(datum(zeitMs(m.zuletzt))) + "</span>" : "") + "</dd>" + (m.seite ? "<dt>Seite</dt><dd><code>" + esc(m.seite) + "</code></dd>" : "") + "</dl>" +
      (m.anhang ? '<h3>Was ist davor passiert?</h3><div id="m-anhang" class="anhang"><p class="klein">Wird geladen …</p></div>' : m.anhangEntfernt ? '<h3>Was ist davor passiert?</h3><p class="klein">Der Ablauf dieser älteren Meldung wurde aus Platzgründen gelöscht.</p>' : "") +
      (m.stapel ? "<h3>Technische Details</h3><pre>" + esc(m.stapel) + "</pre>" : "") +
      '<h3>Weiter</h3><div class="knoepfe"><a class="knopf meldung-link" target="_blank" rel="noopener" href="' + esc(ticketUrl(m)) + '">↗ Als GitHub-Ticket anlegen</a></div>' +
      '<p class="klein">Öffnet GitHub mit vorausgefülltem Ticket – abgeschickt wird erst, wenn du dort auf „Submit“ drückst.</p>');
    if (m.anhang) anhangLaden(m.id);
  }
  // „Was ist davor passiert?“: Zeitleiste der letzten Minuten vor der Meldung, Lage, Spielstand-Abbild zum Herunterladen
  var SPUR_ICON = { aktion: "👆", ereignis: "📣", lage: "📊", fehler: "❌" };
  function vorZeit(s) { s = Math.max(0, Math.round(num(s))); return "−" + Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
  function anhangLaden(id) {
    api("meldungen/anhang?id=" + encodeURIComponent(id)).then(function (r) {
      var box = $("m-anhang");
      if (!box || $("detail").dataset.art !== "meldung:" + id) return;   // Fenster inzwischen gewechselt
      if (!r.ok) { box.innerHTML = '<p class="klein">' + esc(fehlerText(r)) + "</p>"; return; }
      var a = r.daten, spur = Array.isArray(a.spur) ? a.spur : [], html = "";
      if (a.lage && typeof a.lage === "object") {
        var l = a.lage, teile = [];
        if (l.spielzeit != null) teile.push("Spielzeit " + vorZeit(l.spielzeit).slice(1));
        if (l.bevoelkerung != null) teile.push(num(l.bevoelkerung) + " Bürger");
        if (l.armee != null) teile.push(num(l.armee) + " Einheiten");
        if (l.gebiete != null) teile.push(num(l.gebiete) + " Gebiete");
        if (l.tempo != null) teile.push("Tempo " + num(l.tempo) + "×");
        if (l.vorrat && typeof l.vorrat === "object") teile.push(Object.keys(l.vorrat).slice(0, 8).map(function (k) { return k + " " + Math.round(num(l.vorrat[k])); }).join(", "));
        if (teile.length) html += '<p class="klein"><b>Lage bei der Meldung:</b> ' + esc(teile.join(" · ")) + "</p>";
      }
      html += spur.length ? '<ol class="spur">' + spur.map(function (e) {
        return '<li class="spur-' + esc(e.art) + '"><span class="z">' + esc(vorZeit(e.s)) + '</span><span class="i">' + (SPUR_ICON[e.art] || "•") + '</span><span class="t">' + esc(e.text) + "</span></li>";
      }).join("") + '<li class="spur-jetzt"><span class="z">0:00</span><span class="i">📨</span><span class="t">Meldung</span></li></ol>' : '<p class="klein">Keine Einträge.</p>';
      if (a.abbild) html += '<div class="knoepfe" style="margin-top:10px"><a class="knopf meldung-link" href="' + esc(BASE + "meldungen/abbild?id=" + encodeURIComponent(id)) + '" download>⬇ Spielstand bei der Meldung (' + num(a.abbild.kb) + " KB)</a></div>" +
        '<p class="klein">Damit lässt sich die Situation genau so laden, wie sie beim Spieler war.</p>';
      box.innerHTML = html;
    });
  }
  // Kommentare: Verlauf der Bearbeitung („Behoben in v0.7.135“), von Admins oder der täglichen Ticket-Prüfung (server/meldung-werkzeug.js)
  function kommentareHtml(m) {
    var k = Array.isArray(m.kommentare) ? m.kommentare : [];
    return '<h3>Kommentare' + (k.length ? " (" + k.length + ")" : "") + '</h3>' +
      (k.length ? '<ol class="kommentare">' + k.map(function (x) {
        return '<li><div class="kk"><b>' + esc(x.von || "–") + '</b><span class="klein">' + esc(datum(zeitMs(x.zeit))) + '</span></div><p>' + esc(x.text) + "</p></li>";
      }).join("") + "</ol>" : '<p class="klein">Noch keine Kommentare.</p>') +
      '<div class="kommentar-neu"><textarea id="m-kommentar" rows="3" maxlength="2000" placeholder="Kommentar schreiben …" aria-label="Neuer Kommentar"></textarea>' +
      '<button type="button" class="knopf" data-a="kommentar" data-id="' + esc(m.id) + '">Kommentar speichern</button></div>';
  }
  function kommentarSenden(id) {
    var feld = $("m-kommentar"), text = feld ? feld.value.trim() : "";
    if (!text) { hinweis("Bitte zuerst einen Kommentar schreiben", true); return; }
    aktion("meldungen/kommentar", { id: id, text: text }, "Kommentar gespeichert").then(function (r) {
      if (!r) return;
      var k = r.daten && r.daten.kommentar;
      D.meldungen.forEach(function (m) { if (String(m.id) === String(id) && k) m.kommentare = (m.kommentare || []).concat([k]); });
      meldSig = meldungsSig(); meldungenZeigen(); meldungDetail(id);
    });
  }
  function statusSetzen(id, st) {
    aktion("meldungen/status", { id: id, status: st }, "Status: " + STATUS[st]).then(function (r) {
      if (!r) return;
      D.meldungen.forEach(function (m) { if (String(m.id) === String(id)) m.status = st; });
      meldungenZeigen(); meldungDetail(id);
      ladeUebersicht().then(dashboardZeigen);
    });
  }

  // ---------- Melden von außen (Schlüssel, Formular-Link, API-Adresse) ----------
  var EX = null;
  function spielBasis() { return location.hostname.indexOf("admin.") === 0 ? location.protocol + "//spiel." + location.hostname.slice(6) : location.origin; }
  function ladeExtern() { return api("extern").then(function (r) { if (r.ok) { EX = r.daten; externZeigen(); } }); }
  function externZeigen() {
    var box = $("extern-inhalt"); if (!box || !EX) return;
    var basis = spielBasis(), an = !!(EX.an && EX.schluessel);
    var link = an ? basis + "/melden?k=" + encodeURIComponent(EX.schluessel) : "", apiAdr = basis + "/api/extern/meldung";
    var anleitung = an ? "Hallo Muse, bitte melde Fehler und Ideen aus dem Discord von Skaldenfeld so:\n" +
      "1) Formular (Browser): " + link + "\n" +
      "   Felder: Art (Fehler/Idee), Titel, Beschreibung, Gemeldet von, Link zur Discord-Nachricht.\n" +
      "2) Oder per API: POST " + apiAdr + "\n   Kopf: Authorization: Bearer " + EX.schluessel + "\n   JSON: {\"art\":\"bug\" oder \"idee\",\"titel\":\"…\",\"text\":\"…\",\"melder\":\"Discord-Name\",\"quelle\":\"Discord\",\"link\":\"https://discord.com/channels/…\"}\n" +
      "Eine Meldung je Problem, Beschreibung höchstens 4000 Zeichen. Den Link bitte nicht weitergeben." : "";
    function zeile(name, wert, okText) {
      return '<span class="ex-name">' + esc(name) + '</span><div class="ex-reihe"><input type="text" readonly value="' + esc(wert) + '" aria-label="' + esc(name) + '"><button type="button" class="knopf" data-a="kopieren-extern" data-wert="' + esc(wert) + '" data-ok="' + esc(okText) + '">Kopieren</button></div>';
    }
    box.innerHTML =
      '<p class="ex-status ' + (an ? "an" : "aus") + '">' + (an ? "Eingeschaltet" : EX.schluessel ? "Ausgeschaltet" : "Noch kein Schlüssel erzeugt") + "</p>" +
      '<div class="ex-knoepfe"><button type="button" class="knopf haupt" data-a="extern-erzeugen">' + (EX.schluessel ? "Schlüssel erneuern" : "Schlüssel erzeugen") + "</button>" +
      (an ? '<button type="button" class="knopf" data-a="extern-aus">Ausschalten</button>' : "") + "</div>" +
      (an ? zeile("Formular-Link (für Muse zum Ausfüllen)", link, "Formular-Link kopiert") + zeile("API-Adresse (POST, JSON)", apiAdr, "API-Adresse kopiert") + zeile("Schlüssel (für „Authorization: Bearer …“)", EX.schluessel, "Schlüssel kopiert") +
        '<span class="ex-name">Zum Weitergeben an Muse</span><textarea readonly rows="7" class="ex-text" aria-label="Anleitung für Muse">' + esc(anleitung) + '</textarea><div class="ex-knoepfe"><button type="button" class="knopf" data-a="kopieren-extern" data-wert="' + esc(anleitung) + '" data-ok="Anleitung kopiert">Anleitung kopieren</button></div>' : "") +
      '<ol><li>Schlüssel erzeugen, dann „Anleitung kopieren“ und Muse schicken.</li><li>Muse füllt das Formular aus oder ruft die API auf – die Meldung erscheint hier oben mit der Quelle (z. B. „Discord“).</li><li>Wurde der Link weitergegeben, den man nicht mehr will: „Schlüssel erneuern“ – der alte ist sofort ungültig.</li></ol>' +
      '<p class="klein">Der Link und der Schlüssel sind wie ein Passwort – nur an Muse geben.</p>';
  }
  function externErzeugen() {
    if (EX && EX.schluessel && !window.confirm("Neuen Schlüssel erzeugen? Der alte Link/Schlüssel wird sofort ungültig.")) return;
    aktion("extern/erzeugen", {}, "Neuer Schlüssel erzeugt").then(function (r) { if (r) { EX = r.daten; externZeigen(); } });
  }
  function externAus() {
    if (!window.confirm("Melden von außen ausschalten? Link und API antworten dann nicht mehr.")) return;
    aktion("extern/aus", {}, "Melden von außen ausgeschaltet").then(function (r) { if (r) { EX = r.daten; externZeigen(); } });
  }


  // ---------- Social (Pakete für TikTok/Instagram, Zugang für Muse; server/social.js) ----------
  var SO = { d: null, link: null, sig: "", fehler: "" };
  var SO_KANAL = { tiktok: "TikTok", instagram: "Instagram", youtube: "▶️ YouTube", discord: "💬 Discord" };
  function soZeit(iso, mitUhr) {
    var d = new Date(iso); if (isNaN(d.getTime())) return "";
    var t = d.getDate() + "." + (d.getMonth() + 1) + ".";
    return mitUhr === false ? t : t + " " + ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function soDatei(id, name) { return BASE + "social/datei?id=" + encodeURIComponent(id) + "&name=" + encodeURIComponent(name); }
  function soText(t) {   // Hashtag-Zeilen farbig, alles andere nur als Text
    return String(t || "").split("\n").map(function (z) {
      return /^\s*(#\S+\s*)+$/.test(z) ? '<span class="so-tags">' + esc(z) + "</span>" : esc(z);
    }).join("\n");
  }
  function ladeSocial() {
    return api("social").then(function (r) {
      if (r.ok) { SO.d = r.daten; SO.fehler = ""; } else if (r.status !== 401) SO.fehler = r.status === 404 ? "Social ist auf diesem Server nicht aktiv." : fehlerText(r);
      socialZeigen();
    });
  }
  function socialZeigen() {
    var d = SO.d, f = $("so-fehler");
    f.textContent = SO.fehler; f.hidden = !SO.fehler;
    var nav = $("nav-social"), neu = d ? num(d.neu) : 0;
    nav.textContent = neu; nav.hidden = !neu;
    if (!d) { kanaeleKopf(); return; }
    var sig = JSON.stringify([d, SO.link]);
    if (sig === SO.sig) return;   // nichts geändert: nicht neu zeichnen (Auswahl/Scrollen bleibt)
    SO.sig = sig;
    var m = d.muse || {}, an = !!m.an;
    $("so-link").textContent = SO.link && an ? spielBasis() + "/social/?k=" + SO.link : (an ? spielBasis() + "/social/?k=••••••••••••" : m.gesetzt ? "Ausgeschaltet" : "Noch kein Link erzeugt");
    $("so-kopieren").disabled = !(SO.link && an);
    $("so-neu").textContent = m.gesetzt ? "Neu erzeugen" : "Link erzeugen";
    $("so-aus").hidden = !an;
    $("so-link-hinweis").textContent = SO.link && an ? "Link kopieren und Muse schicken. Er wird nur jetzt angezeigt (gespeichert ist nur eine Prüfsumme) – bei Verlust einfach neu erzeugen. Neu erzeugen macht den alten Link sofort ungültig."
      : "Mit diesem Link sieht Muse nur die Pakete, kann herunterladen und „gepostet“ abhaken – sonst nichts. Neu erzeugen macht den alten Link sofort ungültig.";
    kanaeleZeigen();
    var u = $("so-uebersprungen"), ue = d.uebersprungen || [];
    u.hidden = !ue.length;
    if (ue.length) u.textContent = "Übersprungen (kaputte Pakete): " + ue.map(function (x) { return x.id + " – " + x.grund; }).join("; ");
  }
  function soLinkNeu() {
    if (SO.d && SO.d.muse && SO.d.muse.gesetzt && !window.confirm("Neuen Link für Muse erzeugen? Der alte Link wird sofort ungültig.")) return;
    aktion("social/schluessel", {}, "Neuer Link erzeugt").then(function (r) { if (r) { SO.link = r.daten.schluessel; if (SO.d) SO.d.muse = { gesetzt: true, an: true, erstellt: r.daten.erstellt }; SO.sig = ""; socialZeigen(); } });
  }
  function soLinkAus() {
    if (!window.confirm("Zugang für Muse ausschalten? Der Link antwortet dann nicht mehr.")) return;
    aktion("social/schluessel/aus", {}, "Zugang für Muse ausgeschaltet").then(function (r) { if (r) { SO.link = null; if (SO.d) SO.d.muse = r.daten; SO.sig = ""; socialZeigen(); } });
  }
  function soHaken(el) {
    var neu = el.checked;
    api("social/gepostet", { id: el.dataset.id, kanal: el.dataset.kanal, gepostet: neu }).then(function (r) {
      if (r.ok) { var m = SO.d && SO.d.muse; SO.d = r.daten; SO.d.muse = SO.d.muse || m; SO.sig = ""; socialZeigen(); hinweis(neu ? SO_KANAL[el.dataset.kanal] + ": als gepostet markiert" : "Haken entfernt"); }
      else { el.checked = !neu; if (r.status !== 401) hinweis(fehlerText(r), true); }
    });
  }
  function soClip(id, name) {
    var v = $("so-video"); v.src = soDatei(id, name); $("so-fenster").hidden = false;
    var p = v.play && v.play(); if (p && p.catch) p.catch(function () { /* Wiedergabe braucht evtl. einen Tipp auf Play */ });
  }
  function soVideoZu() { var v = $("so-video"); if (!v) return; try { v.pause(); } catch (e) { /* egal */ } v.removeAttribute("src"); v.load(); $("so-fenster").hidden = true; }

  // ---------- Kanäle: Kopf-Chips, „Als Nächstes“ und „Vergangen“ (Discord + Instagram in einer Ansicht) ----------
  // Jede Zeile ist ein <details> (data-k = fester Schlüssel): beim Neuzeichnen bleiben geöffnete Zeilen offen.
  var KA = { filter: "alle", mehr: false, sig: "" };
  var KA_ZEILEN = 8;
  var WOCHENTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  function wienTagJetzt() {
    try {
      var t = {}; new Intl.DateTimeFormat("de-AT", { timeZone: "Europe/Vienna", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).forEach(function (p) { t[p.type] = p.value; });
      return t.year + "-" + t.month + "-" + t.day;
    } catch (err) { return isoTag(jetzt()); }
  }
  function kaChip(id, text, warte) { var c = $(id); c.className = "ka-chip" + (warte ? " warte" : ""); c.lastChild.textContent = text; }
  function kanaeleKopf() {
    var p = PF.e, e = DC.e, d = SO.d;
    kaChip("ka-chip-pf", p ? (p.passwortGesetzt ? "✉️ Postfach verbunden" : "✉️ Postfach · Passwort fehlt") : "✉️ Postfach …", !p || !p.passwortGesetzt);
    var dco = d ? d.pakete.filter(function (x) { return x.discord && !x.stand.discord; }).length : 0;   // nur Pakete mit Discord-Text zählen
    kaChip("ka-chip-dc", (e ? (!e.webhookGesetzt ? "Discord · kein Webhook" : e.an ? "Discord · täglich " + e.uhrzeit : "Discord · aus") : "Discord …") + (dco ? " · " + dco + " offen" : ""), !e || !e.webhookGesetzt || !e.an || dco > 0);
    var offen = d ? d.pakete.filter(function (x) { return (x.kanaele || ["instagram"]).indexOf("instagram") >= 0 && !x.stand.instagram; }).length : -1;
    var ig = ssNeuester("instagram"), fol = ig ? " · " + ssZahl(ig.follower) + " Follower" : "";
    kaChip("ka-chip-ig", offen < 0 ? "Instagram …" + fol : (offen ? "Instagram · " + offen + " offen" : "Instagram · alles gepostet") + fol, offen !== 0);
    var yo = d ? d.pakete.filter(function (x) { return x.youtube && !x.stand.youtube; }).length : -1;   // nur Pakete mit YouTube-Teil zählen
    var yt = ssNeuester("youtube"), abo = yt ? " · " + ssZahl(yt.follower) + " Abos" : "";
    kaChip("ka-chip-yt", yo < 0 ? "▶️ YouTube …" + abo : (yo ? "▶️ YouTube · " + yo + " offen" : "▶️ YouTube · alles gepostet") + abo, yo !== 0);
    var k = [];
    k.push(p ? "Postfach " + (p.benutzer || "–") : "Postfach …");
    k.push(e ? (e.webhookGesetzt ? "Discord-Webhook ✓" : "kein Discord-Webhook") : "Discord …");
    k.push(d && d.muse ? (d.muse.an ? "Muse-Link aktiv" : "Muse-Link aus") : "Muse …");
    $("ka-einst-kurz").textContent = "· " + k.join(" · ");
  }
  function kaZeile(schluessel, kanal, titel, sub, st, stKlasse, inhalt, breit, label) {
    return '<details class="ka-zeile" data-k="' + esc(schluessel) + '"><summary><span class="ka-pfeil">▶</span><span class="ka-ka ' + (kanal === "dc" ? "dc" : kanal === "yt" ? "yt" : "ig") + '">' + (label || (kanal === "dc" ? "Discord" : "Instagram")) + '</span>' +
      '<span class="ka-titel"><b>' + esc(titel) + "</b> <span>" + esc(sub) + '</span></span><span class="ka-st ' + stKlasse + '">' + esc(st) + "</span></summary>" +
      '<div class="ka-inhalt' + (breit ? " breit" : "") + '">' + inhalt + "</div></details>";
  }
  function kaSetzen(box, html) {
    var offen = {};
    box.querySelectorAll("details[open]").forEach(function (x) { offen[x.dataset.k] = 1; });
    box.innerHTML = html;
    box.querySelectorAll("details").forEach(function (x) { if (offen[x.dataset.k]) x.open = true; });
  }
  function kaTagKarte(name) { var m = /^tag-(\d{4}-\d{2}-\d{2})\./.exec(String(name || "")); return m ? m[1] : ""; }
  function kaKurzdatum(tag) { var t = String(tag || "").split("-"); return t.length === 3 ? t[2] + "." + t[1] + "." : "–"; }
  // YouTube-Teil eines Pakets: Short ansehen/herunterladen, Titel/Beschreibung/Schlagwörter/Kommentar mit Kopieren-Knöpfen (data-a so-yt-kopieren)
  function soYtFeld(p, name, feld, o, zaehler) {
    return '<div class="so-texte">' + [["de", "Deutsch", "Kopieren"], ["en", "English", "Copy"]].map(function (s) {
      var t = (o && o[s[0]]) || "";
      return '<div class="so-text"><div class="so-k"><span>' + name + " · " + s[1] + (zaehler ? ' <i class="so-zaehler' + (t.length > zaehler ? " zu" : "") + '">' + t.length + "/" + zaehler + "</i>" : "") + '</span><button type="button" class="knopf" data-a="so-yt-kopieren" data-id="' + esc(p.id) + '" data-feld="' + feld + '" data-sp="' + s[0] + '">' + s[2] + "</button></div><p>" + esc(t) + "</p></div>";
    }).join("") + "</div>";
  }
  function soYoutube(p) {
    var y = p.youtube, vi = y.art === "video", W = vi ? "Video" : "Short", c = p.dateien.filter(function (x) { return x.name === y.datei; })[0] || {};
    var h = '<details class="so-yt" data-k="yt-' + esc(p.id) + '" open><summary>▶️ YouTube-' + W + ' <span class="dim">· ' + (c.dauer_s ? Math.round(c.dauer_s) + " s · " : "") + esc(y.datei) + "</span></summary>";
    h += '<div class="so-aktionen"><button type="button" class="knopf" data-a="so-clip" data-id="' + esc(p.id) + '" data-name="' + esc(y.datei) + '">▶ ' + W + ' ansehen</button>' +
      '<a class="knopf" href="' + esc(soDatei(p.id, y.datei)) + '&dl=1" download="' + esc(y.datei) + '">⬇ ' + W + ' herunterladen</a>' +
      (y.titelbild ? '<a class="knopf" href="' + esc(soDatei(p.id, y.titelbild)) + '&dl=1" download="' + esc(y.titelbild) + '">⬇ Titelbild</a>' : y.vorschaubild ? '<a class="knopf" href="' + esc(soDatei(p.id, y.vorschaubild)) + '&dl=1" download="' + esc(y.vorschaubild) + '">⬇ Vorschaubild</a>' : "") + "</div>";
    if (y.titelbild) h += '<img class="so-titelbild" alt="Titelbild für YouTube" src="' + esc(soDatei(p.id, y.titelbild)) + '">' +
      (vi ? "" : '<p class="klein so-tb-hinweis">Eigenes Titelbild hochladen geht nur, wenn YouTube es für den Kanal anbietet, sonst ein Einzelbild aus dem Video wählen.</p>');
    h += soYtFeld(p, "Titel", "titel", y.titel, 100) + soYtFeld(p, "Beschreibung", "beschreibung", y.beschreibung);
    h += '<div class="so-texte"><div class="so-text"><div class="so-k"><span>Schlagwörter</span><button type="button" class="knopf" data-a="so-yt-kopieren" data-id="' + esc(p.id) + '" data-feld="tags">Kopieren</button></div><p>' + esc(y.tags.join(", ")) + "</p></div></div>";
    if (y.kommentar) h += soYtFeld(p, "Angepinnter Kommentar", "kommentar", y.kommentar);
    return h + "</details>";
  }
  // Discord-Teil eines Pakets: Vorschau wie in Discord, Kopieren, „Auf Discord posten“ (Rückfrage im Knopf). Gesendet wird nur auf Knopfdruck.
  var SD = { frage: "", seit: 0, uhr: 0, laeuft: "", nochmals: false };   // nochmals: steht beim ersten Tipp fest – kommt der Haken erst danach (Muse), lehnt der Server ab (409)
  var SD_FRAGE_MS = 8000, SD_DOPPELTIPP_MS = 600;
  function soMb(n) { return (num(n) / 1048576).toFixed(1).replace(".", ","); }
  function soDcText(s) { return dcText(s).replace(/&lt;(https:\/\/[^\s<>&]+)&gt;/g, "$1"); }   // <Adresse> = Link ohne Vorschaukasten, Discord zeigt die Klammern nicht
  function soDcSenden(p) {
    var s = p.stand.discord, e = DC.e, laeuft = SD.laeuft === p.id, frage = SD.frage === p.id, bereit = e && e.webhookGesetzt;
    var text = laeuft ? "Wird gesendet …" : frage ? (SD.nochmals ? "Wirklich nochmals posten?" : "Wirklich in " + (e && e.kanal || "Discord") + " posten?") : s ? "Nochmals auf Discord posten" : "Auf Discord posten";
    var h = '<div class="so-aktionen"><button type="button" class="knopf ' + (frage ? "so-frage" : s ? "" : "haupt") + '" data-a="so-dc-posten" data-id="' + esc(p.id) + '"' + (!bereit || SD.laeuft ? " disabled" : "") + ">" + esc(text) + "</button>" +
      (frage && !laeuft ? '<button type="button" class="knopf" data-a="so-dc-nein" data-id="' + esc(p.id) + '">Abbrechen</button>' : "") + "</div>";
    var hin = !e ? "" : !bereit ? "Kein Webhook hinterlegt – unten bei „Zugänge & Zeiten“ eintragen." : frage ? "Geht sofort nach außen. Zum Senden noch einmal tippen." : s ? "Schon auf Discord: " + soZeit(s.zeit) + (s.von ? " (" + s.von + ")" : "") + "." : "";
    return h + '<p class="klein so-dc-hinweis" aria-live="polite">' + esc(hin) + "</p>";
  }
  function soDiscord(p) {
    var v = p.discordVorschau || { bilder: [], weggelassen: [] }, groesse = {}, vor = {};
    p.dateien.forEach(function (x) { groesse[x.name] = x.groesse; if (x.art === "vorschau" && x.zu) vor[x.zu] = x.name; });
    var h = '<details class="so-yt so-dc" data-k="dc-' + esc(p.id) + '" open><summary>💬 Discord <span class="dim">· ' + p.discord.text.length + " von 2000 Zeichen</span></summary>";
    h += '<div class="so-aktionen">' + [["text", "Ganze Nachricht kopieren"], ["de", "Nur Deutsch"], ["en", "Nur English"]].map(function (k) {
      return '<button type="button" class="knopf" data-a="so-dc-kopieren" data-id="' + esc(p.id) + '" data-feld="' + k[0] + '">' + k[1] + "</button>";
    }).join("") + "</div>";
    h += '<div class="dc-vorschau"><div class="dc-text">' + soDcText(p.discord.text) + "</div>";
    if (v.bilder.length || v.clip) h += '<div class="so-medien">' + v.bilder.map(function (n) { return '<div class="so-bild" role="img" aria-label="' + esc(n) + '" style="background-image:url(\'' + esc(soDatei(p.id, n)) + '\')"></div>'; }).join("") +
      (v.clip ? '<button type="button" class="so-clip" data-a="so-clip" data-id="' + esc(p.id) + '" data-name="' + esc(v.clip) + '" aria-label="Clip abspielen"' + (vor[v.clip] ? ' style="background-image:url(\'' + esc(soDatei(p.id, vor[v.clip])) + '\')"' : "") + "></button>" : "") + "</div>";
    h += '<p class="klein">Geht mit: ' + esc([v.bilder.length ? v.bilder.length + (v.bilder.length === 1 ? " Bild" : " Bilder") : "", v.clip ? "Clip " + v.clip + " (" + soMb(groesse[v.clip]) + " MB)" : ""].filter(Boolean).join(" und ") || "nur der Text") + ".</p>";
    (v.weggelassen || []).forEach(function (x) {
      h += '<p class="klein pf-fehler">' + esc(x.name) + " geht nicht mit: " + esc(x.grund) + (x.grund === "zu groß" ? " (" + soMb(x.groesse) + " MB, Discord erlaubt " + soMb(v.grenze).replace(",0", "") + " MB je Datei)" : "") + ".</p>";
    });
    return h + '</div><div data-dc-senden="' + esc(p.id) + '">' + soDcSenden(p) + "</div></details>";
  }
  function soPaketVon(id) { return SO.d && SO.d.pakete.filter(function (x) { return x.id === id; })[0]; }
  // Nur den Senden-Bereich neu zeichnen (der Rest der Seite bleibt, Vorschaubilder laden nicht neu); „fokus“ hält die Tastatur auf dem Knopf
  function soDcNeu(fokus) {
    document.querySelectorAll("[data-dc-senden]").forEach(function (b) {
      var p = soPaketVon(b.dataset.dcSenden); if (!p || !p.discord) return;
      b.innerHTML = soDcSenden(p);
      if (fokus === p.id) { var k = b.querySelector("button"); if (k) k.focus(); }
    });
  }
  function soDcNein(id) { clearTimeout(SD.uhr); SD.frage = ""; soDcNeu(id); }
  function soDcPosten(id) {
    var p = soPaketVon(id); if (!p || SD.laeuft) return;
    if (SD.frage !== id) {   // erster Tipp: nachfragen; nach 8 s ohne Antwort wieder zurück
      clearTimeout(SD.uhr); SD.frage = id; SD.nochmals = !!p.stand.discord; SD.seit = Date.now(); SD.uhr = setTimeout(function () { SD.frage = ""; soDcNeu(); }, SD_FRAGE_MS);
      soDcNeu(id); return;
    }
    if (Date.now() - SD.seit < SD_DOPPELTIPP_MS) return;   // Doppeltipp ist keine Bestätigung
    clearTimeout(SD.uhr); SD.frage = ""; SD.laeuft = id; soDcNeu();
    api("social/discord", SD.nochmals ? { id: id, nochmals: true } : { id: id }).then(function (r) {
      SD.laeuft = "";
      if (r.ok) { SO.d = r.daten; SO.sig = ""; hinweis("Auf Discord gepostet"); } else if (r.status !== 401) hinweis(fehlerText(r), true);
      soDcNeu(); socialZeigen(); ladeDiscord();   // Verlauf (auch Fehler) nachladen
      if (!r.ok) ladeSocial();
    });
  }
  function soLabel(p) {   // auf welche Kanäle das Paket geht; ein langes Video nicht auf Instagram
    var l = p.youtube && p.youtube.art === "video" ? "▶️ YouTube" : p.youtube ? "Instagram + ▶️" : p.discord ? "Instagram" : "";
    return p.discord ? l + " + 💬" : l;
  }
  function soYtWert(p, feld, sp) { var y = p && p.youtube; if (!y) return ""; return feld === "tags" ? y.tags.join(", ") : ((y[feld] || {})[sp] || ""); }
  // Social-Paket: Medien, (Texte), ZIP, Haken. Gleiche Knöpfe und data-a wie bisher (so-clip, so-text-kopieren, so-haken).
  function soPaket(p, d, mitTexte) {
    var vor = {}, medien = "", clips = 0, bilder = 0;
    p.dateien.forEach(function (x) { if (x.art === "vorschau" && x.zu) vor[x.zu] = x.name; });
    p.dateien.forEach(function (x) {
      if (x.art === "clip") { clips++; medien += '<button type="button" class="so-clip" data-a="so-clip" data-id="' + esc(p.id) + '" data-name="' + esc(x.name) + '" aria-label="Clip abspielen: ' + esc(x.beschriftung || x.name) + '"' + (vor[x.name] ? ' style="background-image:url(\'' + esc(soDatei(p.id, vor[x.name])) + '\')"' : "") + "><span>" + (x.dauer_s ? Math.round(x.dauer_s) + " s · " : "") + esc(x.beschriftung || x.name) + "</span></button>"; }
      else if (x.art === "bild") { bilder++; medien += '<div class="so-bild" style="background-image:url(\'' + esc(soDatei(p.id, x.name)) + '\')"><span>' + esc(x.beschriftung || x.name) + "</span></div>"; }
    });
    var h = medien ? '<div class="so-medien">' + medien + "</div>" : "";
    if (mitTexte) h += '<div class="so-texte"><div class="so-text"><div class="so-k">Deutsch <button type="button" class="knopf" data-a="so-text-kopieren" data-id="' + esc(p.id) + '" data-sp="de">Kopieren</button></div><p>' + soText(p.texte.de) + '</p></div>' +
      '<div class="so-text"><div class="so-k">English <button type="button" class="knopf" data-a="so-text-kopieren" data-id="' + esc(p.id) + '" data-sp="en">Copy</button></div><p>' + soText(p.texte.en) + "</p></div></div>";
    if (p.youtube) h += soYoutube(p);
    if (p.discord) h += soDiscord(p);
    h += '<div class="so-aktionen"><a class="knopf haupt" href="' + BASE + "social/zip?id=" + encodeURIComponent(p.id) + '" download="skaldenfeld-' + esc(p.id) + '.zip">⬇ Paket (ZIP)</a>';
    (p.kanaele || d.kanaele || ["instagram"]).forEach(function (k) {   // nur aktive Kanäle dieses Pakets (TikTok vorerst aus; YouTube nur mit YouTube-Teil, Discord nur mit Discord-Text)
      var s = p.stand[k];
      h += '<label class="so-haken' + (s ? " ok" : "") + '"><input type="checkbox" data-a="so-haken" data-id="' + esc(p.id) + '" data-kanal="' + k + '"' + (s ? " checked" : "") + "> " + SO_KANAL[k] + " gepostet" + (s ? " · " + esc(soZeit(s.zeit)) + (s.von && s.von !== D.ich ? " (" + esc(s.von) + ")" : "") : "") + "</label>";
    });
    return { html: h + "</div>", clips: clips, bilder: bilder };
  }
  function kaMedienText(x) { return (x.clips ? x.clips + (x.clips === 1 ? " Clip" : " Clips") : "") + (x.clips && x.bilder ? " · " : "") + (x.bilder ? x.bilder + (x.bilder === 1 ? " Bild" : " Bilder") : ""); }
  function dcStandHtml(e) {
    var s = e.letzterPost ? "Zuletzt gepostet: " + datum(zeitMs(e.letzterPost.zeit)) + " (" + (e.letzterPost.versionen || []).map(function (v) { return "v" + v; }).join(", ") + ")" : "Noch nie gepostet.";
    return esc(s) + (e.letzterFehler ? '<br><span class="pf-fehler">Letzter Fehler (' + esc(datum(zeitMs(e.letzterFehler.zeit))) + "): " + esc(e.letzterFehler.text) + "</span>" : "");
  }
  // Discord-Tageszusammenfassung (heute / nächster Termin)
  function kaDiscordTag(e) {
    var v = e.vorschau || {}, k = v.karte || {}, sperre = !e.webhookGesetzt || DC.laeuft ? " disabled" : "";
    var st = !e.webhookGesetzt ? "kein Webhook" : !e.an ? "aus" : (e.letzterTag === wienTagJetzt() ? "morgen " : "heute ") + e.uhrzeit;
    var sub = v.anzahl ? "· " + v.anzahl + (v.anzahl === 1 ? " Version" : " Versionen") + (k.da ? " · Tageskarte ✓" : " · ohne Tageskarte") : "· nichts Neues";
    var karte = v.anzahl && k.da && v.content, h = "";
    if (karte) h += '<div class="ka-karte"><img alt="Tageskarte ' + esc(k.tag) + '" src="' + BASE + "discord/karte?tag=" + encodeURIComponent(k.tag) + '"></div>';
    h += '<div class="ka-post dc-vorschau">';
    if (!v.anzahl) h += '<p class="klein">Nichts Neues – ohne neue Einträge in den Neuigkeiten wird nichts gepostet.</p>';
    else {
      h += '<p class="klein dc-karte-status ' + (k.da ? "ja" : "nein") + '">' + (k.da ? "Tageskarte für heute vorhanden ✓ " : "Keine Tageskarte für heute – Rückfall auf die Textkarte. ") + "<code>" + esc(k.name || "") + "</code></p>";
      h += '<p class="klein dc-versionen">' + esc(v.anzahl) + (v.anzahl === 1 ? " neue Version: " : " neue Versionen: ") + esc(v.versionen.map(function (a) { return "v" + a.version; }).join(", ")) + "</p>";
      if (v.content) h += '<div class="dc-text">' + dcText(v.content) + "</div>";
      (v.embeds || []).forEach(function (em, i) {
        h += '<div class="dc-embed"><div class="dc-embed-titel">' + esc(em.title) + '</div><div class="dc-embed-text">' + dcText(em.description) + "</div>" +
          (i === 0 && em.image ? '<div class="dc-bild">🖼️ ' + esc(String(em.image.url).replace("attachment://", "")) + "</div>" : "") + "</div>";
      });
      if (v.bilder && v.bilder.length) h += '<p class="klein dc-bilder">Weitere Anhänge (' + v.bilder.length + "): " + esc(v.bilder.map(function (p) { return p.split("/").pop(); }).join(", ")) + "</p>";
      if (v.bilderFehlen) h += '<p class="klein pf-fehler">' + esc(v.bilderFehlen) + " Bild(er) fehlen oder sind ungültig und werden übersprungen.</p>";
    }
    h += '<div class="ka-aktionen"><button type="button" class="knopf haupt" id="dc-jetzt" data-a="dc-jetzt"' + sperre + '>Jetzt posten</button><button type="button" class="knopf" id="dc-test" data-a="dc-test"' + sperre + ">Testnachricht</button></div>" +
      '<p class="klein dc-stand" id="dc-stand" aria-live="polite">' + dcStandHtml(e) + "</p></div>";
    return kaZeile("n-dc-tag", "dc", "Tageszusammenfassung", sub, st, "offen", h, !karte);
  }
  // Discord-Wochenpost (nächster Montag): Text über dcWochenText (siehe unten)
  function kaDiscordWoche(e) {
    var w = e.wochenpost; if (!w) return "";
    var tag = (w.naechster.tag || "").split("-"), s = [], kw = (/-W(\d+)$/.exec(w.vorwoche || "") || [0, ""])[1].replace(/^0/, "");
    var wann = tag.length === 3 ? WOCHENTAG[new Date(+tag[0], +tag[1] - 1, +tag[2]).getDay()] + " " + (+tag[2]) + "." + (+tag[1]) + ". " + w.naechster.uhrzeit : "–";
    if (w.schonDieseWoche && w.letzter) s.push("Diese Woche schon gepostet: " + datum(zeitMs(w.letzter.zeit)) + ".");
    else if (w.letzter) s.push("Zuletzt gepostet: " + datum(zeitMs(w.letzter.zeit)) + " (KW " + String((/-W(\d+)$/.exec(w.letzter.woche) || [0, "?"])[1]).replace(/^0/, "") + ").");
    else s.push("Noch nie gepostet.");
    s.push((e.an ? "Nächster automatischer Post: " : "Automatik ist aus (Schalter bei den Einstellungen). Würde kommen: ") + wann + " (Wien).");
    var h = '<div class="ka-post dc-vorschau">' + (w.keineTeilnehmer
      ? '<p class="klein">Die Vorwoche (' + esc(w.vorwoche || "–") + ") hatte keine gültigen Teilnehmer – dann wird nichts gepostet.</p>"
      : '<p class="klein">So sähe der Post jetzt aus (Vorwoche ' + esc(w.vorwoche) + "):</p>" + '<div class="dc-text">' + dcWochenText(w.content) + "</div>") +
      '<div class="ka-aktionen"><button type="button" class="knopf haupt" id="dc-woche-jetzt" data-a="dc-woche-jetzt"' + (!e.webhookGesetzt || DC.laeuft || w.keineTeilnehmer ? " disabled" : "") + ">Wochenpost jetzt senden</button></div>" +
      '<p class="klein dc-stand" id="dc-woche-stand" aria-live="polite">' + esc(s.join(" ")) + (w.fehler ? '<br><span class="pf-fehler">Letzter Fehler (' + esc(datum(zeitMs(w.fehler.zeit))) + "): " + esc(w.fehler.text) + "</span>" : "") + "</p>" +
      '<p class="klein">„Jetzt senden“ zählt als Wochenpost dieser Woche – am Montag kommt dann kein zweiter.</p></div>';
    return kaZeile("n-dc-woche", "dc", "Wochenpost Rangliste", "· " + (w.schonDieseWoche ? "nächste Woche" : kw ? "KW " + kw : "Wochen-Rangliste"), wann, "", h, true);
  }
  // Vergangene Discord-Posts (Verlauf aus discord.json)
  function kaVerlaufZeile(x) {
    var woche = x.art === "woche", beitrag = x.art === "social", titel = beitrag ? x.titel || "Beitrag" : woche ? "Wochenpost Rangliste" : "Tageszusammenfassung", schluessel = "v-" + x.art + "-" + x.zeit, h, sub = "", st, kl = "";
    if (x.uebersprungen) {
      return kaZeile(schluessel, "dc", titel, "· nichts Neues", "– " + soZeit(x.zeit, false) + " übersprungen", "", '<p class="klein" style="margin:0">An diesem Tag gab es nichts Neues, daher wurde nichts gepostet.</p>', true);
    }
    if (x.ok === false) {
      var n = num(x.versuche) || 1;
      sub = "· " + (beitrag ? "Beitrag" : woche ? "KW " + x.kw : "Fehler") + (n > 1 ? " · " + n + " Versuche" : "");
      h = '<div class="ka-post dc-vorschau"><p class="pf-fehler" style="margin:0 0 6px">' + esc(x.fehler || "Unbekannter Fehler") + '</p><div class="klein">' + (n > 1 ? n + " Versuche, der letzte " + esc(soZeit(x.zuletzt || x.zeit)) + "." : "Gesendet wurde nichts.") + "</div></div>";
      return kaZeile(schluessel, "dc", titel, sub, "✗ " + soZeit(x.zeit, false) + " Fehler", "fehler", h, true);
    }
    var tag = kaTagKarte(x.karte), karte = !woche && tag;
    if (beitrag) sub = "· Beitrag" + (x.nochmals ? " (nochmals)" : "");
    else if (woche) sub = "· KW " + x.kw;
    else { var vs = x.versionen || []; sub = "· " + (vs.length > 1 ? "v" + vs[vs.length - 1] + " – v" + vs[0] + " · " + vs.length + " Versionen" : vs.length ? "v" + vs[0] : "gepostet"); }
    h = karte ? '<div class="ka-karte"><img alt="Tageskarte ' + esc(tag) + '" src="' + BASE + "discord/karte?tag=" + encodeURIComponent(tag) + '"></div>' : "";
    h += '<div class="ka-post dc-vorschau"><div class="dc-text">' + (woche ? dcWochenText(x.text) : beitrag ? soDcText(x.text) : dcText(x.text)) + "</div>";
    if (beitrag && x.dateien && x.dateien.length) h += '<p class="klein dc-bilder">Anhänge (' + x.dateien.length + "): " + esc(x.dateien.join(", ")) + "</p>";
    if (karte && x.titel && x.titel.length) h += '<ul class="ka-titelliste">' + (x.versionen || []).map(function (v, i) { return "<li>v" + esc(v) + (x.titel[i] ? " · " + esc(x.titel[i]) : "") + "</li>"; }).join("") + "</ul>";
    h += '<div class="klein">Gesendet ' + esc(soZeit(x.zeit)) + (beitrag && x.von ? " von " + esc(x.von) : "") + "</div></div>";
    return kaZeile(schluessel, "dc", titel, sub, "✓ " + soZeit(x.zeit), "ok", h, !karte);
  }
  function kaPaketZeit(p) {
    var t = 0; Object.keys(p.stand || {}).forEach(function (k) { var m = Date.parse(p.stand[k].zeit); if (m > t) t = m; });
    return t || Date.parse(p.zeit) || 0;
  }
  function kanaeleZeigen() {
    kanaeleKopf();
    var e = DC.e, d = SO.d;
    var sig = JSON.stringify([e, DC.laeuft, d, KA.filter, KA.mehr, SS.d]);
    if (sig === KA.sig) return;
    KA.sig = sig;
    // Als Nächstes: Discord-Tag, offene Social-Pakete, Wochenpost
    var n = "";
    if (e) n += kaDiscordTag(e);
    if (d) d.pakete.filter(function (p) { return p.status !== "fertig"; }).forEach(function (p) {
      var x = soPaket(p, d, true), halb = p.status === "halb";
      n += kaZeile("n-so-" + p.id, "ig", p.titel, "· " + (p.anlass === "release" ? "Release" + (p.version ? " v" + p.version : "") : p.anlass === "post" ? "Beitrag" : "Wochen-Rangliste") + (kaMedienText(x) ? " · " + kaMedienText(x) : ""),
        halb ? (p.kanaele || []).filter(function (k) { return p.stand[k]; }).length + " von " + (p.kanaele || []).length : "offen", "offen", x.html, true, soLabel(p));
    });
    if (e) n += kaDiscordWoche(e);
    kaSetzen($("ka-naechst"), n || '<p class="klein ka-leer">Nichts offen.</p>');
    // Vergangen: Discord-Verlauf + fertig gepostete Pakete, neueste zuerst
    var l = [];
    if (e) (e.verlauf || []).forEach(function (x) { l.push({ ms: Date.parse(x.zeit) || 0, kanal: "discord", z: x }); });
    if (d) d.pakete.filter(function (p) { return p.status === "fertig"; }).forEach(function (p) { l.push({ ms: kaPaketZeit(p), kanal: "instagram", z: p }); });
    l = l.filter(function (x) { return KA.filter === "alle" || x.kanal === KA.filter || (KA.filter === "youtube" && x.z.youtube); }).sort(function (a, b) { return b.ms - a.ms; });
    var zeigen = KA.mehr ? l : l.slice(0, KA_ZEILEN), v = "";
    zeigen.forEach(function (x) {
      if (x.kanal === "discord") { v += kaVerlaufZeile(x.z); return; }
      var p = x.z, s = soPaket(p, d, false);
      v += kaZeile("v-so-" + p.id, "ig", p.titel, "· " + (p.anlass === "release" ? (p.version ? "v" + p.version : "Release") : p.anlass === "post" ? "Beitrag" : "Wochen-Rangliste") + (kaMedienText(s) ? " · " + kaMedienText(s) : ""), "✓ " + soZeit(new Date(x.ms).toISOString()), "ok", s.html, true, soLabel(p));
    });
    if (l.length > KA_ZEILEN) v += '<button type="button" class="ka-mehr" data-a="ka-mehr">' + (KA.mehr ? "Weniger anzeigen" : "Ältere anzeigen (" + (l.length - KA_ZEILEN) + ")") + "</button>";
    kaSetzen($("ka-vergangen"), v || '<p class="klein ka-leer">Noch nichts Vergangenes.</p>');
  }

  // ---------- Social-Status von Muse (Instagram-Tagesstand; server/social-status.js) ----------
  // Alle Texte stammen von fremden Instagram-Nutzern: nur über esc() einfügen, Links nur https://(www.)instagram.com
  var SS = { d: null, key: null, fehler: "" };
  function ssZahl(n) { return num(n).toLocaleString("de-AT"); }
  function ssLink(u) {
    var m = /^https:\/\/(?:(?:www\.)?instagram\.com|(?:www\.|m\.)?youtube\.com|youtu\.be)\/[^\s"'<>]*$/i.exec(String(u || ""));
    return m ? m[0] : "";
  }
  function ssTage(kanal) { var k = SS.d && SS.d.kanaele && SS.d.kanaele[kanal || "instagram"]; return k && k.tage ? k.tage : []; }
  function ssNeuester(kanal) { var t = ssTage(kanal); return t.length ? t[0] : null; }
  function ladeStatus() {
    return api("social-status").then(function (r) {
      if (r.ok) { SS.d = r.daten; SS.fehler = ""; } else if (r.status !== 401) SS.fehler = r.status === 404 ? "" : fehlerText(r);
      statusZeigen();
    });
  }
  function ssKurve(kurve, einheit) {
    var p = (kurve || []).filter(function (x) { return x && isFinite(Number(x.follower)); });
    if (!p.length) return '<p class="klein ss-leer">Noch keine Kurve.</p>';
    var w = 600, h = 90, pad = 8, min = Infinity, max = -Infinity, i;
    p.forEach(function (x) { min = Math.min(min, x.follower); max = Math.max(max, x.follower); });
    var t0 = Date.parse(p[0].datum + "T00:00:00Z"), t1 = Date.parse(p[p.length - 1].datum + "T00:00:00Z"), span = Math.max(t1 - t0, 1);
    function px(x) { return p.length === 1 ? w / 2 : pad + (Date.parse(x.datum + "T00:00:00Z") - t0) / span * (w - 2 * pad); }
    function py(x) { return max === min ? h / 2 : h - pad - (x.follower - min) / (max - min) * (h - 2 * pad); }
    var pts = p.map(function (x) { return px(x).toFixed(1) + "," + py(x).toFixed(1); }).join(" ");
    var punkte = p.map(function (x) { return '<circle cx="' + px(x).toFixed(1) + '" cy="' + py(x).toFixed(1) + '" r="3"><title>' + esc(kaKurzdatum(x.datum) + ": " + ssZahl(x.follower)) + "</title></circle>"; }).join("");
    return '<div class="ss-kurve"><svg viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none" role="img" aria-label="' + esc(einheit || "Follower") + '-Kurve der letzten 30 Tage">' +
      '<polyline points="' + pts + '"/>' + punkte + "</svg>" +
      '<div class="ss-achse"><span>' + esc(kaKurzdatum(p[0].datum)) + "</span><span>Letzte 30 Tage · " + esc(ssZahl(min)) + " bis " + esc(ssZahl(max)) + "</span><span>" + esc(kaKurzdatum(p[p.length - 1].datum)) + "</span></div></div>";
  }
  function ssListe(titel, liste, zeile) {
    if (!liste || !liste.length) return "";
    return '<div class="ss-block"><h5>' + esc(titel) + " (" + liste.length + ")</h5>" + zeile + "</div>";
  }
  function ssTagHtml(e) {
    var h = "";
    var nf = (e.neueFollower || []).map(function (x) { return '<span class="ss-name">' + esc(x.name) + "</span>"; }).join("");
    if (nf) h += '<div class="ss-block"><h5>' + (e.kanal === "youtube" ? "Neue Abonnenten (" : "Neue Follower (") + e.neueFollower.length + ')</h5><div class="ss-namen">' + nf + "</div></div>";
    var ko = (e.kommentare || []).map(function (x) {
      var l = ssLink(x.link);
      return '<li><b>' + esc(x.name) + "</b> " + (l ? '<a href="' + esc(l) + '" target="_blank" rel="noopener noreferrer">Beitrag öffnen</a>' : "") + '<p class="ss-text">' + esc(x.text) + "</p></li>";
    }).join("");
    if (ko) h += '<div class="ss-block"><h5>Neue Kommentare (' + e.kommentare.length + ')</h5><ul class="ss-liste">' + ko + "</ul></div>";
    var na = (e.nachrichten || []).map(function (x) { return "<li><b>" + esc(x.name) + '</b><p class="ss-text">' + esc(x.text) + "</p></li>"; }).join("");
    if (na) h += '<div class="ss-block"><h5>Neue Nachrichten (' + e.nachrichten.length + ')</h5><ul class="ss-liste">' + na + "</ul></div>";
    return h || '<p class="klein ss-leer">An diesem Tag nichts Neues gemeldet.</p>';
  }
  function ssKurz(e) {
    var tag = e.datum === wienTagJetzt() ? "heute" : "am " + kaKurzdatum(e.datum), k = (e.kommentare || []).length, n = (e.nachrichten || []).length;
    if (e.kanal === "youtube") {
      var teile = ["+" + (e.neueFollower || []).length + " " + tag];
      if (e.aufrufe !== undefined) teile.push(ssZahl(e.aufrufe) + " Aufrufe");
      if (e.videos !== undefined) teile.push(ssZahl(e.videos) + (e.videos === 1 ? " Video" : " Videos"));
      teile.push(k ? k + (k === 1 ? " neuer Kommentar" : " neue Kommentare") : "keine Kommentare");
      return "· " + teile.join(" · ");
    }
    return "· +" + (e.neueFollower || []).length + " " + tag + " · " + (k ? k + (k === 1 ? " neuer Kommentar" : " neue Kommentare") : "keine Kommentare") + " · " + (n ? n + (n === 1 ? " Nachricht" : " Nachrichten") : "keine Nachrichten");
  }
  function statusKanalHtml(kanal) {
    var tage = ssTage(kanal); if (!tage.length) return "";
    var yt = kanal === "youtube", wort = yt ? "Abonnenten" : "Follower", e = tage[0], kurve = SS.d.kanaele[kanal].kurve;
    var inhalt = ssKurve(kurve, wort) + ssTagHtml(e);
    if (tage.length > 1) inhalt += '<details class="ss-aelter" data-k="ss-aelter-' + kanal + '"><summary>Ältere Tage (' + (tage.length - 1) + ")</summary>" + tage.slice(1).map(function (x) {
      return '<details class="ss-tag" data-k="ss-tag-' + kanal + "-" + esc(x.datum) + '"><summary><b>' + esc(kaKurzdatum(x.datum)) + "</b> " + esc(ssZahl(x.follower)) + " " + wort + " <span>" + esc(ssKurz(x)) + "</span></summary>" + ssTagHtml(x) + "</details>";
    }).join("") + "</details>";
    inhalt += '<p class="klein ss-datenschutz">Namen und Texte werden nach ' + num(SS.d.tageAufbewahren) + " Tagen automatisch gelöscht, die " + (yt ? "Abonnentenzahl" : "Followerzahl") + " bleibt 2 Jahre.</p>";
    return '<details class="ka-zeile" data-k="ss-' + (yt ? "yt" : "ig") + '"><summary><span class="ka-pfeil">▶</span><span class="ka-ka ' + (yt ? "yt" : "ig") + '">' + (yt ? "▶️ YouTube" : "📸 Instagram") + '</span><span class="ka-titel"><b>' + esc(ssZahl(e.follower)) + " " + wort + "</b> <span>" + esc(ssKurz(e)) +
      '</span></span><span class="ka-st ok">Stand ' + esc(kaKurzdatum(e.datum)) + '</span></summary><div class="ka-inhalt breit">' + inhalt + "</div></details>";
  }
  function statusHtml() {
    var h = statusKanalHtml("instagram") + statusKanalHtml("youtube");
    return h || '<p class="klein ka-leer">' + (SS.d && SS.d.schluessel && SS.d.schluessel.gesetzt ? "Noch kein Tagesstand von Muse eingegangen." : "Noch nichts – zuerst unter „Einstellungen“ einen Schlüssel für den Social-Status erzeugen.") + "</p>";
  }
  function statusZeigen() {
    var f = $("ss-fehler"); f.textContent = SS.fehler; f.hidden = !SS.fehler;
    var sig = JSON.stringify([SS.d, SS.key, SS.fehler]);
    if (SS.sig === sig) return;
    SS.sig = sig;
    kanaeleKopf();
    kaSetzen($("ka-status"), statusHtml());
    var m = SS.d && SS.d.schluessel || {}, an = !!m.an, box = $("ss-schluessel");
    box.textContent = SS.key && an ? SS.key : an ? "Schlüssel aktiv seit " + datum(zeitMs(m.erstellt)) : m.gesetzt ? "Ausgeschaltet" : SS.d ? "Noch kein Schlüssel erzeugt" : "–";
    $("ss-kopieren").hidden = !(SS.key && an);
    $("ss-neu").textContent = m.gesetzt ? "Neu erzeugen" : "Schlüssel erzeugen";
    $("ss-aus").hidden = !an;
    $("ss-hinweis").textContent = SS.key && an ? "Jetzt kopieren und Muse schicken – er wird nur dieses eine Mal angezeigt (gespeichert ist nur eine Prüfsumme). Bei Verlust neu erzeugen; der alte ist dann sofort ungültig."
      : "Damit meldet Muse täglich Follower/Abonnenten, Kommentare und Nachrichten (POST " + spielBasis() + "/api/extern/social-status). Der Schlüssel erscheint nur einmal, direkt nach dem Erzeugen.";
  }
  function ssNeu() {
    if (SS.d && SS.d.schluessel && SS.d.schluessel.gesetzt && !window.confirm("Neuen Schlüssel für den Social-Status erzeugen? Der alte wird sofort ungültig.")) return;
    aktion("social-status/schluessel", {}, "Neuer Schlüssel erzeugt").then(function (r) {
      if (r) { SS.key = r.daten.schluessel; if (SS.d) SS.d.schluessel = { gesetzt: true, an: true, erstellt: r.daten.erstellt }; statusZeigen(); }
    });
  }
  function ssAus() {
    if (!window.confirm("Social-Status ausschalten? Muse kann dann nichts mehr melden.")) return;
    aktion("social-status/schluessel/aus", {}, "Social-Status ausgeschaltet").then(function (r) { if (r) { SS.key = null; if (SS.d) SS.d.schluessel = r.daten; statusZeigen(); } });
  }

  // ---------- Dialoge, Hilfen ----------
  function dialogAuf(id) { var d = $(id); d.hidden = false; var i = d.querySelector("input:not([type=hidden])"); if (i) i.focus(); }
  function dialogZu() { document.querySelectorAll(".dialog").forEach(function (d) { d.hidden = true; var f = d.querySelector("form"); if (f) f.reset(); }); $("neupw-wert").value = ""; }
  function vorschlag() {
    var z = "abcdefghkmnpqrstuvwxyz23456789", s = "", a = new Uint32Array(12);
    (window.crypto || window.msCrypto).getRandomValues(a);
    for (var i = 0; i < 12; i++) s += z[a[i] % z.length];
    return s;
  }
  function kopieren(text, ok) {
    function altweg() {
      var t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); hinweis(ok); } catch (e) { hinweis("Kopieren nicht möglich – bitte von Hand markieren.", true); }
      t.remove();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { hinweis(ok); }, altweg); else altweg();
  }
  function reiterAn(id, f) { document.querySelectorAll("#" + id + " button").forEach(function (b) { b.classList.toggle("an", b.dataset.f === f); }); }

  // ---------- Postfach (Einstellungen + Verbindungstest; das Passwort kommt nie vom Server zurück) ----------
  var PF = { e: null, testLaeuft: false };
  function ladePostfach() {
    return api("postfach/einstellungen").then(function (r) {
      var f = $("pf-laden-fehler");
      if (r.ok) { PF.e = r.daten; f.hidden = true; } else if (r.status !== 401) { f.textContent = fehlerText(r); f.hidden = false; }
      postfachZeigen();
    });
  }
  function postfachZeigen() {
    var e = PF.e;
    $("pf-benutzer").textContent = e ? e.benutzer : "–";
    $("pf-imap").textContent = e ? e.imapHost + " · Port " + e.imapPort : "–";
    $("pf-smtp").textContent = e ? e.smtpHost + " · Port " + e.smtpPort : "–";
    kanaeleKopf();
    var st = $("pf-pw-status"), knopf = $("pf-pw-auf");
    knopf.hidden = !e;
    $("pf-test").disabled = !e || !e.passwortGesetzt || PF.testLaeuft;
    if (!e) { st.textContent = "Wird geladen …"; st.className = "pf-pw"; return; }
    st.textContent = e.passwortGesetzt ? "Passwort ist hinterlegt ✓" : "Kein Passwort hinterlegt – eingeben";
    st.className = "pf-pw " + (e.passwortGesetzt ? "ja" : "nein");
    knopf.textContent = e.passwortGesetzt ? "ändern" : "eingeben";
    $("pf-pw-weg").hidden = !e.passwortGesetzt;
  }
  function pfPwFeld(offen) {
    var f = $("pf-pw-form"); f.hidden = !offen; $("pf-pw-feld").value = "";
    $("pf-pw-auf").setAttribute("aria-expanded", offen ? "true" : "false");
    if (offen) $("pf-pw-feld").focus();
  }
  function pfPwSenden(ev) {
    ev.preventDefault();
    var feld = $("pf-pw-feld"), pw = feld.value;
    if (!pw) { hinweis("Bitte ein Passwort eingeben.", true); return; }
    feld.value = "";   // sofort leeren – das Passwort bleibt nicht in der Seite stehen
    $("pf-pw-ok").disabled = true;
    api("postfach/passwort", { passwort: pw }).then(function (r) {
      pw = ""; $("pf-pw-ok").disabled = false;
      if (r.ok) { PF.e = Object.assign({}, PF.e, { passwortGesetzt: !!r.daten.passwortGesetzt }); pfPwFeld(false); postfachZeigen(); pfErgebnisWeg(); hinweis("Passwort gespeichert"); }
      else if (r.status !== 401) hinweis(fehlerText(r), true);
    });
  }
  function pfPwEntfernen() {
    if (!window.confirm("Das Postfach-Passwort wirklich entfernen? Danach funktioniert das Postfach nicht mehr, bis ein neues eingegeben wird.")) return;
    api("postfach/passwort", { passwort: "" }).then(function (r) {
      if (r.ok) { PF.e = Object.assign({}, PF.e, { passwortGesetzt: false }); pfPwFeld(false); postfachZeigen(); pfErgebnisWeg(); hinweis("Passwort entfernt"); }
      else if (r.status !== 401) hinweis(fehlerText(r), true);
    });
  }
  function pfErgebnisWeg() { var x = $("pf-ergebnis"); x.hidden = true; x.innerHTML = ""; }
  function pfZeile(ok, titel, text) {
    return '<div class="pf-zeile-erg"><span class="pf-sym ' + (ok ? "ok" : "schlecht") + '" aria-hidden="true">' + (ok ? "✓" : "✗") + "</span><div><b>" + esc(titel) + "</b> " +
      '<span class="pf-erg-text ' + (ok ? "" : "pf-fehler") + '">' + esc(text) + "</span></div></div>";
  }
  function pfJaNein(w) { return '<span class="pf-jn ' + (w ? "ja" : "nein") + '">' + (w ? "ja" : "nein") + "</span>"; }
  function pfErgebnis(d) {
    var i = d.imap || {}, s = d.smtp || {}, h = "";
    h += pfZeile(!!i.ok, "IMAP (Empfang)", i.ok ? "Anmeldung klappt" : (i.fehler || "fehlgeschlagen"));
    if (i.ok) {
      var f = i.faehigkeiten || [];
      h += '<div class="pf-einzug"><p class="pf-fakt">MOVE ' + pfJaNein(i.move) + ' · UIDPLUS ' + pfJaNein(i.uidplus) + (i.inbox ? " · Posteingang: " + esc(i.inbox.anzahl) + " Mails" : "") + "</p>" +
        '<details class="pf-det"><summary>Fähigkeiten (' + f.length + ")</summary><p class=\"pf-chips\">" + f.map(function (x) { return "<span>" + esc(x) + "</span>"; }).join("") + "</p></details>" +
        "<p class=\"pf-fakt\">Ordner (" + (i.ordner || []).length + ")" + (i.ordner && i.ordner[0] && i.ordner[0].trenner ? " · Trennzeichen „" + esc(i.ordner[0].trenner) + "“" : "") + "</p>" +
        '<ul class="pf-ordner">' + (i.ordner || []).map(function (o) {
          var fl = (o.flags || []).filter(function (x) { return !/^\\Has(No)?Children$/i.test(x); });
          return "<li><span class=\"pf-on\">" + esc(o.name) + "</span>" + (fl.length ? '<span class="pf-fl">' + esc(fl.join(" ")) + "</span>" : "") + "</li>";
        }).join("") + "</ul></div>";
    }
    h += pfZeile(!!s.ok, "SMTP (Versand)", s.ok ? "Anmeldung klappt" + (s.verfahren && s.verfahren.length ? " (" + s.verfahren.join(", ") + ")" : "") : (s.fehler || "fehlgeschlagen"));
    h += '<p class="klein pf-dauer">Dauer: ' + esc((Math.round(num(d.dauerMs) / 100) / 10).toLocaleString("de-AT")) + " s · es wurde keine Mail gesendet</p>";
    var x = $("pf-ergebnis"); x.innerHTML = h; x.hidden = false;
  }
  function pfTesten() {
    if (PF.testLaeuft) return;
    PF.testLaeuft = true; postfachZeigen();
    $("pf-test").textContent = "Teste … (bis zu 15 s)";
    var x = $("pf-ergebnis"); x.hidden = true; x.innerHTML = "";
    api("postfach/test", {}).then(function (r) {
      PF.testLaeuft = false; $("pf-test").textContent = "Verbindung testen"; postfachZeigen();
      if (r.ok && r.daten.imap) pfErgebnis(r.daten);
      else if (r.status !== 401) { x.innerHTML = pfZeile(false, "Test nicht möglich", fehlerText(r)); x.hidden = false; }
    });
  }

  // ---------- Discord (tägliche Zusammenfassung; die Webhook-Adresse kommt nie vom Server zurück) ----------
  var DC = { e: null, laeuft: false };
  function ladeDiscord() {
    return api("discord").then(function (r) {
      var f = $("dc-laden-fehler");
      if (r.ok) { DC.e = r.daten; f.hidden = true; } else if (r.status !== 401) { f.textContent = fehlerText(r); f.hidden = false; }
      discordZeigen();
    });
  }
  // Markdown-Light wie in Discord: erst escapen, dann **fett** und Zeilenumbrüche
  function dcText(s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>"); }
  function discordZeigen() {
    var e = DC.e, st = $("dc-wh-status"), knopf = $("dc-wh-auf");
    knopf.hidden = !e;
    if (!e) { st.textContent = "Wird geladen …"; st.className = "pf-pw"; kanaeleKopf(); return; }
    $("dc-kanal").textContent = e.kanal;
    $("dc-uhr-text").textContent = e.uhrzeit;
    var an = $("dc-an"); an.checked = !!e.an; an.disabled = DC.laeuft;
    var uhr = $("dc-uhr"); if (document.activeElement !== uhr) uhr.value = e.uhrzeit; uhr.disabled = DC.laeuft; $("dc-uhr-ok").disabled = DC.laeuft;
    st.textContent = e.webhookGesetzt ? "Webhook ist hinterlegt ✓" : "Kein Webhook hinterlegt – eingeben";
    st.className = "pf-pw " + (e.webhookGesetzt ? "ja" : "nein");
    knopf.textContent = e.webhookGesetzt ? "ändern" : "eingeben";
    kanaeleZeigen();
  }
  // Wochenpost (Wochen-Rangliste): Der Text wird wie in Discord gezeigt: Rückstriche vor Satzzeichen verschwinden.
  function dcWochenText(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\\&(lt|gt);/g, "&$1;").replace(/\\([\\*_~`|#\[\]():!-])/g, "$1").replace(/​/g, "").replace(/\n/g, "<br>");
  }
  function dcWochenpost() {
    if (DC.laeuft) return;
    if (!window.confirm("Die Wochen-Rangliste jetzt in Discord posten? Das geht sofort nach außen.")) return;
    DC.laeuft = true; discordZeigen();
    api("discord/wochenpost", {}).then(function (r) {
      DC.laeuft = false;
      if (r.ok) { DC.e = r.daten; hinweis("Wochenpost gesendet"); discordZeigen(); }
      else { if (r.status !== 401) hinweis(fehlerText(r), true); discordZeigen(); ladeDiscord(); }
    });
  }
  function dcSpeichern(body, ok) {
    DC.laeuft = true; discordZeigen();
    return api("discord/einstellungen", body).then(function (r) {
      DC.laeuft = false;
      if (r.ok) { DC.e = r.daten; if (ok) hinweis(ok); } else if (r.status !== 401) hinweis(fehlerText(r), true);
      discordZeigen();
    });
  }
  function dcWhFeld(offen) {
    $("dc-wh-form").hidden = !offen; $("dc-wh-feld").value = "";
    $("dc-wh-auf").setAttribute("aria-expanded", offen ? "true" : "false");
    if (offen) $("dc-wh-feld").focus();
  }
  function dcWhSenden(ev) {
    ev.preventDefault();
    var feld = $("dc-wh-feld"), url = feld.value.trim();
    if (!url && !window.confirm("Den Discord-Webhook wirklich entfernen? Danach wird nichts mehr gepostet.")) return;
    feld.value = "";   // sofort leeren – die Adresse bleibt nicht in der Seite stehen
    $("dc-wh-ok").disabled = true;
    api("discord/webhook", { url: url }).then(function (r) {
      url = ""; $("dc-wh-ok").disabled = false;
      if (r.ok) { DC.e = Object.assign({}, DC.e, { webhookGesetzt: !!r.daten.webhookGesetzt }); dcWhFeld(false); discordZeigen(); hinweis(r.daten.webhookGesetzt ? "Webhook gespeichert" : "Webhook entfernt"); }
      else if (r.status !== 401) hinweis(fehlerText(r), true);
    });
  }
  function dcSenden(was) {
    if (DC.laeuft) return;
    if (was === "jetzt" && !window.confirm("Die Zusammenfassung jetzt in Discord posten? Das geht sofort nach außen.")) return;
    DC.laeuft = true; discordZeigen();
    api("discord/" + was, {}).then(function (r) {
      DC.laeuft = false;
      if (r.ok) {
        if (was === "jetzt") { DC.e = r.daten; hinweis(r.daten.gepostet ? "Gepostet" : "Nichts Neues zu posten"); } else hinweis("Testnachricht gesendet");
        discordZeigen();
      } else { if (r.status !== 401) hinweis(fehlerText(r), true); discordZeigen(); if (was === "jetzt") ladeDiscord(); }
    });
  }

  // ---------- Rangliste (Wochenplan, Auffällige, Entscheidungen) ----------
  var RL = { d: null, fehler: "" };
  function ladeRangliste() {
    return api("rangliste").then(function (r) {
      if (r.ok) { RL.d = r.daten; RL.fehler = ""; } else if (r.status !== 401) { RL.fehler = r.status === 404 ? "Die Wochen-Rangliste ist auf diesem Server nicht aktiv." : fehlerText(r); }
      ranglisteZeigen();
    });
  }
  var RL_ZUSTAND = { beendet: "beendet", laeuft: "läuft", geplant: "geplant" };
  function rlRest(ms) {
    var m = Math.max(0, Math.floor(ms / MIN)), t = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
    return t > 0 ? t + " T " + h + " h" : h + " h " + (m % 60) + " min";
  }
  function rlKarte(k) { return k ? String(k).replace(/_/g, " ") : ""; }
  function rlAktionText(a) { return { freigegeben: "freigegeben", gesperrt: "gesperrt", zurueckgesetzt: "zurückgesetzt" }[a] || String(a); }
  function ranglisteZeigen() {
    var d = RL.d, f = $("rl-fehler");
    f.textContent = RL.fehler; f.hidden = !RL.fehler;
    var nav = $("nav-rangliste"), offen = d ? d.auffaellige.filter(function (x) { return !x.entscheidung; }).length : 0;
    nav.textContent = offen; nav.hidden = !offen;
    if (!d) return;
    $("rl-woche").textContent = "aktuell KW " + (/-W(\d+)$/.exec(d.aktuelleWoche) || [0, "?"])[1].replace(/^0/, "");
    var h = "";
    d.wochen.forEach(function (w) {
      var chip = "", detail = [];
      if (w.zustand === "beendet") chip = '<span class="rl-status ok">beendet</span>';
      else if (w.zustand === "laeuft") chip = '<span class="rl-status laeuft">läuft · noch ' + esc(rlRest(w.restMs)) + "</span>";
      else chip = '<span class="rl-status">geplant</span>';
      if (w.bot) chip += '<span class="rl-status bot' + (w.bot.sieg < w.bot.gesamt ? " warn" : "") + '">Bot: ' + w.bot.sieg + "/" + w.bot.gesamt + " lösbar</span>";
      detail.push((w.art === "ruhm_in_zeit" ? "⭐ " : "⏱ ") + esc(w.wertung));
      if (w.karte) detail.push(esc(rlKarte(w.karte)));
      if (w.zustand !== "geplant") {
        detail.push(w.teilnehmer + " Teilnehmer" + (w.markiert ? " (" + w.markiert.n + (w.markiert.kennzeichen ? " " + esc(w.markiert.kennzeichen) : "") + ")" : ""));
        detail.push(w.versuche + (w.versuche === 1 ? " Versuch" : " Versuche"));
        if (w.auffaellig) detail.push('<span class="rl-warn">' + w.auffaellig + " auffällig</span>");
      }
      var top = w.zustand !== "geplant" && w.top.length ? '<small class="rl-top">' + w.top.map(function (x) { return ["🥇", "🥈", "🥉"][x.platz - 1] + " " + esc(x.name) + (x.kennzeichen ? " " + esc(x.kennzeichen) : "") + " " + esc(x.text); }).join(" · ") + "</small>" : "";
      if (w.zustand !== "geplant" && !w.top.length) top = '<small class="rl-top">noch kein gültiges Ergebnis</small>';
      h += '<li><span class="rl-kw' + (w.zustand === "laeuft" ? " jetzt" : "") + '">KW ' + w.kw + "</span><span class=\"rl-mitte\"><b>" + esc(w.titel) + "</b><small>" + detail.join(" · ") + "</small>" + top + '</span><span class="rl-chips">' + chip + "</span></li>";
    });
    $("rl-plan").innerHTML = h || '<li class="klein">Kein Plan vorhanden.</li>';
    var a = "", woche = null;
    d.auffaellige.forEach(function (x) {
      if (x.woche !== woche) { woche = x.woche; a += '<h3 class="rl-woche">KW ' + x.kw + " · " + esc(x.titel) + "</h3>"; }
      var e = x.entscheidung, knoepfe = "", stand = "";
      var daten = ' data-woche="' + esc(x.woche) + '" data-name="' + esc(x.name) + '" data-anzeige="' + esc(x.anzeige) + '" data-kw="' + x.kw + '"';
      if (!e) knoepfe = '<button class="knopf" data-a="rl-freigeben"' + daten + ">Freigeben</button><button class=\"knopf gefahr\" data-a=\"rl-sperren\"" + daten + ">Sperren</button>";
      else {
        knoepfe = '<button class="knopf" data-a="rl-zurueck"' + daten + ">Rückgängig</button>";
        stand = '<small class="rl-stand ' + (e.aktion === "gesperrt" ? "gesperrt" : "frei") + '">' + (e.aktion === "gesperrt" ? "🚫 gesperrt: Konto steht in dieser Woche nicht in der Rangliste" : "✓ freigegeben: zählt normal in der Tabelle") +
          " · " + esc(e.von || "?") + ", " + esc(datum(e.zeit)) + (e.grund ? " · „" + esc(e.grund) + "“" : "") + "</small>";
      }
      a += '<div class="rl-zeile' + (e ? " erledigt" : "") + '"><div class="rl-info"><b>' + esc(x.anzeige) + "</b>" + (x.wertText ? " · " + esc(x.wertText) : "") +
        (x.grund ? '<small class="rl-grund">' + esc(x.grund) + "</small>" : "") + stand +
        "<small>" + (x.zeit ? esc(datum(x.zeit)) + " · " : "") + x.anzahl + (x.anzahl === 1 ? " auffälliger Eintrag" : " auffällige Einträge") + " · " + x.versuche + (x.versuche === 1 ? " Versuch" : " Versuche") + " insgesamt</small></div><div class=\"rl-knoepfe\">" + knoepfe + "</div></div>";
    });
    $("rl-auff").innerHTML = a || '<p class="klein">Keine auffälligen Ergebnisse. Alles, was die Plausibilitätsprüfung nicht besteht, erscheint hier.</p>';
  }
  function rlDialog(aktion, d) {
    var sperr = aktion === "sperren", f = $("form-rl");
    f.elements.woche.value = d.woche; f.elements.name.value = d.name; f.elements.aktion.value = aktion;
    $("rl-dlg-titel").textContent = sperr ? "🚫 Konto sperren" : "✓ Freigeben";
    $("rl-dlg-wer").textContent = d.anzeige + " · KW " + d.kw;
    $("rl-dlg-ok").textContent = sperr ? "Sperren" : "Freigeben";
    $("rl-dlg-text").textContent = sperr ? "Das Konto ist für diese Woche aus der Rangliste, alle seine Einträge sind verborgen. Du kannst es rückgängig machen." : "Die bis jetzt eingereichten auffälligen Ergebnisse dieses Kontos zählen dann normal in der Tabelle. Später eingereichte prüft die Plausibilitätsprüfung wieder.";
    dialogAuf("dlg-rl");
  }
  function rlSenden(ev) {
    ev.preventDefault();
    var f = $("form-rl"), b = { woche: f.elements.woche.value, name: f.elements.name.value, aktion: f.elements.aktion.value, grund: f.elements.grund.value.trim() };
    $("rl-dlg-ok").disabled = true;
    api("rangliste/entscheidung", b).then(function (r) {
      $("rl-dlg-ok").disabled = false;
      if (r.ok) { RL.d = r.daten; RL.fehler = ""; dialogZu(); ranglisteZeigen(); hinweis(b.aktion === "sperren" ? "Konto gesperrt" : b.aktion === "freigeben" ? "Freigegeben" : "Zurückgesetzt"); }
      else if (r.status !== 401) hinweis(fehlerText(r), true);
    });
  }
  function rlZurueck(d) {
    if (!window.confirm("Die Entscheidung für " + d.anzeige + " (KW " + d.kw + ") rückgängig machen?")) return;
    api("rangliste/entscheidung", { woche: d.woche, name: d.name, aktion: "zuruecksetzen" }).then(function (r) {
      if (r.ok) { RL.d = r.daten; ranglisteZeigen(); hinweis("Zurückgesetzt"); } else if (r.status !== 401) hinweis(fehlerText(r), true);
    });
  }

  // ---------- Links (🔗 alle wichtigen Adressen an einem Ort; Passwörter werden bewusst NICHT gespeichert) ----------
  // Alles wird mit createElement/textContent gebaut – Nutzertexte kommen nie als HTML in die Seite.
  var LK = { d: null, bearbeiten: false, laeuft: false, bearb: null, geladen: false };
  var LK_SYMBOLE = ["🔗", "✉️", "💬", "📸", "🎬", "🐙", "🖥️", "🧾", "🌐", "🎮", "📣", "🔑", "📊", "☁️", "🛒", "📞"];
  var LK_SUCHE_AB = 9;
  function lkSicher(u) { return typeof u === "string" && /^(https?:\/\/|mailto:)/i.test(u); }   // zweite Absicherung im Browser, der Server prüft streng
  function lkDomain(u) {
    if (/^mailto:/i.test(u)) { try { return decodeURIComponent(u.slice(7)).split("?")[0]; } catch (e) { return u.slice(7); } }
    var m = /^https?:\/\/([^/?#:]+)/i.exec(u);
    return m ? m[1].replace(/^www\./i, "") : u;
  }
  function lkSymbolFuer(u) {
    var x = String(u || "").toLowerCase();
    if (/^mailto:/.test(x) || /webmail|mail\./.test(x)) return "✉️";
    if (/discord/.test(x)) return "💬";
    if (/instagram/.test(x)) return "📸";
    if (/youtube|youtu\.be/.test(x)) return "🎬";
    if (/github/.test(x)) return "🐙";
    if (/servercontrolpanel/.test(x)) return "🖥️";
    if (/netcup|controlpanel/.test(x)) return "🧾";
    if (/spiel\./.test(x)) return "🎮";
    if (/skaldenfeld/.test(x)) return "🌐";
    return "🔗";
  }
  function lkEl(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function lkKnopf(text, a, klasse, extra) {
    var b = lkEl("button", "knopf" + (klasse ? " " + klasse : ""), text); b.type = "button"; b.dataset.a = a;
    if (extra) for (var k in extra) b.dataset[k] = extra[k];
    return b;
  }
  function ladeLinks() {
    return api("links").then(function (r) {
      var f = $("lk-fehler");
      if (r.ok) { LK.d = r.daten; LK.geladen = true; f.hidden = true; } else if (r.status !== 401) { f.textContent = fehlerText(r); f.hidden = false; }
      linksZeigen();
    });
  }
  function linksZeigen() {
    var d = LK.d, wurzel = $("lk-gruppen");
    while (wurzel.firstChild) wurzel.removeChild(wurzel.firstChild);
    // Passwort-Manager
    var pm = $("lk-pm"); while (pm.firstChild) pm.removeChild(pm.firstChild);
    if (!d) { wurzel.appendChild(lkEl("p", "klein", "Wird geladen …")); return; }
    if (d.passwortManager && lkSicher(d.passwortManager)) {
      var a = lkEl("a", "knopf haupt lk-pm-knopf", "🔑 Passwort-Manager öffnen"); a.href = d.passwortManager; a.target = "_blank"; a.rel = "noopener noreferrer";
      pm.appendChild(a); pm.appendChild(lkKnopf("✎ Adresse ändern", "lk-pm-auf", "lk-pm-aendern"));
    } else {
      pm.appendChild(lkEl("span", "lk-pm-hinweis", "Passwörter füllt dein Browser beim Öffnen aus."));
      pm.appendChild(lkKnopf("Adresse eintragen", "lk-pm-auf", "lk-pm-aendern lk-pm-leise"));
    }
    $("lk-zahl").textContent = d.eintraege.length + (d.eintraege.length === 1 ? " Link" : " Links");
    $("lk-bearbeiten").setAttribute("aria-pressed", LK.bearbeiten ? "true" : "false");
    $("lk-bearbeiten").classList.toggle("an", LK.bearbeiten);
    $("lk-bearbeiten").textContent = LK.bearbeiten ? "✓ Fertig" : "✎ Bearbeiten & ordnen";
    var suche = $("lk-suche"), zeigeSuche = d.eintraege.length >= LK_SUCHE_AB;
    suche.hidden = !zeigeSuche; var q = zeigeSuche ? suche.value.trim().toLowerCase() : "";
    var gruppen = []; d.eintraege.forEach(function (e) { if (gruppen.indexOf(e.gruppe) < 0) gruppen.push(e.gruppe); });
    gruppen = (d.gruppen || []).filter(function (g) { return gruppen.indexOf(g) >= 0; }).concat(gruppen.filter(function (g) { return (d.gruppen || []).indexOf(g) < 0; }));
    var gezeigt = 0;
    gruppen.forEach(function (g) {
      var liste = d.eintraege.filter(function (e) {
        if (e.gruppe !== g) return false;
        return !q || (e.name + " " + e.url + " " + (e.benutzer || "") + " " + (e.notiz || "") + " " + g).toLowerCase().indexOf(q) >= 0;
      });
      if (!liste.length) return;
      var sek = lkEl("section", "lk-gruppe"); sek.appendChild(lkEl("h2", "lk-gruppen-titel", g));
      var raster = lkEl("div", "lk-raster");
      liste.forEach(function (e) {
        var alle = d.eintraege.filter(function (x) { return x.gruppe === g; }), pos = alle.indexOf(e);
        raster.appendChild(lkKachel(e, pos, alle.length)); gezeigt++;
      });
      sek.appendChild(raster); wurzel.appendChild(sek);
    });
    if (!gezeigt) wurzel.appendChild(lkEl("p", "klein", q ? "Nichts gefunden." : "Noch keine Links – mit „＋ Link hinzufügen“ geht es los."));
  }
  function lkKachel(e, pos, n) {
    var k = lkEl("div", "lk-kachel" + (LK.bearbeiten ? " bearb" : ""));
    var kopf = LK.bearbeiten || !lkSicher(e.url) ? lkEl("div", "lk-haupt") : lkEl("a", "lk-haupt");
    if (kopf.tagName === "A") { kopf.href = e.url; kopf.target = "_blank"; kopf.rel = "noopener noreferrer"; }
    kopf.appendChild(lkEl("span", "lk-sym", e.symbol || lkSymbolFuer(e.url)));
    var t = lkEl("span", "lk-text"); t.appendChild(lkEl("b", null, e.name)); t.appendChild(lkEl("small", null, lkDomain(e.url))); kopf.appendChild(t);
    k.appendChild(kopf);
    if (e.benutzer) {
      var z = lkEl("div", "lk-benutzer"); z.appendChild(lkEl("span", "lk-b-text", e.benutzer));
      z.appendChild(lkKnopf("Kopieren", "lk-kopieren", "lk-kopieren", { wert: e.benutzer })); k.appendChild(z);
    }
    if (e.notiz) k.appendChild(lkEl("p", "lk-notiz", e.notiz));
    if (LK.bearbeiten) {
      var w = lkEl("div", "lk-werk");
      var hoch = lkKnopf("▲", "lk-hoch", null, { id: e.id }); hoch.setAttribute("aria-label", "Nach oben"); hoch.disabled = pos === 0 || LK.laeuft;
      var runter = lkKnopf("▼", "lk-runter", null, { id: e.id }); runter.setAttribute("aria-label", "Nach unten"); runter.disabled = pos === n - 1 || LK.laeuft;
      w.appendChild(hoch); w.appendChild(runter); w.appendChild(lkKnopf("✎ Bearbeiten", "lk-bearb", null, { id: e.id })); k.appendChild(w);
    }
    return k;
  }
  // Speichern: immer die ganze Sammlung mit der Version, die wir geladen haben. Konflikt (409) → aktueller Stand wird geladen und gemeldet.
  function lkSpeichern(neu, okText, nachher) {
    if (LK.laeuft) return Promise.resolve(false);
    LK.laeuft = true;
    var body = { version: LK.d.version, passwortManager: neu.passwortManager != null ? neu.passwortManager : LK.d.passwortManager, eintraege: neu.eintraege || LK.d.eintraege };
    return api("links", body).then(function (r) {
      LK.laeuft = false;
      if (r.ok) { LK.d = r.daten; if (okText) hinweis(okText); linksZeigen(); if (nachher) nachher(true, r); return true; }
      if (r.status === 409 && r.daten && r.daten.aktuell) { LK.d = r.daten.aktuell; dialogZu(); linksZeigen(); hinweis("Geändert auf einem anderen Gerät – aktueller Stand geladen, bitte noch einmal versuchen.", true); if (nachher) nachher(false, r); return false; }
      linksZeigen();
      if (r.status !== 401) { if (nachher) nachher(false, r); else hinweis(fehlerText(r), true); }
      return false;
    });
  }
  function lkBearbeitenUmschalten() { LK.bearbeiten = !LK.bearbeiten; linksZeigen(); }
  function lkVerschieben(id, richtung) {
    var l = LK.d.eintraege.slice(), i = -1;
    l.forEach(function (e, k) { if (e.id === id) i = k; });
    if (i < 0) return;
    var g = l[i].gruppe, j = i + richtung;
    while (j >= 0 && j < l.length && l[j].gruppe !== g) j += richtung;
    if (j < 0 || j >= l.length) return;
    var t = l[i]; l[i] = l[j]; l[j] = t;
    lkSpeichern({ eintraege: l }, null);
  }
  function lkDialog(e) {
    var f = $("form-link"), neu = !e;
    $("lk-dlg-titel").textContent = neu ? "＋ Link hinzufügen" : "✎ Link bearbeiten";
    $("lk-dlg-felder").hidden = false; $("lk-dlg-frage").hidden = true;
    f.elements.id.value = neu ? "" : e.id;
    f.elements.name.value = neu ? "" : e.name; f.elements.url.value = neu ? "" : e.url;
    f.elements.gruppe.value = neu ? (LK.d.eintraege.length ? LK.d.eintraege[LK.d.eintraege.length - 1].gruppe : "Technik") : e.gruppe;
    f.elements.symbol.value = neu ? "" : (e.symbol || ""); f.elements.benutzer.value = neu ? "" : (e.benutzer || ""); f.elements.notiz.value = neu ? "" : (e.notiz || "");
    f.elements.symbol.dataset.hand = neu ? "" : "1";
    $("lk-loeschen-knopf").hidden = neu; fehlerZeile("lk-dlg-fehler", "");
    var dl = $("lk-gruppenliste"); while (dl.firstChild) dl.removeChild(dl.firstChild);
    var gs = []; LK.d.eintraege.forEach(function (x) { if (gs.indexOf(x.gruppe) < 0) gs.push(x.gruppe); });
    ["Post & Kontakt", "Soziales", "Technik", "Spiel"].forEach(function (g) { if (gs.indexOf(g) < 0) gs.push(g); });
    gs.forEach(function (g) { var o = document.createElement("option"); o.value = g; dl.appendChild(o); });
    var sy = $("lk-symbole"); while (sy.firstChild) sy.removeChild(sy.firstChild);
    LK_SYMBOLE.forEach(function (s) { var b = lkEl("button", "lk-sym-wahl", s); b.type = "button"; b.dataset.a = "lk-symbol"; b.dataset.s = s; b.setAttribute("aria-label", "Symbol " + s); sy.appendChild(b); });
    LK.bearb = e ? e.id : null;
    dialogAuf("dlg-link");
  }
  function lkDialogSenden(ev) {
    ev.preventDefault();
    var f = $("form-link"), url = f.elements.url.value.trim();
    var e = { id: f.elements.id.value || undefined, gruppe: f.elements.gruppe.value.trim(), name: f.elements.name.value.trim(), url: url,
      symbol: f.elements.symbol.value.trim() || lkSymbolFuer(url), benutzer: f.elements.benutzer.value.trim(), notiz: f.elements.notiz.value.trim() };
    if (!lkSicher(url)) { fehlerZeile("lk-dlg-fehler", "Die Adresse muss mit https://, http:// oder mailto: beginnen."); return; }
    var l = LK.d.eintraege.slice();
    if (e.id) { l = l.map(function (x) { return x.id === e.id ? e : x; }); }
    else {   // neu: hinter den letzten Eintrag derselben Gruppe
      var ende = -1; l.forEach(function (x, i) { if (x.gruppe === e.gruppe) ende = i; });
      if (ende < 0) l.push(e); else l.splice(ende + 1, 0, e);
    }
    $("lk-dlg-ok").disabled = true;
    lkSpeichern({ eintraege: l }, e.id ? "Gespeichert" : "Link hinzugefügt", function (ok, r) {
      $("lk-dlg-ok").disabled = false;
      if (ok) dialogZu(); else if (r && r.status !== 409 && r.status !== 401) fehlerZeile("lk-dlg-fehler", fehlerText(r));
    });
  }
  function lkLoeschenFrage() {
    var e = LK.d.eintraege.filter(function (x) { return x.id === LK.bearb; })[0]; if (!e) return;
    $("lk-frage-name").textContent = e.name; $("lk-dlg-felder").hidden = true; $("lk-dlg-frage").hidden = false; $("lk-dlg-titel").textContent = "🗑️ Link löschen";
  }
  function lkLoeschenJa() {
    var l = LK.d.eintraege.filter(function (x) { return x.id !== LK.bearb; });
    $("lk-loeschen-ja").disabled = true;
    lkSpeichern({ eintraege: l }, "Gelöscht", function (ok) { $("lk-loeschen-ja").disabled = false; if (ok) dialogZu(); else if (!$("dlg-link").hidden) lkLoeschenNein(); });
  }
  function lkLoeschenNein() { $("lk-dlg-frage").hidden = true; $("lk-dlg-felder").hidden = false; $("lk-dlg-titel").textContent = "✎ Link bearbeiten"; }
  function lkPmAuf() {
    var f = $("form-lk-pm"); f.elements.url.value = LK.d && LK.d.passwortManager || ""; fehlerZeile("lk-pm-fehler", ""); dialogAuf("dlg-lk-pm");
  }
  function lkPmSenden(ev) {
    ev.preventDefault();
    var url = $("form-lk-pm").elements.url.value.trim();
    if (url && !/^https:\/\//i.test(url)) { fehlerZeile("lk-pm-fehler", "Bitte eine https://-Adresse eintragen (chrome:// oder edge:// lassen sich aus einer Webseite nicht öffnen)."); return; }
    $("lk-pm-ok").disabled = true;
    lkSpeichern({ passwortManager: url }, url ? "Adresse gespeichert" : "Adresse entfernt", function (ok, r) {
      $("lk-pm-ok").disabled = false;
      if (ok) dialogZu(); else if (r && r.status !== 409 && r.status !== 401) fehlerZeile("lk-pm-fehler", fehlerText(r));
    });
  }

  // ---------- Navigation ----------
  function zeige() {
    var ziel = (location.hash || "#dashboard").slice(1);
    var springe = null;
    if (ziel === "social") { ziel = "postfach"; springe = "ka-naechst"; }   // #social = Postfach/Kanäle-Ansicht, gleich beim Social-Bereich
    if (["dashboard", "statistik", "spieler", "rechnungen", "meldungen", "postfach", "testlaeufe", "rangliste", "lokale-ki", "links"].indexOf(ziel) < 0) ziel = "dashboard";
    var geladen = null;
    if (ziel === "postfach" && D.ich) geladen = Promise.all([ladePostfach(), ladeDiscord(), ladeSocial(), ladeStatus()]);
    if (ziel === "rangliste" && D.ich) ladeRangliste();
    if (ziel === "links" && D.ich) { LK.bearbeiten = false; ladeLinks(); }
    detailZu();
    document.querySelectorAll("main > section").forEach(function (s) { s.hidden = s.id !== "ansicht-" + ziel; });
    document.querySelectorAll(".nav a").forEach(function (n) { n.classList.toggle("an", n.getAttribute("href") === "#" + ziel); });
    if (springe) {   // erst springen, wenn Postfach/Discord/Social geladen sind (sonst verschiebt sich das Ziel); nach dem Nachladen der Discord-Karte noch einmal
      var hin = function () { if (location.hash === "#social") { var s = $(springe); if (s && s.scrollIntoView) s.scrollIntoView(); } };
      setTimeout(hin, 30); if (geladen) geladen.then(function () { hin(); setTimeout(hin, 700); });
    }
    if (window.lokaleKiAn) window.lokaleKiAn(ziel === "lokale-ki" && !!D.ich);   // Seite „Lokale KI“ (admin/lokale-ki.js)
    if (window.statistikAn) window.statistikAn(ziel === "statistik");   // Seite „Statistik-Website“ (admin/statistik.js) lädt/aktualisiert sich selbst
  }
  window.addEventListener("hashchange", zeige);

  // ---------- Ereignisse (alles per data-a, nichts inline) ----------
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t.closest("[data-tl]")) tippWeg();
    var el = t.closest && t.closest("[data-a]"); if (!el) return;
    var d = el.dataset, a = d.a;
    if (el.tagName === "A" && a !== "rechnung-suche" && a !== "spieler-von-rechnung" && a !== "neu-filter") e.preventDefault();
    switch (a) {
      case "aufgaben-auf": AU.offen = !AU.offen; try { window.localStorage.setItem(AU_SCHLUESSEL, AU.offen ? "1" : "0"); } catch (err) { /* egal */ } aufgabenZeigen(); break;
      case "aufgaben-verlauf": AU.verlauf = !AU.verlauf; aufgabenZeigen(); break;
      case "spieler-detail": spielerDetail(d.name); break;
      case "rechnung-detail": rechnungDetail(d.nr); break;
      case "meldung-detail": meldungDetail(d.id); break;
      case "lauf-detail": if (!t.closest("a")) laufDetail(d.code); break;   // der Link „Zuschauen“ in der Zeile öffnet nur den Link
      case "kopieren-lauflink": kopieren(d.link, "Link kopiert"); break;
      case "detail-zu": detailZu(); break;
      case "dlg-auf": dialogAuf(d.dlg); break;
      case "dlg-zu": dialogZu(); break;
      case "vorschlag": el.previousElementSibling.value = vorschlag(); break;
      case "pw-auf": pwAuf(d.name); break;
      case "geraete-abmelden": aktion("spieler/abmelden", { name: d.name }, d.name + " auf allen Geräten abgemeldet").then(function (r) { if (r) nachAktion(d.name); }); break;
      case "sperren": sperren(d.name); break;
      case "neue-sperren": neueSperren(); break;
      case "neu-filter": spielerFilter = "neu"; reiterAn("spieler-filter", "neu"); spielerZeigen(); break;   // der Link springt per Hash nach #spieler
      case "testkonto": testkonto(d.name); break;
      case "alpha": alphaTester(d.name); break;
      case "schenken-auf": schenkenAuf(d.name); break;
      case "geschenk-ende": geschenkBeenden(d.name); break;
      case "plus-monate": plusMonate(+d.n); break;
      case "extern-erzeugen": externErzeugen(); break;
      case "extern-aus": externAus(); break;
      case "kopieren-extern": kopieren(d.wert || "", d.ok || "Kopiert"); break;
      case "so-link-kopieren": if (SO.link) kopieren(spielBasis() + "/social/?k=" + SO.link, "Link für Muse kopiert"); break;
      case "so-schluessel-neu": soLinkNeu(); break;
      case "so-schluessel-aus": soLinkAus(); break;
      case "ss-neu": ssNeu(); break;
      case "ss-aus": ssAus(); break;
      case "ss-kopieren": if (SS.key) kopieren(SS.key, "Schlüssel kopiert"); break;
      case "so-haken": soHaken(el); break;
      case "so-clip": soClip(d.id, d.name); break;
      case "so-video-zu": soVideoZu(); break;
      case "so-dc-posten": soDcPosten(d.id); break;
      case "so-dc-nein": soDcNein(d.id); break;
      case "so-dc-kopieren": { var dp = soPaketVon(d.id); if (dp && dp.discord) kopieren(dp.discord[d.feld] || "", d.feld === "text" ? "Nachricht kopiert (Deutsch + English)" : "Kopiert (" + (d.feld === "en" ? "English" : "Deutsch") + ")"); break; }
      case "so-yt-kopieren": { var yp = SO.d && SO.d.pakete.filter(function (x) { return x.id === d.id; })[0]; if (yp) kopieren(soYtWert(yp, d.feld, d.sp), d.feld === "tags" ? "Schlagwörter kopiert" : "Kopiert (" + (d.sp === "en" ? "English" : "Deutsch") + ")"); break; }
      case "so-text-kopieren": { var sp = SO.d && SO.d.pakete.filter(function (x) { return x.id === d.id; })[0]; if (sp) kopieren(sp.texte[d.sp] || "", d.sp === "en" ? "Text kopiert (English)" : "Text kopiert (Deutsch)"); break; }
      case "ka-filter": KA.filter = d.f; reiterAn("ka-filter", d.f); KA.mehr = false; kanaeleZeigen(); break;
      case "ka-mehr": KA.mehr = !KA.mehr; kanaeleZeigen(); break;
      case "status": statusSetzen(d.id, d.st); break;
      case "kommentar": kommentarSenden(d.id); break;
      case "pf-pw-auf": pfPwFeld($("pf-pw-form").hidden); break;
      case "pf-pw-zu": pfPwFeld(false); break;
      case "pf-pw-weg": pfPwEntfernen(); break;
      case "pf-test": pfTesten(); break;
      case "dc-an": dcSpeichern({ an: $("dc-an").checked }, $("dc-an").checked ? "Tägliche Zusammenfassung ist an" : "Tägliche Zusammenfassung ist aus"); break;
      case "dc-uhr-ok": dcSpeichern({ uhrzeit: $("dc-uhr").value }, "Uhrzeit gespeichert"); break;
      case "dc-wh-auf": dcWhFeld($("dc-wh-form").hidden); break;
      case "dc-wh-zu": dcWhFeld(false); break;
      case "dc-test": dcSenden("test"); break;
      case "dc-jetzt": dcSenden("jetzt"); break;
      case "dc-woche-jetzt": dcWochenpost(); break;
      case "rl-freigeben": rlDialog("freigeben", d); break;
      case "rl-sperren": rlDialog("sperren", d); break;
      case "rl-zurueck": rlZurueck(d); break;
      case "lk-neu": if (LK.d) lkDialog(null); break;
      case "lk-bearbeiten": lkBearbeitenUmschalten(); break;
      case "lk-bearb": lkDialog(LK.d.eintraege.filter(function (x) { return x.id === d.id; })[0] || null); break;
      case "lk-hoch": lkVerschieben(d.id, -1); break;
      case "lk-runter": lkVerschieben(d.id, 1); break;
      case "lk-kopieren": kopieren(d.wert || "", "Kopiert"); break;
      case "lk-symbol": $("form-link").elements.symbol.value = d.s; $("form-link").elements.symbol.dataset.hand = "1"; break;
      case "lk-loeschen-frage": lkLoeschenFrage(); break;
      case "lk-loeschen-nein": lkLoeschenNein(); break;
      case "lk-loeschen-ja": lkLoeschenJa(); break;
      case "lk-pm-auf": if (LK.d) lkPmAuf(); break;
      case "csv": csvExport(); break;
      case "abmelden": abmelden(); break;
      case "kopieren-schluessel": kopieren($("ein-schluessel").dataset.roh || "", "Schlüssel kopiert"); break;
      case "kopieren-neupw": kopieren($("neupw-wert").value, "Passwort kopiert"); break;
      case "zurueck-anmelden": zeigeAnmeldung(); break;
      case "rechnung-suche": $("r-suche").value = d.name; rFilter = "alle"; reiterAn("r-filter", "alle"); rechnungenZeigen(); break;   // Link springt per Hash nach #rechnungen
      case "spieler-von-rechnung":
        if (location.hash !== "#spieler") { e.preventDefault(); location.hash = "#spieler"; setTimeout(function () { spielerDetail(d.name); }, 60); }
        else { e.preventDefault(); spielerDetail(d.name); }
        break;
    }
  });
  function tippEreignis(e) {
    var el = e.target.closest && e.target.closest("[data-tl]");
    if (el) tippZeigen(e, el.dataset.tl, el.dataset.tb); else if (e.type === "mousemove") tippWeg();
  }
  document.addEventListener("mousemove", tippEreignis);
  document.addEventListener("click", tippEreignis);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { detailZu(); dialogZu(); soVideoZu(); } });
  // Klick auf den dunklen Hintergrund eines Dialogs schliesst ihn nicht (versehentliche Eingabeverluste vermeiden)

  $("form-anmelden").addEventListener("submit", anmelden);
  $("form-einrichten").addEventListener("submit", einrichten);
  $("form-anlegen").addEventListener("submit", anlegen);
  $("form-passwort").addEventListener("submit", pwSetzen);
  $("form-schenken").addEventListener("submit", schenken);
  $("pf-pw-form").addEventListener("submit", pfPwSenden);
  $("dc-wh-form").addEventListener("submit", dcWhSenden);
  $("form-rl").addEventListener("submit", rlSenden);
  $("form-link").addEventListener("submit", lkDialogSenden);
  $("form-lk-pm").addEventListener("submit", lkPmSenden);
  $("lk-suche").addEventListener("input", linksZeigen);
  $("form-link").elements.symbol.addEventListener("input", function () { this.dataset.hand = "1"; });
  $("form-link").elements.url.addEventListener("input", function () { var s = $("form-link").elements.symbol; if (!s.dataset.hand) s.placeholder = lkSymbolFuer(this.value); });
  $("form-neupw").addEventListener("submit", function (e) { e.preventDefault(); });
  $("spieler-suche").addEventListener("input", spielerZeigen);
  $("r-suche").addEventListener("input", rechnungenZeigen);
  $("spieler-art").addEventListener("click", function (e) { var b = e.target.closest && e.target.closest("button"); if (b) { spielerArt = b.dataset.f; reiterAn("spieler-art", spielerArt); spielerZeigen(); } });
  document.querySelectorAll("#spieler-filter button").forEach(function (b) { b.addEventListener("click", function () { spielerFilter = b.dataset.f; reiterAn("spieler-filter", spielerFilter); spielerZeigen(); }); });
  document.querySelectorAll("#r-filter button").forEach(function (b) { b.addEventListener("click", function () { rFilter = b.dataset.f; reiterAn("r-filter", rFilter); rechnungenZeigen(); }); });
  document.querySelectorAll("#m-status button").forEach(function (b) { b.addEventListener("click", function () { mStatus = b.dataset.f; reiterAn("m-status", mStatus); meldungenZeigen(); }); });
  document.querySelectorAll("#m-quelle button").forEach(function (b) { b.addEventListener("click", function () { mQuelle = b.dataset.f; reiterAn("m-quelle", mQuelle); meldungenZeigen(); }); });
  document.querySelectorAll("#m-art button").forEach(function (b) { b.addEventListener("click", function () { mArt = b.dataset.f; reiterAn("m-art", mArt); meldungenZeigen(); }); });

  pruefeSitzung();
})();
