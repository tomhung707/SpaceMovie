"""Generate the original TomHưng Hook Signature WAVs. Standard library only."""
import array
import hashlib
import math
import random
import wave
from pathlib import Path

RATE = 48_000
ROOT = Path(__file__).resolve().parents[2] / "public" / "sfx"
VARIANTS = {
    "impact": (0.51, 112, 46, 0.33),
    "lift": (0.58, 98, 72, 0.17),
    "mystery": (0.66, 95, 43, 0.11),
}

for variant, (duration, high, low, knock) in VARIANTS.items():
    rng = random.Random(130309)
    samples = []
    air = 0.0
    for i in range(round(duration * RATE)):
        t = i / RATE
        air = .89 * air + .11 * rng.uniform(-1, 1)
        phase = low * t + (high - low) * (1 - math.exp(-24 * t)) / 24
        low_hit = math.sin(math.tau * phase) * math.exp(-12 * t) * knock
        chime = 0.0
        for note, onset, amount in ((440, .012, .17), (660, .063, .14), (880, .116, .09)):
            u = max(0, t - onset)
            chime += amount * min(1, u / .019) * math.exp(-12 * u) * math.sin(math.tau * note * u)
        envelope = min(1, t / .006, (duration - t) / .045)
        mono = envelope * (low_hit + chime + air * .14 * math.exp(-10 * t))
        samples.extend((mono, mono * .96 + envelope * chime * .04))
    peak = max(map(abs, samples))
    pcm = array.array("h", (round(s * 0.63 / peak * 32767) for s in samples))
    file = ROOT / f"tomhung-hook-{variant}.wav"
    with wave.open(str(file), "wb") as stream:
        stream.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        stream.writeframes(pcm.tobytes())
    print(f"{file.name} {hashlib.sha256(file.read_bytes()).hexdigest()}")
