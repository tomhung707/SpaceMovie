# Task Queue — Codex Visual (`worker/visual`, `D:\studio-visual`) — Phase 10D: Visual Explanation Toolkit

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `assets/visual.registry.json`, `tests/visual/`

## Strict Boundaries
- Read `contracts/motion.schema.ts`, `docs/PHASE10D_VISUAL_AUDIT.md`, `src/visual/motion-engine/primitives.tsx`, `src/visual/motion-engine/artwork.tsx`, `src/visual/motion-engine/compositions.ts`, `src/visual/motion-engine/tomhung-cosmic.tsx`, and `src/visual/motion-engine/tomhung-rig.ts`.
- **DO NOT** edit `contracts/`, `src/compiler/`, `src/composition/`, `src/audio/`, `src/render/`, `src/qa/`, `projects/`, `docs/`, `skills/`, or `assets/audio.registry.json`.
- **DO NOT redesign `tomhung-cosmic-v1`**: preserve `#FFFFFF` asymmetric body, black `T` emblem (front/3-4 only, ZERO eyes/mouth/hair), `#FFD42A` two-peak crown, small limbs, and `candidate` status. Preserve HD-2D `tomhung-v1` and `guide-probe-v1`.

## Tasks
1. **Visual Explanation Toolkit (`src/visual/motion-engine/explanation-primitives.tsx` + wire into `primitives.tsx` / `artwork.tsx`):**
   Implement the 8 newly locked `MotionObjectKind` primitives purely as deterministic SVG functions of frame/seconds/seed, controlled entirely via `MotionObjectSpec` + `metadata`:
   - `ocean-cutaway`: Layered oceanic cross-section (`metadata.freezeProgress` `0..1`, crystalline surface ice cap, insulating boundary glow, deep liquid-water currents, and heat-retention directional arrows). Emit `data-visual-evidence="ocean-cutaway"` and `data-cutaway-layers="ice,liquid"`.
   - `hydrothermal-vent`: Seafloor basalt chimney, warm mineral plume (`metadata.plumeIntensity`), twilight-deep ocean gradient, and stylized glowing chemosynthesis microbes (`metadata.showOrganisms !== false`). Emit `data-visual-evidence="hydrothermal-vent"` and `data-vent-organisms="1"`.
   - `tangent-arrow`: Crisp high-contrast tangential velocity vector (`metadata.angleDeg`, `metadata.lengthPx`, `metadata.velocityLabel`) with glowing arrowhead & dashed inertial continuation. Emit `data-visual-evidence="tangent-arrow"`.
   - `gravity-wave-ring`: Expanding ripples & relativistic speed marker (`metadata.speedLabel`) synchronized with `emitProgress` (`0..1`). Emit `data-visual-evidence="gravity-wave-ring"`.
   - `distance-track`: Explicit cosmic distance ruler / pullback gauge (`metadata.distanceLabel`, `metadata.startLabel`, `metadata.endLabel`, `emitProgress` `0..1`). Emit `data-visual-evidence="distance-track"` and `data-ruler-visible="1"`.
   - `observer-viewpoint`: Translucent observer line-of-sight FOV cone (`metadata.fovDeg`, `metadata.angleDeg`, `metadata.viewLabel`) showing what an Earth observer sees on screen. Emit `data-visual-evidence="observer-viewpoint"`.
   - `surface-marker`: High-contrast radial surface beacon / flag (`metadata.markerColor`, `metadata.markerLabel`, `metadata.angleOffsetDeg`) anchored cleanly on rotating/non-rotating celestial bodies (`parentId` or standalone). Emit `data-visual-evidence="surface-marker"` and `data-surface-marker-angle={String(...)}`.
   - `split-panel`: Clean dual-pane vertical or side-by-side schematic divider (`metadata.leftTitle`, `metadata.rightTitle`, `metadata.orientation`) for direct hypothesis comparison. Emit `data-visual-evidence="split-panel"`.
   - Also emit `data-visual-evidence={kind}` on existing scientific objects (`earth`, `sun`, `moon`, `marble`, `photon-stream`, `gravity-grid`, `orbit-ring`, `scale-ruler`, `human-silhouette`) and `data-ruler-visible="1"` on `scale-ruler`.
   - Add optional limb beacon rendering directly inside `Moon` (`Rock`) when `spec.metadata?.surfaceMarkerColor` is set, emitting `data-surface-marker-angle`.

2. **Human Reference Label & Rig Interaction Polish (`tomhung-cosmic.tsx`, `tomhung-rig.ts`):**
   - Fix `HumanSilhouette` height label sizing & placement (use compact pill badge at top-left or crisp `fontSize="16"` centered well within bounds using `metadata.humanLabelCompact ?? metadata.silhouetteLabel ?? 'Người 1,70 m'`) so it never overlaps `scale-note` cues on `720x1280` or `540x960`.
   - Ensure `scale-ruler`, `distance-track`, `tangent-arrow`, and cutaways render clean legible labels (`>= 18px` inside art viewBox so screen size stays legible on mobile).

3. **New Composition Presets & Asset Registry (`compositions.ts`, `assets/visual.registry.json`, `src/explorer/`):**
   - Tune and refine the 4 new `CompositionFamily` presets seeded on `main` in `compositions.ts` (`split-screen-comparison`, `top-down-diagram`, `macro-insert`, `pov-observer` in both `9:16` and `16:9`) as needed while keeping all `CompositionFamilySchema.options` presets distinct.
   - Register all 8 new object kinds in `assets/visual.registry.json` (`license: "ORIGINAL-INTERNAL"`, version `"1.0.0"`, `compatibleRigs: ["cosmic-motion-v1"]`).
   - Add an **Explanation Toolkit** preview gallery / preset mode in Style Explorer (`src/explorer/`) so reviewers can inspect all 8 new primitives live alongside TomHưng.

4. **Tests & Verification (`tests/visual/explanation-primitives.test.ts`):**
   - Test rendering & DOM attributes for all 8 new primitives, Moon surface marker angle reactivity, compact `HumanSilhouette` bounds, all 12 `CompositionFamily` presets in `9:16` + `16:9`, and visual registry entries.
   - Run `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build` in `D:\studio-visual`.
   - Commit cleanly on `worker/visual` (do not commit caches, `out/`, or `node_modules`).
