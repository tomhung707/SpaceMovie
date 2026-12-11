import hashlib
import math
import pathlib
import random
import struct
import wave

ROOT = pathlib.Path(r"D:\animation-studio")
SFX_DIR = ROOT / "public" / "sfx"
SR = 48000


def write_stereo_wav(path: pathlib.Path, left: list[float], right: list[float], peak_db: float = -4.5):
    peak = max(max((abs(x) for x in left), default=0.0), max((abs(x) for x in right), default=0.0), 1e-9)
    scale = (10 ** (peak_db / 20.0)) / peak
    frames = bytearray()
    for l_val, r_val in zip(left, right):
        il = max(-32767, min(32767, int(round(l_val * scale * 32767.0))))
        ir = max(-32767, min(32767, int(round(r_val * scale * 32767.0))))
        frames.extend(struct.pack("<hh", il, ir))
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(bytes(frames))
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    return len(left) / SR, digest


def make_cosmic_riser(dur_s: float = 1.60):
    n = int(SR * dur_s)
    rng = random.Random(1301)
    left, right = [], []
    phase1 = 0.0
    phase2 = 0.0
    lp = 0.0
    for i in range(n):
        t = i / SR
        u = i / n
        env = (u ** 1.7) * (math.sin(min(1.0, (1.0 - u) / 0.05) * math.pi * 0.5) if u > 0.95 else 1.0)
        f1 = 75.0 + 380.0 * (u ** 2.2)
        f2 = 150.0 + 760.0 * (u ** 2.4)
        phase1 += 2.0 * math.pi * f1 / SR
        phase2 += 2.0 * math.pi * f2 / SR
        lp = 0.92 * lp + 0.08 * (rng.uniform(-1.0, 1.0))
        core = 0.55 * math.sin(phase1) + 0.30 * math.sin(phase2) + 0.45 * lp * (0.3 + 0.7 * u)
        pan_w = 0.14 * math.sin(2.0 * math.pi * 2.2 * t)
        left.append(core * env * (1.0 + pan_w))
        right.append(core * env * (1.0 - pan_w))
    return left, right


def make_cosmic_digital_tick(dur_s: float = 0.12):
    n = int(SR * dur_s)
    left, right = [], []
    for i in range(n):
        t = i / SR
        attack = min(1.0, t / 0.002)
        decay = math.exp(-t / 0.022)
        s = attack * decay * (
            0.55 * math.sin(2.0 * math.pi * 1760.0 * t)
            + 0.30 * math.sin(2.0 * math.pi * 2640.0 * t)
            + 0.15 * math.sin(2.0 * math.pi * 440.0 * t)
        )
        left.append(s * 0.98)
        right.append(s * 1.02)
    return left, right


def make_cosmic_energy_pulse(dur_s: float = 0.55):
    n = int(SR * dur_s)
    left, right = [], []
    for i in range(n):
        t = i / SR
        attack = min(1.0, t / 0.015)
        decay = math.exp(-t / 0.16)
        vib = 1.0 + 0.006 * math.sin(2.0 * math.pi * 14.0 * t)
        base = attack * decay * (
            0.50 * math.sin(2.0 * math.pi * 220.0 * vib * t)
            + 0.35 * math.sin(2.0 * math.pi * 440.0 * t)
            + 0.20 * math.sin(2.0 * math.pi * 880.0 * t) * math.exp(-t / 0.08)
        )
        shimmer = 0.08 * math.sin(2.0 * math.pi * 6.0 * t)
        left.append(base * (1.0 - shimmer))
        right.append(base * (1.0 + shimmer))
    return left, right


def make_cosmic_sweep_wide(dur_s: float = 0.95):
    n = int(SR * dur_s)
    rng = random.Random(1304)
    left, right = [], []
    lp_l = 0.0
    lp_r = 0.0
    phase = 0.0
    for i in range(n):
        u = i / n
        env = math.sin(math.pi * u) ** 1.3
        cutoff_mix = 0.04 + 0.22 * math.sin(math.pi * u)
        nl = rng.uniform(-1.0, 1.0)
        nr = rng.uniform(-1.0, 1.0)
        lp_l = (1.0 - cutoff_mix) * lp_l + cutoff_mix * nl
        lp_r = (1.0 - cutoff_mix) * lp_r + cutoff_mix * nr
        freq = 95.0 + 185.0 * math.sin(math.pi * u)
        phase += 2.0 * math.pi * freq / SR
        tone = 0.32 * math.sin(phase)
        # Wide L->R stereo sweep across frame
        pan = -0.65 + 1.30 * u
        gl = math.sqrt(max(0.1, 0.5 - 0.35 * pan))
        gr = math.sqrt(max(0.1, 0.5 + 0.35 * pan))
        left.append(env * (lp_l * 0.75 + tone) * gl)
        right.append(env * (lp_r * 0.75 + tone) * gr)
    return left, right


def main():
    specs = [
        ("cosmic-riser.wav", make_cosmic_riser(), -4.5),
        ("cosmic-digital-tick.wav", make_cosmic_digital_tick(), -5.0),
        ("cosmic-energy-pulse.wav", make_cosmic_energy_pulse(), -4.5),
        ("cosmic-sweep-wide.wav", make_cosmic_sweep_wide(), -4.5),
    ]
    for name, (l, r), pk in specs:
        dur, sha = write_stereo_wav(SFX_DIR / name, l, r, peak_db=pk)
        print(f"{name}: duration={dur:.3f}s sha256={sha}")


if __name__ == "__main__":
    main()
