"""Render the original cinematic sound library using seeded synthesis and no samples."""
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
    "object-pick": (0.40, "foley", 0.55, -0.08, 1),
    "object-place": (0.47, "foley", 0.58, 0.08, 1),
    "wind": (3.80, "weather", 0.45, -0.15, 2.7),
    "rain": (4.00, "weather", 0.45, 0.05, 1.7),
    "fire": (3.20, "environment", 0.52, 0.14, 1.8),
    "night-insects": (4.00, "environment", 0.48, -0.15, 3),
    "thunder": (4.65, "weather", 0.65, 0.20, 3.6),
    "reveal-sting": (2.45, "cinematic", 0.62, 0, 1),
    "tension-drone": (5.40, "cinematic", 0.60, 0, 1),
    "cinematic-impact": (2.90, "cinematic", 0.66, 0, 1),
}
AMBIENCES = {"night-village-ambience": 48, "forest-wind-ambience": 52, "inn-hearth-ambience": 46}

# 48 beats per cue. Pad entries are (start, length, pitches, gain).
# Melody entries are (start, length, pitch, gain); their gaps are written rests.
SCORES = {
    "mystery-intro-score": (64, "mystery", "flute", [
        (0.12, 7.5, (38, 50, 57, 64), 0.88),
        (7.15, 7, (41, 53, 60, 67), 0.73),
        (15.8, 8.4, (43, 50, 58, 65), 0.90),
        (24.7, 8.3, (38, 50, 55, 64), 0.76),
        (34, 6.3, (46, 53, 57, 65), 0.79),
        (39.65, 7.7, (45, 52, 58, 62), 0.64),
    ], [
        (1.2, 1.8, 74, 0.81), (3.45, 1.0, 72, 0.65), (4.65, 2.0, 69, 0.93),
        (11.1, 1.55, 67, 0.54), (16.5, 1.35, 69, 0.66), (18.0, 2.15, 65, 0.85),
        (21.6, 1.3, 62, 0.57), (27.8, 2.6, 64, 0.63),
        (35.7, 1.4, 65, 0.64), (37.3, 2.0, 69, 0.73),
        (41.8, 2.65, 62, 0.68),
    ]),
    "lantern-tension-score": (72, "tension", "pluck", [
        (0.12, 7.2, (38, 50, 56, 60), 0.91),
        (6.6, 6.5, (37, 49, 56, 63), 0.87),
        (12.15, 8.4, (34, 46, 53, 64), 0.93),
        (22.9, 7.4, (39, 51, 57, 62), 0.95),
        (29.55, 9.2, (38, 50, 56, 65), 1.02),
        (39.5, 7.6, (45, 52, 58, 63), 0.78),
    ], [
        (1.65, 1.9, 62, 0.85), (4.3, 1.55, 61, 0.77),
        (8.9, 1.6, 68, 0.55), (12.4, 2.35, 64, 0.74), (15.8, 1.9, 58, 0.90),
        (19.25, 1.8, 57, 0.71), (24.15, 1.55, 63, 0.67), (25.9, 2.05, 60, 0.82),
        (31.6, 2.8, 65, 0.63), (34.8, 1.5, 64, 0.76), (37.1, 1.4, 62, 0.77),
        (41.4, 3.25, 57, 0.65),
    ]),
    "revelation-outro-score": (64, "revelation", "pluck", [
        (0.12, 8.4, (38, 50, 57, 69), 0.73),
        (7.8, 7.8, (43, 55, 59, 69), 0.81),
        (14.8, 8.1, (47, 54, 62, 69), 0.77),
        (23.65, 8.6, (43, 55, 62, 71), 0.90),
        (31.65, 7.5, (45, 52, 57, 71), 0.82),
        (38.45, 8.8, (38, 54, 62, 69), 0.88),
    ], [
        (0.9, 2.15, 69, 0.73), (3.7, 1.6, 71, 0.56), (5.6, 2.8, 74, 0.83),
        (9.8, 2.65, 76, 0.78), (13.3, 3.0, 74, 0.70),
        (17.8, 1.6, 71, 0.57), (20.0, 2.9, 69, 0.67),
        (25.1, 2.4, 74, 0.74), (28.3, 2.0, 78, 0.69), (30.85, 2.5, 76, 0.62),
        (35.8, 2.5, 71, 0.60), (40.15, 4.3, 74, 0.71),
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


def sparks(target, rng, count, kind):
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
        layer(target, stereo(sound, pan), start)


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


def local_swells(t, *events):
    """Irregular, gently shaped activity above the persistent room or air floor."""
    activity = np.zeros_like(t)
    for center, width, strength in events:
        activity += strength * np.exp(-((t - center) / width)**2)
    return activity


def cricket_calls(target, rng, calls):
    for start, pan, count, level in calls:
        hz = rng.uniform(2540, 3420)
        for index in range(count):
            t = clock(rng.uniform(0.085, 0.145))
            phase = TAU * (hz * t + rng.uniform(230, 650) * t**2)
            trill = (0.62 + 0.38 * oscillator(t, rng.uniform(29, 47)))**2
            chirp = (np.sin(phase) + 0.12 * np.sin(phase * 1.48)) * trill
            chirp *= edges(t, 0.018, 0.05) * level * rng.uniform(0.65, 1.0)
            layer(target, stereo(chirp, pan), start + 0.24 * index + rng.uniform(0, 0.07), True)


def timber_creak(target, rng, start, duration, pan, level):
    t = clock(duration)
    n = len(t)
    hz = rng.uniform(126, 220)
    phase = TAU * (hz * t - 14 * t**2) + 2.4 * oscillator(t, 2.2)
    resonance = np.sin(phase) + 0.31 * np.sin(phase * 2.07) + 0.12 * np.sin(phase * 3.04)
    flex = (0.66 + 0.34 * oscillator(t, rng.uniform(3.2, 6.0)))**2
    body = (0.58 * resonance + 0.21 * band_noise(rng, n, 100, 1050)) * flex
    layer(target, stereo(level * body * edges(t, 0.12, 0.26), pan), start, True)


def hearth_crackle(target, rng, bursts):
    for start, spread, count, strength in bursts:
        for _ in range(count):
            t = clock(rng.uniform(0.026, 0.125))
            hz = rng.uniform(350, 1100)
            pop = 0.64 * band_noise(rng, len(t), 390, rng.uniform(1750, 4800))
            pop += 0.36 * oscillator(t, hz)
            pop *= envelope(t, 0.002, rng.uniform(0.005, 0.023)) * edges(t, 0.001, 0.010)
            level = strength * rng.uniform(0.20, 1.0)**2
            pan = np.clip(rng.normal(0.26, 0.23), -0.48, 0.72)
            layer(target, stereo(level * pop, pan), start + rng.uniform(0, spread), True)


def ambience(asset_id, seconds, rng):
    t = clock(seconds)
    if asset_id == "night-village-ambience":
        sound = acoustic_field(t, rng, 90, 540, 0.052, True)
        air = acoustic_field(t, rng, 480, 2650, 0.035, True)
        air_gusts = local_swells(t, (3.5, 1.7, 0.40), (14, 4, 0.74), (27, 2.5, 0.36), (41, 2.7, 0.62))
        sound += air * (0.22 + air_gusts)[:, None]
        cricket_calls(sound, rng, [
            (2.9, -0.53, 3, 0.034), (6.8, 0.42, 4, 0.043), (10.0, 0.23, 2, 0.028),
            (18.2, -0.38, 4, 0.044), (19.9, 0.50, 3, 0.031), (24.8, -0.65, 3, 0.039),
            (32.4, 0.58, 4, 0.035), (36.1, -0.33, 2, 0.023), (43.1, -0.57, 3, 0.038),
        ])
        timber_creak(sound, rng, 8.9, 0.92, 0.52, 0.036)
        timber_creak(sound, rng, 29.15, 1.27, -0.48, 0.048)
        timber_creak(sound, rng, 39.2, 0.67, 0.30, 0.030)
    elif asset_id == "forest-wind-ambience":
        sound = acoustic_field(t, rng, 44, 380, 0.058, True)
        sound *= (0.57 + local_swells(t, (5.1, 2.9, 0.53), (17, 3.3, 0.72),
                                     (31, 4.4, 0.43), (42, 2.8, 0.89)))[:, None]
        # Unequal swell timing puts the pine canopy on one side before it reaches the other.
        canopy = acoustic_field(t, rng, 360, 2750, 0.059, True)
        left = local_swells(t, (1.6, 1.2, 0.35), (10.1, 2.6, 0.75), (22.9, 1.4, 0.45), (39.3, 2.6, 0.79))
        right = local_swells(t, (3.6, 2.3, 0.60), (11.8, 2.2, 0.47), (32.9, 3.4, 0.56), (43.8, 2.3, 0.68))
        sound += canopy * (0.19 + np.column_stack((left, right)))
        cricket_calls(sound, rng, [
            (7.2, 0.62, 2, 0.019), (19.6, -0.61, 3, 0.022), (28.4, -0.41, 2, 0.018),
            (34.9, 0.51, 2, 0.020), (47.8, 0.37, 3, 0.019),
        ])
        timber_creak(sound, rng, 26.8, 1.35, -0.44, 0.037)
    else:
        sound = acoustic_field(t, rng, 72, 325, 0.051, True)
        draft = acoustic_field(t, rng, 250, 880, 0.056, True)
        glow = local_swells(t, (2.2, 1.5, 0.24), (7.4, 2.9, 0.56), (17, 2.8, 0.51),
                            (29, 3.4, 0.66), (40.2, 1.8, 0.55))
        sound += draft * (0.32 + glow[:, None]) * np.array((0.79, 1.17))
        hearth_crackle(sound, rng, [
            (0.65, 3.7, 23, 0.092), (5.6, 3.8, 19, 0.086), (12.2, 2.8, 11, 0.060),
            (16.8, 4.2, 34, 0.103), (23.7, 2.4, 7, 0.076), (27.0, 4.3, 29, 0.093),
            (33.7, 2.8, 12, 0.068), (38.1, 5.3, 37, 0.101),
        ])
        timber_creak(sound, rng, 10.45, 1.24, -0.58, 0.034)
        timber_creak(sound, rng, 34.8, 1.06, -0.42, 0.041)
    return sound


def note(target, pitch, start, duration, gain, pan, instrument, mood):
    t = clock(duration)
    hz = 440 * 2**((pitch - 69) / 12)
    if instrument == "pad":
        # Gentle beating across the stereo channels gives the sustained voices movement.
        phase = 0.14 * oscillator(t, 0.29)
        body = np.sin(TAU * hz * t + phase) + 0.19 * oscillator(t, hz * 2)
        upper = 0.11 * oscillator(t, hz * 2.006) + 0.06 * oscillator(t, hz * 3)
        shape = edges(t, 0.94, 1.48) * (0.91 + 0.09 * oscillator(t, 0.24))
        sound = stereo(body, pan) + stereo(upper, -pan)
    else:
        vibrato = 0.37 * (1 - np.exp(-t / 0.35)) * oscillator(t, 4.6)
        if instrument == "flute":
            body = np.sin(TAU * hz * t + vibrato) + 0.18 * oscillator(t, hz * 2)
            shape = envelope(t, 0.10, 1.75) * edges(t, 0.10, 0.37)
        else:
            overtone = 0.25 * oscillator(t, hz * 2.008) + 0.08 * oscillator(t, hz * 3.017)
            body = oscillator(t, hz) + overtone * np.exp(-t / 0.42)
            decay = 0.54 if mood == "tension" else 0.83
            shape = envelope(t, 0.017, decay) * edges(t, 0.017, 0.36)
        sound = stereo(body, pan)
        reflection = stereo(0.16 * gain * body * shape, -pan * 0.7)
        layer(target, reflection, start + 0.081)
    layer(target, gain * sound * shape[:, None], start)


def score(bpm, mood, instrument, pads, melody):
    beat = 60 / bpm
    sound = np.zeros((round(48 * beat * RATE), 2))
    for start, length, chord, level in pads:
        for index, (pitch, pan) in enumerate(zip(chord, (0.0, -0.34, 0.36, 0.18))):
            note(sound, pitch, start * beat, length * beat,
                 level * (0.052 - index * 0.007), pan, "pad", mood)
    pan = {"mystery": -0.27, "tension": -0.16, "revelation": 0.22}[mood]
    for start, length, pitch, level in melody:
        note(sound, pitch, start * beat, length * beat, 0.080 * level, pan, instrument, mood)
    return sound


def seal_loop(audio):
    # Both endpoints meet at the same sample. A 1 ms raised-cosine splice
    # preserves the local ambience level across the join.
    span = RATE // 1000
    weight = (0.5 - 0.5 * np.cos(np.linspace(0, np.pi, span)))[:, None]
    midpoint = (audio[0] + audio[-1]) / 2
    audio[:span] = midpoint + (audio[:span] - midpoint) * weight
    audio[-span:] = midpoint + (audio[-span:] - midpoint) * weight[::-1]


def write_wav(relative, audio, peak, loop=False):
    if loop:
        seal_loop(audio)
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
        "version": "2.0.0" if extra.get("loopable") else "1.0.0",
        "source": SOURCE,
        "license": "ORIGINAL-INTERNAL",
        "preview": f"public/{relative}",
        "compatibleRigs": ["stickman-v1", "hd2d-sprite-v1"],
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
    for asset_id, (bpm, mood, instrument, pads, melody) in SCORES.items():
        entries["bgm"].append(metadata(
            asset_id, "bgm", score(bpm, mood, instrument, pads, melody), 0.42,
            bpm=bpm, mood=mood, trackRole="score", loopable=True,
        ))
    if args.update_registry:
        registry = json.loads(REGISTRY.read_text(encoding="utf-8"))
        for group, additions in entries.items():
            updates = {entry["id"]: entry for entry in additions}
            registry[group] = [
                {**entry, **updates.pop(entry["id"], {})} for entry in registry.get(group, [])
            ] + list(updates.values())
        REGISTRY.write_text(json.dumps(registry, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    for group, additions in entries.items():
        for asset in additions:
            print(f"{group:8} {asset['id']:27} {asset['durationMs']:5} ms")


if __name__ == "__main__":
    main()
