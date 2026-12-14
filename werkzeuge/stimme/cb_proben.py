# Erzähler-Proben mit Chatterbox Multilingual (lokal, GPU): Klang einer gemeinfreien Referenzstimme (LibriVox),
# gesprochen wird Deutsch. Ergebnis: proben-cb/*.wav (nicht in Git) → Anhörseite.
# Start: werkzeuge\stimme\.venv-cb\Scripts\python.exe werkzeuge\stimme\cb_proben.py
import os, sys, time, warnings
from pathlib import Path
import numpy as np, librosa, soundfile as sf, torch
warnings.filterwarnings("ignore")
HIER = Path(__file__).resolve().parent
REF, AUS = HIER / "referenz", HIER / "proben" / "cb"
AUS.mkdir(parents=True, exist_ok=True)

KANDIDATEN = [   # (Kurzname, Rohdatei) – tiefe Männerstimmen laut Tonhöhen-Messung
    ("schwede-a", "swe__ja_och_nej_0903_librivox"),
    ("schwede-b", "swe__baronolson_1309_librivox"),
    ("schwede-c", "swe__goteborgsflickor_1005_librivox"),
    ("daene",     "dan__noveller_fra_det_moderne_gennembrud_librivox"),
    ("deutsch-a", "deu__kafka_laerm_librivox"),
    ("deutsch-b", "deu__bildergeschichten_librivox"),
    ("deutsch-c", "deu__grimm_maerchen2_librivox"),
    ("deutsch-d", "deu__kleinzaches_1309_librivox"),
]
SAETZE = [
    "Die Raben greifen an.",
    "Hrafnkel will die Esse – und das Tal.",
    "Halte deine Grenzen, baue Wachtürme und sammle ein Heer.",
    "Der Rabenfels ist gefallen – doch Hrafnkel entkommt in die Berge.",
]


def referenz_schneiden(kurz, roh, sek=12.0, sr=24000):
    ziel = REF / f"{kurz}.wav"
    if ziel.exists():
        return ziel
    y, _ = librosa.load(str(REF / "roh" / f"{roh}.mp3"), sr=sr, mono=True, offset=40, duration=120)
    hop = 512
    _, stimmhaft, _ = librosa.pyin(y, fmin=60, fmax=300, sr=sr, frame_length=2048, hop_length=hop)
    n = int(sek * sr / hop)
    werte = np.convolve(stimmhaft.astype(float), np.ones(n), "valid")   # Anteil stimmhafter Rahmen je Fenster
    i = int(np.argmax(werte))
    stueck = y[i * hop: i * hop + int(sek * sr)]
    stueck = stueck / (np.max(np.abs(stueck)) + 1e-9) * 0.9
    sf.write(str(ziel), stueck, sr)
    print(f"  Referenz {kurz}: {werte[i] / n:.0%} stimmhaft", flush=True)
    return ziel


if __name__ == "__main__":
    from chatterbox.mtl_tts import ChatterboxMultilingualTTS
    gpu = "cuda" if torch.cuda.is_available() else "cpu"
    t0 = time.time()
    modell = ChatterboxMultilingualTTS.from_pretrained(device=gpu)
    print(f"Modell geladen ({gpu}) in {time.time() - t0:.0f} s", flush=True)
    for kurz, roh in KANDIDATEN:
        ref = referenz_schneiden(kurz, roh)
        torch.manual_seed(7)
        teile = []
        for s in SAETZE:
            w = modell.generate(s, language_id="de", audio_prompt_path=str(ref), exaggeration=0.6, cfg_weight=0.35, temperature=0.75)
            teile += [w.squeeze(0).cpu().numpy(), np.zeros(int(0.35 * modell.sr), np.float32)]
        sig = np.concatenate(teile)
        sig = sig / (np.max(np.abs(sig)) + 1e-9) * 0.89
        sf.write(str(AUS / f"{kurz}.wav"), sig, modell.sr)
        print(f"{kurz}: {len(sig) / modell.sr:.1f} s", flush=True)
    print(f"fertig in {time.time() - t0:.0f} s")
