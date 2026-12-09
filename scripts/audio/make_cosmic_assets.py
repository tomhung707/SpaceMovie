"""Generate the original cosmic explainer library as 48 kHz stereo PCM16 WAVs."""

import argparse
from pathlib import Path
from tempfile import NamedTemporaryFile
import wave

import numpy as np

from make_cinematic_assets import (
    RATE, TAU, band_noise, clock, edges, envelope, layer, oscillator, seal_loop, stereo,
)


def whoosh():
    t = clock(0.45)
    rng = np.random.default_rng(8101)
    low_band = band_noise(rng, len(t), 350, 1_300)
    high_band = band_noise(rng, len(t), 1_500, 5_800)
    side = band_noise(rng, len(t), 850, 4_000)
    sweep = np.sin(np.pi / 2 * np.clip((t - 0.025) / 0.30, 0, 1))**2
    air = low_band * (1 - sweep) + 0.75 * high_band * sweep
    field = stereo(air, 0.18 * (2 * sweep - 1)) + 0.17 * side[:, None] * [-1, 1]
    return field * edges(t, 0.19, 0.19)[:, None]


def pop():
    t = clock(0.18)
    phase = TAU * (470 * t - 9 * np.expm1(-t / 0.019))
    bubble = np.sin(phase) * envelope(t, 0.009, 0.036)
    rim = 0.18 * np.sin(2 * phase) * envelope(t, 0.006, 0.016)
    return stereo(bubble + rim) * edges(t, 0.006, 0.043)[:, None]


def scale_ping():
    t = clock(0.52)
    glass = stereo(oscillator(t, 830.61) * envelope(t, 0.008, 0.17))
    for ratio, gain, decay, pan in [(2.004, 0.27, 0.105, -0.28), (3.012, 0.11, 0.065, 0.32)]:
        glass += stereo(gain * oscillator(t, 830.61 * ratio) * envelope(t, 0.012, decay), pan)
    return glass * edges(t, 0.006, 0.095)[:, None]


def orbit_chime():
    result = np.zeros((round(0.68 * RATE), 2))
    for start, hz, gain, pan in [(0, 587.33, 1, -0.32), (0.055, 880, 0.67, 0.12), (0.112, 1_109, 0.42, 0.36)]:
        t = clock(0.68 - start)
        bell = oscillator(t, hz) + 0.19 * oscillator(t, 2.012 * hz) * np.exp(-t / 0.08)
        bell *= envelope(t, 0.014, 0.18) * edges(t, 0.01, 0.13)
        layer(result, stereo(gain * bell, pan), start)
    return result


def soft_impact():
    t = clock(0.60)
    # The sub-pulse settles from 104 Hz to 58 Hz without saturating the decay.
    phase = TAU * (58 * t - 46 * 0.09 * np.expm1(-t / 0.09))
    bloom = (np.sin(phase) + 0.21 * oscillator(t, 87)) * envelope(t, 0.028, 0.15)
    air = band_noise(np.random.default_rng(8102), len(t), 360, 1_200)
    field = stereo(bloom) + stereo(0.045 * air * envelope(t, 0.020, 0.075), 0.24)
    return field * edges(t, 0.012, 0.15)[:, None]


def space_bed():
    seconds = 32
    t = clock(seconds)
    rng = np.random.default_rng(8103)
    blend = clock(0.40)
    weight = (1 - np.cos(np.pi * blend / 0.40)) / 2

    def wind(lo, hi):
        samples = band_noise(rng, len(t) + len(blend), lo, hi)
        loop = samples[:len(t)]
        loop[:len(blend)] = weight * loop[:len(blend)] + (1 - weight) * samples[len(t):]
        return loop

    breath = 0.78 + 0.22 * oscillator(t, 3 / seconds)
    bed = stereo(0.047 * wind(350, 2_150) * breath)
    bed += 0.016 * wind(850, 3_400)[:, None] * [-1, 1]
    for hz, gain, pulse, pan in [(110, 0.055, 1, -0.10), (164.8125, 0.038, 2, 0.16), (329.625, 0.011, 3, -0.23)]:
        swell = 0.55 + 0.45 * oscillator(t, pulse / seconds)
        bed += stereo(gain * oscillator(t, hz) * swell, pan)
    for hz, pulse, nudge, pan in [(990, 3, 0.19, -0.53), (1_320, 5, 0.07, 0.48), (1_485, 4, 0.13, 0.22)]:
        glint = (0.5 + 0.5 * oscillator(t + nudge, pulse / seconds))**10
        bed += stereo(0.012 * oscillator(t, hz) * glint, pan)
    return bed


