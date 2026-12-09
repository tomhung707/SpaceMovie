# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 8B: Natural Explainer Voice, Astronomical Pronunciation & Audio Balance

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Strict Boundaries & Reference Context
- Read `projects/cosmic-pilot-sun-vanish/brief.json`, `projects/cosmic-pilot-sun-vanish/script.md`, `src/audio/tts/voices.ts`, `src/audio/tts/vieneu.ts`, `src/audio/mix/cinematic.ts`, and `assets/audio.registry.json`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `src/reference/`, `projects/`, `docs/`, or `assets/visual.registry.json`.
- **Keep Existing Locked Profiles Intact:** Do NOT alter `voice-tomhung`, `narrator-vi-cinematic`, or any Phase 6B/7 WAV files or tests.

## Tasks — Phase 8B Audio Polish

1. **Tune `narrator-vi-explainer` Delivery (`assets/audio.registry.json`):**
   - Keep bundled `Thiện Minh` VieNeu-TTS V3 Turbo preset (do not switch to synthetic/paid cloud API).
   - Adjust delivery slightly from `speed: 1.04` to **`speed: 1.0`** (or `1.01`) with balanced natural Shorts pauses (`commaMs: 120`, `clauseMs: 175`, `sentenceMs: 250`, `ellipsisMs: 320`) so words enunciate clearly without sounding rushed to hit a target duration, while trimming excessive trailing silence.

2. **Strengthen Astronomical & Numeric Pronunciation (`src/audio/tts/voices.ts`):**
   - Expand `COSMIC_PRONUNCIATION_MAP` to support clean Vietnamese TTS readings for astronomy units/terms whenever written symbolically in briefs (while preserving exact written caption tokens during forced-alignment restoration!):
     - `AU`: `'đơn vị thiên văn'`
     - `NASA`: `'Na-sa'`
     - `NOAA`: `'Nô-a'`
     - `LIGO`: `'Lai-gô'`
     - `ISS`: `'Trạm Vũ trụ Quốc tế'`
     - `km`: `'ki lô mét'` (note: check `phrase` regex in `voices.ts` allows `/` or add unit support cleanly without breaking `speechOptionsSchema`!)
   - Check `phrase` regex in `src/audio/tts/voices.ts` (`/^[\p{L}\p{M}]+(?:[ '-][\p{L}\p{M}]+)*$/u`): if supporting `km/s`, test `preparePronunciation` & `restorePronunciation` thoroughly! If `km/s` causes regex/punctuation boundary issues with `restorePronunciation`, keep regex strict cleanly or handle symbolic terms safely and document clearly.

3. **Keep Subtle, Purposeful Audio Balance (`src/audio/mix/cinematic.ts` / `tests/audio/cosmic-audio.test.ts`):**
   - Verify our existing `buildDuckedMasterGraph` + `cosmic-curiosity-bed.wav` + `deep-space-bed.wav` + cosmic SFX mix cleanly keeps narration front-and-center (`voProminence` clean, BGM/SFX supportive, loop seams 0 jump, peak `<= -1.0 dBFS`). Do not make unnecessary aggressive changes to `cinematic.ts` that break EP01 tests.
   - Verify semantic SFX selection in `assets/audio.registry.json` has crisp metadata and tags covering transition (`cosmic-whoosh`), reveal (`cosmic-pop`, `cosmic-scale-ping`), orbit/light (`cosmic-orbit-chime`), and dramatic shift (`cosmic-impact-soft`).

4. **Tests & Verification (`tests/audio/cosmic-audio.test.ts`):**
   - Add tests verifying `narrator-vi-explainer` natural speed bounds (`0.95 <= speed <= 1.02`), expanded `COSMIC_PRONUNCIATION_MAP` (`NASA`, `NOAA`, `LIGO`, `AU`, `ISS`, `km`), and clean round-trip `preparePronunciation` + `restorePronunciation` on astronomical sentences.
   - Run `npm.cmd run typecheck` and `node --test tests/audio/*.test.ts`.
   - Keep `out/`, `.cache/`, and generated `public/audio/` WAVs untracked; commit cleanly on `worker/audio`.
