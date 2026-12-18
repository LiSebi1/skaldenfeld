// App-Einladung: wo der Teilen-Knopf sitzt, hängt vom Browser ab (Meldung 18.12.2026: Brave am iPad → oben links)
import { test, gleich } from "./pruef.js";
import { teilenOrt } from "../src/darstellung/installieren.js";

console.log("App-Einladung:");
const SAFARI_IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15";
const CHROME_IPAD = "Mozilla/5.0 (iPad; CPU OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1";

test("Teilen-Knopf: Safari am iPad oben rechts, Brave am iPad oben links, Chrome in der Adressleiste", () => {
  gleich(teilenOrt(SAFARI_IPAD, true, false), "oben rechts (Safari)");
  gleich(teilenOrt(SAFARI_IPAD, true, true), "oben links", "Brave gibt sich als Safari aus, erkennbar an navigator.brave");
  gleich(teilenOrt(SAFARI_IPAD, false, false), "unten in der Mitte (Safari)");
  gleich(teilenOrt(CHROME_IPAD, true, false), "in der Adressleiste rechts");
});
