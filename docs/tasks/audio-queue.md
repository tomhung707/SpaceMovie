# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`)

## Owned Directories
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `tests/audio/`

## Frozen Contracts (Read Only)
- `contracts/audio.schema.ts` (`VoManifestSchema`, `VoUtteranceSchema`, `RemotionCaptionSchema`, `DuckingConfigSchema`, `SfxCueSchema`)
- `contracts/registry.schema.ts` (`AudioRegistrySchema`)
- `contracts/cache.schema.ts` (`CacheManifestEntrySchema`) + `src/cache/cache-store.ts`
- Independent fixtures: `fixtures/audio/demo-vo-manifest.fixture.json`, `fixtures/audio/demo-contacts.fixture.json`

## Deliverables (Phase 1 / Gate 2)
1. **Python 3.12 Audio Environment (`.venv-audio` — gitignored):**
   - Create `.venv-audio` using `py -3.12 -m venv .venv-audio`.
   - Inspect & install `pnnbao97/VieNeu-TTS` (V3 Turbo) cleanly — no paid external APIs.
   - Benchmark **CPU (ONNX)** vs **GPU (RTX 3060 Ti CUDA)** on real Vietnamese sample utterances; record latency, RTF, VRAM/RAM, and chosen default backend in `scripts/audio/BENCHMARK.md`.
2. **VieNeu-TTS V3 Turbo Local Adapter (`src/audio/tts/` & `scripts/audio/`):**
   - Implement `TtsProvider` invoking the local Python adapter.
   - Normalize Vietnamese text and cache per-utterance WAV + metadata in `.cache/audio-tts/` keyed by `sha256(normalizedText + voiceId + model + params)`.
3. **Vietnamese Forced Alignment Benchmark & Adapter (`src/audio/align/`):**
   - Benchmark local Vietnamese forced alignment candidates (e.g., `ctc-forced-aligner`, `stable-ts` / `faster-whisper` local) on real VieNeu-TTS outputs; verify Vietnamese diacritic & multi-syllable word tokenization.
   - Cache alignment results in `.cache/audio-align/` and emit valid `VoManifest` (`timingSource: "aligned-vo"`) with `@remotion/captions`-compatible `Caption[]` (`startMs`, `endMs`, `timestampMs`, `confidence`).
   - Measure actual WAV duration (`@remotion/media-utils` or `wave`/FFmpeg) as authoritative `durationMs`.
4. **SFX Registry, Contact Mapping & Loudness QC (`src/audio/mix/`, `scripts/audio/`, `assets/audio.registry.json`):**
   - Register licensed/original SFX in `assets/audio.registry.json` with `id`, `version`, `source`, `license`, `preview`, `durationMs`.
   - Verify `computeDuckingGain` attack/hold/release behavior and write an FFmpeg verification script checking integrated loudness (LUFS) and true peak (`dBTP`) on mixed output.

## Prohibitions
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, or `assets/visual.registry.json`.
- Do NOT use paid TTS/alignment APIs or hardcode unverified `VieNeu-TTS` APIs (inspect the installed repo/package first).
- Never label synthetic/manual timestamps as `aligned-vo`.
