# Task Queue — Codex Audio (`worker/audio`, `D:\studio-audio`) — Phase 10D: Audio Verification & Common-Origin Stems

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `tests/audio/`

## Strict Boundaries
- Read `contracts/motion.schema.ts`, `docs/PHASE10D_VISUAL_AUDIT.md`, `src/audio/audio-qa.ts`, `src/audio/mix/render-cinematic.ts`, and `scripts/audio/mix-cinematic.ts`.
- **DO NOT** edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `src/qa/`, `projects/`, `docs/`, or `assets/visual.registry.json`.
- **DO NOT** change `voice-tomhung` or `narrator-vi-explainer` voice identities or generate bulk new SFX assets; reuse the existing registered library cleanly.

## Tasks
1. **Common-Origin Non-VO Stem (`src/audio/mix/render-cinematic.ts`):**
   - In `mixCinematic()` when `stemsDir` is specified, in addition to writing individual `dialogue.wav`, `sfx.wav`, `ambience.wav`, `bgm.wav`, also mix and publish `background.wav` (exact summed + ducked `ambience + bgm + sfx` bed at the exact same sample rate `masterSampleRate`, origin frame `0`, and `plan.totalSamples` length as `dialogue.wav`).
   - Ensure repeat invocations of `mixCinematic()` produce deterministic PCM output (clean float graph, deterministic dithering/resampling if applicable — verify via repeat-mix SHA-256 test).

2. **Real Level 6 Verification Inputs & CLI Support (`src/audio/audio-qa.ts`, `scripts/audio/mix-cinematic.ts`):**
   - Export a clean helper `buildLevel6AudioAuditInput(...)` (or extend `auditLevel6Audio`) in `src/audio/audio-qa.ts` that can:
     - Read common-origin `dialogue.wav` and `background.wav` from `stemsDir` so `MASKING_UNVERIFIED` becomes real measured narration-to-background headroom verification (`>= 12 dB`).
     - Compare `masterPath` against `repeatMixPath` (or compute mix signature verification) so `MIX_REPRODUCIBILITY_UNVERIFIED` becomes real pass/fail verification.
     - Automatically construct `PronunciationFixture[]` from `VoManifest.utterances` (comparing `text` -> `prepareScientificPronunciation` vs `normalizedText` / `captions` restoration) so `PRONUNCIATION_UNVERIFIED` is genuinely audited.
     - Build `motion` check inputs (`actual` SFX cues from `timeline.sfxCues` + `expected` from significant contact/motion events after suppression rules) so `SFX_SYNC_UNVERIFIED` is genuinely audited while honoring restraint (never penalizing intentional whoosh/riser cooldown suppression).
     - Return structured speech timing diagnostics per shot (`speechOnsetMs`, `speechEndMs`, `trailingSilenceMs`, `lowConfidenceTokens`) plus an explicit `unverifiedChecks: string[]` list so nothing unverified is hidden.
   - Optionally accept `--repeat-mix <path>` in `scripts/audio/mix-cinematic.ts` or write clean metadata cleanly without breaking existing `mix-cinematic.ts` CLI behavior.

3. **Tests & Verification (`tests/audio/phase10d-audio-verification.test.ts`):**
   - Test `mixCinematic()` writing `dialogue.wav` + `background.wav` with matching lengths/origins and verifying repeat-mix SHA-256 reproducibility.
   - Test `auditLevel6Audio` + `buildLevel6AudioAuditInput` resolving all checks when stems + repeat-mix + pronunciation fixtures + motion cues are provided, AND catching masking violation, repeat-mix mismatch, pronunciation corruption, and SFX desync.
   - Run `npm.cmd run typecheck` and `node --test tests/audio/*.test.ts` (note honestly if sandbox blocks `footstep-dirt-02.wav` EPERM in worker sandbox).
   - Commit cleanly on `worker/audio`.
