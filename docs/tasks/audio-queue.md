# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 4 Gate A + B

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Frozen Contracts (Read Only)
- `contracts/audio.schema.ts` (`VoManifestSchema`, `VoUtteranceSchema`, `RemotionCaptionSchema`, `DuckingConfigSchema`, `SfxCueSchema`, `AudioTrackName`)
- `contracts/registry.schema.ts` (`AudioRegistrySchema`)
- `contracts/timeline.schema.ts` (`CompiledTimelineSchema`, `ContinuousAudioSpan`)
- `contracts/cache.schema.ts` + `src/cache/cache-store.ts`

## Deliverables (Phase 4 Gate A)
1. **Narrator & Multi-Character Dialogue TTS (`src/audio/tts/`, `scripts/audio/`):**
   - Preserve `VieNeu-TTS V3 Turbo` local (`vieneu==3.8.7`, `.venv-audio`) and SHA-256 caching keyed by `normalizedText + voiceId + model + params + engineVersion`.
   - Register original cinematic narrator preset (`narrator-vi-cinematic`) + multi-character dialogue presets (e.g. `voice-traveler`, `voice-gatekeeper`, `voice-villager`) in `assets/audio.registry.json` (`role: 'narrator' | 'dialogue'`, tested local VieNeu preset parameters).
   - Support Vietnamese punctuation pause control, speed override, and proper-noun pronunciation dictionary (before synthesis).
   - Cleanly handle silent/non-dialogue shots in manifests (omitting silent shots from TTS synthesis without fabricating fake VO timings).
   - **Benchmark persistent Python process vs per-shot cold start** (`scripts/audio/benchmark-persistent.ts`): only enable persistent daemon mode in production scripts if measured wall-time speedup & determinism prove beneficial; record exact timings in `scripts/audio/PHASE4_BENCHMARK.md`.
2. **Commercial-Safe Cinematic Sound Library (`public/sfx/`, `public/ambience/`, `public/bgm/`, `assets/audio.registry.json`):**
   - Keep legacy SFX (`footstep`, `success`, `calm-pulse-bgm`) untouched.
   - Generate original synthesized WAVs (48kHz PCM stereo, commercial-safe `ORIGINAL-INTERNAL` license, verified seamless loop with zero boundary click for ambience/score) and register in `assets/audio.registry.json`:
     - **SFX:** `footstep-dirt`, `footstep-wood`, `footstep-grass`, `footstep-stone`, `wooden-door`, `cloth`, `object-pick`, `object-place`, `wind`, `rain`, `fire`, `night-insects`, `thunder`, `reveal-sting`, `tension-drone`, `cinematic-impact`.
     - **Ambience (long seamless bed >= 20s, zero click across loop seam):** `night-village-ambience`, `forest-wind-ambience`, `inn-hearth-ambience`.
     - **Musical Score (multi-section evolving stems >= 24–32s each — NOT a single short 8s loop!):** `mystery-intro-score`, `lantern-tension-score`, `revelation-outro-score`.
   - Support stereo pan and distance attenuation defaults in registry metadata (`spatialDefault`).
3. **Multi-Track Cinematic Mixer & Mastering (`src/audio/mix/`, `scripts/audio/mix-cinematic.ts`):**
   - Mix 6 separated conceptual tracks cleanly into stereo WAV + loudness-verified output:
     - `narration`, `dialogue`, `foley` (bound to contact events), `ambience` (smooth crossfade across spans), `score` (mood transitions + tail preservation across chapter cuts), `cinematicSfx`.
   - Apply spatial pan/distance filtering (`stereotools`/`pan`/lowpass distance cue via FFmpeg) and smooth VO ducking (`attackFrames`/`releaseFrames`).
   - Run automated post-mix + post-AAC encode verification (`scripts/audio/verify-master-qc.ts`):
     - Integrated loudness (`LUFS`) & true peak (`dBTP` <= `-1.0`), zero clipping, zero loop seam clicks, A/V duration alignment check.
4. **Subtitles Exporter (`src/audio/subtitles/export.ts`):**
   - Export `.srt` and `.vtt` directly from `CompiledTimeline` (`shots[].captions`) using deterministic 2-line semantic segmentation (max 2 lines per cue, no empty cues, valid monotonic timecodes).
5. **Vietnamese Alignment Accuracy Benchmark & Unit Tests (`scripts/audio/PHASE4_BENCHMARK.md`, `tests/audio/`):**
   - Measure `stable-ts` alignment accuracy against a manually annotated Vietnamese sample ground-truth timestamp fixture (report MAE ms, median error ms, max error ms — NOT just schema check!).
   - Add tests in `tests/audio/cinematic-audio.test.ts` verifying SRT/VTT export, new registry entries, seamless loop energy continuity, and mixer graph generation.
   - Verify `npm.cmd run typecheck` and `npm.cmd test` pass cleanly before handoff.
