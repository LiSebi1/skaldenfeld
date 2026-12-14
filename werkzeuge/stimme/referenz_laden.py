# Gemeinfreie LibriVox-Aufnahmen (archive.org) anlesen: je Hörbuch die ersten Minuten eines Kapitels – zum Aussuchen
# einer tiefen Erzählerstimme als Referenz für Chatterbox. Nur lokal (referenz/ ist nicht in Git).
import json, sys, urllib.request, urllib.parse
from pathlib import Path
ROH = Path(__file__).resolve().parent / "referenz" / "roh"
UA = {"User-Agent": "skaldenfeld-stimmauswahl/1.0"}
def hole(url, n=None):
    h = dict(UA); 
    if n: h["Range"] = f"bytes=0-{n}"
    with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=60) as r: return r.read()
def suche(sprache, anzahl):
    q = urllib.parse.quote(f"collection:librivoxaudio AND language:{sprache}")
    d = json.loads(hole(f"https://archive.org/advancedsearch.php?q={q}&fl[]=identifier&rows={anzahl}&sort[]=downloads+desc&output=json"))
    return [x["identifier"] for x in d["response"]["docs"]]
plan = [("swe", 13), ("nor", 1), ("dan", 10), ("deu", 30)]
for sprache, n in plan:
    for ident in suche(sprache, n):
        ziel = ROH / f"{sprache}__{ident}.mp3"
        if ziel.exists(): continue
        try:
            meta = json.loads(hole(f"https://archive.org/metadata/{ident}"))
            mp3 = sorted(f["name"] for f in meta.get("files", []) if f["name"].endswith("_64kb.mp3"))
            if not mp3: print("kein mp3:", ident); continue
            # zweites Kapitel bevorzugt (das erste beginnt meist mit dem LibriVox-Hinweis)
            datei = mp3[1] if len(mp3) > 1 else mp3[0]
            ziel.write_bytes(hole(f"https://archive.org/download/{ident}/{urllib.parse.quote(datei)}", 2_400_000))
            print("ok", sprache, ident, datei)
        except Exception as e:
            print("Fehler", ident, e)
