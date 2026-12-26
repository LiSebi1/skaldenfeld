/* Skaldenfeld Verwaltung – Seite „🖥️ Lokale KI“: Auslastung der KI-Rechner und was sie gerade schreiben.
   Arbeitet gegen GET /admin/api/lokale-ki (server/ki-status.js). admin.js ruft nur window.lokaleKiAn(true/false). Alle Texte werden escaped. */
(function () {
  "use strict";
  var NAME = { cluster: "Cluster KI 1 + 2", ki3: "KI 3", pc: "Dein PC" }, KURZ = { cluster: "Cluster", ki3: "KI 3" };
  var ERG = { uebernommen: ["übernommen", "gut"], nachgebessert: ["nachgebessert", "gold"], verworfen: ["verworfen", "schlecht"], abgebrochen: ["abgebrochen", "schlecht"] };
  var an = false, timer = null, uhr = null, laedt = false, R = null, versatz = 0, mit = true;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function komma(x) { return x.toLocaleString("de-AT", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function wert(x, f) { return typeof x === "number" ? f(x) : "?"; }
  function dauer(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " min"; }
  function jetzt() { return Date.now() + versatz; }
  function wann(ms) { var d = new Date(ms), h = new Date(jetzt()), u = d.toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" }); return d.toDateString() === h.toDateString() ? u : d.toLocaleDateString("de-AT", { day: "numeric", month: "numeric" }) + " " + u; }
  function setze(el, html) { if (el.kiAlt !== html) { el.innerHTML = html; el.kiAlt = html; } }   // nur bei Änderung neu malen

  // Belegt von gesamt; große Festplatten in TB
  function menge(b, g) { return g >= 1000 ? wert(typeof b === "number" ? b / 1000 : b, komma) + " von " + komma(g / 1000) + " TB" : wert(b, komma) + " von " + Math.round(g) + " GB"; }
  function karte(k) {
    if (k.fehler) return '<div class="ki-karte"><span>' + esc(k.name) + '</span><span class="schlecht">' + esc(k.fehler) + "</span></div>";
    var t = wert(k.temperatur, function (x) { return Math.round(x) + " °C"; });
    var p = typeof k.last === "number" ? Math.round(k.last) : 0;
    return '<div class="ki-karte' + (k.benutzt ? "" : " aus") + '"><span>' + esc(k.name) + "</span><span>" +
      (!k.benutzt ? "nicht benutzt · " + t : [wert(k.last, Math.round) + " %", typeof k.gesamt === "number" ? menge(k.belegt, k.gesamt) : "", typeof k.temperatur === "number" ? t : ""].filter(Boolean).join(" · ")) +
      '</span><div class="ki-balken' + (/^(Festplatte|Arbeitsspeicher)/.test(k.name) && p >= 90 ? " voll" : "") + '"><i style="width:' + (k.benutzt ? p : 0) + '%"></i></div></div>';
  }
  function rechner(r, alt) {
    var z = alt ? "aus" : r.zustand, wort = alt ? "keine Daten" : z === "aus" ? "antwortet nicht" : r.id === "pc" ? "an" : z;
    var a = (R.laufend || []).filter(function (x) { return x.rechner === r.id; })[0];
    return '<div class="kasten' + (r.id === "cluster" ? " breit" : "") + (alt ? " ki-grau" : "") + '"><div class="ki-kopf"><b>' + NAME[r.id] + '</b><span class="ki-stand"><i class="ki-punkt ' + (z === "frei" ? "" : z) + '"></i>' + wort + "</span></div>" +
      '<div class="dim">' + esc(r.modell) + "</div>" + (a && !alt ? '<div class="ki-zeile"><span>' + esc(a.titel) + "</span></div>" : "") +
      '<div class="ki-gruppen">' + r.gruppen.map(function (g) { return "<div><h3>" + esc(g.name) + "</h3>" + (g.karten.length ? g.karten.map(karte).join("") : '<p class="dim">keine Daten</p>') + "</div>"; }).join("") + "</div></div>";
  }
  function verlauf(a) {
    return a.verlauf.length ? a.verlauf.map(function (v) { return '<p class="' + esc(v.art) + '">' + esc(v.text) + "</p>"; }).join("") : '<p class="denkt">Liest den Auftrag …</p>';
  }
  // Kopf: vergangene Zeit und Schätzung, darunter ein Balken; darüber hinaus „dauert länger“
  function zeitZeigen(el, a) {
    var ms = jetzt() - a.start, s = a.details && a.details.schaetzung, rest = s ? s * 1000 - ms : 0;
    el.querySelector(".ki-zeit").textContent = (s ? dauer(ms).replace(" min", "") : dauer(ms)) + (s ? " von etwa " + Math.max(1, Math.round(s / 60)) + " min" : "");
    el.querySelector(".ki-rest").textContent = !s ? "" : rest > 0 ? "noch etwa " + (rest < 60000 ? "1 Minute" : Math.ceil(rest / 60000) + " Minuten") : "dauert länger als geschätzt";
    el.querySelector(".ki-rest").className = "ki-rest" + (s && rest <= 0 ? " gold" : "");
    el.querySelector(".ki-fort i").style.width = (s ? Math.min(100, ms / s / 10) : 0) + "%"; el.querySelector(".ki-fort").hidden = !s;
  }
  var PHASE = { liest: "liest den Auftrag", denkt: "denkt nach", schreibt: "schreibt" };
  // Belegter Kontext (Auftrag + bisherige Antwort): steht beim Rechner als „… · Kontext 5.582 von 98.304 Token (6 %)“
  function kontextVon(a) { var r = (R.rechner || []).filter(function (x) { return x.id === a.rechner; })[0], m = r && / · Kontext (\S+ von .+)$/.exec(r.modell); return m ? m[1] : ""; }
  function einzelheiten(a) {
    var d = a.details; if (!d) return "";
    var z = d.phase === "schreibt" && d.gerade ? "Schreibt gerade: <b>" + esc(d.gerade) + "</b>" : esc(PHASE[d.phase] ? PHASE[d.phase].charAt(0).toUpperCase() + PHASE[d.phase].slice(1) : "");
    return '<div class="ki-zeile"><span>' + z + "</span><span class=\"dim\">" + (d.zeichen ? Math.round(d.zeichen).toLocaleString("de-AT") + " Zeichen · " + Math.round(d.tempo || 0) + " je Sekunde" : "") + "</span></div>" +
      (kontextVon(a) ? '<div class="ki-zeile"><span class="dim">Kontext belegt</span><span class="dim">' + esc(kontextVon(a)) + "</span></div>" : "") +
      d.dateien.map(function (x, i) { var letzte = i === d.dateien.length - 1; return '<div class="ki-zeile ki-datei' + (letzte ? " an" : "") + '"><span>' + (letzte ? "✎ " : "✓ ") + esc(x.name) + "</span><span>" + x.zeilen + (x.zeilen === 1 ? " Zeile" : " Zeilen") + "</span></div>"; }).join("");
  }
  var offen = {}; try { offen = JSON.parse(localStorage.getItem("skaldenfeld-admin-ki") || "{}") || {}; } catch (e) { /* egal */ }
  function klappen(el, a) {   // „Code mitlesen“ und „Auftrag ansehen“
    [["code", a.details && a.details.code, "Noch kein Code."], ["auftrag", a.auftrag, "Kein Text vorhanden."]].forEach(function (x) {
      var k = el.querySelector('[data-ki="' + x[0] + '"]'), p = el.querySelector(".ki-" + x[0]);
      k.setAttribute("aria-expanded", String(!!offen[x[0]])); p.hidden = !offen[x[0]];
      if (!p.hidden) { var unten = p.scrollHeight - p.scrollTop - p.clientHeight < 40, t = x[1] || x[2]; if (p.textContent !== t) { p.textContent = t; if (x[0] === "code" && mit && (unten || p.scrollTop === 0)) p.scrollTop = p.scrollHeight; } }
    });
  }
  function laeufe() {
    var l = R.laufend || [], h = $("ki-laeufe"), ids = l.map(function (a) { return a.id; }).join("|");
    $("ki-nichts").hidden = l.length > 0; $("ki-roll").hidden = !l.length;
    $("ki-ueber").textContent = l.length > 1 ? "Arbeiten gerade: " + l.length + " Aufträge" : "Arbeitet gerade";
    if (h.dataset.ids !== ids) {
      h.dataset.ids = ids;
      h.innerHTML = l.map(function (a) { return '<div class="ki-lauf"><div class="ki-lk"><b>' + esc(a.titel) + '</b><div class="ki-zeile"><span class="dim">auf ' + NAME[a.rechner] + '</span><span class="ki-zeit"></span></div><div class="ki-fort"><i></i></div><div class="ki-rest"></div></div><div class="ki-chat" tabindex="0" aria-label="Verlauf: ' + esc(a.titel) + '"></div><div class="ki-einzel"></div><div class="ki-knoepfe"><button type="button" class="knopf" data-ki="code">Code mitlesen</button><button type="button" class="knopf" data-ki="auftrag">Auftrag ansehen</button></div><pre class="ki-code" tabindex="0" hidden></pre><pre class="ki-auftrag" tabindex="0" hidden></pre></div>'; }).join("");
    }
    l.forEach(function (a, i) { var c = h.children[i].querySelector(".ki-chat"); setze(c, verlauf(a)); if (mit) c.scrollTop = c.scrollHeight;
      setze(h.children[i].querySelector(".ki-einzel"), einzelheiten(a)); klappen(h.children[i], a); });
  }
  function auswahl() {
    var w = $("ki-wahl").value;
    if ((w === "cluster" || w === "ki3") && R.nach && R.nach[w]) {
      return R.nach[w];
    }
    return { heute: R.heute || {}, stunden: R.stunden || [] };
  }
  function kurve() {
    var st = auswahl().stunden || [], max = Math.max(60, Math.max.apply(null, st.concat([0]))), h0 = new Date(jetzt()).getHours();
    var std = function (i) { return (h0 - 23 + i + 48) % 24; };
    setze($("ki-kurve"), st.map(function (m, i) { var h = Math.max(2, m / max * 112); return '<rect tabindex="0" data-t="' + std(i) + " Uhr: " + Math.round(m) + ' Min" x="' + (i * 30 + 3) + '" y="' + (122 - h) + '" width="24" height="' + h + '" rx="3"><title>' + std(i) + " Uhr: " + Math.round(m) + " Min</title></rect>"; }).join("") +
      st.map(function (m, i) { return std(i) % 6 === 0 ? '<text x="' + (i * 30 + 3) + '" y="142">' + std(i) + " Uhr</text>" : ""; }).join(""));
  }
  function uhrTakt() {
    if (!R) return;
    var s = R.letzte ? Math.max(0, Math.round((jetzt() - R.letzte) / 1000)) : null, alt = s === null || s > 90;
    setze($("ki-gemeldet"), s === null ? "noch keine Meldung" : '<i class="ki-punkt ' + (alt ? "aus" : "") + '"></i>zuletzt gemeldet vor ' + (s < 120 ? s + " s" : Math.round(s / 60) + " min"));
    $("ki-warnung").hidden = !alt;
    if (alt) $("ki-warnung").textContent = s === null ? "Der PC hat noch nichts gemeldet." : "Keine Daten seit " + (s < 120 ? s + " Sekunden" : Math.round(s / 60) + " Minuten") + ". Ist der PC an?";
    (R.laufend || []).forEach(function (a, i) { var el = $("ki-laeufe").children[i]; if (el) zeitZeigen(el, a); });
  }
  function malen() {
    var alt = !R.letzte || jetzt() - R.letzte > 90000, h = auswahl().heute || {};
    setze($("ki-rechner"), (R.rechner || []).map(function (r) { return rechner(r, alt); }).join(""));
    laeufe();
    setze($("ki-liste"), (R.liste || []).length ? R.liste.map(function (a) { var e = ERG[a.ergebnis] || ["wird geprüft", "dim"]; return "<li><span>" + esc(a.titel) + "</span><span>" + KURZ[a.rechner] + "</span><span>" + dauer(a.fertig - a.start) + '</span><span class="ki-marke ' + e[1] + '">' + e[0] + '</span><span class="dim">' + wann(a.fertig) + "</span></li>"; }).join("") : '<li class="dim">Noch keine Aufträge.</li>');
    setze($("ki-zahlen"), [[h.anzahl, "Aufträge", ""], [(h.minuten || 0) + " Min", "gearbeitet", ""], [h.uebernommen, "übernommen", "gut"], [h.nachgebessert, "nachgebessert", "gold"], [h.verworfen, "verworfen", "schlecht"]].map(function (x) { return '<div><b class="' + x[2] + '">' + (x[0] || 0) + "</b><span>" + x[1] + "</span></div>"; }).join(""));
    kurve(); uhrTakt();
  }
  function lade() {
    if (laedt || document.hidden) return;
    laedt = true;
    fetch("/admin/api/lokale-ki", { credentials: "same-origin", cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
      R = d; if (typeof d.jetzt === "number") versatz = d.jetzt - Date.now();
      if (an) malen();
    }).catch(function () { if (an) $("ki-gemeldet").textContent = "Server antwortet nicht"; }).then(function () { laedt = false; });
  }
  window.lokaleKiAn = function (ja) {
    an = ja; clearInterval(timer); clearInterval(uhr); timer = uhr = null;
    if (!ja) return;
    lade(); timer = setInterval(lade, 2000); uhr = setInterval(uhrTakt, 1000);
  };
  $("ki-laeufe").addEventListener("click", function (e) {
    var k = e.target.closest && e.target.closest("[data-ki]"); if (!k) return;
    offen[k.dataset.ki] = !offen[k.dataset.ki]; try { localStorage.setItem("skaldenfeld-admin-ki", JSON.stringify(offen)); } catch (err) { /* egal */ }
    (R.laufend || []).forEach(function (a, i) { klappen($("ki-laeufe").children[i], a); });
  });
  // Auswahl speichern und anwenden
  $("ki-wahl").onchange = function() {
    try { localStorage.setItem("skaldenfeld-admin-ki-wahl", this.value); } catch(e) {}
    if (R) malen();
  };
  try {
    var gespeicherteWahl = localStorage.getItem("skaldenfeld-admin-ki-wahl");
    if (gespeicherteWahl === "cluster" || gespeicherteWahl === "ki3") {
      $("ki-wahl").value = gespeicherteWahl;
    }
  } catch(e) {}
  $("ki-roll").onclick = function () { mit = !mit; this.textContent = mit ? "Anhalten" : "Weiter mitrollen"; this.setAttribute("aria-pressed", String(!mit)); };
  ["mouseover", "click", "focusin"].forEach(function (e) { $("ki-kurve").addEventListener(e, function (ev) { if (ev.target.dataset && ev.target.dataset.t) $("ki-stunde").textContent = ev.target.dataset.t; }); });
})();
