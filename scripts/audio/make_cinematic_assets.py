"""Render the original Phase 4 sound library using seeded synthesis and no samples."""
import argparse
import json
from pathlib import Path
import wave

import numpy as np
from scipy.signal import butter, sosfilt

RATE = 48_000
TAU = 2 * np.pi
ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / "assets/audio.registry.json"
SOURCE = "scripts/audio/make_cinematic_assets.py"

FOOTSTEPS = {
    "dirt": (0.27, 105, 160, 2200, 0.06),
    "wood": (0.32, 160, 290, 4400, 0.045),
    "grass": (0.35, 90, 1200, 7800, 0.105),
    "stone": (0.25, 230, 660, 6800, 0.028),
}
EFFECTS = {
    "wooden-door": (1.45, "foley", 0.55, 0.10, 1.6),
    "cloth": (0.62, "foley", 0.48, -0.10, 1.2),
    "object-pick": (0.40, "foley", 0.55, -0.08, 1.0),
    "object-place": (0.47, "foley", 0.58, 0.08, 1.0),
    "wind": (3.80, "weather", 0.45, -0.15, 2.7),
    "rain": (4.00, "weather", 0.45, 0.05, 1.7),
    "fire": (3.20, "environment", 0.52, 0.14, 1.8),
    "night-insects": (4.00, "environment", 0.48, -0.15, 3.0),
    "thunder": (4.65, "weather", 0.65, 0.20, 3.6),
    "reveal-sting": (2.45, "cinematic", 0.62, 0, 1),
    "tension-drone": (5.40, "cinematic", 0.60, 0, 1),
    "cinematic-impact": (2.90, "cinematic", 0.66, 0, 1),
}
AMBIENCES = {"night-village-ambience": 24, "forest-wind-ambience": 26, "inn-hearth-ambience": 24}
# Four 12-beat sections. Each pair is a different six-beat harmony.
SCORES = {
    "mystery-intro-score": (90, "mystery", [
        ((50, 57, 60, 64), (46, 53, 57, 60)),
        ((43, 50, 58, 62), (45, 52, 55, 59)),
        ((50, 57, 60, 65), (48, 55, 58, 62)),
        ((46, 53, 57, 62), (45, 52, 58, 61)),
    ]),
    "lantern-tension-score": (100, "tension", [
        ((50, 56, 60, 63), (49, 56, 59, 63)),
        ((46, 52, 57, 62), (47, 53, 58, 61)),
        ((50, 57, 61, 65), (51, 57, 62, 66)),
        ((47, 53, 57, 63), (45, 52, 58, 64)),
    ]),
    "revelation-outro-score": (80, "revelation", [
        ((50, 57, 62, 65), (46, 53, 60, 65)),
        ((48, 55, 60, 64), (53, 60, 65, 69)),
        ((46, 53, 57, 62), (48, 55, 60, 67)),
        ((45, 52, 59, 64), (50, 57, 62, 66)),
    ]),
}


def clock(seconds):
    return np.arange(round(seconds * RATE), dtype=np.float64) / RATE


def oscillator(t, hz):
    return np.sin(TAU * hz * t)


def envelope(t, attack, decay):
    return np.minimum(t / attack, 1) * np.exp(-t / decay)


