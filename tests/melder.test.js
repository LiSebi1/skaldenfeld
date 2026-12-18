import { test, gleich, wahr } from "./pruef.js";
import { geraeteArtAus, geraetTextAus } from "../src/darstellung/melder.js";

console.log("Melder:");

const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  andHandy: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  andTablet: "Mozilla/5.0 (Linux; Android 13; SM-X700) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  winChrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  winEdge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  linuxFx: "Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0",
};

test("Gerätetyp: iPhone, iPad (auch als Macintosh mit Touch), Mac", () => {
  gleich(geraeteArtAus(UA.iphone, 5), "iPhone");
  gleich(geraeteArtAus(UA.ipad, 5), "iPad");
  gleich(geraeteArtAus(UA.mac, 0), "Mac");
  gleich(geraeteArtAus(UA.mac, 1), "Mac");
});
test("Gerätetyp: Android Handy/Tablet, Windows, Linux, Sonstiges", () => {
  gleich(geraeteArtAus(UA.andHandy, 5), "Android-Handy");
  gleich(geraeteArtAus(UA.andTablet, 5), "Android-Tablet");
  gleich(geraeteArtAus(UA.winChrome, 0), "Windows");
  gleich(geraeteArtAus(UA.winEdge, 0), "Windows");
  gleich(geraeteArtAus(UA.linuxFx, 0), "Linux");
  gleich(geraeteArtAus("", 0), "Sonstiges");
});
test("Gerätetext: Gerät · Browser Version", () => {
  gleich(geraetTextAus(UA.iphone, 5), "iPhone · Safari 18");
  gleich(geraetTextAus(UA.winChrome, 0), "Windows · Chrome 131");
  gleich(geraetTextAus(UA.winEdge, 0), "Windows · Edge 131");
  gleich(geraetTextAus(UA.linuxFx, 0), "Linux · Firefox 133");
  wahr(geraetTextAus("x".repeat(500), 0).length <= 200);
});
