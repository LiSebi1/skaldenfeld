// Regeln des Freien Spiels als kurze Texte (Wunsch Sebastian 26.12.2026). Zahlen kommen aus dem Spiel, damit sie nie veralten. Fenster: ../darstellung/regelfenster.js
import { t, tx } from "../sprache.js";
import { MERK_MAX } from "./aufstieg.js";
import { FELDER, RAENGE } from "./aufstiegdaten.js";
import { FUND_WARTEN_S } from "./funde.js";
import { PLAETZE } from "./spielstaende.js";
import { KARTEN, alleSpeicherNamen } from "./freiesspiel.js";
import { RANG_MAX, ersterAngriffMin } from "./gegner.js";
import { staerkeName } from "./gegnerwahl.js";

// Konstante für den Browser-Speicher
export const REGELN_GESEHEN = "skaldenfeld-freiregeln-gesehen";

// Hilfsfunktion: Minuten aus Sekunden berechnen
const minuten = Math.floor(FUND_WARTEN_S / 60);

// Schon gelesen? (nur für den Punkt am Knopf; ohne Browser-Speicher gilt es als gelesen)
export function regelnNeu() { try { return !localStorage.getItem(REGELN_GESEHEN); } catch (_) { return false; } }
export function regelnGelesen() { try { localStorage.setItem(REGELN_GESEHEN, "1"); } catch (_) { /* privater Modus */ } }

