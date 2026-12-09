# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 6C: Episode 01 Visual Polish & Audit

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Frozen Contracts & Architecture Rule (Read Only)
- Read `projects/tomhung-ep01-last-guest/film.json`, `projects/tomhung-ep01-last-guest/storyboard.json`, `projects/tomhung-ep01-last-guest/clue-payoff-map.json`, `docs/CHARACTER_BIBLE_TOMHUNG.md`, and `docs/HD2D_STYLE_BIBLE.md`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/render/`, `src/story/`, `src/audio/`, `projects/`, or `assets/audio.registry.json`.
- **Do NOT alter `tomhung-v1` locked visual design** (`64x96`, colors, cloak trim, satchel, scarf, boots, hair, T-compass) or rebuild the Phase 5 HD-2D renderer. Only fix real visual defects or improve clue legibility & acting life within `src/visual/`!

## Phase 6C Visual Deliverables — `ep01-last-guest`
1. **Audit All 4 Chapters of Episode 01 (`projects/tomhung-ep01-last-guest/film.json`):**
   - Verify framing (`wide`, `medium`, `close-up`, `insert`, `ots`, `pull`), lighting continuity, hood transitions (`s08` up -> `s09` down, `s22` down -> `s23` up, `s35` up -> `s36` down), `mysterious` -> `villager` (Anh Thư) continuity at `s34`/`s35`, dark village windows under `night`/`storm`, foot contact, hand contact, and small-screen (`960x540` mobile/laptop) brightness & contrast across all 4 chapters.
2. **Clue Readability & Subtle Acting Life (`src/visual/hd2d/`, props/textures ONLY if genuinely needed):**
   - Verify visual legibility in small-screen `960x540` stills of key Episode 01 story clues:
     - `s02`: `compass` insert with embossed brass **`T`** motif readable above hand/porch.
     - `s13`–`s15`: `book` open ledger + `compass` beside it on inn table (enhance ink/wax `T` mark detail on open `book` tile ONLY if illegible on `s14`–`s15`).
     - `s18`: `mysterious` placing/holding item on `barrel` in rain.
     - `s32`–`s33`: `chest` open + `key` + `compass` two-part lock solve (`tomhung-v1` reaching/holding compass & key clearly).
     - `s42`: `book` + `compass` insert pointing North for Episode 02 (`Tháp Chuông Sương`).
   - Add subtle, deterministic acting life (natural idle head nod/weight shift/lantern arm breathing during spoken `idle`/`talk` shots, clear mouth/expression readability during dialogue) so characters never stand frozen like statues across 6–11s shots, while maintaining `0` foot sliding and existing Phase 5/6A baseline pixel determinism!
3. **Chapter Preview Stills, Regression Tests & Report (`tests/visual/ep01-visual.test.ts`, `tests/visual/render-ep01-audit.mjs`):**
   - Add automated tests in `tests/visual/ep01-visual.test.ts` testing Episode 01 chapter representative shots (hook `s02`/`s03`, ledger+compass insert `s14`/`s15`, `mysterious`->`villager` `s34`/`s35`, chest puzzle `s32`, ep02 bridge `s42`): deterministic seek, zero foot-slide drift, zero WebGL warnings/errors beyond known Three.js clock notice, and clean hand-to-prop anchor distance.
   - Render representative low-res `960x540` keyframe stills for all 4 chapters (e.g., `ch1-s02.png`, `ch1-s03.png`, `ch1-s09.png`, `ch2-s14.png`, `ch2-s15.png`, `ch2-s18.png`, `ch2-s21.png`, `ch3-s28.png`, `ch3-s32.png`, `ch3-s35.png`, `ch4-s38.png`, `ch4-s42.png`) + combined `ep01-audit-sheet.png` into gitignored `out/tomhung-ep01-last-guest/visual-check/`.
   - Write `tests/visual/PHASE6C_EP01_VISUAL_REPORT.md` documenting clue visibility, lighting brightness on 960x540, foot/hand contact checks, and any targeted prop/acting fixes made.
   - Run `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build`, ensure `git status` keeps `out/` & `.cache/` untracked, and commit cleanly on `worker/visual`.
