# Tageskarte für Discord #neuigkeiten erstellen (Teil jedes Releases, läuft am PC – nicht am Server).
#
#   python werkzeuge/tageskarte/erstellen.py                 # Karte für den nächsten 18:00-Post
#   python werkzeuge/tageskarte/erstellen.py --tag 2026-12-19
#   python werkzeuge/tageskarte/erstellen.py --tag 2026-12-19 --auswahl werkzeuge/tageskarte/auswahl-2026-12-19.json
#
# Ergebnis: web/bilder/neu/tag-JJJJ-MM-TT.jpg (1200 px breit). Der Server (server/discord.js) postet sie um 18:00 Wiener Zeit.
# Inhalt: alle Einträge aus src/daten/neuigkeiten.json zwischen dem 18:00-Post des Vortags und dem 18:00-Post des Tages
# (Wiener Zeit). Höchstens 6 Versionen und 2 Punkte je Version, der Rest als „… und N weitere“.
# Mit --auswahl (JSON: { titel?, unter?, versionen: ["0.7.122", …], punkte?: 1, kopf? }) wird gezielt ausgewählt,
# z. B. für einen Rückblick. Kopfbild: --kopf oder „kopf“ in der Auswahl, sonst die Hafen-Szene.
# Nur Spieler-Texte und Spielbilder – keine Admin-, Bot- oder Testbilder (Wunsch Sebastian 19.12.2026).
import argparse, json, sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

WURZEL = Path(__file__).resolve().parents[2]
WIEN = ZoneInfo("Europe/Vienna")
MAX_VERSIONEN, MAX_PUNKTE = 6, 2
ARTEN = ("neu", "verbessert", "behoben")


def vers(v):
    return tuple(int(x) for x in v.split("."))


def zeitpunkt(e):
    return datetime.strptime(e["datum"] + " " + (e.get("uhrzeit") or "12:00"), "%Y-%m-%d %H:%M").replace(tzinfo=WIEN)


def naechster_post(jetzt):
    tag = jetzt.date() if jetzt.hour < 18 else jetzt.date() + timedelta(days=1)
    return tag.isoformat()


def punkte_von(e, n):
    alle = [{"art": a, "text": t} for a in ARTEN for t in e.get(a, [])]
    return alle[:n], max(0, len(alle) - n)


def daten_bauen(eintraege, tag, auswahl=None, kopf=None):
    bis = datetime.strptime(tag + " 18:00", "%Y-%m-%d %H:%M").replace(tzinfo=WIEN)
    if auswahl and auswahl.get("versionen"):
        nach_version = {e["version"]: e for e in eintraege}
        fehlt = [v for v in auswahl["versionen"] if v not in nach_version]
        if fehlt:
            raise SystemExit("Version nicht in neuigkeiten.json: " + ", ".join(fehlt))
        gewaehlt = [nach_version[v] for v in auswahl["versionen"]]
        n_punkte = int(auswahl.get("punkte", MAX_PUNKTE))
    else:
        gewaehlt = [e for e in eintraege if bis - timedelta(days=1) < zeitpunkt(e) <= bis]
        gewaehlt.sort(key=lambda e: vers(e["version"]), reverse=True)
        n_punkte = MAX_PUNKTE
    if not gewaehlt:
        return None
    versionen, rest = [], 0
    for i, e in enumerate(gewaehlt):
        p, r = punkte_von(e, n_punkte)
        if i < MAX_VERSIONEN:
            versionen.append({"version": e["version"], "titel": e["titel"], "punkte": p})
            rest += r
        else:
            rest += r + len(p)
    d = datetime.strptime(tag, "%Y-%m-%d")
    mehr = ""
    if rest and not (auswahl and auswahl.get("versionen")):
        mehr = f"… und {rest} weitere Änderung{'en' if rest != 1 else ''} – alles im Spiel unter 📜 Neuigkeiten"
    return {
        "datumText": f"{d.day}.{d.month}.{d.year}",
        "titel": (auswahl or {}).get("titel") or "Neu im Tal",
        "unter": (auswahl or {}).get("unter") or "Was sich seit gestern in Skaldenfeld getan hat",
        "kopf": kopf,
        "versionen": versionen,
        "mehr": mehr,
    }


def rendern(daten, ziel):
    from playwright.sync_api import sync_playwright
    vorlage = (Path(__file__).parent / "karte.html").as_uri()
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1200, "height": 900}, device_scale_factor=1)
        pg.add_init_script("window.DATEN = " + json.dumps(daten, ensure_ascii=False) + ";")
        pg.goto(vorlage)
        pg.evaluate("document.fonts.ready")
        pg.wait_for_timeout(400)
        geladen = pg.evaluate("[...document.fonts].filter(f => f.status === 'loaded').map(f => f.family)")
        if "Grenze Gotisch" not in geladen or "Nunito" not in geladen:
            raise SystemExit("Schriften nicht geladen: " + ", ".join(geladen))
        ziel.parent.mkdir(parents=True, exist_ok=True)
        pg.locator("#karte").screenshot(path=str(ziel), type="jpeg", quality=88)
        b.close()


def main():
    ap = argparse.ArgumentParser(description="Discord-Tageskarte erstellen")
    ap.add_argument("--tag", help="Post-Tag JJJJ-MM-TT (Wiener Datum des 18:00-Posts)")
    ap.add_argument("--auswahl", help="JSON mit gezielter Auswahl")
    ap.add_argument("--kopf", help="Kopfbild (Pfad unter web/)")
    a = ap.parse_args()
    tag = a.tag or naechster_post(datetime.now(WIEN))
    eintraege = json.loads((WURZEL / "src/daten/neuigkeiten.json").read_text(encoding="utf-8"))["versionen"]
    auswahl = json.loads(Path(a.auswahl).read_text(encoding="utf-8")) if a.auswahl else None
    kopf_rel = a.kopf or (auswahl or {}).get("kopf") or "web/bilder/szene-hafen-poster.webp"
    kopf = (WURZEL / kopf_rel).resolve()
    if WURZEL / "web" not in kopf.parents or not kopf.is_file():
        raise SystemExit("Kopfbild muss eine Datei unter web/ sein: " + kopf_rel)
    daten = daten_bauen(eintraege, tag, auswahl, kopf.as_uri())
    if not daten:
        print(f"Keine Neuigkeiten für den Post am {tag} – keine Karte erstellt.")
        return
    ziel = WURZEL / "web/bilder/neu" / f"tag-{tag}.jpg"
    rendern(daten, ziel)
    print(f"Tageskarte {ziel.relative_to(WURZEL)}: {len(daten['versionen'])} Versionen, {ziel.stat().st_size // 1024} KB")


if __name__ == "__main__":
    sys.exit(main())