def curiosity_bed():
    beat = 60 / 96
    # Fourteen bars in 4/4, with the final suspended dominant resolving at the loop.
    chords = [
        (38, (54, 57, 64)), (35, (54, 57, 62)), (43, (55, 59, 66)), (45, (55, 59, 64)),
        (38, (54, 61, 64)), (37, (57, 62, 66)), (35, (54, 61, 62)), (43, (55, 57, 62)),
        (40, (55, 59, 66)), (42, (57, 61, 64)), (43, (54, 59, 62)), (38, (54, 57, 64)),
        (43, (57, 59, 66)), (45, (55, 62, 64)),
    ]
    patterns = [
        ((0.5, 0, 0.83), (1.25, 2, 0.58), (2, 1, 0.73), (3.25, 2, 0.60)),
        ((0.25, 1, 0.62), (1, 0, 0.75), (2.5, 2, 0.76), (3.5, 1, 0.52)),
        ((0.5, 0, 0.66), (1.5, 1, 0.59), (2.25, 2, 0.80), (3, 1, 0.61), (3.75, 0, 0.44)),
        ((0.75, 0, 0.66), (1.5, 2, 0.70), (2.75, 1, 0.60)),
    ]
    result = np.zeros((round(len(chords) * 4 * beat * RATE), 2))

    def hz(midi):
        return 440 * 2**((midi - 69) / 12)

    pad_t, bass_t, pluck_t = clock(4.8 * beat), clock(0.66), clock(0.48)
    pad_envelope = edges(pad_t, 0.65, 0.75)
    bass_envelope = envelope(bass_t, 0.019, 0.16) * edges(bass_t, 0.01, 0.12)
    pluck_envelope = edges(pluck_t, 0.008, 0.09)
    for bar, (root, chord) in enumerate(chords):
        start = bar * 4 * beat
        for index, note in enumerate(chord):
            frequency = hz(note)
            pad = oscillator(pad_t, frequency) + 0.13 * oscillator(pad_t, 2 * frequency + 0.31)
            layer(result, stereo(0.023 * pad * pad_envelope, (index - 1) * 0.38), start - 0.4 * beat, loop=True)
        for offset, note, gain in [(0, root, 0.14), (2.5, root, 0.091), (3.5, root + 12, 0.061)]:
            frequency = hz(note)
            bass = oscillator(bass_t, frequency) + 0.17 * oscillator(bass_t, 2 * frequency)
            layer(result, stereo(gain * bass * bass_envelope), start + offset * beat, loop=True)
        for offset, index, gain in patterns[bar % len(patterns)]:
            frequency = hz(chord[index] + (24 if bar in (8, 9, 12) and index == 0 else 12))
            pluck = oscillator(pluck_t, frequency) * envelope(pluck_t, 0.008, 0.115)
            pluck += 0.30 * oscillator(pluck_t, 3.997 * frequency) * envelope(pluck_t, 0.003, 0.035)
            pluck += 0.09 * oscillator(pluck_t, 9.13 * frequency) * envelope(pluck_t, 0.002, 0.015)
            pluck *= 0.31 * gain * pluck_envelope
            pan = (index - 1) * 0.31
            layer(result, stereo(pluck, pan), start + offset * beat, loop=True)
            layer(result, stereo(0.16 * pluck, -pan), start + (offset + 0.75) * beat, loop=True)
    # Put the splice inside the first bass sustain, clear of the downbeat attack.
    return np.roll(result, -round(0.1 * beat * RATE), axis=0)


def write_wav(destination, audio, peak, loop=False):
    if loop:
        seal_loop(audio)
    pcm = np.rint(audio * (peak * 32767 / np.max(np.abs(audio)))).astype("<i2")
    destination.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=destination.parent, delete=False) as temporary:
        staging = Path(temporary.name)
    try:
        with wave.open(str(staging), "wb") as wav:
            wav.setparams((2, 2, RATE, 0, "NONE", "not compressed"))
            wav.writeframes(pcm.tobytes())
        staging.replace(destination)
    finally:
        staging.unlink(missing_ok=True)
    return len(pcm) * 1_000 // RATE


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=Path(__file__).resolve().parents[2] / "public")
    args = parser.parse_args()
    assets = [
        ("sfx/cosmic-whoosh.wav", whoosh, 0.54, False),
        ("sfx/cosmic-pop.wav", pop, 0.53, False),
        ("sfx/cosmic-scale-ping.wav", scale_ping, 0.54, False),
        ("sfx/cosmic-orbit-chime.wav", orbit_chime, 0.58, False),
        ("sfx/cosmic-impact-soft.wav", soft_impact, 0.61, False),
        ("ambience/deep-space-bed.wav", space_bed, 0.21, True),
        ("bgm/cosmic-curiosity-bed.wav", curiosity_bed, 0.45, True),
    ]
    for relative, synthesize, peak, loop in assets:
        duration = write_wav(args.output_dir / relative, synthesize(), peak, loop)
        print(f"{relative}: {duration} ms, peak {20 * np.log10(peak):.1f} dBFS")


if __name__ == "__main__":
    main()
