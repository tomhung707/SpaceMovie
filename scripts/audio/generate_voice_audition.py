import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unicodedata
import wave

ROOT = Path(r"D:\animation-studio")
OUT_DIR = ROOT / "out" / "voice-audition"
PRESETS_JSON = ROOT / ".venv-audio" / "Lib" / "site-packages" / "vieneu" / "assets" / "voices_v3_turbo.json"
REGISTRY_JSON = ROOT / "assets" / "audio.registry.json"

os.environ.setdefault("HF_HOME", str(ROOT / ".cache" / "huggingface"))
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ["HF_HUB_DISABLE_TELEMETRY"] = "1"
os.environ["HF_HUB_DISABLE_IMPLICIT_TOKEN"] = "1"

sys.path.insert(0, str(ROOT / "scripts" / "audio"))
from local import tts_engine  # noqa: E402


def slugify_vi(text: str) -> str:
    text = text.replace("đ", "d").replace("Đ", "D")
    nfkd = unicodedata.normalize("NFKD", text)
    ascii_only = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    return re.sub(r"[^a-z0-9]+", "-", ascii_only.lower()).strip("-")


def format_mmss(sec: float) -> str:
    total = int(round(sec))
    m, s = divmod(total, 60)
    return f"{m:02d}:{s:02d}"


def ffprobe_duration_sec(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out)


def load_studio_mappings() -> dict[str, list[str]]:
    reg = json.loads(REGISTRY_JSON.read_text(encoding="utf-8"))
    mapping: dict[str, list[str]] = {}
    for v in reg.get("voices", []):
        preset = v.get("preset") or v["id"]
        mapping.setdefault(preset, []).append(v["id"])
    return mapping


