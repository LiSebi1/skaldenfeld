// Weihnachtsschmuck (Julzeit): Julmütze, Julbaum, Julbock, Laternen. Nur Zeichnung; Regeln/Geometrie stehen in src/logik/weihnachten.js.
// Keine Bilder, keine Verläufe, kein shadowBlur. Alles läuft nur, solange julSchmuck() wahr ist (Datum 20.12.–6.1., abschaltbar).

// Ist der Schmuck gerade an? Gemeinsame, zwischengespeicherte Prüfung aus schnee.js (Datum 20.12.–6.1., abschaltbar).
export { julAktiv as julSchmuck } from "./schnee.js";

const KONTUR = "rgba(30,18,10,0.85)";

// Rote Zipfelmütze mit weißem Rand und Bommel auf einem Kopf (Mitte hx, hy; Radius 2,1; Blick nach +x).
// Der Zipfel hängt nach hinten (-x) und wippt bei wackel (0..1, z. B. beim Gehen) leicht mit.
export function zeichneMuetze(c, hx, hy, wackel = 0, fc = (f) => f) {
  c.save();
  c.lineJoin = "round"; c.lineCap = "round";
  const w = wackel * 0.7;
  c.fillStyle = fc("#c8281e"); c.strokeStyle = KONTUR; c.lineWidth = 0.5;
  c.beginPath();
  c.moveTo(hx - 2.4, hy - 0.9);
  c.quadraticCurveTo(hx - 2.2, hy - 3.6, hx + 0.4, hy - 3.7);   // Kuppel über der Stirn
  c.quadraticCurveTo(hx + 2.2, hy - 3.4, hx + 2.4, hy - 0.9);
  c.closePath(); c.fill(); c.stroke();
  // Zipfel: von der Kuppel nach hinten unten hängend
  c.beginPath();
  c.moveTo(hx - 0.2, hy - 3.7);
  c.quadraticCurveTo(hx - 3.0, hy - 4.2 - w, hx - 4.6, hy - 1.9 + w);
  c.lineTo(hx - 3.6, hy - 1.4 + w);
  c.quadraticCurveTo(hx - 2.6, hy - 2.6, hx - 2.4, hy - 1.0);
  c.closePath(); c.fill(); c.stroke();
  // weißer Pelzrand um die Stirn
  c.fillStyle = fc("#f6f2e6");
  c.beginPath(); c.rect(hx - 2.55, hy - 1.5, 5.1, 1.1); c.fill(); c.stroke();
  // weißer Bommel am Zipfelende
  c.beginPath(); c.arc(hx - 4.4, hy - 1.4 + w, 0.95, 0, 7); c.fill(); c.stroke();
  c.restore();
}

// Kleine geschmückte Tanne (Fuß bei x, y; etwa 16 Bildpunkte hoch): grüne Stufen, rote/goldene Kugeln, goldener Stern.
export function zeichneJulbaum(c, x, y, t = 0) {
  c.save();
  c.lineJoin = "round"; c.lineCap = "round";
  c.fillStyle = "rgba(0,0,0,0.16)"; c.beginPath(); c.ellipse(x, y + 0.6, 4.6, 1.8, 0, 0, 7); c.fill();
  c.fillStyle = "#6b4a2a"; c.fillRect(x - 0.9, y - 2, 1.8, 2.4);
  const st = [[4.6, 4.8, 2.4], [3.8, 8.4, 5.4], [2.8, 12.0, 8.6]];   // [Halbbreite, Spitze (Höhe), Basis (Höhe)]
  c.strokeStyle = KONTUR; c.lineWidth = 0.5;
  st.forEach(([hb, sp, ba], i) => {
    c.fillStyle = i === 1 ? "#2f6a3a" : "#37783f";
    c.beginPath(); c.moveTo(x, y - sp - 1.6); c.lineTo(x + hb, y - ba); c.lineTo(x - hb, y - ba); c.closePath(); c.fill(); c.stroke();
  });
  const kugeln = [[-2.8, -3.4, 0], [2.6, -3.0, 1], [0.2, -5.6, 0], [-1.7, -7.4, 1], [1.8, -9.0, 0], [-0.4, -11.4, 1]];
  for (const [dx, dy, g] of kugeln) {
    c.fillStyle = g ? "#e6bc52" : "#d3382a"; c.beginPath(); c.arc(x + dx, y + dy, 0.85, 0, 7); c.fill();
    c.fillStyle = "rgba(255,255,255,0.7)"; c.fillRect(x + dx - 0.4, y + dy - 0.4, 0.4, 0.4);
  }
  // Stern oben (blinkt sanft)
  const sy = y - 14.6, sr = 1.9 + Math.sin(t / 420) * 0.12;
  c.fillStyle = "#f4d35a";
  c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? sr * 0.45 : sr; c.lineTo(x + Math.cos(a) * r, sy + Math.sin(a) * r); }
  c.closePath(); c.fill(); c.lineWidth = 0.4; c.stroke();
  c.restore();
}

