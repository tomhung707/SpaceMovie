"""Build the Phase 10C cosmic host cues from internal synthesis and catalogue foley."""

from argparse import ArgumentParser
from math import exp, pi, sin
from pathlib import Path
from random import Random
from struct import iter_unpack, pack
import wave

RATE = 48_000
ROOT = Path(__file__).resolve().parents[2]
# Duration, stable noise seed, and an optional Phase 6B catalogue transient.
CUES = {
    "float": (420, 103, None),
    "jump": (280, 151, "cloth"),
    "land": (230, 223, "footstep-stone"),
    "flyby": (480, 307, None),
    "appear": (370, 419, None),
    "surprise": (310, 503, None),
    "interact": (200, 617, "object-pick"),
    "contact": (140, 701, "object-place"),
    "crown-bounce": (325, 809, None),
    "science-reveal": (610, 907, None),
    "brand-signature": (900, 1009, None),
}


def catalogue_transient(name):
    with wave.open(str(ROOT / "public" / "sfx" / f"{name}.wav"), "rb") as source:
        if (source.getframerate(), source.getsampwidth(), source.getnchannels()) != (RATE, 2, 2):
            raise ValueError(f"Unexpected source format: {name}")
        return [((left + right) / 65536) for left, right in iter_unpack(
            "<hh", source.readframes(RATE // 8)
        )]


def sweep(t, f0, f1, length, decay):
    frequency_integral = t * (f0 + (f1 - f0) * t / (2 * length))
    return sin(2 * pi * frequency_integral) * exp(-decay * t)


def chime(t, start, hz, decay):
    if t < start:
        return 0
    t -= start
    attack = min(1, t / 0.006)
    return attack * (sin(2 * pi * hz * t) * exp(-decay * t)
                     + 0.16 * sin(4 * pi * hz * t) * exp(-1.8 * decay * t))


def score(cue, t, duration, air):
    if cue == "float":
        return 0.24 * air * sin(pi * t / duration)**2 + 0.09 * sweep(t, 260, 440, duration, 8)
    if cue == "jump":
        return 0.26 * sweep(t, 190, 910, duration, 11) + 0.16 * air * exp(-9 * t)
    if cue == "land":
        return 0.42 * sweep(t, 140, 54, duration, 22) + 0.08 * air * exp(-38 * t)
    if cue == "flyby":
        return sin(pi * t / duration)**2 * (0.37 * air + 0.12 * sweep(t, 560, 170, duration, 2))
    if cue == "appear":
        return 0.26 * chime(t, 0, 610, 15) + 0.14 * chime(t, 0.062, 910, 14)
    if cue == "surprise":
        return 0.28 * sweep(t, 390, 1180, duration, 14) + 0.13 * chime(t, 0.064, 730, 18)
    if cue == "interact":
        return 0.23 * chime(t, 0, 420, 38) + 0.12 * chime(t, 0.045, 650, 32)
    if cue == "contact":
        return 0.31 * sweep(t, 260, 110, duration, 47) + 0.1 * air * exp(-65 * t)
    if cue == "crown-bounce":
        return 0.24 * chime(t, 0, 790, 13) + 0.11 * chime(t, 0.086, 570, 15)
    if cue == "science-reveal":
        return sum(gain * chime(t, start, hz, 9) for gain, start, hz in (
            (0.21, 0, 430), (0.15, 0.082, 645), (0.13, 0.156, 860)
        ))
    if cue == "brand-signature":
        # E5, G5, C6. The final bell rings over a quieter C5.
        return (0.27 * chime(t, 0, 659.255, 13) + 0.23 * chime(t, 0.146, 783.991, 12)
                + 0.29 * chime(t, 0.31, 1046.502, 8) + 0.10 * chime(t, 0.31, 523.251, 9))
    raise ValueError(f"Unknown cue: {cue}")


def render(cue, duration_ms, seed, foley_source):
    rng = Random(seed)
    duration = duration_ms / 1000
    length = duration_ms * RATE // 1000
    foley = catalogue_transient(foley_source) if foley_source else []
    smooth = 0.0
    samples = []
    for frame in range(length):
        t = frame / RATE
        smooth += 0.18 * (rng.uniform(-1, 1) - smooth)
        value = score(cue, t, duration, smooth)
        if frame < len(foley):
            value += 0.26 * foley[frame] * (1 - frame / len(foley))**2
        fade = min(1, frame / 192, (length - 1 - frame) / 1440)
        pan = 0.36 * (2 * t / duration - 1) if cue == "flyby" else 0.09 * sin(2 * pi * t / duration)
        samples.extend((value * fade * (1 - pan), value * fade * (1 + pan)))
    target_peak = 0.34 if cue == "brand-signature" else 0.24
    scale = 32767 * target_peak / max(map(abs, samples))
    return pack(f"<{len(samples)}h", *(round(sample * scale) for sample in samples))


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=ROOT / "public" / "sfx")
    output_dir = parser.parse_args().output_dir
    output_dir.mkdir(parents=True, exist_ok=True)
    for cue, recipe in CUES.items():
        with wave.open(str(output_dir / f"tomhung-{cue}.wav"), "wb") as output:
            output.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
            output.writeframes(render(cue, *recipe))


if __name__ == "__main__":
    main()
