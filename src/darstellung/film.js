// Zwischensequenz („Film“) vor einer Mission – reine Canvas-Animation im Spielstil (offline, kein Video).
// spieleFilm({ szenen: [{ motiv, text }], titel, untertitel }) → Promise, aufgelöst nach dem Ende oder „Überspringen“.
// Motive: glut, frost, pforte, wanderung, dorf, erz, raben, esse, festung, pass, frostherz, gluttal, siegel,
// karte (gezeichnete Lagekarte der Mission: szene.karte = { gebiete: [{ sx, sy, name, typ, icon, ziel }] },
//        szene.fokus = "lage" (Start + Gegner hervorgehoben) | "ziele" (Zielgebiete mit Pfeilen vom Langhaus)).
// Jede Szene läuft je nach Textlänge 5–9 s (Antippen = weiter); am Ende eine Titelkarte mit „Zur Einsatzbesprechung“.

const TAU = Math.PI * 2;
const h = (i) => { const x = Math.sin(i * 127.1 + 13.7) * 43758.5453; return x - Math.floor(x); };
const FARBE = { glut: "#f0872c", hell: "#ffd88a", frost: "#bfe6ff", gold: "#e6bc52", text: "#f2e6cf" };

import { erzaehlerFilm } from "./ton.js";
import { szenenDauerMs } from "../logik/erzaehler.js";

// missionId + katalog (erzaehler.json, darf null sein): Erzählerstimme zu Szenen, deren Text genau zur Aufnahme passt
export function spieleFilm({ szenen = [], titel = "", untertitel = "", knopf = "Zur Einsatzbesprechung ▶", missionId = "", katalog = null } = {}) {
  return new Promise((fertig) => {
    if (typeof document === "undefined" || !szenen.length) { fertig(); return; }
    const root = document.createElement("div");
    root.id = "film"; root.className = "film";
    root.innerHTML = `<canvas></canvas>
      <button type="button" class="film-skip">Überspringen ⏭</button>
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
          const x0 = -60 + (W + 200) * p;
          for (let i = 0; i < 7; i++) figur(x0 - i * 34, H * 0.82 + (i % 2) * 6, 1, "#141110", i === 0);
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
