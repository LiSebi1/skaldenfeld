// Kleiner deterministischer Zufallsgenerator (Mulberry32) – für die Streuung des Spieler-Bots (Saat) und Pläne mit festem Ablauf. Nie Math.random:
// gleiche Saat = gleiche Folge, damit Tests und Pläne nachvollziehbar bleiben.
export function zufallMulberry(saat) {
  let a = (Number(saat) >>> 0) || 0x9e3779b9;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Text → 32-Bit-Zahl (FNV-1a), als Saat
export function saatVon(text) {
  let h = 0x811c9dc5;
  for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
