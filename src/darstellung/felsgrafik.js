// Felsboden der Gebietskarte: unbegehbarer, zerklüfteter Stein.
// Gezeichnet direkt in den Kontext des Chunks (kein eigenes Canvas, kein Zeichnen pro Bild).
// Licht von links oben, Schatten rechts unten – wie bei Bäumen, Felsen und Gebäuden.
// Innen: weiche, versetzte Schollen und kurze Risse, OHNE Linien entlang der Kachelränder, damit
// benachbarte Felskacheln zu einer Fläche verschmelzen. Zu begehbarem Boden: unregelmäßiger,
// unterbrochener Schattensaum (SO/SW) und kurze helle Lichtkanten (NW/NO) statt eines Streifens.

// Grundfarbe (RGB) des Felsbodens: dunkel und kühl
export const FELS_RGB = [96, 101, 110];

// o: { mx, my (Kachelmitte), hw, hh, offen: { nw, no, so, sw }, h1, h2, h3 (Zufall 0..1),
//      kalt (Schnee), raben (verbrannt), fein (Zoom >= 1) }
export function zeichneFelsKachel(g, o) {
  const { mx, my, hw, hh, offen, h1, h2, h3, kalt, raben, reif, fein } = o;
  const s0 = h1 * 9973 + h2 * 991 + h3 * 97;
  const r = (i) => { const v = Math.sin(s0 * (i + 1) * 12.9898 + i) * 43758.5453; return v - Math.floor(v); };
  const T = [mx, my - hh], L = [mx - hw, my], B = [mx, my + hh], R = [mx + hw, my];
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const blob = (x, y, rx, ry, f, w = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, rx, ry, w, 0, 7); g.fill(); };
  // Punkt im Inneren (weit weg von den Kachelkanten): u, v in -1..1
  const innen = (u, v) => [mx + u * hw * 0.42, my + v * hh * 0.42];

  // 1) Weiche, versetzte Schollen (keine harten Kanten, keine Kachelform)
  if (fein) {
    const n = 1 + Math.floor(r(0) * 2.4);
    for (let i = 0; i < n; i++) {
      const [x, y] = innen(r(1 + i * 4) * 2 - 1, r(2 + i * 4) * 2 - 1), w = (r(3 + i * 4) - 0.5) * 0.7;
      const rx = 4 + r(4 + i * 4) * 3.5, ry = rx * 0.45;
      blob(x + 0.8, y + 1, rx, ry, "rgba(8,12,24,0.13)", w);        // Schatten rechts unten
      blob(x - 0.6, y - 0.7, rx * 0.85, ry * 0.8, kalt ? "rgba(255,255,255,0.10)" : "rgba(214,226,244,0.10)", w);   // Licht links oben
    }
    // Frostland: dicke Schneedecke auf den Schollen (Stein nur an Rändern, Rissen und Schattenseiten)
    if (kalt) {
      const m = 2 + Math.floor(r(70) * 2);
      for (let i = 0; i < m; i++) {
        const [x, y] = innen(r(71 + i * 3) * 2 - 1, r(72 + i * 3) * 2 - 1), w = (r(73 + i * 3) - 0.5) * 0.8, rx = 6.5 + r(74 + i) * 3.5, ry = rx * 0.48;
        blob(x + 1, y + 1.3, rx, ry, "rgba(96,124,160,0.45)", w);          // bläulicher Schatten unter der Decke
        blob(x, y, rx, ry, "rgba(244,249,253,0.93)", w);                    // Schnee
        blob(x - 1, y - 0.9, rx * 0.6, ry * 0.55, "rgba(255,255,255,0.8)", w);   // Licht links oben
      }
    }
    // kurze, unregelmäßige Risse (innen, in beliebiger Richtung)
    const nr = r(30) > 0.45 ? 1 + (r(31) > 0.75 ? 1 : 0) : 0;
    for (let i = 0; i < nr; i++) {
      const [x, y] = innen(r(32 + i) * 2 - 1, r(34 + i) * 2 - 1), a = r(36 + i) * 6.28, l = 3 + r(38 + i) * 3.5;
      const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l * 0.5, x2 = x1 + Math.cos(a + 0.7) * l * 0.6, y2 = y1 + Math.sin(a + 0.7) * l * 0.3;
      g.strokeStyle = "rgba(10,14,24,0.34)"; g.lineWidth = 0.8; g.lineJoin = "round"; g.lineCap = "round";
      g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    // Schneehäubchen (Frostland) bzw. Glimmfleck (verbrannt)
    if (reif && r(60) > 0.55) { const [x, y] = innen(r(61) * 2 - 1, r(62) * 2 - 1), rx = 4.5 + r(63) * 3; blob(x + 0.8, y + 1, rx, rx * 0.45, "rgba(96,124,160,0.3)"); blob(x, y, rx, rx * 0.45, "rgba(240,246,252,0.85)"); }   // Rabenland im Pakt: Schneeflecken
    if (raben && r(50) > 0.8) { const [x, y] = innen(r(51) * 2 - 1, r(52) * 2 - 1); blob(x, y, 2.4, 0.8, "rgba(255,120,50,0.32)"); }
  }

  // 2) Abgrenzung zu begehbarem Boden: unterbrochener, ungleich tiefer Saum
  if (!(offen.nw || offen.no || offen.so || offen.sw)) return;
  g.save();
  g.beginPath(); g.moveTo(T[0], T[1]); g.lineTo(R[0], R[1]); g.lineTo(B[0], B[1]); g.lineTo(L[0], L[1]); g.closePath(); g.clip();
  const N = 4;
  // Schattensaum entlang a→b: in jedem Abschnitt eine Zacke/Rundung unterschiedlicher Tiefe (oder gar keine)
  const saum = (a, b, f, tief, k) => {
    const pts = [], d = [];
    for (let i = 0; i <= N; i++) { pts.push(lerp(a, b, i / N)); const v = r(k + i); d.push(v < 0.25 ? 0 : tief * (0.3 + 0.7 * r(k + 10 + i))); }
    if (d.every((x) => x === 0)) return;
    g.fillStyle = f; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= N; i++) g.lineTo(pts[i][0], pts[i][1]);
    for (let i = N; i >= 0; i--) {
      const x = pts[i][0], y = pts[i][1] - d[i];
      if (i < N) g.quadraticCurveTo((x + pts[i + 1][0]) / 2, (y + pts[i + 1][1] - d[i + 1]) / 2 - 0.6, x, y); else g.lineTo(x, y);
    }
    g.closePath(); g.fill();
  };
  if (offen.so) saum(R, B, kalt ? "rgba(40,60,92,0.38)" : "rgba(14,18,30,0.34)", 4.2, 60);
  if (offen.sw) saum(L, B, kalt ? "rgba(40,60,92,0.28)" : "rgba(14,18,30,0.24)", 3.4, 80);
  // Lichtkanten NW/NO: nur kurze, unterbrochene Striche
  g.strokeStyle = "rgba(255,255,255,0.26)"; g.lineWidth = 1; g.lineCap = "round";
  const licht = (a, b, k) => { for (let i = 0; i < 3; i++) if (r(k + i) > 0.35) { const t0 = i / 3 + r(k + 5) * 0.1, p = lerp(a, b, t0), q = lerp(a, b, t0 + 0.2 + r(k + 8) * 0.1); g.beginPath(); g.moveTo(p[0], p[1] + 0.9); g.lineTo(q[0], q[1] + 0.9); g.stroke(); } };
  if (offen.nw) licht(T, L, 100);
  if (offen.no) licht(T, R, 120);
  g.restore();
}
