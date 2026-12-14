# Referenz-Ausschnitte bewerten: mittlere Tonhöhe (tief = Männerstimme), Sprechanteil; die besten als 12-s-WAV ablegen.
import glob, os, sys, warnings
import numpy as np, librosa, soundfile as sf
warnings.filterwarnings("ignore")
ROH = "referenz/roh"
erg = []
for f in sorted(glob.glob(ROH + "/*.mp3")):
    try:
        y, sr = librosa.load(f, sr=24000, mono=True, offset=40, duration=120)   # LibriVox-Ansage am Anfang überspringen
    except Exception as e:
        print("Fehler", os.path.basename(f), e); continue
    if len(y) < sr * 30: continue
    f0, stimmhaft, _ = librosa.pyin(y[: sr * 60], fmin=55, fmax=300, sr=sr, frame_length=2048)
    f0 = f0[stimmhaft & ~np.isnan(f0)]
    if len(f0) < 50: continue
    erg.append((float(np.median(f0)), float(np.percentile(f0, 10)), os.path.basename(f)[:-4]))
erg.sort()
for med, p10, name in [e for e in erg if e[2][:3] in ("nor", "dan")] + erg[:0]: print(f"{med:6.1f} Hz (tief {p10:5.1f})  {name}")
print("gemessen:", len(erg))
