# Erzählerstimme für Skaldenfeld erzeugen (lokal, GPU, Chatterbox Multilingual) – Stimme „C“ (gewählt 14.12.2026):
# Klang des gemeinfreien LibriVox-Vorlesers aus referenz/deutsch-b.wav, gesprochen wird Deutsch.
# Vertont werden je Mission die Filmszenen (film[].text) und der Abschluss (story.nachher, ein Stück).
# Jeder Satz wird mit Whisper gegengehört; schlechte Sätze werden neu erzeugt (andere Saat), der beste bleibt.
# Ergebnis: src/ton/erzaehler/<mission>/film-<n>.mp3, nachher.mp3 und src/ton/erzaehler/erzaehler.json
#   { stimme, missionen: { <id>: { film: [{ datei, text, dauer } | null], nachher: { datei, text, dauer } } } }
# Das Spiel spielt eine Aufnahme nur, wenn ihr text noch genau dem aktuellen Text entspricht.
# Englisch (gleiche Stimme): … erzaehler.py --sprache=en [mission-id …] → src/ton/erzaehler/en/ (Katalog en/erzaehler.json)
# Start: werkzeuge\stimme\.venv-cb\Scripts\python.exe werkzeuge\stimme\erzaehler.py [mission-id | mission-id/film-<n> | mission-id/nachher …]
#        (ohne = alle; mit „/teil“ nur diese Szene – die übrigen Aufnahmen der Mission bleiben)
import json, re, sys, time, warnings
from pathlib import Path
import numpy as np, soundfile as sf, torch, pyloudnorm, librosa
warnings.filterwarnings("ignore")
sys.stdout.reconfigure(encoding="utf-8", errors="replace")   # „→“ u. Ä. auch bei umgeleiteter Windows-Konsole
HIER =Path(__file__).resolve().parent
SPIEL = HIER.parent.parent
# --sprache=en: englische Fassung (Texte aus den _en-Feldern, gleiche Stimme „C“), Ablage in src/ton/erzaehler/en/
SPRACHE = next((a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--sprache=")), "de")
sys.argv = [a for a in sys.argv if not a.startswith("--sprache=")]
EN = SPRACHE == "en"
ZIEL = SPIEL / "src" / "ton" / "erzaehler" / ("en" if EN else "")
PRAEFIX = "en/" if EN else ""          # Dateipfade im Katalog sind relativ zu src/ton/erzaehler/
REFERENZ = HIER / "referenz" / "deutsch-b.wav"
EINSTELLUNG = dict(exaggeration=0.6, cfg_weight=0.35, temperature=0.75)
AUSSPRACHE = {"Hrafnkel": "Rafnkel",             # nur für die Stimme (Whisper hörte sonst „Grafenkil“)
              "Espenhain": "Espen Hain",         # sonst meist „Espenheim“ (Probe 15.12.2026: 2/4 statt 1/4 richtig)
              "Clan": "Klan"}                    # M8-Intro (18.12.2026): „Clan“ klang wie „Klang“
PFLICHT = set() if EN else {"espenhain", "clan", "köhler", "späher", "axtkrieger"}   # muss Whisper genau so hören, sonst gilt die Fassung als falsch
# (M8-Intro 18.12.2026: „Köder“ statt Köhler, „Speer“ statt Späher, „Klang“ statt Clan, „Axtkläger“ statt Axtkrieger)
ZUSAMMEN_EN = [(r"\bEspen[- ]?[Hh](?:ain|ine|eim|ane)\b", "Espenhain"), (r"\b(?:H?[Rr]af[nf]?kel|Rafnkel|Ravenkel)\b", "Hrafnkel")]
AUSSPRACHE_EN = {"Hrafnkel": "Rafnkel", "Espenhain": "Espen-hine"}
ZUSAMMEN = [(r"\bEspen[- ]?[Hh]ain\b", "Espenhain"), (r"\b[KC]lan\b", "Clan"), (r"\b[Aa]xt[- ]?[Kk]rieger", "Axtkrieger"), (r"\b[Rr]aben[- ]?[Kk]rieger", "Rabenkrieger")]   # Whisper schreibt „Espen Hain“ / „Klan“ – für den Vergleich vereinheitlichen
PAUSE_SATZ, PAUSE_ABSATZ = 0.35, 0.7
VERSUCHE, GUT_GENUG = 8, 0.9
# --saat=N: andere Würfe als beim letzten Lauf (gleiche Saat → gleiche Fassungen)
SAAT = next((int(a.split("=", 1)[1]) for a in sys.argv[1:] if a.startswith("--saat=")), 7)
sys.argv = [a for a in sys.argv if not a.startswith("--saat=")]

sys.path.insert(0, str(HIER))
from pruefen import treffer, woerter   # noqa: E402


def saetze(text):
    """In Sätze teilen; sehr kurze Sätze (unter 20 Zeichen, z. B. „Zerschlage es.“) an den vorherigen hängen –
    allein plappert die Stimme sonst am Ende etwas dazu."""
    aus = []
    for s in (t for t in re.split(r"(?<=[.!?])\s+", text.strip()) if t):
        if aus and len(s) < 20:
            aus[-1] += " " + s
        else:
            aus.append(s)
    return aus


# ganze Wörter (Meldung 17.12.2026: „Weg“ klang wie „weg“ = fort – kurzes e; als „Weeg“ geschrieben spricht sie es lang)
AUSSPRACHE_WORT = [(r"\bWeg\b", "Weeg"),
                   (r"\bAxtkrieger", "Axt Krieger"), (r"\bStahl-Ausrüstung", "Stahl Ausrüstung"),
                   (r"\bRabenkrieger", "Raben Krieger"),
                   (r"\bFrostmulde hausen\b", "Frost Mulde ... hausen"), (r"\bFrostmulde\b", "Frost Mulde"),   # Einführung 21.12.2026: „Frostmulde hausen Frostkriecher“ klang zusammengezogen
                   (r"\bFrostkriecher", "Frost Kriecher")]   # Einführung (20.12.2026): „Frostklicher“; M8 (18.12.2026): „Axtkläger“, „Miete Stalausrüstung“, „Grabenkläger“


def feld(o, name):
    """Text je Sprache: im Englischen das _en-Feld (wie tx() im Spiel), sonst das deutsche."""
    return o.get(name + "_en", o.get(name)) if EN else o.get(name)


def sprechbar(t):
    if EN:
        for a, b in AUSSPRACHE_EN.items():
            t = t.replace(a, b)
        return t
    for a, b in AUSSPRACHE.items():
        t = t.replace(a, b)
    for a, b in AUSSPRACHE_WORT:
        t = re.sub(a, b, t)
    return t


def abschneiden(sig, sr, woerter_ts, luft=0.25, blende=0.08):
    """Alles nach dem letzten gesprochenen Wort (+ Luft) weg, mit kurzer Ausblende. Die Stimme hängt manchmal ein
    unverständliches Nachgeräusch an, das Whisper keinem Wort zuordnet (M6-Intro: 0,6 s nach „Wasser.“, gemeldet 15.12.2026)."""
    if not woerter_ts:
        return sig
    ende = int((woerter_ts[-1].end + luft) * sr)
    if ende >= len(sig):
        return sig
    aus = sig[:ende].copy()
    n = min(int(blende * sr), len(aus))
    aus[len(aus) - n:] *= np.linspace(1, 0, n, dtype=np.float32)
    return aus


def satz_erzeugen(modell, whisper, satz):
    """Bis zu VERSUCHE Fassungen; beste nach Whisper-Treffern und plausibler Länge."""
    beste = None
    for v in range(VERSUCHE):
        torch.manual_seed(SAAT + v * 101)
        w = modell.generate(sprechbar(satz), language_id=SPRACHE, audio_prompt_path=str(REFERENZ), **EINSTELLUNG)
        sig = w.squeeze(0).cpu().numpy().astype(np.float32)
        # in Endlautstärke gegenhören: leises Gemurmel am Satzende (M9 „… um Eifern zu erheben“) rutschte sonst durch
        laut = pyloudnorm.Meter(modell.sr).integrated_loudness(sig)
        pruef = np.clip(pyloudnorm.normalize.loudness(sig, laut, -18.0), -1, 1).astype(np.float32) if np.isfinite(laut) else sig
        ton16 = librosa.resample(pruef, orig_sr=modell.sr, target_sr=16000)
        teile = list(whisper.transcribe(ton16, language=SPRACHE, beam_size=5, vad_filter=False, word_timestamps=True)[0])
        ist = " ".join(t.text.strip() for t in teile)
        sig = abschneiden(sig, modell.sr, [x for t in teile for x in (t.words or [])])
        dauer = len(sig) / modell.sr
        zps = len(satz) / max(dauer, 0.1)                     # Zeichen je Sekunde: normal ca. 10–18
        for muster, ersatz in (ZUSAMMEN_EN if EN else ZUSAMMEN):
            ist = re.sub(muster, ersatz, ist)
        q, mehr = treffer(satz, ist)
        fehlt = [w for w in PFLICHT if w in woerter(satz) and w not in woerter(ist)]
        # Extra-Wörter sind meist angehängte Wiederholungen („… übers Wasser. Übers Wasser …“) – streng bestrafen
        note = q - (0.25 if not 7 <= zps <= 21 else 0) - 0.06 * max(0, mehr) - 0.02 * max(0, -mehr - 2) - 0.3 * len(fehlt)
        if not beste or note > beste[0]:
            beste = (note, sig, q, ist, v + 1)
        if q >= GUT_GENUG and 7 <= zps <= 21 and -2 <= mehr <= 1 and not fehlt:
            break
    return beste


def film_szenen(m):
    """Szenen wie im Spiel (src/logik/erzaehler.js → zieleSzene): fehlt im Film eine Karte mit fokus „ziele“,
    hängt das Spiel „Deine Ziele: A · B · …“ an – die wird hier mit vertont (Meldung 16.12.2026: ab M2 blieb sie still)."""
    film = [dict(sz, text=feld(sz, "text")) for sz in m.get("film", [])]
    if not any(sz.get("motiv") == "karte" and sz.get("fokus") == "ziele" for sz in film):
        film.append({"motiv": "karte", "fokus": "ziele", "text": ("Your objectives: " if EN else "Deine Ziele: ") + " · ".join(feld(z, "text") for z in m.get("ziele", []))})
    return film


def vorlesbar(text):
    """Nur fürs Sprechen: „ · “ trennt Ziele → eigene Sätze; Klammern als Einschub; am Ende ein Punkt.
    Die Aufnahme behält im Katalog den gezeigten Text (sonst spielt das Spiel sie nicht)."""
    t = text.replace(" · ", ". ").replace(" (", ", ").replace(")", "")
    return t if t.rstrip().endswith((".", "!", "?")) else t.rstrip() + "."


def stueck(modell, whisper, absaetze, datei, log):
    teile = []
    for ai, absatz in enumerate(absaetze):
        for s in saetze(absatz):
            note, sig, q, ist, nr = satz_erzeugen(modell, whisper, s)
            log.append({"datei": datei.name, "satz": s, "erkannt": ist, "treffer": round(q, 2), "versuch": nr})
            print(f"  {q:4.0%} (Versuch {nr}) {s[:70]}", flush=True)
            teile += [sig, np.zeros(int(PAUSE_SATZ * modell.sr), np.float32)]
        if ai < len(absaetze) - 1:
            teile.append(np.zeros(int((PAUSE_ABSATZ - PAUSE_SATZ) * modell.sr), np.float32))
    sig = np.concatenate(teile[:-1])
    lautheit = pyloudnorm.Meter(modell.sr).integrated_loudness(sig)
    sig = pyloudnorm.normalize.loudness(sig, lautheit, -18.0)          # alle gleich laut
    sig = np.clip(sig, -0.97, 0.97).astype(np.float32)
    datei.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(datei), sig, modell.sr, format="MP3")
    return round(len(sig) / modell.sr, 2)


if __name__ == "__main__":
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    from faster_whisper import WhisperModel
    K = json.loads((SPIEL / "src" / "daten" / "kampagne.json").read_text(encoding="utf-8"))
    nur = set(a.split("/")[0] for a in sys.argv[1:])
    teile = {a for a in sys.argv[1:] if "/" in a}                     # z. B. m6_nebelfjord/film-1
    def neu_machen(mid, teil):
        return not teile or mid in sys.argv[1:] or f"{mid}/{teil}" in teile
    t0 = time.time()
    modell = ChatterboxMultilingualTTS.from_pretrained(device="cuda" if torch.cuda.is_available() else "cpu")
    whisper = WhisperModel("small", device="cpu", compute_type="int8")
    liste = ZIEL / "erzaehler.json"
    manifest = json.loads(liste.read_text(encoding="utf-8")) if liste.exists() else {"stimme": "C", "missionen": {}}
    log = []
    for h in K["heerfahrten"]:
        for m in h["missionen"]:
            if nur and m["id"] not in nur:
                continue
            print("==", m["id"], flush=True)
            ein = {"film": [], "nachher": None}
            alt = manifest["missionen"].get(m["id"], {})
            alt_film = alt.get("film") or []
            for i, sz in enumerate(film_szenen(m)):
                if not sz.get("text"):
                    ein["film"].append(None); continue
                d = ZIEL / m["id"] / f"film-{i + 1}.mp3"
                vorher = alt_film[i] if i < len(alt_film) else None
                if not neu_machen(m["id"], f"film-{i + 1}") and vorher and vorher.get("text") == sz["text"] and d.exists():
                    ein["film"].append(vorher); continue                  # Aufnahme passt noch – behalten
                ein["film"].append({"datei": f"{PRAEFIX}{m['id']}/{d.name}", "text": sz["text"], "dauer": stueck(modell, whisper, [vorlesbar(sz["text"])], d, log)})
            nach = feld(m.get("story", {}), "nachher") or []
            alt_nach = alt.get("nachher") or {}
            if nach and not neu_machen(m["id"], "nachher") and alt_nach.get("text") == " ".join(nach) and (ZIEL / m["id"] / "nachher.mp3").exists():
                ein["nachher"] = alt_nach
            elif nach:
                d = ZIEL / m["id"] / "nachher.mp3"
                ein["nachher"] = {"datei": f"{PRAEFIX}{m['id']}/nachher.mp3", "text": " ".join(nach), "dauer": stueck(modell, whisper, nach, d, log)}
            manifest["missionen"][m["id"]] = ein
            liste.parent.mkdir(parents=True, exist_ok=True)
            liste.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    # Einführung (src/daten/einfuehrung.json): je Schritt einfuehrung/schritt-<nr>.mp3, Text = feld(schritt, "text")
    # Aufruf: „einfuehrung“ (alle Schritte) bzw. „einfuehrung/schritt-4“; Katalog: manifest["einfuehrung"]["schritte"][nr-1]
    if not nur or "einfuehrung" in nur:
        E = json.loads((SPIEL / "src" / "daten" / "einfuehrung.json").read_text(encoding="utf-8"))
        print("== einfuehrung", flush=True)
        alt_e = (manifest.get("einfuehrung") or {}).get("schritte") or []
        neu_e = []
        for s in E["schritte"]:
            nr, text = s["nr"], feld(s, "text")
            d = ZIEL / "einfuehrung" / f"schritt-{nr}.mp3"
            vorher = alt_e[nr - 1] if nr - 1 < len(alt_e) else None
            if not neu_machen("einfuehrung", f"schritt-{nr}") and vorher and vorher.get("text") == text and d.exists():
                neu_e.append(vorher); continue
            neu_e.append({"datei": f"{PRAEFIX}einfuehrung/schritt-{nr}.mp3", "text": text, "dauer": stueck(modell, whisper, [vorlesbar(text)], d, log)})
        manifest["einfuehrung"] = {"schritte": neu_e}
        liste.parent.mkdir(parents=True, exist_ok=True)
        liste.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    (HIER / "proben").mkdir(exist_ok=True)
    (HIER / "proben" / f"erzaehler-pruefung{'-en' if EN else ''}.json").write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf-8")
    schwach = [l for l in log if l["treffer"] < 0.8]
    print(f"fertig in {time.time() - t0:.0f} s – {len(log)} Sätze, davon unter 80 %: {len(schwach)}")
    for l in schwach:
        print("  SCHWACH", l["treffer"], l["satz"], "→", l["erkannt"])
