# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 7: Audio-Driven Smart Editing & Radio Play

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Frozen Contracts & Architecture Rule (Read Only)
- Read `contracts/brief.schema.ts` (`ShotEditingSpec`), `contracts/timeline.schema.ts` (`VoSpan.sourceStartMs`/`sourceEndMs`, `CompiledShot.editing`), `src/compiler/storyboard-builder.ts`, `src/compiler/timeline-compiler.ts`, `projects/tomhung-ep01-last-guest/brief.json` (29 shots, 22 spoken), `projects/tomhung-ep01-last-guest/speech-settings.json`, `src/audio/tts/tomhung-voice-profile.json`, `assets/audio.registry.json`, and `docs/CINEMATIC_EDITING_BIBLE.md`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `src/story/`, `projects/`, `scripts/qa/`, or `assets/visual.registry.json`.
- Keep `voice-tomhung` (`Xuân Vĩnh`), `narrator-vi-cinematic` (`Thiện Minh`), `voice-gatekeeper` (`Quang Sơn`), and `voice-villager` (`Thùy Dung`) locked; do NOT alter voice identities or disable sandbox.
- Always run local TTS/alignment with `HF_HUB_OFFLINE=1` using `.venv-audio\Scripts\python.exe` (reusing `.cache/audio-tts/` and `.cache/audio-align/`). Never use multiline `npx tsx -e` strings via PowerShell.

## Phase 7 Audio Deliverables — Smart Editing & Episode 01 V2 Radio Play
1. **Smart Editing Audio Utilities (`src/audio/editing/smart-edit.ts`):**
   - Inspect aligned `VoUtterance` word-level `captions` (`startMs`/`endMs`) to measure leading silence, trailing silence, and dead air > 1.5s without `editing.intentionalHoldReason` (NEVER infer silence from master WAV RMS!).
   - Validate configurable editing windows (`leadInMs` 100–400ms, `tailOutMs` 200–600ms normal / 400–1200ms emotional hold) and validate integer 30fps J-cut / L-cut offsets with zero cumulative drift.
2. **Smart Trim & J/L-Cut Mixing (`src/audio/mix/cinematic.ts`, `src/audio/subtitles/export.ts`):**
   - In `buildCinematicPlan` (`src/audio/mix/cinematic.ts`), honor optional `vo.sourceStartMs` and `vo.sourceEndMs` by converting `sourceStartMs` to exact 48 kHz sample `sourceStart` and computing clip length from `[sourceStartMs, sourceEndMs]` so cached VO WAV files stay immutable on disk while FFmpeg trims dead silence cleanly!
   - Handle overlapping J-cut/L-cut `voSpans` cleanly without clipping or dropping tails, and preserve `0 ms` duration mismatch + loop seam QC.
   - Update `src/audio/subtitles/export.ts` so exported SRT/VTT uses compiled global caption frames across J-cut/L-cut cuts cleanly without overlapping timestamps.
3. **Radio Play Builder & Episode 01 V2 Audio Synthesis (`scripts/audio/radio-play.ts`, `scripts/audio/ep01.ts`):**
   - Add `scripts/audio/radio-play.ts` reading V2 `brief.json` + `speech-settings.json`, running offline VieNeu-TTS V3 Turbo (`HF_HUB_OFFLINE=1`), compiling the smart-edited timeline, mixing all 6 stems (narration + dialogue + foley + ambience + score + cinematicSfx + ducking), verifying `verifyMasterQc`, and exporting strictly into gitignored `out/tomhung-ep01-last-guest/`:
     - `radio-play-v2.wav` + `radio-play-v2.m4a`
     - `radio-play-transcript.md` (with global `[mm:ss.d]` timestamps, speaker/narrator labels, flashback markers, and key SFX/BGM notes so a blind listener can evaluate the story without visuals)
   - Run `HF_HUB_OFFLINE=1 node scripts/audio/ep01.ts` AND `HF_HUB_OFFLINE=1 node scripts/audio/radio-play.ts` against `projects/tomhung-ep01-last-guest/brief.json`, verifying `-16.0 LUFS ± 1`, `<= -1.0 dBTP`, `0` clipped samples, and `0 ms` duration mismatch.
4. **Tests & Report (`tests/audio/ep01-audio.test.ts`, `tests/audio/smart-edit.test.ts`, `scripts/audio/PHASE7_AUDIO_REPORT.md`):**
   - Update `tests/audio/ep01-audio.test.ts` to match V2's 22 spoken shots (`s05` TomHưng pronunciation check + all 5 emotions: `surprised`, `normal`, `worried`, `determined`, `relieved`).
   - Add automated unit/integration tests in `tests/audio/smart-edit.test.ts` testing `sourceStartMs`/`sourceEndMs` trim in `buildCinematicPlan`, J/L-cut `voSpans`, zero cumulative drift, subtitle non-overlap across L-cuts, and `smart-edit.ts` dead-air detection.
   - Write `scripts/audio/PHASE7_AUDIO_REPORT.md` reporting V2 spoken utterance count, cache hit rate, trimmed silence savings (ms/s), mixed LUFS / dBTP, and commands verified.
   - Run `npm.cmd run typecheck` and `node --test tests/audio/*.test.ts`, keep `out/`, `.cache/`, and `public/audio/**/*.wav` outside Git, and commit cleanly on `worker/audio`.