export function regeln() {
  const rangAnfang = tx(RAENGE[0], "name"), rangEnde = tx(RAENGE[RAENGE.length - 1], "name");   // je Sprache, deshalb hier
  const jeKarte = alleSpeicherNamen().length / KARTEN.length;
  return [
    {
      id: "ziel",
      icon: "🏔️",
      titel: t("Worum geht es?", "What is it about?"),
      punkte: [
        t("Du baust ein Dorf ohne Zeitlimit: in Ruhe oder „1 gegen 1“ gegen einen Gegner.", "You build a village without a time limit: in peace or “1 vs 1” against a foe."),
        t("Vor dem Start wählst du Karte, Startplatz und Startvorräte.", "Before starting, you choose map, start spot and supplies."),
        t("„Alles offen“: alle Gebäude und Krieger von Anfang an.", "“Everything open”: all buildings and warriors from the start."),
        t("„Aufstieg“: du beginnst klein und schaltest nach und nach frei.", "“Rise”: you start small and unlock things step by step.")
      ]
    },
    {
      id: "gebiete",
      icon: "🚩",
      titel: t("Gebiete holen", "Taking territories"),
      punkte: [
        t("Ein Gebiet muss an dein Land grenzen.", "A territory must border your land."),
        t("Tippe es an: Dann siehst du, was es verlangt, zum Beispiel Krieger, ein Gebäude oder Bewohner.", "Tap it to see what it asks for, such as warriors, a building or people."),
        t("Diese Bedingungen musst du nur erfüllen. Bezahlt werden nur die Kosten darunter.", "You only have to meet these conditions. Only the cost below them is paid."),
        t("Das letzte Gebiet ist das schwerste. Auf den größeren Karten verlangt es auch Clan-Ruhm aus der Kampagne.", "The last territory is the hardest. On the larger maps it also asks for Clan Renown from the campaign.")
      ]
    },
    {
      id: "gegner",
      icon: "⚔️",
      titel: t("1 gegen 1", "1 vs 1"),
      punkte: [
        t("Der Gegner baut, nimmt freie Gebiete und greift deine an. Nur das Gebiet mit deinem Langhaus kann er nicht erobern.", "The foe builds, takes free territories and attacks yours. Only the territory with your Longhouse is safe from them."),
        t(`Er steigt in ${RANG_MAX} Rängen auf, von ${rangAnfang} bis ${rangEnde}, und wird dabei stärker.`, `They rise through ${RANG_MAX} ranks, from ${rangAnfang} to ${rangEnde}, and grow stronger.`),
        t(`Sein erster Angriff kommt frühestens nach etwa ${ersterAngriffMin("gleich")} Minuten, bei „${staerkeName("langsam")}“ nach ${ersterAngriffMin("langsam")}, bei „${staerkeName("schnell")}“ nach ${ersterAngriffMin("schnell")}.`, `Their first attack comes after about ${ersterAngriffMin("gleich")} minutes at the earliest, ${ersterAngriffMin("langsam")} on “${staerkeName("langsam")}”, ${ersterAngriffMin("schnell")} on “${staerkeName("schnell")}”.`),
        t("Seine Gebiete holst du nur im Kampf. Hat er keines mehr, ist er besiegt und kommt nicht zurück.", "You can only take their territories in battle. Once they have none left, they are defeated for good.")
      ]
    },
    {
      id: "aufstieg",
      icon: "⬆️",
      titel: t("Der Aufstieg", "The Rise"),
      punkte: [
        t("Im Baum hat jedes Feld ein eigenes Ziel. Ist es erreicht, schaltest du das Feld frei, ohne zu bezahlen.", "Every field in the tree has its own goal. Once you reach it, you unlock the field at no cost."),
        t("Ein erreichtes Ziel bleibt erreicht, auch wenn du die Waren danach ausgibst.", "A goal you have reached stays reached, even if you spend the goods afterwards."),
        t(`Felder mit gestricheltem Rand führen in den nächsten Rang, von ${rangAnfang} bis ${rangEnde}.`, `Fields with a dashed border lead to the next rank, from ${rangAnfang} to ${rangEnde}.`),
        t(`Du kannst bis zu ${MERK_MAX} Felder als Ziel setzen. Das Spiel zeigt dir dann den nächsten Schritt dorthin.`, `You can set up to ${MERK_MAX} fields as goals. The game then shows you the next step towards them.`)
      ]
    },
    {
      id: "meistern",
      icon: "🏆",
      titel: t("Karte meistern", "Mastering a map"),
      punkte: [
        t("Eine Karte ist gemeistert, wenn dir alle Gebiete gehören und dein Langhaus Stufe 3 hat. Ein Gegner muss dafür besiegt sein.", "A map is mastered when you own all territories and your Longhouse is level 3. A foe must be defeated for this."),
        t(`Beim „Aufstieg“ müssen auch alle ${FELDER.length} Felder im Baum frei sein.`, `With “Rise”, all ${FELDER.length} fields in the tree must be unlocked as well.`),
        t("Jedes Dorf zählt einmal, danach darfst du weiterbauen.", "Each village counts once, then you can keep building."),
        t("Das nächste Dorf auf dieser Karte bekommt neue Bedingungen.", "The next village on this map gets new conditions.")
      ]
    },
    {
      id: "rohstoffe",
      icon: "⛏️",
      titel: t("Holz, Stein und Erz", "Wood, stone and ore"),
      punkte: [
        t("Holz wächst nach, Stein und Erz gehen zu Ende.", "Wood grows back, stone and ore run out."),
        t(`Ist ein Vorkommen leer, taucht nach ${minuten} Minuten ein gleich großes in einem anderen Gebiet auf.`, `When a deposit is empty, one of the same size appears in another territory after ${minuten} minutes.`),
        t("Erz gibt es nicht überall. Der Baum und das Bau-Menü nennen dir die Gebiete.", "Ore is not found everywhere. The tree and the building menu name the territories."),
        t("Eine Mine fördert das Erz, die Schmelze macht daraus Metall.", "A Mine digs up the ore, the Smelter turns it into metal.")
      ]
    },
    {
      id: "speichern",
      icon: "💾",
      titel: t("Speichern", "Saving"),
      punkte: [
        t("Dein Dorf wird von selbst gespeichert.", "Your village is saved automatically."),
        t(`Auf jeder Karte hast du bis zu ${jeKarte} Dörfer: „Alles offen“ und „Aufstieg“, jeweils in Ruhe und gegen einen Gegner.`, `You can have up to ${jeKarte} villages on every map: “Everything open” and “Rise”, each in peace and against a foe.`),
        t(`Über 💾 kannst du zusätzlich speichern. Jede Karte hat dafür ${PLAETZE} eigene Plätze.`, `With 💾 you can save additional games. Every map has its own ${PLAETZE} slots.`),
        t("„Neu“ beginnt dein Dorf von vorn. Das alte ist dann weg, wenn du es nicht gespeichert hast.", "“New” starts your village over. The old one is gone unless you saved it.")
      ]
    }
  ];
}
