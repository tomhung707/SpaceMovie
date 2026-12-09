# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 8: Cosmic Explainer Audio Assets & Voice Preset

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Strict Boundaries & Reference Context
- Read `docs/SPACE_EXPLAINER_BIBLE.md`, `skills/science-explainer-script/SKILL.md`, `assets/audio.registry.json`, `contracts/registry.schema.ts`, `src/audio/tts/voices.ts`, and `src/audio/mix/sound-library.ts`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `src/reference/`, `docs/`, `skills/`, or `assets/visual.registry.json`.
- **100% Original Commercial-Safe Audio Rule:** Zero external copyrighted music or SFX samples. Generate all new audio files locally using deterministic procedural Python/Node synthesis (e.g., in `.venv-audio` or Node PCM generator under `scripts/audio/`), 48 kHz stereo 16-bit PCM WAV, peak `<= -1.0 dBFS`, loop seams click-free.
- **Keep Existing Locked Assets Intact:** Do NOT break `voice-tomhung`, `narrator-vi-cinematic`, or any Episode 01 / Phase 6B / Phase 7 audio behavior.

## Tasks
1. **Synthesize Original Space-Explainer Audio Assets (`scripts/audio/make_cosmic_assets.py`):**
   - Generate crisp, bright, modern science-explainer audio (warm/curious tone, NOT dark medieval horror):
   - **SFX (`public/sfx/`, stereo 48 kHz PCM):**
     - `cosmic-whoosh.wav` (~450ms): smooth airy bandpass sweep for scale jumps and shot transitions.
     - `cosmic-pop.wav` (~180ms): clean soft geometric bubble/UI pop for planet/badge reveal.
     - `cosmic-scale-ping.wav` (~520ms): crystalline harmonic glass ping (sine + 2nd/3rd partial shimmer) for metric callouts.
     - `cosmic-orbit-chime.wav` (~680ms): gentle orbital bell chord shimmer for light-beam / orbit transitions.
     - `cosmic-impact-soft.wav` (~600ms): deep warm low-end bloom/sub-pulse (55–110 Hz, clean decay, zero distortion) for dramatic astronomy twists.
   - **Ambience (`public/ambience/`, 48 kHz stereo PCM, seamless click-free loop, ~32s):**
     - `deep-space-bed.wav`: subtle airy solar-wind pad + ultra-soft high harmonic twinkle, seamless periodic phase + crossfade loop.
   - **BGM (`public/bgm/`, 48 kHz stereo PCM, seamless click-free loop, ~36s at ~96 BPM):**
     - `cosmic-curiosity-bed.wav`: original multi-bar curious marimba-like plucked synth ostinato + warm bass pulse + gentle airy pad (evolving chord progression so it is musical and never a monotonous 2s loop).
2. **Register New Assets in `assets/audio.registry.json`:**
   - Register all 5 SFX (`compatibleRigs: ["cosmic-vector-v1", "stickman-v1"]`, `license: "ORIGINAL-INTERNAL"`, `source: "scripts/audio/make_cosmic_assets.py"`, accurate `durationMs`, `spatialDefault`, `defaultVolume`).
   - Register `deep-space-bed` under `ambience` (`trackRole: "ambience"`, `loopable: true`, `license: "ORIGINAL-INTERNAL"`).
   - Register `cosmic-curiosity-bed` under `bgm` (`trackRole: "score"`, `bpm: 96`, `mood: "curious"`, `loopable: true`, `license: "ORIGINAL-INTERNAL"`).
   - Add voice preset **`narrator-vi-explainer`** under `voices` (`role: "narrator"`, `provider: "vieneu-v3-turbo"`, `preset: "Thiện Minh"` or bundled VieNeu male/female preset matching local model cache — verify preset exists in local VieNeu model cache!, `language: "vi"`, `sampleRate: 48000`, crisp delivery speed `1.04` with shorter punctuation pauses suited to engaging Shorts: `commaMs: 130, clauseMs: 190, sentenceMs: 280, ellipsisMs: 360`, `license: "Apache-2.0"` matching VieNeu model distribution entry).
   - Note: In `src/audio/tts/voices.ts`, export a helper or astronomy pronunciation dictionary cleanly (e.g., `COSMIC_PRONUNCIATION_MAP` mapping common Vietnamese astronomy abbreviations if desired, keeping `tomhungVoiceProfile` untouched).
3. **Tests & Verification (`tests/audio/cosmic-audio.test.ts`):**
   - Verify `CinematicAudioRegistrySchema` & `AudioRegistrySchema` parse cleanly with all cosmic assets present.
   - Verify every new `.wav` file exists on disk, is 48 kHz stereo, has peak `<= -1.0 dBFS` (no clipping), and matches registered `durationMs` within `5ms`.
   - Verify `deep-space-bed.wav` and `cosmic-curiosity-bed.wav` loop boundary jump magnitude is continuous/click-free (same threshold style as `tests/audio/cinematic-audio.test.ts`).
   - Verify `narrator-vi-explainer` resolves cleanly via `loadAudioRegistry`.
   - Run `npm.cmd run typecheck` and `node --test tests/audio/*.test.ts`.
   - Keep `.cache/`, `out/`, and `public/audio/**/*.wav` untracked; commit `scripts/audio/`, `assets/audio.registry.json`, `public/{sfx,ambience,bgm}/cosmic-*`, `src/audio/`, and `tests/audio/` cleanly on `worker/audio`.
