// Vollbild-Knopf (Wunsch 15.12.2026): nur wo der Browser es kann; Ein/Aus, auch über die Safari-Variante (webkit…)
import { test, gleich, wahr } from "./pruef.js";
import { vollbildMoeglich, imVollbild, vollbildUmschalten } from "../src/darstellung/vollbild.js";

function browser(art) {   // nachgebautes document: "standard" (Chrome/Firefox/Edge), "webkit" (Safari am Mac), "ohne" (iPhone)
  const log = [], d = { documentElement: {} };
  if (art === "standard") {
    d.fullscreenEnabled = true; d.fullscreenElement = null;
    d.documentElement.requestFullscreen = function (o) { log.push("an:" + (o?.navigationUI || "")); d.fullscreenElement = this; return Promise.resolve(); };
    d.exitFullscreen = () => { log.push("aus"); d.fullscreenElement = null; return Promise.resolve(); };
  } else if (art === "webkit") {
    d.webkitFullscreenEnabled = true; d.webkitFullscreenElement = null;
    d.documentElement.webkitRequestFullscreen = function () { log.push("webkit-an"); d.webkitFullscreenElement = this; };   // ohne Promise
    d.webkitExitFullscreen = () => { log.push("webkit-aus"); d.webkitFullscreenElement = null; };
  }
  return { d, log };
}

console.log("Vollbild:");

test("Chrome/Firefox/Edge: möglich, einschalten (Leiste ausgeblendet) und wieder aus", async () => {
  const { d, log } = browser("standard");
  wahr(vollbildMoeglich(d));
  vollbildUmschalten(d); wahr(imVollbild(d), "an");
  vollbildUmschalten(d); wahr(!imVollbild(d), "aus");
  gleich(log.join(","), "an:hide,aus");
});

test("Safari am Mac (webkit…): möglich, ein und aus", () => {
  const { d, log } = browser("webkit");
  wahr(vollbildMoeglich(d));
  vollbildUmschalten(d); wahr(imVollbild(d));
  vollbildUmschalten(d); wahr(!imVollbild(d));
  gleich(log.join(","), "webkit-an,webkit-aus");
});

test("iPhone (kein Vollbild für Webseiten): nicht möglich, Umschalten tut nichts und wirft nicht", () => {
  const { d } = browser("ohne");
  wahr(!vollbildMoeglich(d));
  vollbildUmschalten(d);
  wahr(!imVollbild(d));
});
