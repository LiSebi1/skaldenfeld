// Wegwerf-Rauchtest: führt spiel.js headless aus (DOM/Canvas/fetch gestubbt),
// um Laufzeitfehler beim Laden, Panel-Aufbau und einem Render-Frame zu finden.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const wurzel = join(dirname(fileURLToPath(import.meta.url)), "..");

const ctxStub = new Proxy({}, {
  get: (_t, k) => {
    if (["width", "height", "font", "fillStyle", "strokeStyle", "globalAlpha", "lineWidth", "textAlign", "textBaseline", "imageSmoothingEnabled", "imageSmoothingQuality", "globalCompositeOperation"].includes(k)) return 0;
    if (k === "createLinearGradient" || k === "createRadialGradient") return () => ({ addColorStop() {} });
    if (k === "createImageData" || k === "getImageData") return () => ({ data: [] });
    if (k === "measureText") return () => ({ width: 0 });
    return () => {};
  },
  set: () => true,
});

function el() {
  return {
    innerHTML: "", textContent: "", value: "", hidden: false, className: "", style: { cssText: "" },
    dataset: {},
    classList: { toggle() {}, add() {}, remove() {} },
    addEventListener() {}, appendChild() {}, remove() {}, setAttribute() {},
    querySelector: () => el(), querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 300 }),
    getContext: () => ctxStub,
    width: 0, height: 0,
  };
}

globalThis.document = {
  getElementById: () => el(),
  querySelector: () => el(),
  querySelectorAll: () => [],
  createElement: () => el(),
  body: el(), head: el(),
};
globalThis.window = { addEventListener() {}, innerWidth: 1280, innerHeight: 800, devicePixelRatio: 2 };
globalThis.performance = { now: () => 0 };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.confirm = () => false;
let rafDone = false;
// t = 1000 > Stat-Intervall (350ms), damit onHud einmal feuert (Welt-HUD-Verdrahtung).
globalThis.requestAnimationFrame = (cb) => { if (!rafDone) { rafDone = true; cb(1000); } };
globalThis.fetch = async (p) => {
  const pfad = join(wurzel, p.replace(/^\.\//, ""));
  const text = readFileSync(pfad, "utf8");
  return { ok: true, status: 200, json: async () => JSON.parse(text) };
};

await import("../src/darstellung/spiel.js");
console.log("SMOKE OK: Laden, Panel-Aufbau und ein Render-Frame liefen ohne Fehler durch.");