def main() -> None:
    import numpy as np
    import soundfile as sf

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    presets_data = json.loads(PRESETS_JSON.read_text(encoding="utf-8"))
    presets: dict[str, dict] = presets_data["presets"]
    studio_mappings = load_studio_mappings()

    backend_used = "cuda"
    try:
        engine = tts_engine("cuda")
    except Exception as exc:
        print(f"CUDA unavailable ({exc}); falling back to ONNX CPU backend.", flush=True)
        backend_used = "onnx"
        engine = tts_engine("onnx")

    print(f"Initialized VieNeu V3 Turbo on backend={backend_used}, sr={engine.sample_rate}", flush=True)

    gap_sec = 0.70
    gap_frames = round(48000 * gap_sec)
    gap_pcm = b"\x00" * (gap_frames * 2 * 2)
    entries = []
    cumulative_frames = 0

    with tempfile.TemporaryDirectory() as tmp_str:
        tmp_dir = Path(tmp_str)
        showcase_wav = tmp_dir / "showcase.wav"
        with wave.open(str(showcase_wav), "wb") as swf:
            swf.setnchannels(2)
            swf.setsampwidth(2)
            swf.setframerate(48000)

            for idx, (name, meta) in enumerate(presets.items(), start=1):
                text = (
                    f"Mình là {name}. Bạn có biết khi nhìn lên bầu trời đêm, "
                    "chúng ta thực ra đang nhìn ngược về quá khứ hàng triệu năm ánh sáng không?"
                )
                seed_input = f"{name}\0{text}".encode("utf-8")
                seed = int.from_bytes(hashlib.sha256(seed_input).digest()[:4], "big")
                np.random.seed(seed)
                if getattr(engine, "backend", "") == "pytorch":
                    import torch
                    torch.manual_seed(seed)

                engine.get_preset_voice(name)
                audio = engine.infer(text, voice=name)
                if not audio.size or not np.isfinite(audio).all() or not np.any(audio):
                    raise RuntimeError(f"VieNeu generated invalid audio for voice '{name}'")

                raw_wav = tmp_dir / f"{idx:02d}_raw.wav"
                sf.write(str(raw_wav), audio, engine.sample_rate, subtype="PCM_16")

                slug = slugify_vi(name)
                filename = f"{idx:02d}_{slug}.mp3"
                out_mp3 = OUT_DIR / filename
                norm_wav = tmp_dir / f"{idx:02d}_norm.wav"

                subprocess.run(
                    [
                        "ffmpeg",
                        "-hide_banner",
                        "-loglevel",
                        "error",
                        "-y",
                        "-i",
                        str(raw_wav),
                        "-af",
                        "loudnorm=I=-16:TP=-1.5:LRA=7",
                        "-ar",
                        "48000",
                        "-ac",
                        "2",
                        "-c:a",
                        "pcm_s16le",
                        str(norm_wav),
                    ],
                    check=True,
                )
                subprocess.run(
                    [
                        "ffmpeg",
                        "-hide_banner",
                        "-loglevel",
                        "error",
                        "-y",
                        "-i",
                        str(norm_wav),
                        "-c:a",
                        "libmp3lame",
                        "-b:a",
                        "192k",
                        str(out_mp3),
                    ],
                    check=True,
                )

                with wave.open(str(norm_wav), "rb") as nwf:
                    assert nwf.getnchannels() == 2 and nwf.getsampwidth() == 2 and nwf.getframerate() == 48000
                    clip_frames = nwf.getnframes()
                    clip_pcm = nwf.readframes(clip_frames)

                swf.writeframes(clip_pcm)
                start_sec = round(cumulative_frames / 48000.0, 2)
                cumulative_frames += clip_frames
                end_sec = round(cumulative_frames / 48000.0, 2)
                if idx < len(presets):
                    swf.writeframes(gap_pcm)
                    cumulative_frames += gap_frames

                dur_sec = clip_frames / 48000.0
                file_bytes = out_mp3.stat().st_size
                file_sha = hashlib.sha256(out_mp3.read_bytes()).hexdigest()

                mapped = studio_mappings.get(name, [])
                entry = {
                    "index": idx,
                    "voicePreset": name,
                    "gender": meta.get("gender", ""),
                    "region": meta.get("region", ""),
                    "description": meta.get("description", ""),
                    "studioMappingIds": mapped,
                    "filename": filename,
                    "path": f"out/voice-audition/{filename}",
                    "bytes": file_bytes,
                    "sha256": file_sha,
                    "durationSec": round(dur_sec, 2),
                    "showcaseStartSec": start_sec,
                    "showcaseEndSec": end_sec,
                    "showcaseTimestamp": f"{format_mmss(start_sec)} - {format_mmss(end_sec)}",
                }
                entries.append(entry)
                print(f"[{idx:02d}/25] {name} ({entry['gender']}, {entry['region']}) -> {filename} ({dur_sec:.2f}s, {file_bytes} B)", flush=True)

        showcase_mp3 = OUT_DIR / "00_ALL_25_VOICES_SHOWCASE.mp3"
        subprocess.run(
            [
                "ffmpeg",
                "-hide_banner",
                "-loglevel",
                "error",
                "-y",
                "-i",
                str(showcase_wav),
                "-c:a",
                "libmp3lame",
                "-b:a",
                "192k",
                str(showcase_mp3),
            ],
            check=True,
        )

    showcase_dur = ffprobe_duration_sec(showcase_mp3)
    showcase_bytes = showcase_mp3.stat().st_size
    showcase_sha = hashlib.sha256(showcase_mp3.read_bytes()).hexdigest()

    manifest = {
        "schemaVersion": "1.0",
        "model": "pnnbao-ump/VieNeu-TTS-v3-Turbo",
        "backend": backend_used,
        "voiceCount": len(entries),
        "showcase": {
            "path": "out/voice-audition/00_ALL_25_VOICES_SHOWCASE.mp3",
            "bytes": showcase_bytes,
            "sha256": showcase_sha,
            "durationSec": round(showcase_dur, 2),
        },
        "voices": entries,
    }
    (OUT_DIR / "voice-audition-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

    md_lines = [
        "# VieNeu-TTS V3 Turbo — Bộ Nghe Thử 25 Giọng Cục Bộ",
        "",
        f"- **File nghe gộp toàn bộ 25 giọng:** `00_ALL_25_VOICES_SHOWCASE.mp3` ({showcase_dur:.1f}s, {showcase_bytes:,} bytes)",
        f"- **Backend:** `{backend_used}`",
        "",
        "| # | Tên giọng (`preset`) | Giới tính | Vùng | Mô tả | Mapping hiện tại | Mốc trong Showcase | File riêng |",
        "| ---: | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for e in entries:
        mapped_str = ", ".join(f"`{m}`" for m in e["studioMappingIds"]) if e["studioMappingIds"] else "—"
        md_lines.append(
            f"| {e['index']:02d} | **{e['voicePreset']}** | {e['gender']} | {e['region']} | {e['description']} | {mapped_str} | `{e['showcaseTimestamp']}` | `{e['filename']}` |"
        )
    (OUT_DIR / "INDEX.md").write_text("\n".join(md_lines) + "\n", encoding="utf-8")
    print(f"DONE showcase={showcase_mp3} ({showcase_dur:.2f}s, {showcase_bytes} B)", flush=True)


if __name__ == "__main__":
    main()
