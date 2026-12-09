# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 7 Polish: Voice Balance Over SFX

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Scope & Strict Ownership
- Read `src/audio/mix/cinematic.ts`, `tests/audio/cinematic-audio.test.ts`, `tests/audio/smart-edit.test.ts`, and `projects/tomhung-ep01-last-guest/brief.json`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `src/story/`, `projects/`, or `assets/visual.registry.json`.

## Task — Raise Voice Prominence Above SFX (~+3 dB)
1. **Update `src/audio/mix/cinematic.ts` (`buildDuckedMasterGraph`):**
   - Attenuate `[bedGain]` envelope by `0.70` (`[bedGain]aeval=0.70*val(0),pan=stereo|c0=c0|c1=c0[envelope]`) and lower `[foleyGain]` multiplier from `0.86` to `0.58` (`[foleyGain]aeval=0.58*sqrt(val(0)),pan=stereo|c0=c0|c1=c0[contactEnvelope]`).
   - Preserve exact graph labels (`[effects][envelope]amultiply[ducked]`, `[2:a][contactEnvelope]amultiply[contacts]`, `[0:a][1:a][ducked][contacts]amix`) so `tests/audio/cinematic-audio.test.ts` remains 100% green!
2. **Tests & Verification (`tests/audio/smart-edit.test.ts`):**
   - Add a unit test in `tests/audio/smart-edit.test.ts` verifying `buildDuckedMasterGraph` emits `0.70*val(0)` for `[bedGain]` and `0.58*sqrt(val(0))` for `[foleyGain]`.
   - Run `$env:HF_HUB_OFFLINE='1'; node scripts/audio/ep01.ts` AND `node scripts/audio/radio-play.ts` (`22/22` cache hit!) to verify updated `radio-play-v2.m4a` stays within `-16.0 LUFS ± 1` and `<= -1.0 dBTP` with `0 ms` duration mismatch.
   - Run `npm.cmd run typecheck` and `node --test tests/audio/*.test.ts`.
   - Keep `out/`, `.cache/`, and `public/audio/**/*.wav` untracked; commit cleanly on `worker/audio`.
