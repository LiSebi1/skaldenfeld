// Nebel-Schwaden (reine Stimmung, Overlay): weiche, halb durchsichtige Wolken in drei Schichten, die langsam driften.
// Gezeichnet wird auf EIN Overlay-Canvas (halbe Auflösung); die Wolkentextur wird einmal vorbereitet und danach nur noch mit drawImage
// verschoben – es entstehen keine Hilfs-Canvas pro Bild (WebKit/iPad). Bahnen und Dichte kommen aus der Logik (filmszene.js: nebelDrift,
// nebelBei; atmosphaere.js für den Nebel im Spiel). Verdeckt nichts: das Canvas ist nicht anklickbar und liegt unter allen Bedienelementen.
import { nebelDrift, NEBEL_SCHICHTEN } from "../logik/filmszene.js";

let TEX = null;
function textur() {
  if (TEX) return TEX;
  const c = document.createElement("canvas"); c.width = 512; c.height = 256;
  const g = c.getContext("2d");
  let s = 20241222; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;   // feste Saat: überall dieselben Wolken
  for (let i = 0; i < 44; i++) {
    const x = r() * 512, y = r() * 256, rad = 38 + r() * 74, a = 0.12 + r() * 0.18;
    for (const dx of [-512, 0, 512]) for (const dy of [-256, 0, 256]) {   // nahtlos kachelbar
      const px = x + dx, py = y + dy; if (px < -rad || px > 512 + rad || py < -rad || py > 256 + rad) continue;
      const gr = g.createRadialGradient(px, py, 0, px, py, rad);
      gr.addColorStop(0, "rgba(228,238,246," + a + ")"); gr.addColorStop(0.55, "rgba(214,228,240," + (a * 0.5) + ")"); gr.addColorStop(1, "rgba(206,222,236,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(px, py, rad, 0, 6.2832); g.fill();
    }
  }
  return (TEX = c);
}

// o: { dichte 0..1, front 0..1, rand: null|"west"|"ost"|"nord"|"sued", richtung, tempo, reduziert }. Liefert true, wenn etwas gezeichnet wurde.
export function zeichneNebel(ctx, w, h, t, o) {
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, w, h);
  if (!(o.dichte > 0.004)) return false;
  const T = textur(), drift = nebelDrift(t, o.richtung || "ost", o.tempo ?? 1, !!o.reduziert), basis = Math.max(420, Math.min(w, 900));
  NEBEL_SCHICHTEN.forEach((l, i) => {
    const tw = basis * l.skala, th = tw / 2, ox = -(((drift[i].x % 1) + 1) % 1) * tw, oy = -(((drift[i].y % 1) + 1) % 1) * th;
    ctx.globalAlpha = Math.min(1, o.dichte * (i === 1 ? 1.25 : 1.05));
    for (let x = ox - tw; x < w; x += tw) for (let y = oy - th; y < h; y += th) ctx.drawImage(T, x, y, tw, th);
  });
  ctx.globalAlpha = 1;
  if (o.rand && o.front < 1) {   // rollt von einem Bildrand heran: weiche Front, die ins Bild wandert
    const reach = o.front * 1.4, u1 = Math.max(0, reach - 0.4), u2 = Math.min(1, reach), waag = o.rand === "west" || o.rand === "ost", len = waag ? w : h;
    const gr = waag ? ctx.createLinearGradient(0, 0, w, 0) : ctx.createLinearGradient(0, 0, 0, h), von = o.rand === "west" || o.rand === "nord";
    const stop = (u, a) => gr.addColorStop(Math.max(0, Math.min(1, von ? u : 1 - u)), "rgba(0,0,0," + a + ")");
    stop(0, 1); stop(u1, 1); stop(Math.min(1, Math.max(u2, u1 + 0.001)), 0); stop(1, 0);
    ctx.globalCompositeOperation = "destination-in"; ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = "source-over";
  }
  return true;
}

// Overlay-Canvas für den Nebel im Spiel (liegt über der Karte, unter allen Bedienelementen, nicht anklickbar)
export function nebelOverlay() {
  const c = document.createElement("canvas"); c.id = "atmo"; c.setAttribute("aria-hidden", "true");
  c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;display:block";
  return c;
}
