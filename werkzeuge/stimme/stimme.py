# Skaldenfeld – Erzählerstimme (lokal erzeugt, kein externer Dienst)
# Gemeinsame Bausteine: Piper-Stimme laden, Text sprechen, „nordischer Erzähler“-Klang (tiefer, langsamer, Hall).
# Aufruf über proben.py (Teststimmen) bzw. später über das Erzeuger-Skript für alle Missionstexte.
import io, wave
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly, fftconvolve, butter, sosfilt
from piper import PiperVoice, SynthesisConfig

HIER = Path(__file__).resolve().parent
MODELLE = HIER / "modelle"
_cache = {}


def stimme(name):
    if name not in _cache:
        _cache[name] = PiperVoice.load(str(MODELLE / f"{name}.onnx"))
    return _cache[name]


def sprechen(name, text, sprecher=None, tempo=1.0, rauschen=0.667, rauschen_w=0.8):
    """Text → (float32-Signal −1..1, Abtastrate). tempo > 1 = langsamer (Piper length_scale)."""
    v = stimme(name)
    cfg = SynthesisConfig(speaker_id=sprecher, length_scale=tempo, noise_scale=rauschen, noise_w_scale=rauschen_w)
    teile = [c.audio_float_array for c in v.synthesize(text, syn_config=cfg)]
    return np.concatenate(teile).astype(np.float32), v.config.sample_rate


def grundton_hz(sig, sr):
    """Grobe mittlere Tonhöhe (Autokorrelation über stimmhafte Abschnitte) – um tiefe Männerstimmen zu finden."""
    fen, schritt, werte = int(0.04 * sr), int(0.02 * sr), []
    lo, hi = int(sr / 300), int(sr / 60)
    for i in range(0, len(sig) - fen, schritt):
        f = sig[i:i + fen] - np.mean(sig[i:i + fen])
        if np.sqrt(np.mean(f * f)) < 0.02:
            continue
        ac = np.correlate(f, f, "full")[fen - 1:]
        k = lo + int(np.argmax(ac[lo:hi]))
        if ac[k] > 0.3 * ac[0]:
            werte.append(sr / k)
    return float(np.median(werte)) if werte else 0.0


def erzaehler(sig, sr, halbtoene=-2.0, hall=0.22, hall_s=1.6, waerme=1.0):
    """„Nordischer Erzähler“: tiefer (durch Neuabtasten – Stimme wird größer und etwas langsamer),
    Hall wie in einer hölzernen Langhalle, etwas mehr Tiefe. Gibt float32 zurück."""
    if halbtoene:
        f = 2 ** (-halbtoene / 12)            # > 1 → mehr Abtastwerte → beim Abspielen tiefer/langsamer
        n = 1000
        sig = resample_poly(sig, int(round(f * n)), n).astype(np.float32)
    if waerme:
        sos = butter(2, 220, "lowpass", fs=sr, output="sos")
        sig = sig + 0.25 * waerme * sosfilt(sos, sig).astype(np.float32)
    if hall:
        rng = np.random.default_rng(7)
        n = int(hall_s * sr)
        t = np.arange(n) / sr
        ir = rng.standard_normal(n) * np.exp(-t * 6.9 / hall_s)          # −60 dB nach hall_s
        ir[: int(0.018 * sr)] = 0                                          # Vorverzögerung (Halle)
        sos = butter(2, 3500, "lowpass", fs=sr, output="sos")            # Holz schluckt die Höhen
        ir = sosfilt(sos, ir)
        ir /= np.sqrt(np.sum(ir * ir)) + 1e-9
        nass = fftconvolve(sig, ir)
        trocken = np.zeros(len(nass), np.float32); trocken[: len(sig)] = sig
        sig = (trocken + hall * nass).astype(np.float32)
    return normalisieren(sig)


def normalisieren(sig, spitze=0.89):
    m = float(np.max(np.abs(sig))) or 1.0
    return (sig * (spitze / m)).astype(np.float32)


def stille(sr, sek):
    return np.zeros(int(sr * sek), np.float32)


def wav_schreiben(pfad, sig, sr):
    pfad = Path(pfad)
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(sig, -1, 1) * 32767).astype("<i2")
    with wave.open(str(pfad), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(pcm.tobytes())
    return pfad
