# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 6A: TomHưng Character Lock

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Frozen Contracts & Architecture Rule (Read Only)
- Read `docs/references/tomhung-concept.jpg`, `docs/CHARACTER_BIBLE_TOMHUNG.md`, `docs/HD2D_STYLE_BIBLE.md`, `contracts/brief.schema.ts`, and `contracts/registry.schema.ts`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/render/`, `src/story/`, `src/audio/`, or `assets/audio.registry.json`.
- Keep the Phase 5 HD-2D renderer intact (`cinematic-pixel-v1`, `THREE.NearestFilter`, ground-only mist, zero foot sliding). Do NOT build a new renderer or alter existing characters (`traveler`, `villager`, `gatekeeper`, `mysterious`) destructively.

## Phase 6A Visual Deliverables — `tomhung-v1`
1. **Locked Character Implementation (`src/visual/hd2d/sprites.ts`, `frame.ts`, `motion.ts`, `assets/visual.registry.json`):**
   - Implement `tomhung-v1` strictly matching `docs/references/tomhung-concept.jpg` and `docs/CHARACTER_BIBLE_TOMHUNG.md` at `64x96` nearest-neighbor pixel resolution:
     - Messy dark brown hair (`#3D2B22` / `#5A3E2E`), warm skin (`#DFB189`), charcoal trousers (`#3C3534`), oatmeal rolled-sleeve shirt (`#DAC8AD`), brown crossbody satchel + brown laced boots (`#6B452C`), deep teal cloak (`#254A54`) with gold fretwork hem trim + rear diamond motif, golden fringed scarf (`#D79D3B`), and antique brass T-motif compass charm (`#C99742`) at the hip.
     - Support `variant.hood`: `'down'` (messy hair clearly visible, hood folded behind shoulders) and `'up'` (hood drawn over head framing face & front hair tufts).
     - Support all 6 directional views cleanly: `'front'`, `'back'`, `'left'`, `'right'`, `'three-quarter-left'`, `'three-quarter-right'`.
     - Support all 6 required expressions: `'happy'`, `'sad'`, `'scared'`, `'surprised'`, `'suspicious'`, `'determined'` (plus `'neutral'`, `'worried'`, `'focused'`, `'blink'`).
     - Preserve full compatibility with HD-2D motion library (`idle`, `walk`, `run`, `turn`, `sit`, `reach`, `pick-up`, `carry`, `open-door`, `place-object`, `look-around`, `shock`) and prop interaction anchors (`lantern`, `compass`, `book`, `wooden-door`, `key`) with articulated pixel arms and zero foot-sliding.
2. **Signature `compass` Prop (`src/visual/hd2d/scenery.ts`, `sprites.ts`, `assets/visual.registry.json`):**
   - Add modular carryable prop `compass` (`carryable: true`, `bounds`, `interactionAnchors.grip` & `surface`, embossed brass **`T`** motif lid/face texture legible in `insert` & `close-up` shots).
   - Register `tomhung-v1` (`locked: true`, `lockVersion: "1.0.0"`, `conceptReference: "docs/references/tomhung-concept.jpg"`, `characterBibleRef: "docs/CHARACTER_BIBLE_TOMHUNG.md"`, `defaultVoiceId: "voice-tomhung"`), `compass`, and expressions (`sad`, `scared`, `suspicious`, `determined`) in `assets/visual.registry.json` with complete metadata (`version`, `source`, `license`, `preview`, `compatibleRigs`).
3. **Minimal Style Explorer Preview Support (`src/explorer/`):**
   - Allow selecting `tomhung-v1`, toggling `hood` (`down`/`up`), selecting all 6 directions, toggling the 6 required expressions, and previewing `compass` in Explorer without rewriting the Explorer UI.
4. **Tests, Visual Previews & Benchmark (`tests/visual/tomhung.test.ts`, `tests/visual/render-tomhung-preview.mjs`):**
   - Add automated tests verifying: registry metadata + lock fields, all 6 directions produce distinct valid `64x96` silhouettes, `hood: 'up'` vs `'down'` renders distinct silhouette, all 6 expressions render distinct facial pixels, deterministic seeded animation, zero planted-foot sliding, `compass` + `lantern` + `book` + `wooden-door` + `key` interaction alignment, and zero regression on Phase 5 characters/StylePacks.
   - Render deliverables into `out/tomhung-v1/` (gitignored — keep `out/` outside Git):
     - `out/tomhung-v1/tomhung-preview-sheet.png`: labeled sheet showing `front`, `three-quarter-right`, `right` (side), `back`, `hood-up`, `action (lantern)`, `compass insert`, and the 6 facial expressions (`happy`, `sad`, `scared`, `surprised`, `suspicious`, `determined`).
     - `out/tomhung-v1/tomhung-motion-test-18s.mp4`: 18-second (540 frames, 960x540, 30fps) HD-2D test clip showing TomHưng walking, turning, toggling hood, carrying lantern, inspecting brass T-compass, reading book, opening inn door, picking up key, and reacting with expressions.
     - `out/tomhung-v1/tomhung-motion-keyframes.png`: contact sheet of key motion beats from the 18s clip.
   - Record measured timings, FPS, determinism SHA-256, and foot-drift check in `tests/visual/PHASE6A_TOMHUNG_BENCHMARK.md`.
5. **Verification & Commit:**
   - Run `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run explorer:build`, render the preview sheet + 18s motion test clip, verify `git status` keeps `out/` untracked, and commit cleanly on `worker/visual`.
