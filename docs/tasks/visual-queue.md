# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 7 Polish: Scenery Backdrop & Embedded Window Wall

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Scope & Strict Ownership
- Read `src/visual/hd2d/frame.ts`, `src/visual/hd2d/scenery.ts`, `src/visual/hd2d/blocks.ts`, `projects/tomhung-ep01-last-guest/film.json` (`29` V2 shots), and `tests/visual/ep01-visual.test.ts`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/render/`, `src/story/`, `src/audio/`, `projects/`, or `assets/audio.registry.json`.
- **ZERO legacy regression:** Keep Phase 5 / Phase 6A / V1 (`shot.editing` undefined) frames 100% identical! Only apply the V2 scenery fixes when `shot.editing` is defined (or for `window` framing in V2 `inn` shots).

## Task — Fix V2 Porch Horizon Void (`s04`) & Embedded Inn Window (`s14`)
1. **Extend `porchDoor` backdrop in `src/visual/hd2d/frame.ts` (for `shot.editing`):**
   - In `s04` (`ots` at the porch doorway), the camera angles right and exposes an empty flat void past `x > +2.8`. Extend the rain-darkened inn timber facade + stone foundation farther right (`x: +3.85..+6.8`), add a dark angled side fence/hedge or dark fir silhouettes (`z: -1.8..+0.4`) so `s04` shows cohesive dark village architecture and rain foliage instead of empty sky/ground void.
2. **Frame placed `window` inside a real interior timber wall (`kind === 'inn'` when a `window` prop exists, e.g., `s14`):**
   - When `kind === 'inn'` and `props.find(({ asset }) => asset.kind === 'window')` matches (e.g., `s14`), build surrounding dark interior inn wall panels to the left, right, below (wainscot), and above the window frame relative to the `window` prop position — leaving the window pane opening clear so `mysterious` outside in rain remains clearly visible through the glass!
   - Never leave dark window glass floating over wooden floorboards.
3. **Update Visual Checks & Render Scenery Verification Sheet (`tests/visual/`):**
   - Update `tests/visual/ep01-visual.test.ts` only if any assertion depended on removed floating props in `s05`/`s07`/`s10`/`s15`/`s24`, keeping all 29-shot dark window / contact / foot-plant checks green.
   - Add assertion in `tests/visual/cinematic-editing.test.ts` confirming `s04` porch extension blocks and `s14` window wall surround geometry are generated without shifting character/window anchors.
   - Render `out/tomhung-ep01-last-guest/ab-phase7/visual-v2-scenery-check.png` showing `s04, s05, s07, s09, s10, s14, s15, s24, s27` (`3x3` at `960x540` cells) via Playwright/Chrome ANGLE WebGL.
   - Run `npm.cmd run typecheck`, `node --test tests/visual/*.test.ts`, and `npm.cmd run explorer:build`.
   - Keep `out/` and `.cache/` untracked; commit cleanly on `worker/visual`.
