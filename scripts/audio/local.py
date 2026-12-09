"""Local speech worker. Input and output are UTF-8 JSON files owned by the caller."""

from contextlib import redirect_stdout
import hashlib
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import traceback
import time
import unicodedata
import wave


def wav_info(path):
    with wave.open(str(path), "rb") as wav:
        rate = wav.getframerate()
        frames = wav.getnframes()
        if frames <= 0 or len(wav.readframes(frames)) != frames * wav.getnchannels() * wav.getsampwidth():
            raise ValueError(f"Empty or truncated WAV: {path}")
    return {"durationMs": math.ceil(frames * 1000 / rate), "sampleRate": rate}


def tts_engine(backend):
    from huggingface_hub import hf_hub_download
    from vieneu import Vieneu

    if backend == "cuda":
        import torch

        if not torch.cuda.is_available():
            raise RuntimeError("CUDA was requested but torch.cuda.is_available() is false")
    repo = "pnnbao-ump/VieNeu-TTS-v3-Turbo"
    revision = "b5daee790bf7f94da74232259b4d8388dd2b80a7"
    if backend == "cuda":
        files = ["update/config.json", "update/model.safetensors", "update/tokenizer.json",
                 "update/tokenizer_config.json", "update/special_tokens_map.json", "speaker_encoder.onnx"]
    else:
        files = [f"onnx_update/{name}" for name in ("config.json", "tokenizer.json",
                 "vieneu_prefill.onnx", "vieneu_decode_step.onnx", "vieneu_acoustic_cached.onnx",
                 "vieneu_backbone_shared.data", "vieneu_v3_heads.npz")]
    for name in [*files, "denoiser.onnx", "config.json"]:
        artifact = hf_hub_download(repo, name, revision=revision)
    snapshot = Path(artifact).parent
    return Vieneu(mode="v3turbo", backbone_repo=str(snapshot), onnx_dir=str(snapshot / "onnx_update"),
                  device="cuda" if backend == "cuda" else "cpu",
                  backend="pytorch" if backend == "cuda" else "onnx", precision="fp32")


PUNCTUATION = re.compile(
    r"""(?:(?P<ellipsis>(?:…|\.\.\.)+)|(?P<sentence>[!?。！？]+|(?<!\d)\.|\.(?!\d))|"""
    r"""(?P<comma>(?!(?<=\d)[,，](?=\d))[,，]+)|(?P<clause>[;:；：–—]+))["”’)\]]*"""
)


def speech_parts(text, pauses):
    start = 0
    for match in PUNCTUATION.finditer(text):
        key = match.lastgroup + "Ms"
        if key in pauses and letters(text[start:match.start()]):
            yield text[start:match.end()].strip(), pauses[key]
            start = match.end()
    remainder = text[start:].strip()
    if letters(remainder):
        yield remainder, 0


def change_tempo(audio, rate, speed):
    import numpy as np

    result = subprocess.run(
        ["ffmpeg", "-hide_banner", "-loglevel", "error",
         "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-",
         "-af", f"atempo={speed}", "-f", "f32le", "-"],
        input=audio.astype("<f4").tobytes(), stdout=subprocess.PIPE, check=True,
    )
    return np.frombuffer(result.stdout, dtype="<f4").copy()


