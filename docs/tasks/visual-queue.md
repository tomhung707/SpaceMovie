# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 10C: TomHưng Cosmic Host, Compositions & Explorer

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Strict Boundaries
- Inspect `docs/references/tomhung-cosmic/tomhung-logo-original.webp`, `docs/references/tomhung-cosmic/tomhung-cosmic-design-sheet.jpg`, `contracts/motion.schema.ts`, `contracts/visual.types.ts`, and `src/visual/motion-engine/*`.
- **DO NOT** edit `contracts/`, `src/compiler/`, `src/composition/`, `src/audio/`, `src/render/`, `src/qa/`, `projects/`, `docs/`, `skills/`, or `assets/audio.registry.json`.
- Keep HD-2D `tomhung-v1`, `guide-probe-v1`, and all legacy StylePacks intact.

## Tasks
1. **TomHưng Cosmic Procedural SVG Rig (`src/visual/motion-engine/tomhung-rig.ts` + `src/visual/motion-engine/tomhung-cosmic.tsx`):**
   - Implement `tomhung-cosmic-v1` (status `'candidate'`, NEVER `'LOCKED'`) faithful to both reference images:
     - Asymmetric rounded white body (`#FFFFFF`), consistent crisp ink stroke (`#101219`), minimalist black `T` emblem on front/three-quarter views (ZERO eyes/mouth/hair; NEVER morph `T` into a face), clean white back on `back` view, contoured side profile on `side`.
     - Golden two-peak pointed crown (`#FFD42A` shaded gradient + concave center dip) atop head with independent damped-spring secondary-motion pivot.
     - Small dark-lined flexible arms with white mitten hands + small white feet + cyan (`#45D7EF`) floating shadow + expression FX (`?`, golden/cyan sparks, shock lines, orbital holo).
     - Analytical 2-bone arm IK solver + FK/IK blending + anticipation/follow-through/arcs + 5 views (`front`, `three-quarter-left`, `three-quarter-right`, `side`, `back`).
     - Export `TOMHUNG_RIG_SPEC`, `TOMHUNG_MOTION_LIBRARY_MANIFEST`, `evaluateTomHungPose()`, and all **15 Tier 1 motions** (`idle-float`, `idle-breathe`, `talk-gesture`, `present`, `look-at`, `point-left`, `point-right`, `point-up`, `curious`, `think`, `surprise`, `hold-object`, `release-object`, `fly`, `enter`, `exit`, `brand-signature` with 3 variants `fly-wave`, `crown-bounce`, `portal-reveal` lasting 0.5–1.5s).
     - Support held props (`prop-pointer`, `prop-magnifying-glass`, `prop-ruler`, `prop-telescope`, `prop-notebook`, `marble`, `earth`) + render `human-silhouette` scale reference (`~1.70m`) cleanly.
   - Emit DOM QA attributes on TomHưng root SVG `<g>`: `data-tomhung-rig="tomhung-cosmic-v1"`, `data-tomhung-facing`, `data-tomhung-motion`, `data-tomhung-t-emblem="visible|hidden"`, `data-tomhung-crown-valid="1"`, `data-tomhung-hand-left`, `data-tomhung-hand-right`, `data-tomhung-gesture-error-px`, `data-tomhung-ik-reachable="1|0"`, and `data-hero-object="1"` when `spec.isHero`.
   - Export SVG specimen components for model sheet, pose sheet (5 views), expression sheet, and 3 brand-signature strips so Lead QA can render & inspect them.
2. **Typography QA Instrumentation Fix (`src/visual/motion-engine/typography.tsx`):**
   - Emit `data-motion-full-text` as combined `${cue.text}${cue.subtext ? ' ' + cue.subtext : ''}`, plus `data-motion-main-text={cue.text}`, `data-motion-subtext={cue.subtext ?? ''}`, and `data-motion-effective-opacity` (numeric product `fade * revealOpacity`, `0..1`).
3. **Composition Presets & Color Moods (`src/visual/motion-engine/compositions.ts` + wire into `artwork.tsx`, `scene-graph.ts`, `CosmicMotionStage.tsx`):**
   - Implement all 8 `CompositionFamily` layout presets cleanly for BOTH `9:16` and `16:9` plus all 6 `ColorMood` themes (`light`, `darkness`, `temperature`, `danger`, `mystery`, `discovery`).
   - Support optional `debugOverlay` prop (`safeZones`, `rig`, `focalTarget`, `collision`) strictly for Style Explorer inspection (never rendered when omitted).
   - Register `tomhung-cosmic-v1` (`status: 'candidate'`, `license: 'ORIGINAL-INTERNAL'`), `human-silhouette`, and TomHưng props in `assets/visual.registry.json`.
4. **Upgrade Style Explorer (`src/explorer/StyleExplorerApp.tsx`, `cosmicSamples.ts`, `explorer.css`):**
   - Add TomHưng pose gallery, motion preview & selection (all Tier 1 + 3 brand signatures), emotion, facing, motion blending frames, gesture target X/Y or object, held-object attachment, camera presets, 8 composition presets, 9:16 & 16:9 switcher, timeline scrubbing, debug overlay toggles, and Export JSON config button.
5. **Tests & Verification (`tests/visual/tomhung-cosmic.test.ts`):**
   - Cover rig invariants (`T` front/back visibility, zero eyes/mouth, crown bounds), IK reachability/clamping, seeded property tests, camera/worldToScreen inverse round-trip, typography DOM attributes, composition presets 9:16 + 16:9, zero regression on existing visual tests.
   - Run `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build` in `D:\studio-visual`, then commit cleanly on `worker/visual`.