def band_noise(rng, size, lo, hi, loop=False):
    noise = rng.standard_normal(size)
    filt = butter(2, (lo, hi), fs=RATE, btype="bandpass", output="sos")
    if loop:
        # Prime the recursive filter with the last 250 ms for phase continuity.
        noise = np.concatenate((noise[-RATE // 4:], noise))
        noise = sosfilt(filt, noise)[RATE // 4:]
    else:
        noise = sosfilt(filt, noise)
    return noise / max(1e-9, np.std(noise))


def stereo(mono, pan=0):
    return np.column_stack((mono * np.sqrt(1 - pan), mono * np.sqrt(1 + pan)))


def edges(t, attack, release):
    return np.sin(np.clip(t / attack, 0, 1) * np.pi / 2)**2 * np.sin(
        np.clip((t[-1] - t) / release, 0, 1) * np.pi / 2)**2


def layer(target, sound, start, loop=False):
    first = round(start * RATE)
    if loop:
        first %= len(target)
    available = min(len(sound), len(target) - first)
    target[first:first + available] += sound[:available]
    if loop and available < len(sound):
        target[:len(sound) - available] += sound[available:]


def acoustic_field(t, rng, lo, hi, strength, loop=False):
    n = len(t)
    shared = band_noise(rng, n, lo, hi, loop)
    left = band_noise(rng, n, lo, hi, loop)
    right = band_noise(rng, n, lo, hi, loop)
    return strength * np.column_stack((0.77 * shared + 0.42 * left, 0.77 * shared + 0.42 * right))


def sparks(target, rng, count, kind, loop=False):
    length = len(target) / RATE
    for _ in range(count):
        start = rng.uniform(0, length)
        pan = rng.uniform(-0.72, 0.72)
        if kind == "insect":
            t = clock(rng.uniform(0.14, 0.37))
            freq = rng.uniform(2450, 4450)
            flutter = np.maximum(0, oscillator(t, rng.uniform(11, 25)))**1.8
            sound = oscillator(t, freq) + 0.22 * oscillator(t, freq * 1.51)
            sound *= flutter * edges(t, 0.018, 0.035) * rng.uniform(0.009, 0.041)
        else:
            is_rain = kind == "rain"
            t = clock(rng.uniform(0.018, 0.053) if is_rain else rng.uniform(0.021, 0.096))
            lo, hi = (1500, 8300) if is_rain else (510, 6600)
            sound = band_noise(rng, len(t), lo, hi)
            sound *= envelope(t, 0.0015, t[-1] * 0.17) * rng.uniform(0.016, 0.105)
        layer(target, stereo(sound, pan), start, loop)


def footstep(surface, rng):
    duration, hz, lo, hi, decay = FOOTSTEPS[surface]
    t = clock(duration)
    heel = oscillator(t, hz) * envelope(t, 0.004, 0.041)
    grain = band_noise(rng, len(t), lo, hi) * envelope(t, 0.006, decay)
    sound = stereo(0.41 * heel + 0.25 * grain, -0.06)
    toe = clock(0.14)
    scuff = band_noise(rng, len(toe), lo, hi) * envelope(toe, 0.009, decay * 0.65)
    layer(sound, stereo(0.21 * scuff + 0.14 * oscillator(toe, hz * 1.55) * envelope(toe, 0.005, 0.023), 0.12), 0.093)
    return sound * edges(t, 0.004, 0.035)[:, None]


def effect(asset_id, seconds, rng):
    t = clock(seconds)
    n = len(t)
    if asset_id == "wooden-door":
        creak = np.sin(TAU * (160 * t + 135 * t**2) + 4 * oscillator(t, 4.3))
        body = creak * np.maximum(0, oscillator(t, 4.1)) * edges(t, 0.10, 0.38)
        sound = stereo(0.15 * body) + acoustic_field(t, rng, 145, 1630, 0.05)
        snap = clock(0.34)
        layer(sound, stereo(0.45 * oscillator(snap, 115) * envelope(snap, 0.003, 0.056), 0.15), 1.04)
        layer(sound, stereo(0.28 * band_noise(rng, len(snap), 650, 6300) * envelope(snap, 0.002, 0.025)), 1.05)
    elif asset_id == "cloth":
        sound = acoustic_field(t, rng, 470, 5700, 0.25)
        sound *= (np.exp(-((t - 0.15) / 0.079)**2) + 0.6 * np.exp(-((t - 0.41) / 0.090)**2))[:, None]
    elif asset_id in ("object-pick", "object-place"):
        pick = asset_id == "object-pick"
        body = oscillator(t, 530 if pick else 111) + 0.41 * oscillator(t, 830 if pick else 229)
        texture = band_noise(rng, n, 880, 6300) * envelope(t, 0.003, 0.027)
        sound = stereo(0.19 * body * envelope(t, 0.003, 0.064 if pick else 0.054) + 0.17 * texture)
    elif asset_id in ("wind", "rain", "fire", "night-insects"):
        settings = {
            "wind": (65, 880, 0.15, 0),
            "rain": (880, 8600, 0.075, 250),
            "fire": (115, 940, 0.057, 108),
            "night-insects": (170, 1350, 0.018, 27),
        }
        lo, hi, strength, events = settings[asset_id]
        sound = acoustic_field(t, rng, lo, hi, strength)
        sound *= (0.76 + 0.24 * oscillator(t, 0.84))[:, None]
        sparks(sound, rng, events, "insect" if asset_id == "night-insects" else asset_id)
    else:
        if asset_id == "thunder":
            sound = acoustic_field(t, rng, 24, 220, 0.25) * (
                envelope(t, 0.11, 1.23) + 0.62 * np.exp(-((t - 1.24) / 0.36)**2))[:, None]
            sound += acoustic_field(t, rng, 250, 5000, 0.15) * envelope(t, 0.038, 0.19)[:, None]
        elif asset_id == "reveal-sting":
            sound = stereo(0.14 * oscillator(t, 73.42) * envelope(t, 0.04, 1.0))
            for index, frequency in enumerate((293.66, 349.23, 440.0, 587.33)):
                bell = clock(1.84)
                partials = oscillator(bell, frequency) + 0.25 * oscillator(bell, frequency * 2.013)
                layer(sound, stereo(0.14 * partials * envelope(bell, 0.010, 0.47), (index - 1.5) / 4), index * 0.126)
        elif asset_id == "tension-drone":
            sound = stereo(0.14 * oscillator(t, 55) + 0.11 * oscillator(t, 58.27))
            sound += stereo(0.06 * oscillator(t, 112.5) * oscillator(t, 0.29), -0.45)
            sound += acoustic_field(t, rng, 260, 1870, 0.044)
        else:
            sub = np.sin(TAU * (42 * t + 12 * (1 - np.exp(-t * 7))))
            sound = stereo(0.55 * sub * envelope(t, 0.004, 0.29))
            sound += acoustic_field(t, rng, 80, 1400, 0.31) * envelope(t, 0.003, 0.29)[:, None]
            sound += acoustic_field(t, rng, 1800, 6600, 0.15) * envelope(t, 0.002, 0.075)[:, None]
    return sound * edges(t, min(0.012, seconds / 12), min(0.32, seconds / 4))[:, None]


def ambience(asset_id, seconds, rng):
    t = clock(seconds)
    if asset_id == "night-village-ambience":
        sound = acoustic_field(t, rng, 95, 1200, 0.047, True)
        sound *= (0.82 + 0.18 * oscillator(t, 3 / seconds))[:, None]
        sparks(sound, rng, 113, "insect", True)
    elif asset_id == "forest-wind-ambience":
        sound = acoustic_field(t, rng, 45, 970, 0.11, True)
        sound *= (0.67 + 0.24 * oscillator(t, 3 / seconds) + 0.09 * oscillator(t, 7 / seconds))[:, None]
        canopy = acoustic_field(t, rng, 670, 4300, 0.031, True)
        sound += canopy * (0.49 + 0.35 * oscillator(t, 5 / seconds) + 0.16 * oscillator(t, 13 / seconds))[:, None]
        sparks(sound, rng, 38, "insect", True)
    else:
        sound = acoustic_field(t, rng, 75, 890, 0.094, True)
        sound *= (0.87 + 0.13 * oscillator(t, 6 / seconds))[:, None]
        sparks(sound, rng, 317, "fire", True)
    return sound


def note(target, pitch, start, duration, gain, pan, instrument):
    t = clock(duration)
    hz = 440 * 2**((pitch - 69) / 12)
    if instrument == "pad":
        sound = oscillator(t, hz) + 0.39 * oscillator(t, hz * 2.001) + 0.17 * oscillator(t, hz * 2.996)
        shape = edges(t, 0.51, 0.83) * (0.92 + 0.08 * oscillator(t, 0.78))
    elif instrument == "mallet":
        sound = oscillator(t, hz) + 0.26 * oscillator(t, hz * 2.017) + 0.12 * oscillator(t, hz * 3.985)
        shape = envelope(t, 0.008, 0.41) * edges(t, 0.008, 0.14)
    else:
        sound = oscillator(t, hz) + 0.22 * oscillator(t, hz * 2)
        shape = envelope(t, 0.021, 0.22) * edges(t, 0.021, 0.11)
    layer(target, stereo(gain * sound * shape, pan), start, True)


def score(bpm, mood, sections):
    beat = 60 / bpm
    duration = 48 * beat
    t = clock(duration)
    # A quiet common pedal under the harmonic movement also bridges the loop.
    sound = stereo(0.020 * oscillator(t, round(73.416 * duration) / duration))
    for section, pair in enumerate(sections):
        for bar, chord in enumerate(pair):
            start = (12 * section + 6 * bar) * beat
            for index, pitch in enumerate(chord):
                note(sound, pitch, start - 0.14, 6 * beat + 0.64,
                     (0.038 + 0.007 * section) / (1 + index * 0.26), (index - 1.5) * 0.32, "pad")
            if section or mood == "tension":
                pulses = (0, 1, 2.5, 3, 4, 5.5) if mood == "tension" else (0, 3, 4.5)
                for position in pulses:
                    note(sound, chord[0] - 12, start + position * beat, 0.63, 0.041, 0.0, "pulse")
            motif = {
                "mystery": ((0.75, 2), (2.5, 1), (4.0, 3)),
                "tension": ((0.5, 3), (1.75, 2), (2.75, 3), (4.5, 1), (5.25, 2)),
                "revelation": ((1.0, 1), (2.0, 2), (3.0, 3), (4.0, 2), (5.0, 3)),
            }[mood]
            for step, (position, tone) in enumerate(motif[:len(motif) - (section == 0)]):
                pitch = chord[tone] + (12 if section < 3 or mood == "revelation" else 0)
                note(sound, pitch, start + position * beat, 1.58, 0.028 + section * 0.006,
                     (-1 if step % 2 else 1) * 0.43, "mallet")
    return sound


def write_wav(relative, audio, peak, loop=False):
    if loop:
        # Both endpoints meet at the same sample with zero slope. A 1 ms
        # raised-cosine splice preserves the local bed level across the join.
        span = RATE // 1000
        weight = (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, span)))[:, None]
        midpoint = (audio[0] + audio[-1]) / 2
        audio[:span] = midpoint + (audio[:span] - midpoint) * weight
        audio[-span:] = midpoint + (audio[-span:] - midpoint) * weight[::-1]
    pcm = np.rint(audio * (peak * 32767 / np.max(np.abs(audio)))).astype("<i2")
    destination = ROOT / "public" / relative
    destination.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(destination), "wb") as wav:
        wav.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
        wav.writeframes(pcm.tobytes())
    return (len(pcm) * 1000 + RATE - 1) // RATE


def metadata(asset_id, group, audio, peak, **extra):
    relative = f"{group}/{asset_id}.wav"
    return {
        "id": asset_id,
        "path": relative,
        "durationMs": write_wav(relative, audio, peak, extra.get("loopable", False)),
        **extra,
        "version": "1.0.0",
        "source": SOURCE,
        "license": "ORIGINAL-INTERNAL",
        "preview": f"public/{relative}",
        "compatibleRigs": ["stickman-v1"],
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--update-registry", action="store_true")
    args = parser.parse_args()
    seeds = np.random.SeedSequence(4061).spawn(len(FOOTSTEPS) + len(EFFECTS) + len(AMBIENCES))
    rngs = iter(map(np.random.default_rng, seeds))
    entries = {"sfx": [], "ambience": [], "bgm": []}
    for surface in FOOTSTEPS:
        entries["sfx"].append(metadata(
            f"footstep-{surface}", "sfx", footstep(surface, next(rngs)), 0.58,
            category="foley", surface=surface, defaultVolume=0.63,
            spatialDefault={"pan": 0, "distance": 1},
        ))
    for asset_id, (duration, category, gain, pan, distance) in EFFECTS.items():
        entries["sfx"].append(metadata(
            asset_id, "sfx", effect(asset_id, duration, next(rngs)), 0.65 if category == "cinematic" else 0.59,
            category=category, defaultVolume=gain, spatialDefault={"pan": pan, "distance": distance},
        ))
    for asset_id, duration in AMBIENCES.items():
        entries["ambience"].append(metadata(
            asset_id, "ambience", ambience(asset_id, duration, next(rngs)), 0.44,
            trackRole="ambience", loopable=True,
        ))
    for asset_id, (bpm, mood, sections) in SCORES.items():
        entries["bgm"].append(metadata(
            asset_id, "bgm", score(bpm, mood, sections), 0.58,
            bpm=bpm, mood=mood, trackRole="score", loopable=True,
        ))
    if args.update_registry:
        registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
        for group, additions in entries.items():
            ids = {entry["id"] for entry in additions}
            existing = [entry for entry in registry.get(group, []) if entry["id"] not in ids]
            registry[group] = existing + additions
        REGISTRY.write_text(json.dumps(registry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for group, additions in entries.items():
        for asset in additions:
            print(f"{group:8} {asset['id']:27} {asset['durationMs']:5} ms")


if __name__ == "__main__":
    main()