def synthesize(engine, item):
    import numpy as np
    import soundfile as sf

    seed_input = f"{item['voiceId']}\0{item['text']}".encode("utf-8")
    seed = int.from_bytes(hashlib.sha256(seed_input).digest()[:4], "big")
    np.random.seed(seed)
    if engine.backend == "pytorch":
        import torch

        torch.manual_seed(seed)
    engine.get_preset_voice(item["voiceId"])
    text, voice = item["text"], item["voiceId"]
    pauses = item.get("punctuationPauses", {})
    speed = item.get("speed", 1)
    tail = item.get("pauseAfterMs", 0)
    rate = engine.sample_rate
    if not pauses and speed == 1 and not tail:
        audio = engine.infer(text, voice=voice)
    else:
        pieces = []
        parts = list(speech_parts(text, pauses))
        for index, (part, gap) in enumerate(parts):
            clip = engine.infer(part, voice=voice)
            if speed != 1:
                clip = change_tempo(clip, rate, speed)
            if not clip.size or not np.isfinite(clip).all() or not np.any(clip):
                raise ValueError(f"VieNeu produced invalid speech for part {index + 1}")
            fade = min(rate // 250, clip.size // 2)
            if fade:
                ramp = np.linspace(0, 1, fade, dtype=clip.dtype)
                clip[:fade] *= ramp
                clip[-fade:] *= ramp[::-1]
            pieces.append(clip)
            pause_ms = tail if index == len(parts) - 1 else gap
            if pause_ms:
                pieces.append(np.zeros(round(rate * pause_ms / 1000), dtype=clip.dtype))
        audio = np.concatenate(pieces) if pieces else np.array([], dtype=np.float32)
    if not audio.size or not np.isfinite(audio).all() or not np.any(audio):
        raise ValueError("VieNeu produced empty, silent, or non-finite audio")
    sf.write(item["audioPath"], audio, engine.sample_rate, subtype="PCM_16")
    return wav_info(item["audioPath"])


def alignment_engine(candidate, cache_dir):
    import stable_whisper

    if candidate == "faster-base":
        from huggingface_hub import snapshot_download

        model_path = snapshot_download("Systran/faster-whisper-base", cache_dir=cache_dir,
                                       revision="ebe41f70d5b6dfa9166e2c581c45c9c0cfc57b66",
                                       allow_patterns=["config.json", "model.bin", "tokenizer.json", "vocabulary.txt"])
        return stable_whisper.load_faster_whisper(model_path, device="cpu", compute_type="int8")
    if candidate == "whisper-base":
        import torch

        torch.set_num_threads(min(os.cpu_count() or 1, 8))
        return stable_whisper.load_model("base", device="cpu", download_root=str(cache_dir))
    raise ValueError(f"Unknown alignment candidate: {candidate}")


def letters(text):
    return "".join(c for c in unicodedata.normalize("NFC", text).casefold()
                   if unicodedata.category(c)[0] in "LMN")


def align(model, item):
    audio_path, text = item["audioPath"], item["text"]
    duration = wav_info(audio_path)["durationMs"]
    result = model.align(audio_path, text, language="vi", verbose=None, regroup=False,
                         remove_instant_words=False)
    raw_tokens = []
    leading_punctuation = ""
    for segment in result.segments if result else []:
        for word in segment.words or []:
            if not word.word.strip():
                continue
            if not letters(word.word):
                if raw_tokens:
                    raw_tokens[-1]["text"] += word.word
                else:
                    leading_punctuation += word.word
                continue
            raw_tokens.append({
                "text": unicodedata.normalize("NFC", leading_punctuation + word.word),
                "raw_start": max(0, round(word.start * 1000)),
                "raw_end": min(duration, round(word.end * 1000)),
                "confidence": word.probability,
            })
            leading_punctuation = ""

    captions = []
    previous_end = 0
    for idx, tok in enumerate(raw_tokens):
        remaining = len(raw_tokens) - idx
        max_start = max(0, duration - remaining)
        start = min(max_start, max(previous_end, tok["raw_start"]))
        if tok["raw_end"] > start:
            end = min(duration - (remaining - 1), tok["raw_end"])
        else:
            # DTW instant-word collapse (start == end): borrow a small span before next anchor.
            next_anchor = duration
            for nxt in raw_tokens[idx + 1:]:
                if nxt["raw_start"] > start:
                    next_anchor = min(duration, nxt["raw_start"])
                    break
            lookahead_count = 1
            for nxt in raw_tokens[idx + 1:]:
                if nxt["raw_start"] > start:
                    break
                lookahead_count += 1
            budget = max(1, next_anchor - start)
            step = max(1, min(60, budget // lookahead_count))
            end = min(duration - (remaining - 1), start + step)

        if end <= start:
            end = min(duration - (remaining - 1), start + 1)

        captions.append({
            "text": tok["text"],
            "startMs": start,
            "endMs": end,
            "timestampMs": start,
            "confidence": tok["confidence"],
        })
        previous_end = end

    if not captions or letters("".join(c["text"] for c in captions)) != letters(text):
        raise ValueError("Forced alignment did not cover the Vietnamese transcript")
    return captions


def serve_tts():
    response_stream = sys.stdout
    engine = None
    backend = None
    for line in sys.stdin:
        request = json.loads(line)
        response = {"id": request["id"]}
        try:
            with redirect_stdout(sys.stderr):
                item = request["input"]
                if engine is None or backend != item["backend"]:
                    engine = None
                    backend = item["backend"]
                    engine = tts_engine(backend)
                response["result"] = synthesize(engine, item)
        except Exception:
            response["error"] = traceback.format_exc()
        print(json.dumps(response, ensure_ascii=False, allow_nan=False), file=response_stream, flush=True)


def main():
    if sys.argv[1:] == ["tts-server"]:
        serve_tts()
        return
    mode, input_path, output_path = sys.argv[1:]
    with open(input_path, encoding="utf-8") as request:
        data = json.load(request)
    if mode == "tts":
        result = synthesize(tts_engine(data["backend"]), data)
    elif mode == "align":
        result = align(alignment_engine(data["candidate"], Path(data["modelCache"])), data)
    else:
        raise ValueError(f"Unknown audio task: {mode}")
    Path(output_path).write_text(json.dumps(result, ensure_ascii=False, allow_nan=False), encoding="utf-8")


if __name__ == "__main__":
    main()
