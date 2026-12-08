"""Measure one local backend per process, separating model load and warm latency."""

import argparse
import json
import os
from pathlib import Path
import statistics
import threading
import time

import psutil

from local import align, alignment_engine, synthesize, tts_engine, wav_info


CASES = (
    "Bắt đầu từ một việc nhỏ.",
    "Mỗi ngày tiến một chút. Kiên trì rồi sẽ quen!",
    "Rồi bạn sẽ đi xa hơn. Ở Đà Nẵng, Nguyễn Thị Ánh nghe tiếng Việt rất rõ.",
)


def run(args):
    process = psutil.Process()
    baseline = peak = process.memory_info().rss
    stop = threading.Event()

    def sample_rss():
        nonlocal peak
        while not stop.wait(.025):
            peak = max(peak, process.memory_info().rss)

    monitor = threading.Thread(target=sample_rss)
    monitor.start()
    rows = []
    try:
        started = time.perf_counter()
        engine = (tts_engine(args.backend) if args.mode == "tts" else
                  alignment_engine(args.backend, Path(".cache/speech-models")))
        load_ms = round((time.perf_counter() - started) * 1000)
        cuda_peak = None
        if args.backend == "cuda":
            import torch

            torch.cuda.synchronize()
        for repeat in range(args.repeats + 1):
            for i, text in enumerate(CASES, 1):
                wav = str(args.wav_dir / f"case-{i}.wav")
                item = {"text": text, "voiceId": args.voice, "audioPath": wav}
                started = time.perf_counter()
                if args.mode == "tts":
                    metadata = synthesize(engine, item)
                    captions = None
                else:
                    try:
                        captions = align(engine, item)
                    except ValueError as error:
                        captions = {"error": str(error)}
                    metadata = wav_info(wav)
                elapsed = (time.perf_counter() - started) * 1000
                rows.append({"case": i, "repeat": repeat, "latencyMs": round(elapsed),
                             "rtf": round(elapsed / metadata["durationMs"], 3), **metadata,
                             "captions": captions})
        if args.backend == "cuda":
            cuda_peak = round(torch.cuda.max_memory_reserved() / 2**20, 1)
    finally:
        stop.set()
        monitor.join()
    warmed = [row for row in rows if row["repeat"] > 0]
    return {"backend": args.backend, "voice": args.voice, "loadMs": load_ms,
            "baselineRssMiB": round(baseline / 2**20, 1), "peakRssMiB": round(peak / 2**20, 1),
            "torchCudaPeakReservedMiB": cuda_peak,
            "warmMedianMs": statistics.median(row["latencyMs"] for row in warmed),
            "warmMedianRtf": statistics.median(row["rtf"] for row in warmed), "rows": rows}


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["tts", "align"])
    parser.add_argument("backend", choices=["onnx", "cuda", "faster-base", "whisper-base"])
    parser.add_argument("wav_dir", type=Path)
    parser.add_argument("report", type=Path)
    parser.add_argument("--voice", default="Hải Đăng")
    parser.add_argument("--repeats", default=2, type=int)
    args = parser.parse_args()
    backends = {"tts": {"onnx", "cuda"}, "align": {"faster-base", "whisper-base"}}
    if args.backend not in backends[args.mode] or args.repeats < 1:
        parser.error("Select a backend for this mode and at least one warm repeat")
    if args.mode == "tts":
        args.wav_dir.mkdir(parents=True, exist_ok=True)
    os.environ.setdefault("HF_HOME", str(Path(".cache/huggingface").resolve()))
    os.environ.setdefault("HF_HUB_DISABLE_TELEMETRY", "1")
    os.environ.setdefault("HF_HUB_DISABLE_IMPLICIT_TOKEN", "1")
    report = run(args)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(json.dumps(report, ensure_ascii=False, indent=2, allow_nan=False), encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "rows"}, ensure_ascii=False))
