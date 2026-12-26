/* Skaldenfeld Verwaltung – Seite „📈 Statistik-Website“ (Besucher-Statistik, server/statistik.js).
   Arbeitet gegen GET /admin/api/statistik?tage=1|7|30|90&bereich=web|spiel|beides (siehe server/ADMIN-API.md).
   Eigenständig: admin.js ruft nur window.statistikAn(true/false), wenn die Seite gezeigt bzw. verlassen wird. Alle Server-Texte werden escaped. */
(function () {
  "use strict";
  var FARBEN = ["#7fb4d4", "#e6bc52", "#f0872c", "#6fbf73", "#b79ad6", "#a99a82", "#5f8ea8"];
  var MONAT = ["Jän", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
  var WTAG = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
  var QNAME = { tiktok: "TikTok", instagram: "Instagram", facebook: "Facebook", discord: "Discord", google: "Google", bing: "Bing", duckduckgo: "DuckDuckGo", ecosia: "Ecosia", yahoo: "Yahoo",
    x: "X (Twitter)", youtube: "YouTube", reddit: "Reddit", whatsapp: "WhatsApp", telegram: "Telegram", direkt: "Direkt", andere: "Andere" };
  var SNAME = { "/": "Startseite DE", "/en.html": "Startseite EN", "/spiel": "Spiel", "/agb.html": "AGB", "/datenschutz.html": "Datenschutz", "/impressum.html": "Impressum", "/agb-en.html": "AGB EN", "/datenschutz-en.html": "Datenschutz EN", "/impressum-en.html": "Impressum EN", "/sonstige": "Sonstige", andere: "Andere" };
  var TIEFE_NAME = { 25: "25 %", 50: "50 %", 75: "75 %", 100: "bis unten" };
  var DAUER_NAME = [["u10", "unter 10 s"], ["u30", "10–30 s"], ["u120", "30 s – 2 min"], ["ue120", "über 2 min"]];
  var LEER = "Noch keine Daten für diesen Zeitraum";

  var zustand = { zeit: 7, bereich: "beides", echt: false }, R = null, aktiv = false, laeuft = false, nochmal = false, timer = null;

  function $(id) { return document.getElementById(id); }
  function zahl(n) { return Math.round(n || 0).toLocaleString("de-AT"); }
  function proz(a, b) { return b ? (a / b * 100) : 0; }
  function pz(x, k) { return x.toLocaleString("de-AT", { minimumFractionDigits: k == null ? 1 : k, maximumFractionDigits: k == null ? 1 : k }) + " %"; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function tagDatum(t) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(t)); if (!m) return String(t); var d = new Date(+m[1], +m[2] - 1, +m[3]); return WTAG[d.getDay()] + " " + d.getDate() + ". " + MONAT[d.getMonth()]; }
  function qLabel(n) { return QNAME[n] || String(n); }
  function delta(neu, alt, punkte) {
    if (punkte) {
      var dp = neu - alt, kl = Math.abs(dp) < 0.05 ? "gleich" : dp > 0 ? "auf" : "ab";
      return '<span class="st-delta ' + kl + '">' + (dp > 0.05 ? "↑" : dp < -0.05 ? "↓" : "→") + " " + Math.abs(dp).toLocaleString("de-AT", { maximumFractionDigits: 1 }) + " Pkt.</span>";
    }
    if (!alt) return neu > 0 ? '<span class="st-delta gleich">neu</span>' : '<span class="st-delta gleich">→ 0 %</span>';
    var p = (neu - alt) / alt * 100, k = Math.abs(p) < 0.5 ? "gleich" : p > 0 ? "auf" : "ab";
    return '<span class="st-delta ' + k + '">' + (p >= 0.5 ? "↑" : p <= -0.5 ? "↓" : "→") + " " + Math.abs(Math.round(p)).toLocaleString("de-AT") + " %</span>";
  }

  /* ---------- Tooltip ---------- */
  var tipp = $("st-tipp");
  function tippZeigen(html, x, y) {
    tipp.innerHTML = html; tipp.style.display = "block";
    var w = tipp.offsetWidth, h = tipp.offsetHeight;
    tipp.style.left = Math.min(Math.max(8, x - w / 2), window.innerWidth - w - 8) + "px";
    var t = y - h - 14; if (t < 8) t = y + 18;
    tipp.style.top = t + "px";
  }
  function tippWeg() { tipp.style.display = "none"; }
  document.addEventListener("pointerdown", function (e) { if (!e.target.closest("[data-tip],.st-diagramm")) tippWeg(); });
  function tippZeilen(wurzel) {
    var els = wurzel.querySelectorAll("[data-tip]");
    for (var i = 0; i < els.length; i++) (function (el) {
      var zeigen = function (e) { tippZeigen(esc(el.getAttribute("data-tip")), e.clientX, e.clientY); };
      el.addEventListener("pointerenter", zeigen); el.addEventListener("pointermove", zeigen); el.addEventListener("pointerdown", zeigen);
      el.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") tippWeg(); });
    })(els[i]);
  }

  /* ---------- SVG-Diagramme ---------- */
  function schoen(max) {
    var roh = max / 4, e = Math.pow(10, Math.floor(Math.log10(roh || 1))), f = roh / e, st = [1, 2, 5, 10];   // ganze Zahlen auf der Achse
    for (var i = 0; i < st.length; i++) if (f <= st[i]) return st[i] * e * 4;
    return 40 * e;
  }
  function zeichne(el, o) {
    var W = el.clientWidth || 300, H = o.hoehe, L = 36, Rr = 8, T = 8, B = 22;
    var n = o.werte.length, max = Math.max.apply(null, o.werte.concat([1]));
    var obergrenze = Math.max(4, schoen(max * 1.05)), ticks = 4;   // mindestens 4, damit die Achse nie Bruchzahlen zeigt
    var pw = W - L - Rr, ph = H - T - B;
    var sx = function (i) { return L + (o.art === "balken" ? (i + 0.5) / n : (n === 1 ? 0.5 : i / (n - 1))) * pw; };
    var sy = function (v) { return T + ph - v / obergrenze * ph; };
    var s = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(o.titel) + '">';
    for (var k = 0; k <= ticks; k++) {
      var v = obergrenze * k / ticks, y = sy(v);
      s += '<line x1="' + L + '" x2="' + (W - Rr) + '" y1="' + y + '" y2="' + y + '" stroke="' + (k === 0 ? "#3d3329" : "#2a231c") + '" stroke-width="1"/>';
      s += '<text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + zahl(v) + "</text>";
    }
    var nx = Math.max(2, Math.min(6, Math.floor(pw / 100))), last = -99;
    for (var j = 0; j < nx; j++) {
      var idx = n === 1 ? 0 : Math.round(j * (n - 1) / (nx - 1));
      if (idx === last) continue; last = idx;
      s += '<text x="' + sx(idx) + '" y="' + (H - 6) + '" text-anchor="' + (j === 0 && n > 1 ? "start" : j === nx - 1 ? "end" : "middle") + '">' + esc(o.labels[idx]) + "</text>";
    }
    if (o.art === "linie") {
      var pfad = "";
      for (var i = 0; i < n; i++) pfad += (i ? "L" : "M") + sx(i).toFixed(1) + " " + sy(o.werte[i]).toFixed(1);
      var flaeche = pfad + "L" + sx(n - 1).toFixed(1) + " " + sy(0) + "L" + sx(0).toFixed(1) + " " + sy(0) + "Z";
      s += '<path d="' + flaeche + '" fill="' + o.farbe + '" opacity=".10"/>';
      s += '<path d="' + pfad + '" fill="none" stroke="' + o.farbe + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
      if (n === 1) s += '<circle cx="' + sx(0) + '" cy="' + sy(o.werte[0]) + '" r="3.5" fill="' + o.farbe + '"/>';
    } else {
      var bw = Math.max(2, Math.min(14, pw / n * 0.55));
      for (var b = 0; b < n; b++) {
        var h = Math.max(o.werte[b] ? 2 : 0, ph - (sy(o.werte[b]) - T));
        s += '<rect x="' + (sx(b) - bw / 2).toFixed(1) + '" y="' + (sy(0) - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="' + Math.min(bw / 2, 3).toFixed(1) + '" fill="' + o.farbe + '"/>';
      }
    }
    s += '<line class="fl" y1="' + T + '" y2="' + sy(0) + '" stroke="#a99a82" stroke-width="1" stroke-dasharray="3 3" style="display:none"/>';
    s += '<circle class="fp" r="4.5" fill="' + o.farbe + '" stroke="#1d1815" stroke-width="2" style="display:none"/>';
    s += '<rect x="' + L + '" y="0" width="' + pw + '" height="' + (H - B) + '" fill="transparent" class="fang"/>';
    s += "</svg>";
    el.innerHTML = s;
    var svg = el.firstChild, fl = svg.querySelector(".fl"), fp = svg.querySelector(".fp"), fang = svg.querySelector(".fang");
    function zeige(e) {
      var r = svg.getBoundingClientRect(), x = e.clientX - r.left;
      var i = o.art === "balken" ? Math.floor((x - L) / pw * n) : (n === 1 ? 0 : Math.round((x - L) / pw * (n - 1)));
      i = Math.max(0, Math.min(n - 1, i));
      fl.setAttribute("x1", sx(i)); fl.setAttribute("x2", sx(i)); fl.style.display = "";
      fp.setAttribute("cx", sx(i)); fp.setAttribute("cy", sy(o.werte[i])); fp.style.display = "";
      tippZeigen(o.tips[i], r.left + sx(i), r.top + sy(o.werte[i]));
    }
    fang.addEventListener("pointermove", zeige); fang.addEventListener("pointerdown", zeige);
    fang.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") { fl.style.display = "none"; fp.style.display = "none"; tippWeg(); } });
  }
  function hbalken(el, zeilen) {
    if (!zeilen.length) { el.innerHTML = '<div class="leer-klein">' + LEER + "</div>"; return; }
    var max = Math.max.apply(null, zeilen.map(function (z) { return z.wert; }).concat([1]));
    el.innerHTML = zeilen.map(function (z, i) {
      return '<div class="st-hz" data-tip="' + esc(z.tip) + '"><span class="n">' + esc(z.name) + '</span><span class="st-spur"><i style="width:' + Math.max(1.5, z.wert / max * 100).toFixed(1) + "%;background:" + (z.farbe || FARBEN[i % FARBEN.length]) + '"></i></span><span class="w">' + z.text + (z.klein ? "<small>" + z.klein + "</small>" : "") + "</span></div>" +
        (z.schritt ? '<div class="schritt">' + z.schritt + "</div>" : "");
    }).join("");
    tippZeilen(el);
  }
  function diagrammLeer(el) { el.innerHTML = '<div class="leer-klein">' + LEER + "</div>"; }

  /* ---------- „gerade online“: wer ist da (Maus darüber bzw. antippen) ---------- */
  function verteilung(o) {
    var l = Object.keys(o || {}).map(function (k) { return [k, o[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
    return l.map(function (x) { return (x[1] > 1 ? x[1] + " × " : "") + esc(x[0] === "unbekannt" ? "?" : x[0]); }).join(", ");
  }
  function werOnline() {
    var el = $("st-wer"); if (!el) return;
    var sp = R.imSpiel || [], d = R.liveDetail || { web: {}, spiel: {} }, h = "";
    h += '<div class="st-wer-kopf">Im Spiel · angemeldet</div>';
    if (!sp.length) h += '<p class="klein">Gerade niemand angemeldet im Spiel.</p>';
    else h += '<ul class="st-wer-liste">' + sp.map(function (s) {
      var min = s.seit ? Math.max(1, Math.round((Date.now() - new Date(s.seit).getTime()) / 60000)) : null;
      return '<li><a href="#spieler" data-a="spieler-detail" data-name="' + esc(s.name) + '">' + (s.land ? '<span class="st-wer-land">' + esc(s.land) + "</span> " : "") + esc(s.anzeige || s.name) + "</a>" +
        (s.test ? ' <span class="marke-s test">🧪</span>' : "") + '<span class="klein"> · ' + esc(s.geraet || "?") + (min ? " · seit " + min + " Min." : "") + "</span></li>";
    }).join("") + "</ul>";
    if (R.live.spiel > sp.length) h += '<p class="klein">+ ' + (R.live.spiel - sp.length) + " ohne Anmeldung bzw. nicht zuordenbar</p>";
    h += '<div class="st-wer-kopf">Auf der Website · anonym</div>';
    h += R.live.web ? '<p class="klein">' + verteilung(d.web && d.web.geraete) + (d.web && d.web.laender ? " · " + verteilung(d.web.laender) : "") + "</p>" : '<p class="klein">Gerade niemand.</p>';
    el.innerHTML = h;
  }
  (function () {
    var c = $("st-live-chip"); if (!c) return;
    c.addEventListener("click", function (e) { if (e.target.closest("a")) { c.classList.remove("auf"); return; } c.classList.toggle("auf"); });
    document.addEventListener("pointerdown", function (e) { if (!e.target.closest("#st-live-chip")) c.classList.remove("auf"); });
  })();

  /* ---------- Zeichnen ---------- */
  function zeichneAlles() {
    if (!R) return;
    var z = R.tage, bereich = R.bereich, j = R.aktuell, v = R.vor, spiel = bereich === "spiel";
    var q = proz(j.reg, j.besucher), qv = proz(v.reg, v.besucher);
    var zeitName = z === 1 ? "heute bis " + R.stunde + " Uhr" : "letzte " + z + " Tage";
    $("st-datum").textContent = tagDatum(R.heute) + " " + String(R.heute).slice(0, 4);
    $("st-live").textContent = "gerade online: " + R.live.web + " auf der Website, " + Math.max(R.live.spiel, (R.imSpiel || []).length) + " im Spiel";   // angemeldete Spieler (Puls) zählen mit, auch wenn ihr Zähler-Ereignis fehlt
    werOnline();

    var e = R.echt || { besucher: 0, basisSeiten: 0, tiefe: {}, dauer: {}, klicks: 0, seiten: [], geraete: [], laender: [], quellen: [], klicksLaender: [] };
    var web = !spiel, nurWeb = "nur auf der Website";
    var ohne = Math.max(0, (j.webBesucher || 0) - (j.echt || 0));
    var k = [
      ["Besucher", zahl(j.besucher), delta(j.besucher, v.besucher), "eindeutig, je Tag gezählt"],
      ["Echte Besucher", web ? zahl(j.echt) : "–", "", web ? pz(proz(j.echt, j.webBesucher), 0) + " · gescrollt/getippt und ≥ 5 s da" : nurWeb, "hervor"],
      ["Ohne Interaktion", web ? zahl(ohne) : "–", "", web ? "vermutlich Bots, Scanner, Vorschauen" : nurWeb],
      ["Seitenaufrufe", zahl(j.aufrufe), delta(j.aufrufe, v.aufrufe), zeitName],
      ["„Play now“-Klicks", spiel ? "–" : zahl(j.klicks), spiel ? "" : delta(j.klicks, v.klicks), spiel ? nurWeb : zeitName,
        "", spiel ? "" : "davon echt: " + zahl(j.klicksEcht) + " · " + pz(proz(j.klicksEcht, j.echt), 0) + " der echten Besucher"],
      ["Neue Alpha-Tester", zahl(j.reg), delta(j.reg, v.reg), "Registrierungen"],
      ["Besucher → Registrierung", spiel ? "–" : pz(q), spiel ? "" : delta(q, qv, true), spiel ? "nur auf der Website" : "Anteil der Besucher"]
    ];
    $("st-kacheln").innerHTML = k.map(function (x) {
      return '<div class="kachel' + (x[4] === "hervor" ? " st-hervor" : "") + '"><div class="was">' + x[0] + '</div><div class="wert">' + x[1] + '</div><div class="neben">' + x[2] + (x[2] ? " zum " + (z === 1 ? "Vortag (bis zur gleichen Uhrzeit)" : "Vorzeitraum") : x[3]) + (x[5] ? "<br>" + esc(x[5]) : "") + "</div></div>";
    }).join("");

    var eg = R.eigene || { besucher: 0, aufrufe: 0, reg: 0, geraete: [] };
    $("st-mein-zahl").innerHTML = eg.besucher ? "<b>" + zahl(eg.besucher) + "</b> " + (eg.besucher === 1 ? "Besuch" : "Besuche") + ", <b>" + zahl(eg.aufrufe) + "</b> " + (eg.aufrufe === 1 ? "Aufruf" : "Aufrufe") + " · " +
      eg.geraete.map(function (x) { return esc(x.name === "andere" ? "Andere" : x.name) + (x.n > 1 ? " × " + zahl(x.n) : ""); }).join(", ") + (eg.reg ? " · " + zahl(eg.reg) + (eg.reg === 1 ? " Registrierung" : " Registrierungen") : "") + ' <span class="dim">(' + esc(zeitName) + ")</span>"
      : '<span class="dim">Noch keine Besuche von deinen Geräten (' + esc(zeitName) + ").</span>";

    var leer = R.leer;
    $("st-leer").hidden = !leer;
    var wB = [], wR = [], lab = [], tB = [], tR = [];
    R.reihe.forEach(function (p) {
      var name = p.tag ? tagDatum(p.tag) : p.stunde + " Uhr", zt = p.tag ? name : p.stunde + ":00–" + p.stunde + ":59";
      wB.push(p.besucher); wR.push(p.reg); lab.push(name);
      tB.push('<span class="z">' + esc(zt) + "</span>Besucher <b>" + zahl(p.besucher) + "</b>");
      tR.push('<span class="z">' + esc(zt) + "</span>Registrierungen <b>" + zahl(p.reg) + "</b>");
    });
    $("st-verlauf-sub").textContent = z === 1 ? "je Stunde, heute" : "je Tag, " + zeitName;
    if (leer || !wB.length) { diagrammLeer($("st-d-besucher")); diagrammLeer($("st-d-reg")); }
    else {
      zeichne($("st-d-besucher"), { art: "linie", werte: wB, labels: lab, tips: tB, farbe: "#7fb4d4", hoehe: 190, titel: "Besucher je " + (z === 1 ? "Stunde" : "Tag") });
      zeichne($("st-d-reg"), { art: "balken", werte: wR, labels: lab, tips: tR, farbe: "#e6bc52", hoehe: 110, titel: "Registrierungen je " + (z === 1 ? "Stunde" : "Tag") });
    }

    // Trichter (Basis: Besucher der Website im Zeitraum; jeder Schritt zählt Besucher je Tag einmal)
    var t = R.trichter, V = t.besucher;
    var stufen = [["Landingpage besucht", V], ["„Jetzt spielen“ geklickt", t.jetzt_spielen], ["Registrierungsfenster gesehen", t.reg_fenster], ["Registriert", t.registriert],
      ["Erste Mission gestartet", t.mission_start], ["Erste Mission gewonnen", t.mission_sieg]];
    if (leer || stufen.every(function (s) { return !s[1]; })) hbalken($("st-trichter"), []);
    else hbalken($("st-trichter"), stufen.map(function (s, i) {
      var vor = i ? stufen[i - 1][1] : null;
      return { name: s[0], wert: s[1], text: "<b>" + zahl(s[1]) + "</b>", klein: pz(proz(s[1], V), 1), farbe: i === stufen.length - 1 ? "#6fbf73" : "#7fb4d4",
        tip: s[0] + ": " + zahl(s[1]) + " (" + pz(proz(s[1], V)) + " der Website-Besucher" + (vor ? ", " + pz(proz(s[1], vor)) + " des vorigen Schritts" : "") + ")",
        schritt: vor ? "→ " + pz(proz(s[1], vor)) + " vom vorigen Schritt" : "" };
    }));

    // Herkunft
    var echtAn = zustand.echt && !spiel, herk = R.herkunft;
    $("st-r-echt").hidden = spiel; $("st-echt-kasten").hidden = spiel;
    if (echtAn) {   // nur echte Besucher: Besucherzahl je Quelle aus den echten
      var eq = {}; e.quellen.forEach(function (x) { eq[x.name] = x.n; });
      herk = herk.map(function (x) { return { name: x.name, besucher: eq[x.name] || 0, reg: x.reg }; }).filter(function (x) { return x.besucher > 0 || x.reg > 0; })
        .sort(function (a, b) { return b.besucher - a.besucher || b.reg - a.reg; });
    }
    var hk = herk.slice(0, 9), rest = herk.slice(9);
    if (rest.length) hk.push({ name: "andere", besucher: rest.reduce(function (s, x) { return s + x.besucher; }, 0), reg: rest.reduce(function (s, x) { return s + x.reg; }, 0) });
    $("st-t-herkunft").innerHTML = hk.length ? hk.map(function (x, i) {
      return '<tr><td class="name"><i class="st-pkt" style="background:' + FARBEN[i % FARBEN.length] + '"></i>' + esc(qLabel(x.name)) + '</td><td class="r">' + zahl(x.besucher) + '</td><td class="r">' + zahl(x.reg) + '</td><td class="r">' + (x.besucher ? pz(proz(x.reg, x.besucher)) : "–") + "</td></tr>";
    }).join("") : '<tr><td colspan="4" class="leer-klein">' + LEER + "</td></tr>";

    // Kampagnen
    $("st-t-kampagne").innerHTML = R.kampagnen.length ? R.kampagnen.slice(0, 15).map(function (x) {
      return '<tr><td class="name">' + esc(x.kampagne) + "</td><td>" + esc(qLabel(x.quelle)) + '</td><td class="r">' + zahl(x.besucher) + '</td><td class="r">' + zahl(x.reg) + "</td></tr>";
    }).join("") : '<tr><td colspan="4" class="leer-klein">Noch keine Kampagnen-Links benutzt – unten einen Link bauen.</td></tr>';

    // Geräte, Länder, Seiten
    function verteilung(liste, el) {
      var summe = liste.reduce(function (s, x) { return s + x.n; }, 0);
      hbalken(el, liste.map(function (x, i) {
        var p = proz(x.n, summe);
        return { name: x.name === "andere" ? "Andere" : x.name, wert: x.n, farbe: FARBEN[i % FARBEN.length], text: zahl(x.n), klein: Math.round(p) + " %", tip: (x.name === "andere" ? "Andere" : x.name) + ": " + zahl(x.n) + " Besucher (" + pz(p) + ")" };
      }));
    }
    verteilung(echtAn ? e.geraete : R.geraete, $("st-geraete"));
    // Länder und Seiten: im Bereich Spiel Balken wie bisher, sonst Tabellen mit den Spalten alle | echt (| „Play“)
    $("st-laender").hidden = !spiel; $("st-t-laender-kopf").hidden = spiel; $("st-seiten").hidden = !spiel; $("st-t-seiten-kopf").hidden = spiel;
    if (spiel) {
      verteilung(R.laender, $("st-laender"));
      var sTot = R.seiten.reduce(function (s, x) { return s + x.n; }, 0);
      hbalken($("st-seiten"), R.seiten.map(function (x) {
        return { name: SNAME[x.name] || x.name, wert: x.n, farbe: FARBEN[0], text: zahl(x.n), klein: pz(proz(x.n, sTot), 0), tip: (SNAME[x.name] || x.name) + ": " + zahl(x.n) + " Aufrufe" };
      }));
    } else {
      var zeilen = function (alle, echtL, play, name) {
        var m = {}, i;
        alle.forEach(function (x) { (m[x.name] = m[x.name] || { name: x.name, alle: 0, echt: 0, play: 0 }).alle = x.n; });
        echtL.forEach(function (x) { (m[x.name] = m[x.name] || { name: x.name, alle: 0, echt: 0, play: 0 }).echt = x.n; });
        (play || []).forEach(function (x) { (m[x.name] = m[x.name] || { name: x.name, alle: 0, echt: 0, play: 0 }).play = x.n; });
        var l = Object.keys(m).map(function (k) { return m[k]; });
        if (echtAn) l = l.filter(function (x) { return x.echt > 0; });
        return l.sort(function (a, b) { return echtAn ? (b.echt - a.echt || b.alle - a.alle) : (b.alle - a.alle || b.echt - a.echt); });
      };
      var ln = zeilen(R.laender, e.laender, e.klicksLaender);
      $("st-t-laender").innerHTML = ln.length ? ln.map(function (x) {
        return '<tr><td class="name">' + esc(x.name === "andere" ? "Andere" : x.name) + '</td><td class="r">' + zahl(x.alle) + '</td><td class="r st-echt">' + zahl(x.echt) + '</td><td class="r">' + zahl(x.play) + "</td></tr>";
      }).join("") : '<tr><td colspan="4" class="leer-klein">' + LEER + "</td></tr>";
      var sn = zeilen(R.seiten, e.seiten, null);
      $("st-t-seiten").innerHTML = sn.length ? sn.map(function (x) {
        return '<tr><td class="name">' + esc(SNAME[x.name] || x.name) + '</td><td class="r">' + zahl(x.alle) + '</td><td class="r st-echt">' + zahl(x.echt) + "</td></tr>";
      }).join("") : '<tr><td colspan="3" class="leer-klein">' + LEER + "</td></tr>";
    }

    // Wie weit gelesen? / Verweildauer (nur Website, echte Besucher)
    var base = e.basisSeiten || 0;
    var tz = [["Kopf gesehen", base]].concat([25, 50, 75, 100].map(function (t) { return [TIEFE_NAME[t], (e.tiefe && e.tiefe[t]) || 0]; }));
    hbalken($("st-tiefe"), base ? tz.map(function (x, i) {
      return { name: x[0], wert: x[1], farbe: "#7fb4d4", text: "<b>" + zahl(x[1]) + "</b>", klein: pz(proz(x[1], base), 0), tip: x[0] + ": " + zahl(x[1]) + " (" + pz(proz(x[1], base)) + " der echten Seitenaufrufe)" };
    }) : []);
    var dsum = DAUER_NAME.reduce(function (s, x) { return s + ((e.dauer && e.dauer[x[0]]) || 0); }, 0);
    hbalken($("st-dauer"), dsum ? DAUER_NAME.map(function (x) {
      var n = (e.dauer && e.dauer[x[0]]) || 0;
      return { name: x[1], wert: n, farbe: "#e6bc52", text: "<b>" + zahl(n) + "</b>", klein: pz(proz(n, dsum), 0), tip: x[1] + ": " + zahl(n) + " (" + pz(proz(n, dsum)) + ")" };
    }) : []);
  }

  /* ---------- Laden ---------- */
  function laden() {
    if (laeuft) { nochmal = true; return; }
    laeuft = true;
    fetch("/admin/api/statistik?tage=" + zustand.zeit + "&bereich=" + zustand.bereich, { credentials: "same-origin", cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.aktuell) { R = d; $("st-fehler").hidden = true; if (aktiv) zeichneAlles(); } else if (!R) { $("st-fehler").hidden = false; }
      }, function () { if (!R) $("st-fehler").hidden = false; })
      .then(function () { laeuft = false; if (nochmal) { nochmal = false; laden(); } });
  }
  window.statistikAn = function (an) {
    aktiv = !!an;
    clearInterval(timer);
    if (aktiv) {
      laden(); if (R) zeichneAlles();
      timer = setInterval(function () { if (!document.hidden) laden(); }, 30000);   // alle 30 s
    } else tippWeg();
  };

  /* ---------- Bedienung ---------- */
  function reiter(id, schluessel, zahlenwert) {
    $(id).addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      Array.prototype.forEach.call($(id).children, function (x) { x.classList.toggle("an", x === b); });
      zustand[schluessel] = zahlenwert ? +b.getAttribute("data-v") : b.getAttribute("data-v");
      tippWeg(); R = null; laden();
    });
  }
  reiter("st-r-zeit", "zeit", true); reiter("st-r-bereich", "bereich", false);
  // Umschalter „alle Aufrufe | nur echte Besucher“: filtert nur die Anzeige (keine neue Abfrage), Wahl bleibt im Browser erhalten
  try { zustand.echt = localStorage.getItem("skf-st-echt") === "1"; } catch (x) { /* ohne Speicher: Standard */ }
  Array.prototype.forEach.call($("st-r-echt").children, function (x) { x.classList.toggle("an", (x.getAttribute("data-v") === "echt") === zustand.echt); });
  $("st-r-echt").addEventListener("click", function (ev) {
    var b = ev.target.closest("button"); if (!b) return;
    zustand.echt = b.getAttribute("data-v") === "echt";
    Array.prototype.forEach.call($("st-r-echt").children, function (x) { x.classList.toggle("an", x === b); });
    try { localStorage.setItem("skf-st-echt", zustand.echt ? "1" : "0"); } catch (x) { /* egal */ }
    tippWeg(); if (R) zeichneAlles();
  });

  // „Das ist mein Gerät“: Der Merker gilt je Adresse. Darum geht der Knopf einmal reihum: Website → Spiel → zurück hierher (web/zaehler.js).
  // Zurück kommt der Aufruf mit ?meingeraet=1 bzw. 0; hier wird der Stand nur für die Anzeige gemerkt.
  var MEIN = "skf-st-mein-geraet", zuletzt = null;
  try {
    var mp = new URLSearchParams(location.search), mw = mp.get("meingeraet");
    if (mw === "1" || mw === "0") {
      zuletzt = mw; localStorage.setItem(MEIN, mw); mp["delete"]("meingeraet");
      history.replaceState(history.state, "", location.pathname + (mp.toString() ? "?" + mp : "") + location.hash);
    }
  } catch (x) { /* ohne Speicher: Anzeige bleibt beim Standard */ }
  function meinAnzeigen() {
    var an = zuletzt === "1"; try { an = localStorage.getItem(MEIN) === "1"; } catch (x) { /* siehe oben */ }
    var b = $("st-mein-knopf"); b.classList.toggle("an", an); b.textContent = an ? "✓ Dein Gerät – aufheben" : "📱 Das ist mein Gerät"; b.setAttribute("data-an", an ? "1" : "0");
    $("st-mein-info").textContent = an ? "Dieses Gerät zählt ab jetzt getrennt. Frühere Besuche bleiben in den Zahlen oben."
      : "Einmal auf jedem deiner Geräte und in jedem Browser drücken. In der App am Home-Bildschirm geht es von selbst, wenn du dort mit einem Testkonto angemeldet bist.";
  }
  $("st-mein-knopf").addEventListener("click", function () {
    var neu = this.getAttribute("data-an") === "1" ? "0" : "1";
    location.href = (/(^|\.)skaldenfeld\.com$/.test(location.hostname) ? "https://skaldenfeld.com/" : "/web/index.html") + "?meingeraet=" + neu;
  });
  meinAnzeigen();

  function slug(s) { return s.toLowerCase().trim().replace(/[äÄ]/g, "ae").replace(/[öÖ]/g, "oe").replace(/[üÜ]/g, "ue").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function linkBauen() {
    var q = slug($("st-b-quelle").value), k = slug($("st-b-kamp").value), teile = [];
    if (q) teile.push("utm_source=" + q);
    if (k) teile.push("utm_campaign=" + k);
    $("st-b-link").textContent = "https://skaldenfeld.com/" + (teile.length ? "?" + teile.join("&") : "");
  }
  $("st-b-quelle").addEventListener("input", linkBauen); $("st-b-kamp").addEventListener("input", linkBauen);
  $("st-b-kopie").addEventListener("click", function () {
    var text = $("st-b-link").textContent, knopf = this;
    function fertig(ok) { knopf.textContent = ok ? "Kopiert ✓" : "Markiert – bitte kopieren"; setTimeout(function () { knopf.textContent = "Kopieren"; }, 1800); }
    function notfall() {
      var r = document.createRange(); r.selectNodeContents($("st-b-link")); var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; } fertig(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { fertig(true); }, notfall); else notfall();
  });
  linkBauen();

  var warte; window.addEventListener("resize", function () { if (!aktiv) return; clearTimeout(warte); warte = setTimeout(zeichneAlles, 120); });
})();
