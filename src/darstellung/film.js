// Zwischensequenz („Film“) vor einer Mission – reine Canvas-Animation im Spielstil (offline, kein Video).
// spieleFilm({ szenen: [{ motiv, text }], titel, untertitel }) → Promise, aufgelöst nach dem Ende oder „Überspringen“.
// Motive: klamm, fjord, hafen, glut, frost, pforte, wanderung, dorf, erz, raben, esse, festung, pass, frostherz, gluttal, siegel,
// karte (gezeichnete Lagekarte der Mission: szene.karte = { gebiete: [{ sx, sy, name, typ, icon, ziel }] },
//        szene.fokus = "lage" (Start + Gegner hervorgehoben) | "ziele" (Zielgebiete mit Pfeilen vom Langhaus)).
// Jede Szene läuft je nach Textlänge 5–9 s (Antippen = weiter); am Ende eine Titelkarte mit „Zur Einsatzbesprechung“.

const TAU = Math.PI * 2;
const h = (i) => { const x = Math.sin(i * 127.1 + 13.7) * 43758.5453; return x - Math.floor(x); };
const FARBE = { glut: "#f0872c", hell: "#ffd88a", frost: "#bfe6ff", gold: "#e6bc52", text: "#f2e6cf" };

import { erzaehlerFilm } from "./ton.js";
import { zeichneEisriese } from "./eisriese.js";
import { szenenDauerMs } from "../logik/erzaehler.js";
import { t as tr } from "../sprache.js";

