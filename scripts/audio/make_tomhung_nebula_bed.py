"""Synthesize an original TomHưng score. All parts are oscillators, with no samples or song inputs."""

import hashlib
from pathlib import Path

import numpy as np

from make_cosmic_assets import RATE, clock, edges, envelope, layer, oscillator, stereo, write_wav

BEAT = 60 / 108
CHORDS = [
    (40, (55, 59, 66, 69)), (36, (55, 59, 62, 64)),
    (43, (54, 59, 62, 69)), (38, (54, 57, 64, 67)),
    (40, (55, 59, 62, 66)), (45, (55, 60, 64, 71)),
    (36, (55, 59, 64, 66)), (47, (54, 57, 61, 64)),
]


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def compose():
    audio = np.zeros((round(24 * 4 * BEAT * RATE), 2))
    pad_t = clock(5 * BEAT)
    key_t = clock(0.84)
    pulse_t = clock(0.34)
    for bar, (root, chord) in enumerate(CHORDS * 3):
        start = bar * 4 * BEAT
        for i, pitch in enumerate(chord):
            f = hz(pitch)
            pad = oscillator(pad_t, f) + 0.34 * oscillator(pad_t, f * 1.0028)
            pad *= (0.76 + 0.24 * oscillator(pad_t, 0.66)) * edges(pad_t, 0.68, 0.81)
            layer(audio, stereo(0.039 * pad, (i - 1.5) * 0.31), start - 0.45 * BEAT, loop=True)
        for offset, strength in ((0, 1), (1.5, 0.47), (2.5, 0.73), (3.5, 0.36)):
            pulse = oscillator(pulse_t, hz(root)) + 0.20 * oscillator(pulse_t, hz(root + 12))
            pulse *= envelope(pulse_t, 0.028, 0.115) * edges(pulse_t, 0.02, 0.09)
            layer(audio, stereo(0.112 * strength * pulse), start + offset * BEAT, loop=True)
        pattern = ((0.5, 1), (1.25, 3), (2.25, 0), (3.0, 2)) if bar % 2 == 0 else (
            (0.75, 0), (1.75, 2), (2.5, 1), (3.75, 3))
        for offset, index in pattern:
            f = hz(chord[index] + 12)
            tone = oscillator(key_t, f) + 0.22 * oscillator(key_t, f * 2.003)
            tone += 0.12 * oscillator(key_t, f * 2.994) * np.exp(-key_t / 0.13)
            tone *= envelope(key_t, 0.021, 0.23) * edges(key_t, 0.02, 0.19)
            pan = (index - 1.5) * 0.31
            level = 0.086 if bar < 8 else 0.104
            layer(audio, stereo(level * tone, pan), start + offset * BEAT, loop=True)
            layer(audio, stereo(0.27 * level * tone, -pan), start + (offset + 0.75) * BEAT, loop=True)
    return np.roll(audio, -round(0.19 * BEAT * RATE), axis=0)


if __name__ == "__main__":
    target = Path(__file__).resolve().parents[2] / "public" / "bgm" / "tomhung-nebula-reverie.wav"
    duration = write_wav(target, compose(), 0.285, loop=True)
    print(duration, hashlib.sha256(target.read_bytes()).hexdigest())
