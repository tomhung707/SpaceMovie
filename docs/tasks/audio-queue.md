# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 9: Terminology Pronunciation & Audio Verification

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Strict Boundaries
- Read `projects/cosmic-pilot-sun-vanish/brief.json`, `projects/cosmic-ep02-black-hole/brief.json`, `projects/cosmic-ep04-venus-heat/brief.json`, `src/audio/tts/voices.ts`, and `tests/audio/cosmic-audio.test.ts`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `projects/`, `docs/`, or `assets/visual.registry.json`.

## Tasks
1. **Verify & Extend Astronomical Pronunciation (`src/audio/tts/voices.ts`):**
   - Keep `narrator-vi-explainer` (`Thiện Minh` @ `1.0x`) and existing `voice-tomhung` / `narrator-vi-cinematic` untouched.
   - Check `COSMIC_PRONUNCIATION_MAP` & `phrase` regex in `src/audio/tts/voices.ts` so alphanumeric astronomy/chemistry abbreviations like `CO2` (`'xê ô hai'`, needed for Video 04) alongside `AU`, `NASA`, `NOAA`, `LIGO`, `ISS`, `km`, `km/s` expand and restore cleanly in `preparePronunciation` + `restorePronunciation`!
2. **Tests & Verification (`tests/audio/cosmic-audio.test.ts`):**
   - Add unit test verifying `CO2` + Black Hole terms (`chân trời sự kiện`, `lực thủy triều`) normalize/expand/restore cleanly without breaking aligned caption tokens.
   - Run `npm.cmd run typecheck` and `node --test tests/audio/*.test.ts`.
   - Keep `out/`, `.cache/`, and generated `public/audio/` WAVs untracked; commit cleanly on `worker/audio`.
