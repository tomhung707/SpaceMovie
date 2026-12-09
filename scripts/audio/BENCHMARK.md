# Gate 2 audio benchmark

Run from the repository root. `.venv-audio` uses Python 3.12.10. The test host has an Intel Core i5-12400F and an NVIDIA GeForce RTX 3060 Ti with 8 GiB of VRAM on Windows. VieNeu uses `vieneu==3.8.7`, the published V3 Turbo checkpoint at `b5daee790bf7f94da74232259b4d8388dd2b80a7`, and the Hải Đăng preset. Model downloads are public and inference is local. [VieNeu SDK](https://docs.vieneu.io/docs/sdk/standard-mode/) · [Checkpoint and license](https://huggingface.co/pnnbao-ump/VieNeu-TTS-v3-Turbo/tree/b5daee790bf7f94da74232259b4d8388dd2b80a7)

## Commands

```powershell
$python = '.\.venv-audio\Scripts\python.exe'
$env:HF_HUB_OFFLINE = '1' # after public weights have been cached
& $python -X utf8 scripts/audio/benchmark.py tts onnx out/audio-real/onnx out/audio-real/tts-onnx.json
& $python -X utf8 scripts/audio/benchmark.py tts cuda out/audio-real/cuda out/audio-real/tts-cuda.json
& $python -X utf8 scripts/audio/benchmark.py align faster-base out/audio-real/onnx out/audio-real/align-faster.json
& $python -X utf8 scripts/audio/benchmark.py align whisper-base out/audio-real/onnx out/audio-real/align-whisper.json
```

Each process initializes one model, warms it with three utterances, then repeats the same set twice. Synthesis seeds the model from the voice and transcript. RTF divides elapsed inference and WAV I/O time by measured WAV duration. Lower is faster. RAM is process peak RSS sampled at 25 ms intervals. GPU memory is peak reserved CUDA memory reported by PyTorch, independent of desktop VRAM usage. The aligned WAVs are the same ONNX output for both candidates. `benchmark.py` contains the original Vietnamese lines, including punctuation, `Đà Nẵng` and `Nguyễn Thị Ánh`.

## TTS results on December 8, 2026

| Backend | Model load | Warm median | Median RTF | Peak RAM | Peak CUDA reserved |
| --- | ---: | ---: | ---: | ---: | ---: |
| CPU ONNX FP32 | 3.94 s | 1,670 ms | 0.610 | 1,431 MiB | — |
| RTX 3060 Ti CUDA | 10.36 s | 322 ms | 0.134 | 1,720 MiB | 636 MiB |

Both backends generated 48 kHz PCM speech. ONNX produced 1,360 / 2,480 / 3,760 ms WAVs and CUDA produced 1,360 / 2,400 / 3,840 ms WAVs for the same lines. CUDA was 5.2× faster by warm median latency. ONNX FP32 is the default because a cache miss starts a fresh process and ONNX initialized faster on this machine. Select `cuda` explicitly for the CUDA adapter. This run used NVIDIA driver 617.42 and the local PyTorch `2.5.1+cu121` build copied into the isolated Python 3.12 venv. `pip check` reported no broken requirements. The newer CUDA build suggested in the SDK setup docs was outside this measurement.

## Vietnamese forced alignment

| Stable-ts candidate | Model load | Warm median | Median RTF | Peak RAM | Complete transcript |
| --- | ---: | ---: | ---: | ---: | ---: |
| Faster-Whisper base INT8 CPU | 3.26 s | 150 ms | 0.060 | 596 MiB | 3/3 |
| OpenAI Whisper base CPU | 3.31 s | 566 ms | 0.257 | 992 MiB | 3/3 |

Both candidates emitted 6, 10 and 17 timed tokens on the three WAVs. The output preserved Vietnamese diacritics, separated the written syllables in `Đà Nẵng` and `Nguyễn Thị Ánh`, and retained sentence punctuation. The 66 paired start/end boundaries differed by 0 ms at the median and by up to 100 ms. This measures agreement between the candidates. Neither corpus had hand-marked word boundaries for calculating accuracy. The Faster-Whisper backend is the default based on coverage, latency and memory use.

The default aligner also processed the 7.26-second human recording `vi_vn_0001` from Google FLEURS (CC BY 4.0), retrieved from the FluidInference mirror. Its transcript spelled out `5` as `năm`. The aligner returned 16 timed tokens from 1.74 to 6.32 seconds. A −55 dBFS silence scan located the approximate outer speech region at 1.78–6.25 seconds. Confidence was low for some tokens, including the proper name `springboks`. The sample is only in ignored local QA output. [Google FLEURS](https://huggingface.co/datasets/google/fleurs) · [Vietnamese audio and transcript](https://huggingface.co/datasets/FluidInference/fleurs-full/tree/f70cb0b/vi_vn)

## Integration checks

- `node --test tests/audio/*.test.ts` verifies the existing controller curve, overlapping attack and release, contact registry coverage and actual SFX WAV duration.
- `npm.cmd test` passed 16/16 on an integration copy including Lead's existing `src/cache/cache-store.ts`. Typecheck and compile also passed there. In a plain worker checkout the test runner reports 14 passes and one failure and typecheck reports `TS2307` for the same missing module. The base commit has `tests/cache.test.ts` but Git ignores `src/cache/` via `cache/`. Lead-owned files are unchanged in the audio commit.
- `node scripts/audio/mix.ts projects/demo/timeline.json out/demo-mix.wav` and `node scripts/audio/loudness.ts out/demo-mix.wav` exercised the baseline SFX. Measured −16.82 LUFS and −1.10 dBTP. This baseline uses synthetic caption timing.
- The three-shot brief in `out/audio-real/` generated 33 actual karaoke tokens, 256 frames at 30 fps and four motion contacts. `footstep` landed at global frames 65, 95 and 125. `success` landed at frame 179. The VO manifest took 26.80 s to build cold and 0.24 s to replay offline from the TTS and alignment caches. Its SHA-256 and the cache entry timestamps matched on replay.
- All three cold ONNX adapter WAVs matched the seeded benchmark WAVs byte for byte. A separate CUDA adapter smoke test generated the first line through the manifest CLI with six valid karaoke tokens and the same 1,360 ms WAV duration. Its WAV bytes differed from the warm CUDA benchmark. The cache pins the specific emitted file used by each manifest.
- The canary master measured −16.00 LUFS and −1.42 dBTP. A separate integration-copy probe looped an original SFX as the registered music bed and produced an 8.533333 s master at −16.00 LUFS and −1.41 dBTP.
- The 540×960 Remotion preview used `{ "timeline": ... }` input props to select the aligned timeline. Video and PCM-derived AAC tracks both measured 8.533333 s. The final MP4 measured −16.01 LUFS and −1.42 dBTP. Inspected screenshots from the preview and keyframes 0, 64, 128, 191 and 255 for syllable highlight, Vietnamese glyphs and mobile caption placement. A human listening panel and manually timed word annotations were outside this check.
