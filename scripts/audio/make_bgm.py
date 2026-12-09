"""Synthesize an eight-second, 90 BPM ambient loop from the repository root."""

import math
import struct
import wave


SAMPLE_RATE = 48_000
DURATION = 8
BPM = 90
FRAME_COUNT = SAMPLE_RATE * DURATION
BEAT_FRAMES = SAMPLE_RATE * 60 // BPM
TARGET_RMS = 10 ** (-24 / 20)
OUTPUT = "public/sfx/calm-pulse-bgm.wav"

# Each voice makes a whole number of cycles per loop. The voicing is A2, E3,
# G3 and C4, with soft upper harmonics and a slow swell across the stereo field.
PAD_VOICES = (
    (880, 0.40, -0.20, 0.0),
    (1319, 0.25, 0.32, 1.0),
    (1568, 0.18, -0.38, 2.4),
    (2093, 0.16, 0.35, 4.0),
)


def synthesize():
    samples = []
    for frame in range(FRAME_COUNT):
        loop_phase = math.tau * frame / FRAME_COUNT
        left = right = 0.0
        for cycles, level, pan, offset in PAD_VOICES:
            phase = cycles * loop_phase + offset
            swell = 0.82 + 0.18 * math.sin(loop_phase + offset)
            tone = math.sin(phase) + 0.12 * math.sin(2 * phase)
            voice = tone * level * swell
            left += voice * (1 - pan)
            right += voice * (1 + pan)

        # The envelope and its slope go to zero at each beat boundary.
        beat_phase = (frame % BEAT_FRAMES) / BEAT_FRAMES
        envelope = math.sin(math.pi * beat_phase) ** 2 * math.exp(-5 * beat_phase)
        pulse_phase = 880 * loop_phase
        pulse = 0.85 * envelope * (math.sin(pulse_phase) + 0.08 * math.sin(2 * pulse_phase))
        samples.extend((left + pulse, right + pulse))

    rms = math.sqrt(sum(sample * sample for sample in samples) / len(samples))
    gain = 32_768 * TARGET_RMS / rms
    pcm = struct.pack(f"<{len(samples)}h", *(round(sample * gain) for sample in samples))
    with wave.open(OUTPUT, "wb") as output:
        output.setnchannels(2)
        output.setsampwidth(2)
        output.setframerate(SAMPLE_RATE)
        output.writeframes(pcm)


if __name__ == "__main__":
    synthesize()
