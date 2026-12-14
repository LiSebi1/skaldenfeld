# Sprachproben automatisch gegenhören: Whisper (lokal) schreibt mit, was gesagt wurde; Vergleich mit dem Soll-Text.
# Start: werkzeuge\stimme\.venv-cb\Scripts\python.exe werkzeuge\stimme\pruefen.py <ordner-oder-wav…> [--text "Soll-Text"]
import difflib, glob, re, sys, warnings
from pathlib import Path
warnings.filterwarnings("ignore")
from faster_whisper import WhisperModel

SOLL = ("Die Raben greifen an. Hrafnkel will die Esse – und das Tal. Halte deine Grenzen, baue Wachtürme und sammle ein Heer. "
        "Der Rabenfels ist gefallen – doch Hrafnkel entkommt in die Berge.")


def woerter(t):
    return re.findall(r"[a-zäöüß]+", t.lower())


def treffer(soll, ist):
    """Anteil der Soll-Wörter, die in richtiger Reihenfolge vorkommen (Namen wie „Hrafnkel“ zählen nicht mit)."""
    s = [w for w in woerter(soll) if w != "hrafnkel"]
    i = [w for w in woerter(ist) if not w.startswith("hraf") and not w.startswith("raf")]
    m = difflib.SequenceMatcher(None, s, i)
    return sum(b.size for b in m.get_matching_blocks()) / max(1, len(s)), len(i) - len(s)


def pruefe(dateien, soll=SOLL, modell=None):
    if modell is None:
        try: modell = WhisperModel("small", device="cpu", compute_type="int8")   # GPU: cublas64_12.dll fehlt für CTranslate2
        except Exception: modell = WhisperModel("small", device="cpu", compute_type="int8")
    erg = []
    for f in dateien:
        import librosa
        ton, _ = librosa.load(str(f), sr=16000, mono=True)   # selbst laden (PyAV-Version passt nicht)
        teile, _ = modell.transcribe(ton, language="de", beam_size=5, vad_filter=False)
        ist = " ".join(t.text.strip() for t in teile)
        q, mehr = treffer(soll, ist)
        erg.append((Path(f).stem, q, mehr, ist))
    return erg


if __name__ == "__main__":
    args, soll = sys.argv[1:], SOLL
    if "--text" in args:
        k = args.index("--text"); soll = args[k + 1]; args = args[:k] + args[k + 2:]
    dateien = []
    for a in args:
        dateien += sorted(glob.glob(str(Path(a) / "*.wav"))) if Path(a).is_dir() else [a]
    for name, q, mehr, ist in pruefe(dateien, soll):
        print(f"{name:12s} {q:4.0%} richtig, {mehr:+d} Wörter | {ist}")
