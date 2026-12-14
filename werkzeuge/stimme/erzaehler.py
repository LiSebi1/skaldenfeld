# Erzählerstimme für Skaldenfeld erzeugen (lokal, GPU, Chatterbox Multilingual) – Stimme „C“ (gewählt 14.12.2026):
# Klang des gemeinfreien LibriVox-Vorlesers aus referenz/deutsch-b.wav, gesprochen wird Deutsch.
# Vertont werden je Mission die Filmszenen (film[].text) und der Abschluss (story.nachher, ein Stück).
# Jeder Satz wird mit Whisper gegengehört; schlechte Sätze werden neu erzeugt (andere Saat), der beste bleibt.
# Ergebnis: src/ton/erzaehler/<mission>/film-<n>.mp3, nachher.mp3 und src/ton/erzaehler/erzaehler.json
#   { stimme, missionen: { <id>: { film: [{ datei, text, dauer } | null], nachher: { datei, text, dauer } } } }
# Das Spiel spielt eine Aufnahme nur, wenn ihr text noch genau dem aktuellen Text entspricht.
# Start: werkzeuge\stimme\.venv-cb\Scripts\python.exe werkzeuge\stimme\erzaehler.py [mission-id …]   (ohne = alle)
import json, re, sys, time, warnings
from pathlib import Path
import numpy as np, soundfile as sf, torch, pyloudnorm, librosa
warnings.filterwarnings("ignore")
HIER = Path(__file__).resolve().parent
SPIEL = HIER.parent.parent
ZIEL = SPIEL / "src" / "ton" / "erzaehler"
REFERENZ = HIER / "referenz" / "deutsch-b.wav"
EINSTELLUNG = dict(exaggeration=0.6, cfg_weight=0.35, temperature=0.75)
AUSSPRACHE = {"Hrafnkel": "Rafnkel"}            # nur für die Stimme (Whisper hörte sonst „Grafenkil“)
PAUSE_SATZ, PAUSE_ABSATZ = 0.35, 0.7
VERSUCHE, GUT_GENUG = 5, 0.9

sys.path.insert(0, str(HIER))
from pruefen import treffer   # noqa: E402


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


def sprechbar(t):
    for a, b in AUSSPRACHE.items():
        t = t.replace(a, b)
    return t


def satz_erzeugen(modell, whisper, satz):
    """Bis zu VERSUCHE Fassungen; beste nach Whisper-Treffern und plausibler Länge."""
    beste = None
    for v in range(VERSUCHE):
        torch.manual_seed(7 + v * 101)
        w = modell.generate(sprechbar(satz), language_id="de", audio_prompt_path=str(REFERENZ), **EINSTELLUNG)
        sig = w.squeeze(0).cpu().numpy().astype(np.float32)
        dauer = len(sig) / modell.sr
        zps = len(satz) / max(dauer, 0.1)                     # Zeichen je Sekunde: normal ca. 10–18
        ton16 = librosa.resample(sig, orig_sr=modell.sr, target_sr=16000)
        ist = " ".join(t.text.strip() for t in whisper.transcribe(ton16, language="de", beam_size=5, vad_filter=False)[0])
        q, mehr = treffer(satz, ist)
        note = q - (0.25 if not 7 <= zps <= 21 else 0) - 0.02 * max(0, abs(mehr) - 2)
        if not beste or note > beste[0]:
            beste = (note, sig, q, ist, v + 1)
        if q >= GUT_GENUG and 7 <= zps <= 21 and abs(mehr) <= 2:
            break
    return beste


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
    nur = set(sys.argv[1:])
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
            for i, sz in enumerate(m.get("film", [])):
                if not sz.get("text"):
                    ein["film"].append(None); continue
                d = ZIEL / m["id"] / f"film-{i + 1}.mp3"
                ein["film"].append({"datei": f"{m['id']}/{d.name}", "text": sz["text"], "dauer": stueck(modell, whisper, [sz["text"]], d, log)})
            nach = m.get("story", {}).get("nachher", [])
            if nach:
                d = ZIEL / m["id"] / "nachher.mp3"
                ein["nachher"] = {"datei": f"{m['id']}/nachher.mp3", "text": " ".join(nach), "dauer": stueck(modell, whisper, nach, d, log)}
            manifest["missionen"][m["id"]] = ein
            liste.parent.mkdir(parents=True, exist_ok=True)
            liste.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    (HIER / "proben").mkdir(exist_ok=True)
    (HIER / "proben" / "erzaehler-pruefung.json").write_text(json.dumps(log, ensure_ascii=False, indent=1), encoding="utf-8")
    schwach = [l for l in log if l["treffer"] < 0.8]
    print(f"fertig in {time.time() - t0:.0f} s – {len(log)} Sätze, davon unter 80 %: {len(schwach)}")
    for l in schwach:
        print("  SCHWACH", l["treffer"], l["satz"], "→", l["erkannt"])
