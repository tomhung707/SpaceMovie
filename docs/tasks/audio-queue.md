# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 10C: Science Speech Direction, Character SFX & Audio QA

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Strict Boundaries
- Read `contracts/motion.schema.ts`, `src/audio/tts/voices.ts`, `src/audio/motion-sfx-mapper.ts`, and `assets/audio.registry.json`.
- **DO NOT** edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `src/qa/`, `projects/`, `docs/`, or `assets/visual.registry.json`.
- Keep `voice-tomhung` (`tomhung-v1`) locked identity & `narrator-vi-explainer` preset untouched (zero voice drift; no paid APIs).

## Tasks
1. **Scientific Vietnamese Speech Direction & Emphasis Cues (`src/audio/tts/voices.ts` + `src/audio/emphasis-cues.ts`):**
   - Expand `COSMIC_PRONUNCIATION_MAP` & add scientific unit/symbol pronunciation helpers (`cm`, `m`, `m/s`, `km/s`, `ESA`, `NSIDC`, `tỉ lệ`, astronomical/tidal terms) preserving caption restoration round-trip.
   - Create `src/audio/emphasis-cues.ts`: deterministically extract aligned word/phrase emphasis timestamps, pause spans, confidence diagnostics, and phrase-level fallback spans from `VoManifest` / captions so Visual beats can align to spoken emphasis words.
2. **TomHưng Character SFX & Original Brand Sound Motif (`scripts/audio/make_tomhung_sfx.py` + `assets/audio.registry.json` + `src/audio/motion-sfx-mapper.ts`):**
   - Reuse existing Phase 6B 43-asset library first; synthesize clean, subtle `ORIGINAL-INTERNAL` 48 kHz stereo PCM16 WAVs into `public/sfx/` only for uncovered character/brand cues:
     - `tomhung-float.wav`, `tomhung-jump.wav`, `tomhung-land.wav`, `tomhung-flyby.wav`, `tomhung-appear.wav`, `tomhung-surprise.wav`, `tomhung-interact.wav`, `tomhung-contact.wav`, `tomhung-crown-bounce.wav`, `tomhung-science-reveal.wav`, plus crisp ~0.9s original `tomhung-brand-signature.wav` motif.
   - Register each in `assets/audio.registry.json` (`license: "ORIGINAL-INTERNAL"`, version `1.0.0`, `compatibleRigs: ["cosmic-motion-v1"]`, source script).
   - Update `src/audio/motion-sfx-mapper.ts` to inspect `marker.characterEvent` (mapping all 11 `CharacterSfxEventType` values cleanly to registered SFX with strict cooldowns and restrained gains so VO stays clear).
3. **Level 6 Audio QA Module (`src/audio/audio-qa.ts`):**
   - Audit WAV files cleanly (deterministic header/PCM checks + optional `ffmpeg` ebur128 stats when available): missing audio, sample clipping / true peak `<= -1.0 dBTP`, integrated loudness target `-16 LUFS ± 1.5`, narration masking headroom, dead-air speech pauses, pronunciation fixtures, forced alignment confidence/fallback, gesture/SFX sync tolerance, cooldown compliance, and deterministic mix signature.
4. **Tests & Verification (`tests/audio/tomhung-audio.test.ts`):**
   - Verify voice lock integrity, new scientific pronunciation round-trip, `emphasis-cues.ts` extraction, `motion-sfx-mapper.ts` characterEvent mapping & cooldowns, all new WAV durations/48kHz stereo headroom, and Level 6 Audio QA (including negative failing cases!).
   - Run `npm.cmd run typecheck` and `node --test tests/audio/tomhung-audio.test.ts tests/audio/motion-sfx-mapper.test.ts tests/audio/cosmic-audio.test.ts` (note honestly if existing Windows sandbox blocks reading `public/audio/phase6b/footstep-dirt-02.wav`).
   - Commit cleanly on `worker/audio` (never stage `.venv*`, `.cache/`, `out/`).
