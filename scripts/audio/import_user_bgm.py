import hashlib
import math
import os
import struct
import subprocess
import tempfile
import wave

SRC_MP3 = r"C:\Users\Agito\.gemini\antigravity\brain\bbd25bba-035e-4594-9d45-213ce74828ff\.user_uploaded\uploaded_media_1796960332456.mp3"
OUT_WAV = r"D:\animation-studio\public\bgm\tomhung-quirky-cosmic-bgm.wav"
TARGET_SR = 48000
TARGET_CH = 2
MIN_FRAMES = 62 * TARGET_SR
MAX_FRAMES = 66 * TARGET_SR
ATTENUATION_DB = -7.5
FADE_MS = 8.0


def calc_rms_sq(samples: list[int], start_frame: int, count: int, ch: int) -> float:
    total = 0.0
    for f in range(start_frame, start_frame + count):
        v = samples[f * TARGET_CH + ch]
        total += v * v
    return max(1.0, total)


def main() -> None:
    if not os.path.exists(SRC_MP3):
        raise FileNotFoundError(f"Source MP3 not found: {SRC_MP3}")

    os.makedirs(os.path.dirname(OUT_WAV), exist_ok=True)

    with tempfile.TemporaryDirectory() as tmp:
        raw_wav = os.path.join(tmp, "raw.wav")
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-ss",
                "0.080",
                "-i",
                SRC_MP3,
                "-t",
                "67.000",
                "-af",
                f"volume={ATTENUATION_DB}dB,aresample={TARGET_SR}",
                "-ac",
                str(TARGET_CH),
                "-c:a",
                "pcm_s16le",
                raw_wav,
            ],
            check=True,
        )

        with wave.open(raw_wav, "rb") as wf:
            assert wf.getnchannels() == TARGET_CH
            assert wf.getsampwidth() == 2
            assert wf.getframerate() == TARGET_SR
            total_frames = wf.getnframes()
            pcm_bytes = wf.readframes(total_frames)

        raw_samples = list(struct.unpack(f"<{total_frames * TARGET_CH}h", pcm_bytes))
        win = TARGET_SR // 20  # 50 ms window matching measureLoopSeam

        # Find first start frame >= 0 where both channels are solidly active, then pick end frame near 64s minimizing |rmsChangeDb|
        best = None
        for start_f in range(0, TARGET_SR * 2, TARGET_SR // 50):
            after0 = calc_rms_sq(raw_samples, start_f, win, 0)
            after1 = calc_rms_sq(raw_samples, start_f, win, 1)
            if after0 < win * (150.0 ** 2) or after1 < win * (150.0 ** 2):
                continue
            hi = min(total_frames, start_f + MAX_FRAMES)
            for end_f in range(start_f + MIN_FRAMES, hi, TARGET_SR // 100):
                before0 = calc_rms_sq(raw_samples, end_f - win, win, 0)
                before1 = calc_rms_sq(raw_samples, end_f - win, win, 1)
                db0 = abs(10.0 * math.log10(after0 / before0))
                db1 = abs(10.0 * math.log10(after1 / before1))
                score = max(db0, db1)
                if best is None or score < best[0]:
                    best = (score, start_f, end_f)
            break

        assert best is not None, "Could not find active start/end seam window"
        _, start_f, end_f = best
        n_frames = end_f - start_f
        samples = raw_samples[start_f * TARGET_CH : end_f * TARGET_CH]

        fade_frames = max(4, int(round(TARGET_SR * FADE_MS / 1000.0)))
        for i in range(fade_frames):
            gain = 0.0 if i < 2 else 0.5 * (1.0 - math.cos(math.pi * ((i - 1) / (fade_frames - 1))))
            for ch in range(TARGET_CH):
                idx = i * TARGET_CH + ch
                samples[idx] = int(round(samples[idx] * gain))
                idx_end = (n_frames - 1 - i) * TARGET_CH + ch
                samples[idx_end] = int(round(samples[idx_end] * gain))

        out_bytes = struct.pack(f"<{len(samples)}h", *samples)
        with wave.open(OUT_WAV, "wb") as wf:
            wf.setnchannels(TARGET_CH)
            wf.setsampwidth(2)
            wf.setframerate(TARGET_SR)
            wf.writeframes(out_bytes)

    file_bytes = os.path.getsize(OUT_WAV)
    duration_ms = int(round(n_frames * 1000.0 / TARGET_SR))
    with open(OUT_WAV, "rb") as f:
        sha256 = hashlib.sha256(f.read()).hexdigest()

    ebur = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-nostats",
            "-i",
            OUT_WAV,
            "-af",
            "ebur128=framelog=quiet:peak=true",
            "-f",
            "null",
            "-",
        ],
        capture_output=True,
        text=True,
    )
    print(f"Written: {OUT_WAV}")
    print(f"SeamScoreMaxDb: {best[0]:.4f}, Frames: {n_frames}, DurationMs: {duration_ms}, Bytes: {file_bytes}, SHA256: {sha256}")
    for line in ebur.stderr.splitlines():
        if "I:" in line or "Peak:" in line or "LRA:" in line:
            print(line.strip())


if __name__ == "__main__":
    main()