// Julbock: kleiner Strohbock (goldgelb), rote Bänder, Hörner nach vorn. Fuß bei x, y; etwa 9 Bildpunkte hoch.
export function zeichneJulbock(c, x, y) {
  c.save();
  c.lineJoin = "round"; c.lineCap = "round";
  c.fillStyle = "rgba(0,0,0,0.16)"; c.beginPath(); c.ellipse(x, y + 0.5, 4.4, 1.5, 0, 0, 7); c.fill();
  const STROH = "#e0b84c", DUNKEL = "#b88a2c";
  c.strokeStyle = KONTUR; c.lineWidth = 0.5;
  // vier Beine
  c.fillStyle = STROH;
  for (const dx of [-3.4, -1.9, 1.6, 3.1]) { c.fillRect(x + dx - 0.5, y - 3.2, 1.0, 3.4); }
  // Rumpf
  c.beginPath(); c.moveTo(x - 4.2, y - 3.4); c.lineTo(x - 3.8, y - 6.6); c.lineTo(x + 3.4, y - 6.6); c.lineTo(x + 4.0, y - 3.4); c.closePath(); c.fill(); c.stroke();
  // Hals + Kopf (Blick nach rechts)
  c.beginPath(); c.moveTo(x + 2.4, y - 6.6); c.lineTo(x + 3.6, y - 9.0); c.lineTo(x + 5.6, y - 8.6); c.lineTo(x + 5.4, y - 6.9); c.lineTo(x + 4.0, y - 6.0); c.closePath(); c.fill(); c.stroke();
  // Hörner
  c.strokeStyle = DUNKEL; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(x + 3.9, y - 9.0); c.quadraticCurveTo(x + 3.4, y - 11.2, x + 4.6, y - 11.8); c.moveTo(x + 4.7, y - 8.9); c.quadraticCurveTo(x + 5.8, y - 10.8, x + 6.6, y - 10.6); c.stroke();
  // Strohstruktur
  c.strokeStyle = DUNKEL; c.lineWidth = 0.35;
  c.beginPath(); c.moveTo(x - 3, y - 4.2); c.lineTo(x - 1, y - 4.2); c.moveTo(x + 0.4, y - 5.4); c.lineTo(x + 2.6, y - 5.4); c.moveTo(x - 2.4, y - 5.8); c.lineTo(x - 0.4, y - 5.8); c.stroke();
  // rote Bänder um Hals und Rumpf
  c.fillStyle = "#c8281e";
  c.fillRect(x + 2.0, y - 6.9, 0.9, 3.7);   // Rumpfband
  c.fillRect(x + 3.7, y - 8.2, 1.7, 0.7);   // Halsband
  c.fillRect(x - 1.2, y - 6.7, 0.9, 3.4);   // zweites Band
  c.fillStyle = "#1c120a"; c.fillRect(x + 4.7, y - 8.0, 0.5, 0.5);   // Auge
  c.restore();
}

// Warme Laterne (Mitte x, y): kleiner gelb-orange Punkt mit weichem Schein aus zwei durchsichtigen Ringen, flackert sanft.
export function zeichneLaterne(c, x, y, t = 0, phase = 0) {
  const f = 0.88 + Math.sin(t / 170 + phase * 2.3) * 0.07 + Math.sin(t / 61 + phase * 5.1) * 0.05;
  c.save();
  c.fillStyle = "rgba(255,170,60," + (0.10 * f).toFixed(3) + ")"; c.beginPath(); c.arc(x, y, 5.2, 0, 7); c.fill();
  c.fillStyle = "rgba(255,190,70," + (0.20 * f).toFixed(3) + ")"; c.beginPath(); c.arc(x, y, 3.0, 0, 7); c.fill();
  c.fillStyle = "#3a281a"; c.fillRect(x - 0.9, y - 1.3, 1.8, 0.35);   // Dach der Laterne
  c.fillStyle = f > 0.9 ? "#ffd36a" : "#ffb347"; c.fillRect(x - 0.7, y - 0.9, 1.4, 1.7);
  c.restore();
}