// missionId + katalog (erzaehler.json, darf null sein): Erzählerstimme zu Szenen, deren Text genau zur Aufnahme passt
export function spieleFilm({ szenen = [], titel = "", untertitel = "", knopf = tr("Zur Einsatzbesprechung ▶", "To the briefing ▶"), missionId = "", katalog = null } = {}) {
  return new Promise((fertig) => {
    if (typeof document === "undefined" || !szenen.length) { fertig(); return; }
    const root = document.createElement("div");
    root.id = "film"; root.className = "film";
    root.innerHTML = `<canvas></canvas>
      <button type="button" class="film-skip">${tr("Überspringen ⏭", "Skip ⏭")}</button>
      <div class="film-fort" aria-hidden="true"></div>
      <button type="button" class="film-los">${knopf}</button>`;
    document.body.appendChild(root);
    try { document.fonts?.load("800 40px 'Grenze Gotisch'"); } catch (_) { /* Schrift fürs Canvas vorab laden */ }
    const cv = root.querySelector("canvas"), g = cv.getContext("2d");
    const skip = root.querySelector(".film-skip"), los = root.querySelector(".film-los"), fort = root.querySelector(".film-fort");
    let dpr = 1, W = 0, H = 0;
    const groesse = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
    groesse(); window.addEventListener("resize", groesse);
    fort.innerHTML = szenen.map(() => "<i></i>").join("") + "<i></i>";

    const alle = [...szenen, { motiv: "titel" }];
    const dauer = alle.map((s) => (s.motiv === "titel" ? 1e9 : Math.max(5200, Math.min(9500, 1800 + (s.text || "").length * 55))));
    let idx = 0, t0 = 0, beendet = false;
    // Erzählerstimme: eine je Szene; Szene bleibt mindestens so lange stehen, wie die Stimme spricht (+ Nachlauf)
    let stimme = null, stimmeIdx = -1;
    const stimmeStopp = () => { try { stimme?.stop(); } catch (_) { /* egal */ } stimme = null; };
    const dauerJetzt = () => (stimme?.gestartet ? szenenDauerMs(dauer[idx], stimme.dauer) : dauer[idx]);
    const ende = () => { if (beendet) return; beendet = true; stimmeStopp(); window.removeEventListener("resize", groesse); root.remove(); fertig(); };
    const weiter = () => { if (idx < alle.length - 1) { idx++; t0 = 0; stimmeStopp(); stimmeIdx = -1; } };
    skip.addEventListener("click", (e) => { e.stopPropagation(); ende(); });
    los.addEventListener("click", (e) => { e.stopPropagation(); ende(); });
    root.addEventListener("click", weiter);
    const taste = (e) => { if (beendet) { window.removeEventListener("keydown", taste); return; } if (e.key === "Escape") ende(); else if (e.key === " " || e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); if (idx === alle.length - 1) ende(); else weiter(); } };
    window.addEventListener("keydown", taste);

    const teilchen = Array.from({ length: 70 }, (_, i) => ({ fx: h(i), fy: h(i + 9), s: 0.3 + h(i + 3) * 0.8, r: 1 + h(i + 5) * 2.4, px: h(i + 7) }));
    function funken(now, staerke = 1) {
      for (const f of teilchen) {
        const yy = (H + 24) - (((now * 0.02 * f.s + f.fy * H * 2) % (H + 48)) + (H + 48)) % (H + 48);
        const xx = ((f.fx * W + Math.sin(now * 0.001 + f.px * TAU) * 22) % W + W) % W;
        g.globalAlpha = 0.45 * f.s * staerke; g.fillStyle = h(f.px * 99) > 0.5 ? FARBE.glut : "#ffb95c";
        g.beginPath(); g.arc(xx, yy, f.r, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    function schnee(now, staerke = 1, wind = 0.3) {
      for (const f of teilchen) {
        const yy = (((now * 0.03 * f.s + f.fy * H * 2) % (H + 48)) + (H + 48)) % (H + 48) - 24;
        const xx = ((f.fx * W + now * wind * 0.04 * f.s + Math.sin(now * 0.0012 + f.px * TAU) * 18) % W + W) % W;
        g.globalAlpha = 0.65 * f.s * staerke; g.fillStyle = "#f2f8ff"; g.beginPath(); g.arc(xx, yy, f.r * 0.9, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    const verlauf = (a, b, y1 = H) => { const v = g.createLinearGradient(0, 0, 0, y1); v.addColorStop(0, a); v.addColorStop(1, b); return v; };
    const schein = (x, y, r, farbe, a) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, farbe.replace("A", a)); rg.addColorStop(1, farbe.replace("A", 0)); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const flamme = (cx, cy, b, hh) => { g.beginPath(); g.moveTo(cx, cy - hh); g.quadraticCurveTo(cx + b, cy - hh * 0.3, cx + b * 0.5, cy); g.quadraticCurveTo(cx, cy + b * 0.4, cx - b * 0.5, cy); g.quadraticCurveTo(cx - b, cy - hh * 0.3, cx, cy - hh); g.closePath(); g.fill(); };
    const feuer = (cx, cy, s, now) => { const fh = (78 + Math.sin(now * 0.012) * 10) * s; g.fillStyle = FARBE.glut; flamme(cx, cy, 30 * s, fh); g.fillStyle = FARBE.hell; flamme(cx, cy - 2, 15 * s, fh * 0.55); };
    // Bergkette als Silhouette (seed = Form, y = Fußlinie, hoch = Höhe)
    function berge(seed, y, hoch, farbe, spitzen = 7, schneeKappe = false) {
      g.fillStyle = farbe; g.beginPath(); g.moveTo(0, H); g.lineTo(0, y);
      const pts = [];
      for (let i = 0; i <= spitzen; i++) { const x = (i / spitzen) * W, yy = y - hoch * (0.45 + h(seed + i) * 0.55); pts.push([x, yy]); g.lineTo(x - W / spitzen / 2, y - hoch * 0.25 * h(seed + i + 50)); g.lineTo(x, yy); }
      g.lineTo(W, H); g.closePath(); g.fill();
      if (schneeKappe) { g.fillStyle = "rgba(240,248,255,.85)"; for (const [x, yy] of pts) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x - 22, yy + 26); g.lineTo(x + 22, yy + 26); g.closePath(); g.fill(); } }
    }
    const huette = (x, y, w2, hh, farbe = "#0e0b09") => { g.fillStyle = farbe; g.fillRect(x - w2, y - hh, w2 * 2, hh); g.beginPath(); g.moveTo(x - w2 - 6, y - hh); g.lineTo(x, y - hh - w2); g.lineTo(x + w2 + 6, y - hh); g.closePath(); g.fill(); };
    const figur = (x, y, s, farbe = "#0b0908", speer = false) => { g.fillStyle = farbe; g.beginPath(); g.arc(x, y - 30 * s, 6 * s, 0, TAU); g.fill(); g.fillRect(x - 6 * s, y - 24 * s, 12 * s, 18 * s); g.fillRect(x - 5 * s, y - 6 * s, 4 * s, 8 * s); g.fillRect(x + 1 * s, y - 6 * s, 4 * s, 8 * s); if (speer) { g.fillRect(x + 8 * s, y - 46 * s, 2 * s, 46 * s); } };
    const rabe = (x, y, s, now, ph) => { const f = Math.sin(now * 0.012 + ph) * 0.6; g.fillStyle = "#0a0809"; g.beginPath(); g.moveTo(x - 14 * s, y - f * 10 * s); g.quadraticCurveTo(x - 6 * s, y - 4 * s, x, y); g.quadraticCurveTo(x + 6 * s, y - 4 * s, x + 14 * s, y - f * 10 * s); g.quadraticCurveTo(x + 6 * s, y + 2 * s, x, y + 3 * s); g.quadraticCurveTo(x - 6 * s, y + 2 * s, x - 14 * s, y - f * 10 * s); g.fill(); };
    const banner = (x, y, hh, now, farbe = "#8e2a24") => { g.fillStyle = "#1a1412"; g.fillRect(x - 2, y - hh, 4, hh); const w = Math.sin(now * 0.004 + x) * 4; g.fillStyle = farbe; g.beginPath(); g.moveTo(x + 2, y - hh); g.lineTo(x + 36 + w, y - hh + 6); g.lineTo(x + 30 + w, y - hh + 22); g.lineTo(x + 36 + w, y - hh + 38); g.lineTo(x + 2, y - hh + 34); g.closePath(); g.fill(); rabe(x + 18 + w * 0.5, y - hh + 18, 0.55, 0, 0); };

    // Lagekarte: Gebiete an ihrer Lage wie im Spiel (Norden = oben), Symbole, Kompass; Fokus Lage oder Ziele
    function lagekarte(sz, p, now) {
      g.fillStyle = verlauf("#2a2217", "#120e09"); g.fillRect(0, 0, W, H);
      const geb = sz.karte?.gebiete || [];
      if (!geb.length) return;
      // Kartenblatt
      const oben = Math.max(H * 0.08, 70), unten = Math.max(H * 0.45, band(sz.text).y0 - 14), rand = Math.max(16, W * 0.05);   // Karte bis knapp über den Untertitel
      g.fillStyle = "rgba(214,190,140,0.10)"; g.strokeStyle = "rgba(230,188,82,0.45)"; g.lineWidth = 2;
      g.beginPath(); if (g.roundRect) g.roundRect(rand * 0.5, oben - 10, W - rand, unten - oben + 20, 18); else g.rect(rand * 0.5, oben - 10, W - rand, unten - oben + 20); g.fill(); g.stroke();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of geb) { x0 = Math.min(x0, q.sx); x1 = Math.max(x1, q.sx); y0 = Math.min(y0, q.sy); y1 = Math.max(y1, q.sy); }
      // Maßstab je Richtung: am Desktop (fast) unverzerrt; im Hochformat in der Höhe gestreckt (bis 2,4×),
      // damit das breite Tal nicht zu einem kleinen Haufen schrumpft – Himmelsrichtungen bleiben erhalten
      const rr = Math.max(13, Math.min(30, Math.min(W, H) * 0.045));
      const skX0 = (W - rand * 2 - rr * 3) / Math.max(1, x1 - x0), skY0 = (unten - oben - rr * 3.2) / Math.max(1, y1 - y0);
      const skX = Math.min(skX0, skY0 * 1.5), skY = Math.min(skY0, skX0 * 2.4);
      const mx = W / 2 - ((x0 + x1) / 2) * skX, my = (oben + unten) / 2 - ((y0 + y1) / 2) * skY;
      const pos = (q) => [mx + q.sx * skX, my + q.sy * skY];
      const start = geb.find((q) => q.typ === "start");
      // Wege zwischen Nachbarn (dezent)
      g.strokeStyle = "rgba(230,210,170,0.12)"; g.lineWidth = 1.5;
      for (const q of geb) for (const nb of q.nachbarn || []) { const o = geb.find((x) => x.id === nb); if (!o || o.id < q.id) continue; const [ax, ay] = pos(q), [bx, by] = pos(o); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
      const FARBEN = { start: ["#e6bc52", "#3a2c10"], raben: ["#c8503c", "#2a0f0c"], waechter: ["#7fb4d4", "#0f2230"], neutral: ["#8fae6a", "#1c2412"], gesperrt: ["#7a7068", "#1a1714"] };
      const puls = 0.5 + 0.5 * Math.sin(now * 0.006);
      // Ziel-Pfeile vom Langhaus
      if (sz.fokus === "ziele" && start) {
        const ziele = geb.filter((q) => q.ziel).sort((a, b) => a.ziel - b.ziel);
        ziele.forEach((q, i) => {
          const a = Math.max(0, Math.min(1, p * (ziele.length + 1) - i * 0.8));
          if (a <= 0) return;
          const [ax, ay] = pos(start), [bx, by] = pos(q), ex = ax + (bx - ax) * a, ey = ay + (by - ay) * a;
          g.save(); g.strokeStyle = "#ffd88a"; g.lineWidth = 4; g.setLineDash([10, 8]); g.lineDashOffset = -now * 0.03;
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(ex, ey); g.stroke(); g.restore();
          if (a >= 1) { const w = Math.atan2(by - ay, bx - ax), sx2 = bx - Math.cos(w) * (rr + 6), sy2 = by - Math.sin(w) * (rr + 6);
            g.fillStyle = "#ffd88a"; g.beginPath(); g.moveTo(sx2, sy2); g.lineTo(sx2 - Math.cos(w - 0.5) * 16, sy2 - Math.sin(w - 0.5) * 16); g.lineTo(sx2 - Math.cos(w + 0.5) * 16, sy2 - Math.sin(w + 0.5) * 16); g.closePath(); g.fill(); }
        });
      }
      // Gebiete
      g.textAlign = "center"; g.textBaseline = "middle";
      for (const q of geb) {
        const [x, y] = pos(q), [rand2, innen] = FARBEN[q.typ] || FARBEN.neutral;
        const hervor = sz.fokus === "ziele" ? !!q.ziel || q.typ === "start" : q.typ !== "neutral";
        g.globalAlpha = hervor ? 1 : 0.45;
        if (hervor && (q.ziel || q.typ === "raben" || q.typ === "waechter")) {
          const farbe = q.ziel && sz.fokus === "ziele" ? "rgba(255,216,138,A)" : q.typ === "raben" ? "rgba(200,80,60,A)" : "rgba(127,180,212,A)";
          schein(x, y, rr * 2.2, farbe, 0.35 + 0.35 * puls);
        }
        g.fillStyle = innen; g.strokeStyle = rand2; g.lineWidth = q.typ === "start" || (q.ziel && sz.fokus === "ziele") ? 4 : 2.5;
        g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); g.stroke();
        g.font = Math.round(rr * 0.95) + "px sans-serif"; g.fillText(q.icon || "•", x, y + 1);
        const fs = Math.round(Math.max(10, Math.min(15, W * 0.028)));
        g.font = "800 " + fs + "px 'Nunito', sans-serif";
        g.fillStyle = "#f2e6cf"; g.shadowColor = "rgba(0,0,0,.85)"; g.shadowBlur = 5;
        // Name unter dem Kreis – liegt dort ein anderes Gebiet, darüber
        const breit = g.measureText(q.name).width / 2 + 4;
        const drunter = geb.some((o) => o !== q && (() => { const [ox, oy] = pos(o); return Math.abs(ox - x) < breit + rr && oy > y && oy - y < rr * 2 + fs + 6; })());
        g.fillText(q.name, x, drunter ? y - rr - fs * 0.7 : y + rr + fs * 0.75);
        g.shadowBlur = 0;
        if (q.ziel && sz.fokus === "ziele") {   // Zielnummer
          g.fillStyle = "#e6bc52"; g.beginPath(); g.arc(x + rr * 0.8, y - rr * 0.8, 11, 0, TAU); g.fill();
          g.fillStyle = "#1a1208"; g.font = "900 13px 'Nunito', sans-serif"; g.fillText(String(q.ziel), x + rr * 0.8, y - rr * 0.8 + 1);
        }
        g.globalAlpha = 1;
      }
      // Kompass
      const kx = rand * 0.5 + 30, ky = unten - 18;   // Kompass unten links (oben rechts sitzt „Überspringen“)
      g.strokeStyle = "#e6bc52"; g.fillStyle = "#e6bc52"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(kx, ky - 18); g.lineTo(kx + 7, ky + 4); g.lineTo(kx, ky); g.lineTo(kx - 7, ky + 4); g.closePath(); g.fill();
      g.font = "900 14px 'Nunito', sans-serif"; g.fillText("N", kx, ky - 28);
    }

    // Nebelschwaden (Fjord/Hafen): weiche Ellipsen, die langsam treiben; yA..yB = Höhenband (Anteil von H)
    function nebelband(now, yA, yB, anzahl, a, farbe = "rgba(170,190,205,A)", tempo = 0.012, seed = 0) {
      for (let i = 0; i < anzahl; i++) {
        const sp = 0.4 + h(seed + i * 3) * 0.9, bw = W * (0.35 + h(seed + i + 5) * 0.4);
        const x = ((h(seed + i) * (W + bw * 2) + now * tempo * sp) % (W + bw * 2)) - bw;
        const y = H * (yA + (yB - yA) * h(seed + i + 9)) + Math.sin(now * 0.0004 + i * 2) * 8;
        g.save(); g.translate(x, y); g.scale(1, 0.18);
        const rg = g.createRadialGradient(0, 0, 0, 0, 0, bw * 0.5);
        rg.addColorStop(0, farbe.replace("A", (a * (0.6 + 0.4 * h(seed + i + 13))).toFixed(3))); rg.addColorStop(1, farbe.replace("A", 0));
        g.fillStyle = rg; g.beginPath(); g.arc(0, 0, bw * 0.5, 0, TAU); g.fill(); g.restore();
      }
    }
    // Wikinger-Langschiff mit Drachenkopf und gestreiftem Segel; (x, y) = Wasserlinie Mitte, s = Größe, r = +1 nach rechts / -1 nach links
    function langschiff(x, y, s, r, now, ph, o = {}) {
      const { rumpf = "#241a14", segel = ["#8e2a24", "#d8c9a6"], fackel = false, segelHoch = 1, schilde = true } = o;
      const wipp = Math.sin(now * 0.0016 + ph) * 0.025, heb = Math.sin(now * 0.0021 + ph * 1.7) * 2.5 * s;
      g.save(); g.translate(x, y + heb); g.scale(r * s, s); g.rotate(wipp);
      // Mast + Segel
      g.fillStyle = "#1a1210"; g.fillRect(-3, -150 * segelHoch, 6, 150 * segelHoch);
      if (segelHoch > 0.3) {
        const sw = Math.sin(now * 0.0023 + ph) * 3, top = -142 * segelHoch, bot = -62 * segelHoch;
        g.fillStyle = "#1a1210"; g.fillRect(-46, top - 3, 92, 4);
        for (let i = 0; i < 6; i++) {
          g.fillStyle = segel[i % 2];
          const xa = -44 + i * 14.7, xb = xa + 14.7;
          g.beginPath(); g.moveTo(xa, top); g.lineTo(xb, top); g.lineTo(xb + sw * 0.6, bot); g.quadraticCurveTo((xa + xb) / 2 + sw, bot + 7, xa + sw * 0.6, bot); g.closePath(); g.fill();
        }
        g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 1; g.strokeRect(-44, top, 88, bot - top);
      }
      // Rumpf mit steil aufgebogenem Bug (rechts) und Heck (links)
      g.fillStyle = rumpf; g.beginPath();
      g.moveTo(-86, -34); g.quadraticCurveTo(-82, -6, -60, 6); g.lineTo(60, 6); g.quadraticCurveTo(84, -4, 92, -40);
      g.lineTo(86, -40); g.quadraticCurveTo(70, -14, 50, -12); g.lineTo(-56, -12); g.quadraticCurveTo(-76, -14, -80, -34); g.closePath(); g.fill();
      g.fillStyle = "#3a2a1e"; g.beginPath(); g.moveTo(-80, -14); g.quadraticCurveTo(0, -4, 84, -16); g.lineTo(86, -12); g.quadraticCurveTo(0, 0, -78, -8); g.closePath(); g.fill();
      if (schilde) for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? "#c9a24a" : "#7a2a22"; g.beginPath(); g.arc(-48 + i * 17, -13, 6, 0, TAU); g.fill(); g.strokeStyle = "#0e0a08"; g.lineWidth = 1; g.stroke(); }
      // Drachenkopf am Bug
      g.strokeStyle = rumpf; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(88, -34); g.quadraticCurveTo(98, -56, 94, -68); g.stroke();
      g.fillStyle = rumpf; g.beginPath(); g.moveTo(88, -66); g.quadraticCurveTo(98, -80, 112, -72); g.lineTo(106, -64); g.lineTo(112, -60); g.quadraticCurveTo(98, -56, 90, -60); g.closePath(); g.fill();
      g.fillStyle = "#e6bc52"; g.beginPath(); g.arc(98, -69, 1.8, 0, TAU); g.fill();
      // Heck-Schwanz
      g.beginPath(); g.moveTo(-84, -34); g.quadraticCurveTo(-92, -52, -84, -58); g.lineTo(-80, -50); g.quadraticCurveTo(-82, -42, -78, -34); g.fill();
      // Ruder
      g.fillStyle = "#1a1210"; g.fillRect(-84, -30, 4, 34);
      if (fackel) {
        const fl = 0.85 + 0.15 * Math.sin(now * 0.017 + ph * 3);
        g.fillStyle = "#1a1210"; g.fillRect(105, -62, 3, 14);
        schein(106, -68, 46 * fl, "rgba(255,170,80,A)", 0.55 * fl);
        g.fillStyle = FARBE.glut; flamme(106.5, -62, 5 * fl, 13 * fl); g.fillStyle = FARBE.hell; flamme(106.5, -62, 2.5, 7 * fl);
      }
      g.restore();
    }
    // Spiegelung eines Schiffs im Wasser (gestauchter, blasser Abdruck)
    function schiffspiegel(x, y, s, r, now, ph, o, a = 0.25) {
      // an der Wasserlinie wl spiegeln (gestaucht auf 45 %): wl bleibt, alles darüber erscheint darunter
      const wl = y + 4 * s;
      g.save(); g.globalAlpha = a; g.translate(0, wl * 1.45); g.scale(1, -0.45); langschiff(x, y, s, r, now, ph, { ...o, fackel: false }); g.restore(); g.globalAlpha = 1;
    }
    // Marktstand mit rot-creme gestreiftem Vordach (wie der Handelsposten im Spiel)
    function marktstand(x, y, w2, hh, now, ph, ware = 0) {
      g.fillStyle = "#2a1d14"; g.fillRect(x - w2 + 4, y - hh, 5, hh); g.fillRect(x + w2 - 9, y - hh, 5, hh);
      g.fillStyle = "#3b2a1c"; g.fillRect(x - w2 + 6, y - hh * 0.45, w2 * 2 - 12, 7); g.fillRect(x - w2 + 8, y - hh * 0.45 + 7, w2 * 2 - 16, hh * 0.45 - 7);
      const n = 8, bw = (w2 * 2 + 10) / n, wo = Math.sin(now * 0.002 + ph) * 1.5;
      for (let i = 0; i < n; i++) {
        g.fillStyle = i % 2 ? "#e6d3a8" : "#a8352c";
        const xa = x - w2 - 5 + i * bw;
        g.beginPath(); g.moveTo(xa + 4, y - hh - 24); g.lineTo(xa + bw + 4, y - hh - 24); g.lineTo(xa + bw + 8, y - hh + 2); g.lineTo(xa + 8, y - hh + 2); g.closePath(); g.fill();
        g.beginPath(); g.moveTo(xa + 8, y - hh + 2); g.lineTo(xa + bw + 8, y - hh + 2); g.lineTo(xa + bw / 2 + 8, y - hh + 11 + wo); g.closePath(); g.fill();
      }
      // Ware auf dem Tisch
      const ty = y - hh * 0.45;
      for (let i = 0; i < 5; i++) {
        const wx = x - w2 + 16 + i * ((w2 * 2 - 32) / 4);
        if (ware === 0) { g.fillStyle = ["#b8602c", "#7a8a4a", "#c8a24a", "#8a3a30", "#7a8a4a"][i]; g.beginPath(); g.arc(wx, ty - 5, 6, 0, TAU); g.fill(); }
        else { g.fillStyle = ["#9aa6ae", "#c8702f", "#cfd3d8", "#6a7a82", "#c8702f"][i]; g.fillRect(wx - 6, ty - 9 - (i % 2) * 3, 12, 9 + (i % 2) * 3); }
      }
    }
    const fass = (x, y, s) => { g.fillStyle = "#4a3320"; g.beginPath(); g.moveTo(x - 11 * s, y); g.quadraticCurveTo(x - 15 * s, y - 15 * s, x - 11 * s, y - 30 * s); g.lineTo(x + 11 * s, y - 30 * s); g.quadraticCurveTo(x + 15 * s, y - 15 * s, x + 11 * s, y); g.closePath(); g.fill(); g.fillStyle = "#8a8f94"; g.fillRect(x - 13 * s, y - 24 * s, 26 * s, 3 * s); g.fillRect(x - 13 * s, y - 8 * s, 26 * s, 3 * s); g.fillStyle = "#5a4430"; g.beginPath(); g.ellipse(x, y - 30 * s, 11 * s, 3 * s, 0, 0, TAU); g.fill(); };
    const kiste = (x, y, s) => { g.fillStyle = "#5a4128"; g.fillRect(x - 13 * s, y - 22 * s, 26 * s, 22 * s); g.strokeStyle = "#2a1d12"; g.lineWidth = 2; g.strokeRect(x - 13 * s, y - 22 * s, 26 * s, 22 * s); g.beginPath(); g.moveTo(x - 13 * s, y - 22 * s); g.lineTo(x + 13 * s, y); g.moveTo(x + 13 * s, y - 22 * s); g.lineTo(x - 13 * s, y); g.stroke(); };
    const sack = (x, y, s) => { g.fillStyle = "#b8a276"; g.beginPath(); g.moveTo(x - 11 * s, y); g.quadraticCurveTo(x - 14 * s, y - 14 * s, x - 5 * s, y - 22 * s); g.lineTo(x + 5 * s, y - 22 * s); g.quadraticCurveTo(x + 14 * s, y - 14 * s, x + 11 * s, y); g.closePath(); g.fill(); g.fillStyle = "#6a5a3c"; g.fillRect(x - 6 * s, y - 22 * s, 12 * s, 3 * s); };
    const laterne = (x, y, now, ph) => {
      const fl = 0.8 + 0.2 * Math.sin(now * 0.013 + ph) * Math.sin(now * 0.0071 + ph * 2);
      schein(x, y, 80 * fl, "rgba(255,190,100,A)", 0.55 * fl);
      g.strokeStyle = "#1a1210"; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x, y - 7); g.stroke();
      g.fillStyle = "#2a1d14"; g.fillRect(x - 6, y - 7, 12, 3); g.fillRect(x - 6, y + 6, 12, 3);
      g.fillStyle = "rgba(255,214,140," + (0.7 + 0.3 * fl) + ")"; g.fillRect(x - 4, y - 4, 8, 10);
    };

    function motiv(m, p, now, sz) {
      const cx = W / 2, cy = H * 0.48;
      switch (m) {
        case "karte": lagekarte(sz, p, now); break;
        case "glut": {   // das Herdfeuer der Ahnen
          g.fillStyle = verlauf("#0c0a10", "#07060a"); g.fillRect(0, 0, W, H);
          funken(now, 1);
          const gl = 1 - p * 0.35;
          schein(cx, cy, 240 * gl, "rgba(255,180,90,A)", 0.5 * gl);
          g.strokeStyle = "#3a2a1c"; g.lineWidth = 12; g.lineCap = "round";
          g.beginPath(); g.moveTo(cx - 46, cy + 34); g.lineTo(cx + 46, cy + 20); g.moveTo(cx - 40, cy + 24); g.lineTo(cx + 48, cy + 36); g.stroke();
          feuer(cx, cy + 20, gl, now); break;
        }
        case "frost": {  // Frost kriecht heran, Augen im Dunkel
          g.fillStyle = verlauf("#0b1018", "#06080c"); g.fillRect(0, 0, W, H);
          berge(3, H * 0.7, H * 0.32, "#101822", 6, true);
          schnee(now, 0.8, 0.6);
          g.fillStyle = "rgba(70,120,165," + (0.12 + 0.25 * p).toFixed(3) + ")"; g.fillRect(0, 0, W, H);
          for (const [e, sx, sy] of [[0, 1, 1], [1, -1, 1], [2, 1, -1], [3, -1, -1]]) {
            const ex = sx > 0 ? 0 : W, ey = sy > 0 ? 0 : H;
            for (let i = 0; i < 7; i++) { const s = (0.3 + p) * (0.5 + h(e * 7 + i)); const L = (70 + h(i + e) * 130) * s, ox = ex + sx * (20 + i * 46), oy = ey + sy * (30 + h(i * 3 + e) * 70);
              g.fillStyle = "rgba(180,220,245," + Math.min(0.5, 0.5 * s) + ")"; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + sx * L * 0.5, oy + sy * L * 0.2); g.lineTo(ox + sx * L * 0.2, oy + sy * L * 0.5); g.closePath(); g.fill(); }
          }
          g.globalAlpha = Math.min(1, p * 2) * (0.6 + 0.4 * Math.sin(now * 0.006)); g.fillStyle = FARBE.frost;
          for (const [ax, ay] of [[W * 0.22, H * 0.58], [W * 0.78, H * 0.62], [W * 0.62, H * 0.52], [W * 0.38, H * 0.64]]) { g.beginPath(); g.arc(ax - 6, ay, 3, 0, TAU); g.arc(ax + 6, ay, 3, 0, TAU); g.fill(); }
          g.globalAlpha = 1; break;
        }
        case "pforte": case "siegel": {   // versiegelte Pforte – beim Siegel bricht sie auf
          g.fillStyle = verlauf("#140b0a", "#08060a"); g.fillRect(0, 0, W, H);
          funken(now, m === "siegel" ? 0.5 + p : 0.4);
          const puls = 0.55 + 0.45 * Math.sin(now * 0.004), auf = m === "siegel" ? Math.max(0, (p - 0.35) / 0.65) : 0;
          const gx = cx, gy = cy + 50;
          schein(gx, gy - 40, 220 + auf * 300, "rgba(240,135,44,A)", 0.28 * puls + auf * 0.5);
          g.fillStyle = "#241f1c"; g.fillRect(gx - 70, gy - 150, 34, 170); g.fillRect(gx + 36, gy - 150, 34, 170);
          g.fillStyle = "#2f2824"; g.fillRect(gx - 82, gy - 168, 164, 26);
          g.fillStyle = auf > 0 ? "rgba(255,170,80," + (0.4 + auf * 0.6) + ")" : "#120d0b"; g.fillRect(gx - 36, gy - 150, 72, 170);
          g.globalAlpha = puls * (1 - auf); g.strokeStyle = FARBE.glut; g.lineWidth = 4; g.lineCap = "round";
          for (let i = 0; i < 4; i++) { const y = gy - 130 + i * 34; g.beginPath(); g.moveTo(gx - 18, y); g.lineTo(gx + 6, y + 12); g.lineTo(gx - 4, y + 20); g.stroke(); }
          g.globalAlpha = 1 - auf;
          g.strokeStyle = "#c9ccd2"; g.lineWidth = 6; g.beginPath(); g.arc(gx, gy - 66 + auf * 40, 14, Math.PI, 0); g.stroke();
          g.fillStyle = "#e0a24a"; g.fillRect(gx - 18, gy - 56 + auf * 40, 36, 30);
          g.globalAlpha = 1;
          if (auf > 0) { g.fillStyle = "rgba(255,240,200," + auf * 0.25 + ")"; g.fillRect(0, 0, W, H); }
          break;
        }
        case "wanderung": {   // der Clan zieht durch den Schnee nach Süden
          g.fillStyle = verlauf("#2a3a4a", "#c8b49a"); g.fillRect(0, 0, W, H);
          berge(11, H * 0.6, H * 0.3, "#3a4656", 8, true);
          berge(17, H * 0.74, H * 0.16, "#1e252c", 6);
          g.fillStyle = "#e8eef2"; g.fillRect(0, H * 0.78, W, H * 0.22);
          schnee(now, 0.5, 0.2);
          // gemächlich (Meldung 17.12.2026: „laufen viel zu schnell“): nur gut ein Drittel des Bildes je Szene, mit Gehwippen
          const x0 = W * 0.24 + W * 0.36 * p;
          for (let i = 0; i < 7; i++) figur(x0 - i * 34, H * 0.82 + (i % 2) * 6 - Math.abs(Math.sin(now * 0.005 + i * 1.7)) * 2.5, 1, "#141110", i === 0);
          banner(x0 + 16, H * 0.82, 70, now, "#e6bc52"); break;
        }
        case "dorf": {   // Dorf im Morgengrauen
          g.fillStyle = verlauf("#3a2416", "#c88a4a", H * 0.72); g.fillRect(0, 0, W, H);
          schein(W * 0.5, H * 0.62, 280, "rgba(255,210,130,A)", 0.7);
          berge(23, H * 0.64, H * 0.18, "#2a1c14", 7);
          g.fillStyle = "#141a12"; g.fillRect(0, H * 0.64, W, H * 0.4);
          huette(W * 0.36, H * 0.66, 34, 60); huette(W * 0.5, H * 0.66, 26, 46); huette(W * 0.63, H * 0.66, 30, 54); huette(W * 0.75, H * 0.66, 22, 38);
          feuer(W * 0.5, H * 0.7, 0.35, now);
          for (let i = 0; i < 3; i++) { g.globalAlpha = 0.25; g.fillStyle = "#cfc4b4"; g.beginPath(); g.arc(W * (0.36 + i * 0.14), H * 0.5 - ((now * 0.02 + i * 40) % 80), 8 + i * 2, 0, TAU); g.fill(); }
          g.globalAlpha = 1; break;
        }
        case "erz": {   // Erzberg mit Spitzhacke und Funken
          g.fillStyle = verlauf("#1a1410", "#0a0706"); g.fillRect(0, 0, W, H);
          berge(31, H * 0.78, H * 0.45, "#2b2520", 5);
          for (let i = 0; i < 14; i++) { const x = W * (0.15 + h(i) * 0.7), y = H * (0.5 + h(i + 3) * 0.28); g.fillStyle = h(i + 9) > 0.5 ? "#c8702f" : "#cfd3d8"; g.beginPath(); g.arc(x, y, 4 + h(i + 5) * 5, 0, TAU); g.fill(); }
          const hg = Math.sin(now * 0.008) * 0.6;
          g.save(); g.translate(cx + 40, H * 0.62); g.rotate(-0.6 + hg); g.fillStyle = "#6b5238"; g.fillRect(-4, -70, 8, 80); g.fillStyle = "#9aa0a6"; g.beginPath(); g.moveTo(-34, -70); g.quadraticCurveTo(0, -88, 34, -70); g.lineTo(0, -62); g.closePath(); g.fill(); g.restore();
          if (Math.sin(now * 0.008) > 0.85) { g.fillStyle = FARBE.hell; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(cx + 10 + (h(k + Math.floor(now / 90)) - 0.5) * 50, H * 0.6 + (h(k * 3 + Math.floor(now / 90)) - 0.5) * 30, 2, 0, TAU); g.fill(); } }
          break;
        }
        case "raben": {   // Rabenbanner auf dem Fels, Raben kreisen
          g.fillStyle = verlauf("#2a1418", "#0a0708"); g.fillRect(0, 0, W, H);
          schein(W * 0.7, H * 0.3, 200, "rgba(200,60,40,A)", 0.25);
          berge(41, H * 0.75, H * 0.38, "#160f11", 5);
          banner(W * 0.42, H * 0.5, 110, now); banner(W * 0.58, H * 0.46, 130, now); banner(W * 0.72, H * 0.52, 100, now);
          for (let i = 0; i < 9; i++) { const a = now * 0.0006 * (0.6 + h(i)) + h(i + 2) * TAU, r = 80 + h(i + 4) * 160; rabe(W * 0.55 + Math.cos(a) * r, H * 0.28 + Math.sin(a) * r * 0.35, 0.8 + h(i + 6) * 0.6, now, i); }
          for (let i = 0; i < 6; i++) figur(W * (0.36 + i * 0.06), H * 0.8, 1.1, "#0c0809", true);
          break;
        }
        case "esse": {   // Schmelze und Schmiede: Erz → Ofen → Klinge
          g.fillStyle = verlauf("#1a0f0a", "#0a0706"); g.fillRect(0, 0, W, H);
          funken(now, 0.8);
          const et = [[W * 0.28, "erz"], [W * 0.5, "ofen"], [W * 0.72, "klinge"]];
          for (let i = 0; i < 3; i++) { const [x, art] = et[i]; const a = Math.min(1, Math.max(0, p * 3.2 - i)); if (a <= 0) continue;
            g.save(); g.globalAlpha = a; g.translate(x, cy); const s = 0.8 + a * 0.3; g.scale(s, s);
            if (art === "erz") { g.fillStyle = "#5a5148"; g.beginPath(); g.moveTo(-34, 26); g.lineTo(34, 26); g.lineTo(22, -18); g.lineTo(-24, -14); g.closePath(); g.fill(); g.fillStyle = "#c8702f"; for (const [ox, oy] of [[-6, 2], [10, -2], [2, 12]]) { g.beginPath(); g.arc(ox, oy, 5, 0, TAU); g.fill(); } g.fillStyle = "#cfd3d8"; g.beginPath(); g.arc(-14, 14, 4, 0, TAU); g.fill(); }
            else if (art === "ofen") { g.fillStyle = "#2b2622"; g.fillRect(-30, -34, 60, 62); g.fillStyle = "#120d0b"; g.fillRect(-16, -6, 32, 34); g.fillStyle = "rgba(240,135,44," + (0.6 + 0.4 * Math.sin(now * 0.01)) + ")"; g.fillRect(-14, 4, 28, 24); g.fillStyle = "#c8893a"; g.fillRect(-12, 32, 24, 8); }
            else { g.fillStyle = "#3a332c"; g.beginPath(); g.moveTo(-36, 20); g.lineTo(36, 20); g.lineTo(30, 6); g.lineTo(-30, 6); g.closePath(); g.fill(); g.fillRect(-8, 20, 16, 16); g.strokeStyle = "#d9a35a"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(-4, 2); g.lineTo(18, -40); g.stroke();
              const hg = Math.sin(now * 0.02) * 10; g.strokeStyle = "#6b5238"; g.lineWidth = 9; g.beginPath(); g.moveTo(-30, -20 + hg); g.lineTo(2, 0); g.stroke(); g.fillStyle = "#4a4a4a"; g.fillRect(-40, -30 + hg, 22, 16); }
            g.restore(); }
          break;
        }
        case "festung": {   // Wachtürme und Heer vor dem Rabenfels
          g.fillStyle = verlauf("#30241c", "#0c0908"); g.fillRect(0, 0, W, H);
          berge(51, H * 0.5, H * 0.3, "#1c1416", 4);
          banner(W * 0.5, H * 0.32, 60, now);
          g.fillStyle = "#151210"; g.fillRect(0, H * 0.72, W, H * 0.3);
          for (const x of [0.2, 0.8]) { g.fillStyle = "#1e1814"; g.fillRect(W * x - 18, H * 0.72 - 120, 36, 120); g.fillRect(W * x - 26, H * 0.72 - 132, 52, 16); banner(W * x, H * 0.72 - 132, 40, now, "#3f6aa0"); }
          const schritt = p * 60;
          for (let i = 0; i < 12; i++) figur(W * (0.3 + (i % 6) * 0.08) + schritt * 0.3, H * (0.8 + Math.floor(i / 6) * 0.06), 1, "#0b0908", true);
          break;
        }
        case "pass": {   // Schneesturm am Pass
          g.fillStyle = verlauf("#5a6a7a", "#dfe7ee"); g.fillRect(0, 0, W, H);
          berge(61, H * 0.55, H * 0.4, "#6a7a8a", 5, true);
          berge(67, H * 0.75, H * 0.3, "#3a4652", 4, true);
          g.fillStyle = "#eef3f7"; g.fillRect(0, H * 0.8, W, H * 0.2);
          for (let i = 0; i < 5; i++) figur(W * 0.3 + i * 30 + p * 80, H * 0.84, 0.9, "#232a30");
          schnee(now, 1.4, 2.2);
          g.fillStyle = "rgba(255,255,255,0.18)"; g.fillRect(0, 0, W, H); break;
        }
        case "frostherz": {   // riesige Eisbestie mit pulsierendem Herz
          if (missionId === "m10_eisriese") {   // Mission 10: der Eisriese – dieselbe Zeichnung wie im Spiel, von unten, halb im Schatten, mit leuchtenden Augen und Kristall
            g.fillStyle = verlauf("#0b1622", "#04070b"); g.fillRect(0, 0, W, H);
            const hh = Math.min(H * 0.8, W * 0.9) * (1 + 0.06 * p), fy = H * 1.03, kk = hh / 100, ex = cx + 3.2 * kk, pu = 0.5 + 0.5 * Math.sin(now * 0.004);
            schein(cx, H * 0.5, Math.max(W, H) * 0.5, "rgba(90,150,200,A)", 0.22);   // fahles Licht hinter ihm
            zeichneEisriese(g, cx, fy, hh, { pose: "stehen", blick: "rechts", t: now, augen: 1 });
            const dunkel = g.createLinearGradient(0, 0, W, 0);   // links liegt er im Schatten, rechts fällt noch Licht auf ihn
            dunkel.addColorStop(0, "rgba(3,6,10,.86)"); dunkel.addColorStop(0.55, "rgba(3,6,10,.52)"); dunkel.addColorStop(1, "rgba(3,6,10,.28)");
            g.fillStyle = dunkel; g.fillRect(0, 0, W, H);
            const boden = g.createLinearGradient(0, H * 0.6, 0, H); boden.addColorStop(0, "rgba(3,6,10,0)"); boden.addColorStop(1, "rgba(3,6,10,.75)"); g.fillStyle = boden; g.fillRect(0, H * 0.6, W, H * 0.4);
            for (const sx of [-1, 1]) schein(ex + sx * 4.8 * kk, fy - 89.3 * kk, 13 * kk + pu * 2, "rgba(120,225,255,A)", 0.8);   // Augen leuchten durch den Schatten
            schein(cx + 1.9 * kk, fy - 57 * kk, 26 * kk, "rgba(150,225,255,A)", 0.4 + pu * 0.2);   // Rumpfkristall
            g.fillStyle = "#eafcff"; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(ex + sx * 4.8 * kk, fy - 89.3 * kk, 2.4 * kk, 1.3 * kk, sx * 0.3, 0, TAU); g.fill(); }
            schnee(now, 1.1, 0.5);   // das Schneetreiben bleibt, vor ihm
            break;
          }
          g.fillStyle = verlauf("#0a1420", "#04070b"); g.fillRect(0, 0, W, H);
          schnee(now, 0.6, 0.4);
          const puls = 0.5 + 0.5 * Math.sin(now * 0.005);
          g.fillStyle = "#1a2c3c"; g.beginPath(); g.moveTo(cx - 180, H * 0.85); g.quadraticCurveTo(cx - 170, H * 0.3, cx, H * 0.22); g.quadraticCurveTo(cx + 170, H * 0.3, cx + 180, H * 0.85); g.closePath(); g.fill();
          g.fillStyle = "#2a4458"; for (let i = 0; i < 6; i++) { const x = cx - 130 + i * 52; g.beginPath(); g.moveTo(x, H * 0.36); g.lineTo(x + 20, H * 0.12 - h(i) * 40); g.lineTo(x + 34, H * 0.36); g.closePath(); g.fill(); }
          schein(cx, H * 0.52, 120 + puls * 40, "rgba(140,210,255,A)", 0.55 + puls * 0.3);
          g.fillStyle = "#e8f6ff"; g.beginPath(); g.moveTo(cx, H * 0.46); g.lineTo(cx + 24, H * 0.52); g.lineTo(cx, H * 0.6); g.lineTo(cx - 24, H * 0.52); g.closePath(); g.fill();
          g.fillStyle = "#ff5a40"; for (const dx of [-60, 60]) { g.beginPath(); g.arc(cx + dx, H * 0.38, 7, 0, TAU); g.fill(); }
          break;
        }
        case "gluttal": {   // glühendes Tal mit Lavaadern
          g.fillStyle = verlauf("#2a120c", "#0a0505"); g.fillRect(0, 0, W, H);
          funken(now, 1.2);
          schein(cx, H * 0.75, 380, "rgba(255,120,40,A)", 0.45);
          berge(71, H * 0.62, H * 0.32, "#1a0d0a", 6);
          g.fillStyle = "#120807"; g.fillRect(0, H * 0.7, W, H * 0.3);
          g.strokeStyle = "rgba(255,140,50," + (0.6 + 0.3 * Math.sin(now * 0.003)) + ")"; g.lineWidth = 4; g.lineCap = "round";
          for (let i = 0; i < 6; i++) { g.beginPath(); let x = W * h(i + 20), y = H * 0.72; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (h(i * 7 + k) - 0.5) * 80; y += 30; g.lineTo(x, y); } g.stroke(); }
          break;
        }
        case "klamm": {   // schmale Klamm im Gebirge: hohe Felswände, Himmelsspalt, Rabenleute ziehen in die Tiefe
          const u = Math.min(W / 900, H / 560), yf = H * 0.5;   // yf = Ende der Klamm (Fluchtpunkt)
          const bg = g.createLinearGradient(0, 0, 0, H);   // Himmel oben, Licht am Klammende, darunter weich in dunklen Boden
          bg.addColorStop(0, "#34475a"); bg.addColorStop(yf / H, "#9fb2c0"); bg.addColorStop(Math.min(1, yf / H + 0.22), "#1b252e"); bg.addColorStop(1, "#0a1016");
          g.fillStyle = bg; g.fillRect(0, 0, W, H);
          schein(cx, yf - H * 0.04, W * 0.3, "rgba(220,232,240,A)", 0.5);   // fahles Licht am Ende der Klamm
          schnee(now, 0.35, 0.1);   // Schneetreiben nur im Spalt (die Wände werden danach darübergezeichnet)
          // Wand: Kante je Höhe von innen (a) nach außen (b) bis zum Bildrand; Schichten mit Rissen, Kanten, helleren Graten
          const wand = (seite, seed, a, b, farbe, ymax) => {
            g.fillStyle = farbe; g.beginPath(); g.moveTo(cx + seite * W, ymax); g.lineTo(cx + seite * W, 0);
            const n = 12, pts = [];
            for (let i = 0; i <= n; i++) { const y = (i / n) * ymax, ex = cx + seite * (a + (b - a) * (i / n) + (h(seed + i) - 0.5) * W * 0.035); pts.push([ex, y]); g.lineTo(ex, y); }
            g.closePath(); g.fill();
            g.save(); g.clip();   // alles Weitere nur auf dem Fels
            const gr = g.createLinearGradient(cx + seite * a, 0, cx + seite * W * 0.5, 0); gr.addColorStop(0, "rgba(110,135,155,.3)"); gr.addColorStop(1, "rgba(110,135,155,0)");
            g.fillStyle = gr; g.fillRect(0, 0, W, ymax);   // zum Licht hin etwas heller, nach außen dunkler
            for (let i = 0; i < n; i++) {   // Felsflächen (Facetten) wechselnd heller/dunkler
              const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], w0 = W * (0.05 + h(seed + i * 5) * 0.12), w1 = W * (0.05 + h(seed + i * 5 + 1) * 0.12);
              g.fillStyle = h(seed + i * 7) > 0.5 ? "rgba(120,148,170,.09)" : "rgba(0,0,0,.22)";
              g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x1 + seite * w1, y1 + (h(seed + i) - 0.3) * H * 0.05); g.lineTo(x0 + seite * w0, y0 + (h(seed + i + 3) - 0.3) * H * 0.05); g.closePath(); g.fill();
            }
            g.lineCap = "round";
            for (let i = 0; i < 9; i++) {   // Risse (dunkel) und Grate (hell)
              const k = Math.floor(h(seed + i * 11) * n), [x0, y0] = pts[Math.min(n, k)], L = W * (0.05 + h(seed + i * 13) * 0.14);
              let x = x0 + seite * W * 0.01, y = y0 + H * 0.02; g.strokeStyle = i % 3 ? "rgba(0,0,0,.45)" : "rgba(140,165,185,.16)"; g.lineWidth = i % 3 ? 2 : 1.5; g.beginPath(); g.moveTo(x, y);
              for (let q = 0; q < 3; q++) { x += seite * L / 3; y += H * (0.04 + h(seed + i + q * 17) * 0.07); g.lineTo(x + (h(seed + i * 19 + q) - 0.5) * W * 0.02, y); }
              g.stroke();
            }
            g.restore();
            g.strokeStyle = "rgba(150,170,185,.3)"; g.lineWidth = 1.5; g.beginPath(); pts.forEach(([x, y], i) => { if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();   // hellere Felskante zum Licht
            return pts;
          };
          const schneeKante = (pts, dick) => {   // wenige dünne Schneereste direkt auf der Felskante zum Spalt
            g.strokeStyle = "rgba(226,236,244,.75)"; g.lineCap = "round"; g.lineWidth = Math.max(2, dick * 0.45);
            for (let i = 1; i < pts.length - 1; i++) { if (h(i * 3 + dick) < 0.72) continue; const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
              g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + (x1 - x0) * 0.6, y0 + (y1 - y0) * 0.6); g.stroke(); }
          };
          for (const sd of [-1, 1]) { const pf = wand(sd, 140 + sd * 7, W * 0.055, W * 0.075, "#34424f", H * 0.8); schneeKante(pf, 3 * u + 2); }
          nebelband(now, 0.4, 0.62, 3, 0.4, "rgba(200,216,228,A)", 0.005, 120);
          for (const sd of [-1, 1]) { const pm = wand(sd, 150 + sd * 5, W * 0.08, W * 0.14, "#202b36", H * 0.92); schneeKante(pm, 4 * u + 2); }
          for (const sd of [-1, 1]) { const pn = wand(sd, 160 + sd * 3, W * 0.115, W * 0.24, "#0f161d", H); schneeKante(pn, 6 * u + 2); }
          // Boden der Klamm: dunkler Fels mit schmalem Schneepfad; oben weich ausgeblendet (kein Rand am Klammende)
          const bo = g.createLinearGradient(0, yf - H * 0.05, 0, yf + H * 0.16); bo.addColorStop(0, "rgba(22,31,40,0)"); bo.addColorStop(1, "rgba(18,26,34,1)");
          g.fillStyle = bo; g.beginPath(); g.moveTo(cx - W * 0.075, yf - H * 0.05); g.lineTo(cx + W * 0.075, yf - H * 0.05); g.lineTo(cx + W * 0.24, H); g.lineTo(cx - W * 0.24, H); g.closePath(); g.fill();
          const pf2 = g.createLinearGradient(0, yf - H * 0.02, 0, yf + H * 0.25); pf2.addColorStop(0, "rgba(170,190,205,0)"); pf2.addColorStop(1, "rgba(150,170,186,.38)");
          g.fillStyle = pf2; g.beginPath(); g.moveTo(cx - W * 0.01, yf - H * 0.02); g.lineTo(cx + W * 0.01, yf - H * 0.02); g.lineTo(cx + W * 0.11, H); g.lineTo(cx - W * 0.11, H); g.closePath(); g.fill();
          nebelband(now, yf / H - 0.05, yf / H + 0.08, 5, 0.45, "rgba(175,195,210,A)", 0.01, 230);   // Nebel verwischt das Klammende
          const fg = g.createLinearGradient(0, yf - H * 0.07, 0, yf + H * 0.12); fg.addColorStop(0, "rgba(170,190,205,0)"); fg.addColorStop(0.45, "rgba(170,190,205,.3)"); fg.addColorStop(1, "rgba(170,190,205,0)");
          g.fillStyle = fg; g.fillRect(0, yf - H * 0.07, W, H * 0.19);
          // Rabenleute: ziehen mit schwarz-rotem Banner in die Tiefe und werden kleiner
          const nz = 7, e = 1 - Math.pow(1 - p, 1.6);
          for (let i = nz - 1; i >= 0; i--) {
            const t = Math.min(0.98, 0.12 + 0.8 * e + i * 0.032), sc = (1.35 - 1.1 * t) * Math.max(1.6, u * 1.2);
            const y = yf + (H * 0.77 - yf) * Math.pow(1 - t, 1.25), x = cx + (h(i + 170) - 0.5) * W * 0.05 * (1 - t) * 4 + Math.sin(now * 0.0004 + i) * 2;
            g.save(); g.globalAlpha = 1 - t * 0.35; figur(x, y - Math.abs(Math.sin(now * 0.006 + i * 1.7)) * 2 * sc, sc, "#080607", i % 2 === 0);
            if (i === 1) { g.translate(x + 8 * sc, y); g.scale(sc * 0.9, sc * 0.9); banner(0, 0, 80, now, "#7a1d1a"); }
            g.restore();
          }
          // Raben kreisen im Himmelsspalt
          for (let i = 0; i < 7; i++) { const a = now * 0.0009 * (0.6 + h(i + 180)) + h(i + 182) * TAU, r = W * 0.04 + h(i + 184) * W * 0.03;
            rabe(cx + Math.cos(a) * r, H * (0.1 + 0.1 * h(i + 186)) + Math.sin(a) * r * 0.5, 0.55 + h(i + 188) * 0.5, now, i); }
          // Nebel am Boden, leichtes Schneetreiben, kalte Dunkelheit
          nebelband(now, 0.5, 0.7, 6, 0.5, "rgba(165,188,205,A)", 0.012, 200);
          nebelband(now, 0.84, 0.98, 4, 0.4, "rgba(140,165,185,A)", 0.009, 215);
          g.fillStyle = "rgba(10,20,34," + (0.22 + 0.1 * p).toFixed(3) + ")"; g.fillRect(0, 0, W, H);
          break;
        }
        case "fjord": {   // Nebelfjord: dunkle Felswände, ruhiges Wasser, treibender Nebel; das Heer zieht zu Fuß am Ufer entlang
          const yh = H * 0.56, u = Math.min(W / 900, H / 560), e = 1 - Math.pow(1 - p, 2);
          g.fillStyle = verlauf("#27384a", "#9ab0bf", yh); g.fillRect(0, 0, W, yh + 1);
          schein(W * 0.5, yh - H * 0.08, W * 0.5, "rgba(210,225,235,A)", 0.4);
          berge(83, yh, H * 0.3, "#5d7384", 6, true);
          nebelband(now, 0.36, 0.56, 5, 0.5, "rgba(190,208,222,A)", 0.006, 40);
          berge(87, yh, H * 0.2, "#3a4d5e", 8);
          // Wasser
          const wv = g.createLinearGradient(0, yh, 0, H); wv.addColorStop(0, "#5f7889"); wv.addColorStop(0.3, "#2d4254"); wv.addColorStop(1, "#0b141d");
          g.fillStyle = wv; g.fillRect(0, yh, W, H - yh);
          g.lineCap = "round";
          for (let i = 0; i < 26; i++) {
            const yy = yh + 6 + Math.pow(h(i + 70), 1.5) * (H - yh), bw = (30 + h(i + 71) * 90) * (0.5 + (yy - yh) / (H - yh));
            const xx = ((h(i + 72) * W + now * 0.004 * (1 + h(i + 73))) % (W + bw)) - bw / 2;
            g.strokeStyle = "rgba(190,215,235," + (0.05 + 0.08 * h(i + 74)).toFixed(3) + ")"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(xx - bw / 2, yy); g.lineTo(xx + bw / 2, yy); g.stroke();
          }
          // weit hinten ein fremdes Händlerschiff vor Anker (nicht die Schiffe des Spielers: klein, graues Segel, kein Banner)
          { const hs = u * 0.3, hx = W * 0.64, hy = H * 0.585;
            const ho = { rumpf: "#2a2f35", segel: ["#6f7c86", "#9aa4ab"], schilde: false, segelHoch: 0.9 };
            schiffspiegel(hx, hy, hs, 1, now, 3.3, ho, 0.16); langschiff(hx, hy, hs, 1, now, 3.3, ho);
            nebelband(now, 0.545, 0.6, 3, 0.4, "rgba(170,192,208,A)", 0.008, 60); }
          // Uferpfad am Fuß der Felswand (vorne): das Heer des Spielers zieht zu Fuß mit Fackeln, Schilden und goldenem Banner
          { const py = H * 0.755, su = Math.max(1, u * 1.35);
            g.fillStyle = "#18222b"; g.beginPath(); g.moveTo(0, H); g.lineTo(0, py);
            for (let i = 0; i <= 24; i++) g.lineTo((i / 24) * W, py - 12 * u + (h(i + 130) - 0.5) * 9 * u + Math.sin(i * 0.7) * 3 * u);
            g.lineTo(W, H); g.closePath(); g.fill();
            g.strokeStyle = "rgba(205,222,235,.5)"; g.lineWidth = Math.max(3, 5 * u); g.lineJoin = "round"; g.beginPath();   // Schneekante des Pfads
            for (let i = 0; i <= 24; i++) { const x = (i / 24) * W, y = py - 12 * u + (h(i + 130) - 0.5) * 9 * u + Math.sin(i * 0.7) * 3 * u; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
            g.stroke();
            g.fillStyle = "rgba(60,80,95,.55)"; g.fillRect(0, py + 22 * u, W, H);   // Pfad dunkelt nach unten ab
            const lx = W * (0.36 + 0.42 * p), n = 9, ab = 40 * su;
            const fl = (i) => 0.85 + 0.15 * Math.sin(now * 0.017 + i * 2.3);
            for (let i = 0; i < n; i++) if (i % 2 === 0) schein(lx - i * ab - 8 * su, py + 4 * su - 44 * su, 70 * su * fl(i), "rgba(255,170,80,A)", 0.45 * fl(i));
            for (let i = n - 1; i >= 0; i--) {
              const x = lx - i * ab, y = py + 8 * u + (i % 2) * 7 * u - Math.abs(Math.sin(now * 0.007 + i * 1.3)) * 2 * su;
              figur(x, y, su, "#0c0f12", i % 3 === 1);
              g.fillStyle = i % 2 ? "#3f6aa0" : "#b08a36"; g.strokeStyle = "#0a0806"; g.lineWidth = 1.5;   // Rundschild
              g.beginPath(); g.arc(x + 4 * su, y - 15 * su, 8 * su, 0, TAU); g.fill(); g.stroke();
              g.fillStyle = "#d8c9a6"; g.beginPath(); g.arc(x + 4 * su, y - 15 * su, 2 * su, 0, TAU); g.fill();
              if (i % 2 === 0) { const f = fl(i);   // Fackel
                g.fillStyle = "#1a1210"; g.fillRect(x - 10 * su, y - 44 * su, 2.5 * su, 24 * su);
                g.fillStyle = FARBE.glut; flamme(x - 8.8 * su, y - 42 * su, 5 * su * f, 13 * su * f); g.fillStyle = FARBE.hell; flamme(x - 8.8 * su, y - 42 * su, 2.5 * su, 7 * su * f); }
            }
            g.save(); g.translate(lx + 14 * su, py + 8 * u); g.scale(su, su); banner(0, 0, 72, now, "#e6bc52"); g.restore();
          }
          // Felswände links und rechts (zackig, mit Schnee- und Felsschichten)
          for (const [seite, seed] of [[-1, 90], [1, 95]]) {
            const x0 = seite < 0 ? 0 : W, br = W * (0.13 + 0.05 * h(seed));
            for (const [lage, farbe] of [[1.0, "#141d26"], [0.78, "#0a1017"]]) {
              g.fillStyle = farbe; g.beginPath(); g.moveTo(x0, H);
              g.lineTo(x0, 0); const n = 9;
              for (let i = 0; i <= n; i++) { const yy = (i / n) * (yh + H * 0.06), bx = br * lage * (1.15 - 0.45 * (i / n)) + h(seed + i + lage * 9) * W * 0.045; g.lineTo(x0 - seite * bx, yy); }
              g.lineTo(x0 - seite * br * lage * 0.55, H); g.closePath(); g.fill();
            }
            g.strokeStyle = "rgba(150,185,210,.22)"; g.lineWidth = 2; g.beginPath();   // helle Kante der Felswand
            for (let i = 0; i <= 9; i++) { const yy = (i / 9) * (yh + H * 0.06), bx = br * (1.15 - 0.45 * (i / 9)) + h(seed + i + 1 * 9) * W * 0.045; if (i) g.lineTo(x0 - seite * bx, yy); else g.moveTo(x0 - seite * bx, yy); }
            g.stroke();
          }
          // dichter Vordergrund-Nebel
          nebelband(now, 0.52, 0.72, 7, 0.55, "rgba(165,188,205,A)", 0.014, 10);
          nebelband(now, 0.74, 0.94, 5, 0.4, "rgba(140,165,185,A)", 0.01, 25);
          g.fillStyle = "rgba(60,90,120," + (0.1 + 0.08 * (1 - e)).toFixed(3) + ")"; g.fillRect(0, 0, W, H);
          break;
        }
        case "hafen": {   // Hafenmarkt: Steg, Marktstände, Fässer, Waage, Langschiff, Laternenlicht
          const yw = H * 0.5, ys = H * 0.62, u = Math.min(W / 900, H / 560);   // Wasserlinie, Stegkante
          g.fillStyle = verlauf("#2b2f46", "#d79a6a", yw); g.fillRect(0, 0, W, yw + 1);
          schein(W * 0.72, yw - 10, W * 0.5, "rgba(255,190,120,A)", 0.45);
          berge(103, yw, H * 0.2, "#2a2430", 7);
          nebelband(now, 0.38, 0.52, 4, 0.3, "rgba(200,190,190,A)", 0.006, 30);
          // Wasser mit Wellen
          const wv = g.createLinearGradient(0, yw, 0, ys); wv.addColorStop(0, "#6b5a60"); wv.addColorStop(1, "#1d2733");
          g.fillStyle = wv; g.fillRect(0, yw, W, ys - yw + 2);
          g.lineCap = "round";
          for (let i = 0; i < 18; i++) {
            const yy = yw + 4 + h(i + 110) * (ys - yw - 8), bw = 24 + h(i + 111) * 60, xx = ((h(i + 112) * W + now * 0.012 * (0.5 + h(i + 113))) % (W + bw)) - bw / 2;
            g.strokeStyle = "rgba(255,200,140," + (0.06 + 0.1 * h(i + 114) * (0.5 + 0.5 * Math.sin(now * 0.003 + i))).toFixed(3) + ")"; g.lineWidth = 1.5;
            g.beginPath(); g.moveTo(xx - bw / 2, yy); g.quadraticCurveTo(xx, yy - 2 + Math.sin(now * 0.004 + i) * 1.5, xx + bw / 2, yy); g.stroke();
          }
          // Langschiff am Steg (fährt langsam heran, legt an)
          const ank = 1 - Math.pow(1 - Math.min(1, p * 1.6), 2), sx = W * 0.74 + (1 - ank) * W * 0.3;
          schiffspiegel(sx, ys - 4 * u, u * 0.95, -1, now, 1.3, { rumpf: "#2a1c14", segel: ["#a8352c", "#e6d3a8"], segelHoch: 0.0001 }, 0.18);
          langschiff(sx, ys - 4 * u, u * 0.95, -1, now, 1.3, { rumpf: "#2a1c14", segel: ["#a8352c", "#e6d3a8"], schilde: true });
          // Steg-Bohlen
          g.fillStyle = "#3a2a1d"; g.fillRect(0, ys, W, H - ys);
          g.fillStyle = "#4a3624"; g.fillRect(0, ys, W, 7 * u);
          g.strokeStyle = "rgba(0,0,0,.35)"; g.lineWidth = 2;
          for (let i = 0; i < 24; i++) { const bx = (i / 23) * (W + 80) - 40; g.beginPath(); g.moveTo(bx, ys + 7 * u); g.lineTo(W / 2 + (bx - W / 2) * 1.6, H); g.stroke(); }
          g.fillStyle = "rgba(255,170,90,.12)"; g.fillRect(0, ys + 7 * u, W, 5);
          // Poller und Tau
          for (const px of [0.1, 0.34, 0.6, 0.88]) { g.fillStyle = "#1c1410"; g.fillRect(W * px - 6 * u, ys - 14 * u, 12 * u, 16 * u); g.fillRect(W * px - 9 * u, ys - 18 * u, 18 * u, 6 * u); }
          g.strokeStyle = "#8a6c44"; g.lineWidth = 2.5; g.beginPath(); g.moveTo(W * 0.6, ys - 12 * u); g.quadraticCurveTo(W * 0.66, ys + 2 * u, W * 0.7, ys - 18 * u); g.stroke();
          // Marktstände auf der Hafenmauer
          const sy2 = ys - 2 * u;
          marktstand(W * 0.14, sy2, 62 * u, 82 * u, now, 0, 0);
          marktstand(W * 0.37, sy2, 56 * u, 78 * u, now, 2, 1);
          // Fässer, Kisten, Säcke
          fass(W * 0.04, ys + 18 * u, 1.3 * u); fass(W * 0.07, ys + 22 * u, 1.1 * u);
          kiste(W * 0.255, ys + 22 * u, 1.3 * u); kiste(W * 0.28, ys + 22 * u, 1.0 * u); sack(W * 0.235, ys + 18 * u, 1.2 * u);
          sack(W * 0.50, ys + 20 * u, 1.3 * u); sack(W * 0.525, ys + 22 * u, 1.1 * u); fass(W * 0.56, ys + 20 * u, 1.3 * u);
          fass(W * 0.9, ys + 22 * u, 1.4 * u); kiste(W * 0.945, ys + 22 * u, 1.3 * u);
          // pendelnde Waage zwischen den Ständen
          const wx = W * 0.545, wy = ys - 100 * u, sw = Math.sin(now * 0.0022) * 0.16;
          g.strokeStyle = "#1a1210"; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(wx, ys + 2 * u); g.lineTo(wx, wy); g.lineTo(wx + 20 * u, wy); g.stroke();
          g.save(); g.translate(wx + 20 * u, wy); g.rotate(sw);
          g.strokeStyle = "#c9a24a"; g.lineWidth = 3 * u; g.beginPath(); g.moveTo(-34 * u, 0); g.lineTo(34 * u, 0); g.stroke();
          for (const sd of [-1, 1]) { const px2 = sd * 34 * u; g.save(); g.translate(px2, 0); g.rotate(-sw);
            g.strokeStyle = "#8a6c44"; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(-10 * u, 22 * u); g.moveTo(0, 0); g.lineTo(10 * u, 22 * u); g.stroke();
            g.fillStyle = "#c9a24a"; g.beginPath(); g.ellipse(0, 23 * u, 12 * u, 3.5 * u, 0, 0, Math.PI); g.fill();
            if (sd < 0) { g.fillStyle = "#cfd3d8"; g.fillRect(-5 * u, 14 * u, 10 * u, 8 * u); } else { g.fillStyle = "#c8702f"; g.beginPath(); g.arc(0, 17 * u, 5 * u, 0, TAU); g.fill(); }
            g.restore(); }
          g.restore();
          // Wimpel am Schiffsmast-Bug und an den Ständen
          if (W > 600) banner(W * 0.04, ys - 4 * u, 95 * u, now, "#a8352c");
          // Laternen
          laterne(W * 0.255, ys - 140 * u, now, 0.5); laterne(W * 0.5, ys - 96 * u, now, 2.2); laterne(W * 0.8, ys - 120 * u, now, 4.1);
          g.fillStyle = "#2a1d14"; g.fillRect(W * 0.5 - 2.5 * u, ys - 88 * u, 5 * u, 90 * u);
          // Händler-Silhouetten
          figur(W * 0.145, sy2 - 2, 1.3 * u, "#120d0a"); figur(W * 0.37, sy2 - 2, 1.3 * u, "#120d0a");
          nebelband(now, 0.56, 0.7, 4, 0.22, "rgba(210,190,175,A)", 0.01, 77);
          g.fillStyle = "rgba(255,150,70,0.05)"; g.fillRect(0, 0, W, H);
          break;
        }
        default: break;
      }
    }

    // Untertitel-Band: Zeilenumbruch, Höhe und Oberkante (die Lagekarte richtet sich danach)
    function band(text) {
      const fs = Math.round(Math.max(14, Math.min(24, W * 0.04)));
      g.save(); g.font = "700 " + fs + "px 'Nunito', sans-serif";
      const max = Math.min(W * 0.88, 780), zeilen = []; let z = "";
      for (const w of (text || "").split(" ")) { const t = z ? z + " " + w : w; if (g.measureText(t).width > max && z) { zeilen.push(z); z = w; } else z = t; }
      if (z) zeilen.push(z);
      g.restore();
      const zh = fs * 1.42, hoehe = zeilen.length * zh + 26;
      const y0 = Math.min(H * 0.86 - hoehe / 2, H - hoehe - 12);
      return { fs, zeilen, zh, hoehe, y0 };
    }
    function zeichneUntertitel(text, vis) {
      if (!text) return;
      const { fs, zeilen, zh, hoehe: hoeheBand, y0 } = band(text);
      g.save(); g.globalAlpha = vis; g.textAlign = "center"; g.textBaseline = "middle";
      g.font = "700 " + fs + "px 'Nunito', sans-serif";
      g.fillStyle = "rgba(5,6,10,.55)"; g.fillRect(0, y0, W, hoeheBand);
      g.fillStyle = FARBE.text; g.shadowColor = "rgba(0,0,0,.9)"; g.shadowBlur = 8;
      zeilen.forEach((zl, i) => g.fillText(zl, W / 2, y0 + 13 + zh / 2 + i * zh));
      g.restore();
    }
    function titelkarte(p, now) {
      g.fillStyle = verlauf("#1a1410", "#07060a"); g.fillRect(0, 0, W, H);
      funken(now, 0.7);
      const a = Math.min(1, p * 3);
      g.save(); g.globalAlpha = a; g.textAlign = "center"; g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 12;
      g.fillStyle = FARBE.gold; g.font = "700 " + Math.round(Math.min(20, W * 0.04)) + "px 'Nunito', sans-serif"; g.fillText(untertitel, W / 2, H * 0.36);
      g.fillStyle = "#f7e6c2"; g.font = "800 " + Math.round(Math.min(76, W * 0.11)) + "px 'Grenze Gotisch', serif"; g.fillText(titel, W / 2, H * 0.36 + Math.min(70, W * 0.12));
      g.restore();
    }

    function schleife(now) {
      if (beendet) return;
      try {
        if (!t0) t0 = now;
        if (stimmeIdx !== idx) {   // neue Szene: alte Stimme beenden, neue (falls Aufnahme mit gleichem Text) starten
          stimmeStopp(); stimmeIdx = idx;
          try { if (alle[idx].motiv !== "titel") stimme = erzaehlerFilm(katalog, missionId, idx, alle[idx].text); } catch (_) { stimme = null; }
        }
        const tms = now - t0;
        if (tms > dauerJetzt() && idx < alle.length - 1) { idx++; t0 = now; stimmeStopp(); stimmeIdx = -1; }
        const dj = dauerJetzt();
        const p = Math.min(1, (now - t0) / Math.min(dj, 6000));
        const titel_ = alle[idx].motiv === "titel";
        const fin = Math.min(1, (now - t0) / 600), fout = titel_ ? 1 : Math.min(1, (dj - (now - t0)) / 600);
        const vis = Math.max(0, Math.min(fin, fout));
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (titel_) titelkarte(p, now); else { motiv(alle[idx].motiv, Math.min(1, (now - t0) / dj), now, alle[idx]); zeichneUntertitel(alle[idx].text, vis); }
        if (vis < 1) { g.globalAlpha = 1 - vis; g.fillStyle = "#07060a"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
        los.classList.toggle("an", titel_ && now - t0 > 700);
        fort.querySelectorAll("i").forEach((e, i) => e.classList.toggle("an", i <= idx));
        requestAnimationFrame(schleife);
      } catch (e) { ende(); }
    }
    requestAnimationFrame(schleife);
  });
}
