# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 7: Cinematic Visual Storytelling

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Frozen Contracts & Architecture Rule (Read Only)
- Read `contracts/brief.schema.ts` (`ShotEditingSpec`, `VisualGrade`, `CameraMotif`), `contracts/timeline.schema.ts` (`CompiledShot.editing`), `projects/tomhung-ep01-last-guest/film.json` (29 shots V2), `projects/tomhung-ep01-last-guest/storyboard.json`, `docs/CHARACTER_BIBLE_TOMHUNG.md`, `docs/HD2D_STYLE_BIBLE.md`, and `docs/CINEMATIC_EDITING_BIBLE.md`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/render/`, `src/story/`, `src/audio/`, `projects/`, `scripts/qa/`, or `assets/audio.registry.json`.
- Keep HD-2D style (`cinematic-pixel-v1`), `tomhung-v1` character lock (`64x96`), palettes, anchors, and existing Phase 5/6A pixel determinism intact when `shot.editing` is absent! Do NOT rewrite the HD-2D renderer. Never use multiline `npx tsx -e` strings via PowerShell.

## Phase 7 Visual Deliverables — Cinematic Camera, Flashback Grading & Episode 01 V2
1. **Camera Motifs & Motivated Motion (`src/visual/hd2d/presets.ts`, `src/visual/hd2d/frame.ts`, `src/visual/hd2d/scene-types.ts`):**
   - Honor `shot.editing?.cameraMotif` deterministically inside `cameraAt` / `sampleStageFrame`:
     - `reverse-shot`: distinct reverse angle offset (`-x` mirror framing targeting the responding character with clear speaker/listener separation).
     - `reaction`: tighter medium-closeup framing on the reacting listener with subtle slow push focus.
     - `ots`: over-the-shoulder foreground framing toward the addressee.
     - `clue-insert`: crisp dedicated prop insert framing on `compass`, `book`, or `chest`.
     - `reveal-closeup`: intimate motivated slow push-in toward the revealed face/expression.
     - `match-cut` & `flashback`: coherent eye-line and motivated camera motion without gratuitous constant zoom/shake.
   - Support simultaneous acting while speaking: ensure talking characters performing actions (`talk`, `reach`, `pick-up`, `place-object`, `walk`, `carry`, `turn`) retain clear `idleSpeaker` mouth/nod life + prop anchors with **0 foot sliding** (`< 1e-9`).
2. **Flashback & Tension Visual Grading (`src/visual/hd2d/Atmosphere.tsx`, `src/visual/hd2d/frame.ts`):**
   - Pass `visualGrade` on `StageFrame` (optional `shot.editing?.visualGrade`) into `Atmosphere.tsx`:
     - `flashback-sepia`: warm nostalgic desaturated sepia/amber overlay filter + dreamy soft edge vignette (rendered purely via existing Canvas/CSS layers).
     - `flashback-cool`: cool silver-blue memory tint + gentle vignette for somber past sequences (`s22`).
     - `tension-vignette`: deeper moody contrast vignette for confrontation beats (`s14`, `s17`).
   - Preserve bit-for-bit identical Phase 5/6A/legacy frames when `shot.editing` is undefined.
3. **Update Visual Tests & Render V2 Opening + Flashback Sheet (`tests/visual/ep01-visual.test.ts`, `tests/visual/cinematic-editing.test.ts`):**
   - Update `tests/visual/ep01-visual.test.ts` to match Episode 01 V2's **29 shots** (`filmShots.length === 29`), V2 hood transitions (`s04` up, `s05` down, `s14` down, `s15` up, `s19` up, `s24` down), dark village windows on night/storm (`s02, s03, s04, s15`), representative V2 clue shots (`s02, s03, s07, s10, s13, s19, s20, s21, s22, s28`), `mysterious` -> `villager` reveal continuity at `s20` -> `s21`, and zero foot sliding across all 29 shots.
   - Add `tests/visual/cinematic-editing.test.ts` verifying:
     - `reverse-shot` vs `ots` vs `reaction` vs `clue-insert` produce measurably distinct camera positions/projections.
     - `flashback-sepia` and `flashback-cool` pass cleanly onto `StageFrame` and `Atmosphere`.
     - Anti-repetition invariant across all 29 shots of Episode 01 V2 (`film.json`): no 3+ consecutive shots share identical `(camera, background, motion)`!
   - Render representative low-res `960x540` V2 opening + flashback keyframes (`s01, s02, s03, s04, s05, s06, s07, s10, s19, s21, s22, s28`) and montage sheet into gitignored `out/tomhung-ep01-last-guest/ab-phase7/visual-v2-opening-sheet.png` + write `tests/visual/PHASE7_VISUAL_REPORT.md`.
   - Run `npm.cmd run typecheck`, `node --test tests/visual/*.test.ts`, and `npm.cmd run explorer:build`; keep `out/` and `.cache/` outside Git; commit cleanly on `worker/visual`.
