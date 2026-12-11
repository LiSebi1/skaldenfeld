// Animiertes Intro "Glut unter dem Frost" — reine Canvas-Animation (offline, im Spielstil).
// spieleIntro() zeigt eine überspringbare Sequenz und löst das Promise auf, sobald fertig/übersprungen.
const TAU = Math.PI * 2;
const h = (i) => { const x = Math.sin(i * 127.1 + 13.7) * 43758.5453; return x - Math.floor(x); };

// Szenen-Dauern (ms) und Texte
const DAUER = [5000, 5200, 6600, 7400, 100000];   // letzte Szene "hält" bis Klick
const TEXTE = [
  "Am Rand der Welt hält ein einziges Feuer den ewigen Winter zurück.",
  "Doch die Glut erlischt.",
  "Die Alten versiegelten das Feuerreich Muspel — damit es die Welt nicht verschlinge.",
  "Nun bleibt nur ein Weg: die Glut neu entfachen — Erz um Erz, Klinge um Klinge.",
  "",
];

export function spieleIntro() {
  return new Promise((fertig) => {
    if (typeof document === "undefined") { fertig(); return; }
    const root = document.createElement("div");
    root.id = "introwin";
    root.style.cssText = "position:fixed;inset:0;z-index:250;background:#07060a;overflow:hidden;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none";
    const cv = document.createElement("canvas");
    cv.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    root.appendChild(cv);
    const skip = document.createElement("button");
    skip.textContent = "Überspringen ⏭";
    skip.style.cssText = "position:absolute;top:calc(12px + var(--sat,0px));right:14px;z-index:2;padding:8px 14px;border-radius:10px;border:1px solid #4a3a26;background:rgba(12,11,8,.7);color:#e6bc52;font-family:'Nunito',sans-serif;font-weight:800;font-size:13px;cursor:pointer";
    root.appendChild(skip);
    const start = document.createElement("button");
    start.textContent = "Beginnen";
    start.style.cssText = "position:absolute;left:50%;bottom:13%;transform:translateX(-50%);z-index:2;padding:12px 30px;border-radius:12px;border:2px solid #7a3d10;background:linear-gradient(180deg,#ffc061,#f0872c 55%,#d5701c);color:#2a1607;font-family:'Jersey 15',sans-serif;font-size:26px;letter-spacing:1px;cursor:pointer;box-shadow:0 4px 18px rgba(240,135,44,.5);opacity:0;pointer-events:none;transition:opacity .6s";
    root.appendChild(start);
    document.body.appendChild(root);

    const g = cv.getContext("2d");
    let dpr = 1, W = 0, H = 0;
    const groesse = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
    groesse(); window.addEventListener("resize", groesse);

    let beendet = false;
    const ende = () => { if (beendet) return; beendet = true; window.removeEventListener("resize", groesse); root.remove(); fertig(); };
    skip.addEventListener("click", ende);
    start.addEventListener("click", ende);

    const funken = Array.from({ length: 64 }, (_, i) => ({ fx: h(i), fy: h(i + 9), s: 0.3 + h(i + 3) * 0.8, r: 1 + h(i + 5) * 2.4, px: h(i + 7) }));

    const flamme = (cx, cy, b, hh) => { g.beginPath(); g.moveTo(cx, cy - hh); g.quadraticCurveTo(cx + b, cy - hh * 0.3, cx + b * 0.5, cy); g.quadraticCurveTo(cx, cy + b * 0.4, cx - b * 0.5, cy); g.quadraticCurveTo(cx - b, cy - hh * 0.3, cx, cy - hh); g.closePath(); g.fill(); };

    function malFunken(now) {
      for (const f of funken) {
        const yy = (H + 24) - (((now * 0.02 * f.s + f.fy * H * 2) % (H + 48)) + (H + 48)) % (H + 48);
        const xx = ((f.fx * W + Math.sin(now * 0.001 + f.px * TAU) * 22) % W + W) % W;
        g.globalAlpha = 0.45 * f.s; g.fillStyle = h(f.px * 99) > 0.5 ? "#f0872c" : "#ffb95c";
        g.beginPath(); g.arc(xx, yy, f.r, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }

    function hintergrund(idx, now) {
      let a, b;
      if (idx <= 1) { a = "#0c0a10"; b = "#07060a"; }
      else if (idx === 2) { a = "#140b0a"; b = "#08060a"; }
      else if (idx === 3) { a = "#1a0f0a"; b = "#0a0706"; }
      else { a = "#2a1710"; b = "#0e0a10"; }
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, a); bg.addColorStop(1, b);
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
    }

    function szene(idx, p, now) {
      const cx = W / 2, cy = H * 0.5;
      if (idx === 0) {                                  // sterbendes Feuer
        const gl = 1 - p * 0.55;
        const rg = g.createRadialGradient(cx, cy, 0, cx, cy, 200 * gl);
        rg.addColorStop(0, "rgba(255,180,90," + (0.55 * gl) + ")"); rg.addColorStop(1, "rgba(240,135,44,0)");
        g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, 200 * gl, 0, TAU); g.fill();
        g.strokeStyle = "#3a2a1c"; g.lineWidth = 12; g.lineCap = "round";
        g.beginPath(); g.moveTo(cx - 46, cy + 34); g.lineTo(cx + 46, cy + 20); g.moveTo(cx - 40, cy + 24); g.lineTo(cx + 48, cy + 36); g.stroke();
        const fh = (78 + Math.sin(now * 0.012) * 10) * gl;
        g.fillStyle = "#f0872c"; flamme(cx, cy + 20, 30 * gl, fh);
        g.fillStyle = "#ffd88a"; flamme(cx, cy + 18, 15 * gl, fh * 0.55);
      } else if (idx === 1) {                           // Frost kriecht herein
        const fh = 40 * (1 - p);
        g.fillStyle = "#f0872c"; flamme(cx, cy + 20, 16 * (1 - p), fh);
        g.fillStyle = "rgba(70,120,165," + (0.34 * p).toFixed(3) + ")"; g.fillRect(0, 0, W, H);
        const ecken = [[0, 0, 1, 1], [W, 0, -1, 1], [0, H, 1, -1], [W, H, -1, -1]];
        for (let e = 0; e < 4; e++) { const [ex, ey, sx, sy] = ecken[e];
          for (let i = 0; i < 7; i++) { const s = p * (0.5 + h(e * 7 + i) * 1.1); const L = (70 + h(i + e) * 120) * s;
            const ox = ex + sx * (20 + i * 46), oy = ey + sy * (30 + h(i * 3 + e) * 70);
            g.fillStyle = "rgba(180,220,245," + (0.5 * Math.min(1, s)) + ")";
            g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + sx * L * 0.5, oy + sy * L * 0.2); g.lineTo(ox + sx * L * 0.2, oy + sy * L * 0.5); g.closePath(); g.fill();
          }
        }
        if (p > 0.55) { g.globalAlpha = Math.min(1, (p - 0.55) * 3) * (0.6 + 0.4 * Math.sin(now * 0.006)); g.fillStyle = "#bfe6ff";
          for (const [ax, ay] of [[W * 0.2, H * 0.35], [W * 0.82, H * 0.6], [W * 0.66, H * 0.28]]) { g.beginPath(); g.arc(ax - 6, ay, 3, 0, TAU); g.arc(ax + 6, ay, 3, 0, TAU); g.fill(); } g.globalAlpha = 1; }
      } else if (idx === 2) {                           // versiegelte Muspel-Pforte
        const puls = 0.55 + 0.45 * Math.sin(now * 0.004);
        const gx = cx, gy = cy + 30;
        const glow = g.createRadialGradient(gx, gy - 40, 0, gx, gy - 40, 220);
        glow.addColorStop(0, "rgba(240,135,44," + (0.28 * puls) + ")"); glow.addColorStop(1, "rgba(240,135,44,0)");
        g.fillStyle = glow; g.beginPath(); g.arc(gx, gy - 40, 220, 0, TAU); g.fill();
        g.fillStyle = "#241f1c"; g.fillRect(gx - 70, gy - 150, 34, 170); g.fillRect(gx + 36, gy - 150, 34, 170);
        g.fillStyle = "#2f2824"; g.fillRect(gx - 82, gy - 168, 164, 26);
        g.fillStyle = "#120d0b"; g.fillRect(gx - 36, gy - 150, 72, 170);   // Tor-Öffnung
        g.globalAlpha = puls; g.strokeStyle = "#f0872c"; g.lineWidth = 4; g.lineCap = "round";
        for (let i = 0; i < 4; i++) { const y = gy - 130 + i * 34; g.beginPath(); g.moveTo(gx - 18, y); g.lineTo(gx + 6, y + 12); g.lineTo(gx - 4, y + 20); g.stroke(); }
        g.globalAlpha = 1;
        // Vorhängeschloss
        g.strokeStyle = "#c9ccd2"; g.lineWidth = 6; g.beginPath(); g.arc(gx, gy - 66, 14, Math.PI, 0); g.stroke();
        g.fillStyle = "#e0a24a"; g.fillRect(gx - 18, gy - 56, 36, 30);
      } else if (idx === 3) {                           // Handwerk-Montage
        const et = [[W * 0.28, "erz"], [W * 0.5, "ofen"], [W * 0.72, "klinge"]];
        for (let i = 0; i < 3; i++) { const [x, art] = et[i]; const auf = Math.min(1, Math.max(0, p * 3 - i)); if (auf <= 0) continue;
          g.save(); g.globalAlpha = auf; g.translate(x, cy); const s = 0.7 + auf * 0.3; g.scale(s, s);
          if (art === "erz") { g.fillStyle = "#5a5148"; g.beginPath(); g.moveTo(-34, 26); g.lineTo(34, 26); g.lineTo(22, -18); g.lineTo(-24, -14); g.closePath(); g.fill();
            g.fillStyle = "#c8702f"; for (const [ox, oy] of [[-6, 2], [10, -2], [2, 12]]) { g.beginPath(); g.arc(ox, oy, 5, 0, TAU); g.fill(); }
            g.strokeStyle = "#6b6b6b"; g.lineWidth = 6; g.lineCap = "round"; g.beginPath(); g.moveTo(-40, -40); g.lineTo(-8, -6); g.stroke();
            if (h(Math.floor(now / 120)) > 0.4) { g.fillStyle = "#ffd88a"; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(-4 + (h(k + now) - 0.5) * 24, -2 + (h(k * 3) - 0.5) * 20, 1.6, 0, TAU); g.fill(); } } }
          else if (art === "ofen") { g.fillStyle = "#2b2622"; g.fillRect(-30, -34, 60, 62); g.fillStyle = "#120d0b"; g.fillRect(-16, -6, 32, 34);
            const gp = 0.6 + 0.4 * Math.sin(now * 0.01); g.fillStyle = "rgba(240,135,44," + gp + ")"; g.fillRect(-14, 4, 28, 24);
            g.fillStyle = "#ffcf7a"; g.fillRect(-9, -30 - Math.min(18, (now % 1600) / 40), 18, 10); }
          else { g.fillStyle = "#3a332c"; g.beginPath(); g.moveTo(-36, 20); g.lineTo(36, 20); g.lineTo(30, 6); g.lineTo(-30, 6); g.closePath(); g.fill(); g.fillRect(-8, 20, 16, 16);
            g.strokeStyle = "#c9ccd2"; g.lineWidth = 7; g.lineCap = "round"; g.beginPath(); g.moveTo(-4, 2); g.lineTo(18, -40); g.stroke();
            const hg = Math.sin(now * 0.02) * 10; g.strokeStyle = "#6b5238"; g.lineWidth = 9; g.beginPath(); g.moveTo(-30, -20 + hg); g.lineTo(2, 0); g.stroke(); g.fillStyle = "#4a4a4a"; g.fillRect(-40, -30 + hg, 22, 16);
            if (h(Math.floor(now / 100) + 5) > 0.5) { g.fillStyle = "#ffd88a"; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(6 + (h(k + now) - 0.5) * 26, -8 + (h(k * 2) - 0.5) * 22, 1.6, 0, TAU); g.fill(); } } }
          g.restore();
        }
      } else {                                          // Dorf im Morgengrauen + Titel
        const sky = g.createLinearGradient(0, 0, 0, H * 0.7); sky.addColorStop(0, "#3a2416"); sky.addColorStop(0.6, "#7a4a2a"); sky.addColorStop(1, "#c88a4a");
        g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.72);
        const sun = g.createRadialGradient(W * 0.5, H * 0.6, 0, W * 0.5, H * 0.6, 260); sun.addColorStop(0, "rgba(255,210,130,.7)"); sun.addColorStop(1, "rgba(255,180,90,0)");
        g.fillStyle = sun; g.beginPath(); g.arc(W * 0.5, H * 0.6, 260, 0, TAU); g.fill();
        g.fillStyle = "#141a12"; g.fillRect(0, H * 0.62, W, H * 0.4);   // Hügel-Silhouette
        // Hütten
        const hut = (x, w2, hh) => { g.fillStyle = "#0e0b09"; g.fillRect(x - w2, H * 0.62 - hh, w2 * 2, hh); g.beginPath(); g.moveTo(x - w2 - 6, H * 0.62 - hh); g.lineTo(x, H * 0.62 - hh - w2); g.lineTo(x + w2 + 6, H * 0.62 - hh); g.closePath(); g.fill(); };
        hut(W * 0.4, 34, 60); hut(W * 0.52, 26, 46); hut(W * 0.62, 30, 54);
        g.fillStyle = "rgba(255,190,120," + (0.5 + 0.3 * Math.sin(now * 0.006)) + ")"; g.beginPath(); g.arc(W * 0.5, H * 0.6, 10, 0, TAU); g.fill();
        // Titel
        const av = Math.min(1, p * 4);
        g.globalAlpha = av; g.textAlign = "center"; g.fillStyle = "#f7e6c2";
        g.font = Math.round(Math.min(84, W * 0.13)) + "px 'Jersey 15', sans-serif";
        g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 12; g.fillText("SKALDENFELD", W / 2, H * 0.3);
        g.shadowBlur = 0; g.fillStyle = "#e6bc52"; g.font = "700 " + Math.round(Math.min(22, W * 0.035)) + "px 'Nunito', sans-serif";
        g.fillText("Glut unter dem Frost", W / 2, H * 0.3 + Math.min(52, W * 0.08));
        g.globalAlpha = 1;
      }
    }

    function textband(idx, vis) {
      const txt = TEXTE[idx]; if (!txt) return;
      g.save(); g.globalAlpha = vis;
      g.textAlign = "center"; g.textBaseline = "middle";
      const fs = Math.round(Math.min(24, W * 0.036)); g.font = "700 " + fs + "px 'Nunito', sans-serif";
      // einfacher Zeilenumbruch
      const worte = txt.split(" "); const max = Math.min(W * 0.82, 760); const zeilen = []; let z = "";
      for (const w of worte) { const test = z ? z + " " + w : w; if (g.measureText(test).width > max && z) { zeilen.push(z); z = w; } else z = test; }
      if (z) zeilen.push(z);
      const y0 = H * 0.82 - (zeilen.length - 1) * (fs * 0.7);
      g.fillStyle = "#f2e6cf"; g.shadowColor = "rgba(0,0,0,.8)"; g.shadowBlur = 8;
      zeilen.forEach((zl, i) => g.fillText(zl, W / 2, y0 + i * fs * 1.4));
      g.restore();
    }

    let t0 = 0;
    function schleife(now) {
      if (beendet) return;
      try {
        if (!t0) t0 = now;
        const tms = now - t0;
        let idx = 0, acc = 0;
        while (idx < DAUER.length - 1 && tms > acc + DAUER[idx]) { acc += DAUER[idx]; idx++; }
        const p = Math.min(1, (tms - acc) / DAUER[idx]);
        const fin = Math.min(1, p / 0.14);
        const fout = idx < DAUER.length - 1 ? Math.min(1, (1 - p) / 0.14) : 1;
        const vis = Math.min(fin, fout);
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        hintergrund(idx, now);
        malFunken(now);
        szene(idx, p, now);
        textband(idx, vis);
        if (vis < 1) { g.globalAlpha = 1 - vis; g.fillStyle = "#07060a"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
        if (idx === DAUER.length - 1 && p > 0.35) { start.style.opacity = "1"; start.style.pointerEvents = "auto"; }
        requestAnimationFrame(schleife);
      } catch (e) { ende(); }
    }
    requestAnimationFrame(schleife);
  });
}
