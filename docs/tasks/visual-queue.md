# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 10: Semantic Visual Primitives

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Strict Boundaries
- Read `contracts/brief.schema.ts`, `src/visual/cosmic/*`, and `projects/cosmic-ep02-black-hole/brief.json`, `projects/cosmic-ep03-saturn-rings/brief.json`, `projects/cosmic-ep04-venus-heat/brief.json`.
- **DO NOT** run an audit of the whole codebase. Stay laser-focused on the 4 new declarative visual primitives and the `ScaleDiagram`/`PortraitScale` generalization below.
- **DO NOT** edit `contracts/`, `src/compiler/`, `src/composition/`, `src/render/`, `src/audio/`, `projects/`, `docs/`, or `assets/audio.registry.json`.

## Tasks
1. **Implement 4 Reusable Declarative Primitives (`src/visual/cosmic/SemanticDiagrams.tsx` + wire into `CosmicExplainerStage.tsx` & `scene.ts`):**
   - `boundary-crossing`: supports `visualParams.boundaryMode` (`one-way-horizon`, `radiation-escape`, `radiation-trap`) with `boundaryLabel`, `inboundLabel`, `outboundLabel` in both landscape and `NativePortrait` (800×800 safe box).
   - `dual-clock`: two deterministic SVG clocks (`leftClockLabel`/`leftClockRate`/`leftClockNote`, `rightClockLabel`/`rightClockRate`/`rightClockNote`), angle purely a function of `progress * rate * 2 * Math.PI`, slower clock dimming subtly when `rate < 0.5`.
   - `tidal-deformation`: central body + radially deformed test object (`stretchFactor`) or seeded fragment breakup (`shatterIntoFragments`), plus unequal near/far radial force vector arrows (`nearForceLabel`, `farForceLabel`) and zero arbitrary multipliers.
   - `particle-field`: seeded deterministic orbiting grains (`starSample`, `particleCount`, `[bandInnerPct, bandOuterPct]`), carved narrow gap + shepherd moon + `gapLabel` when present, and outer plume moon (`plumeMoonLabel`) feeding a distinct outer stream + `plumeTargetLabel` when present.
2. **Generalize `ScaleDiagram` & `PortraitScale` (`src/visual/cosmic/CelestialDiagrams.tsx`):**
   - Render `×N` badge ONLY when `compareRatio.scaleFactor !== undefined && compareRatio.showMultiplierBadge !== false`.
   - Display `body.zoneNote` cleanly beneath each body when supplied; when `kind === 'black-hole'`, draw an illustrative dashed tidal-disruption zone ring (outside horizon for smaller black hole, inside horizon for larger black hole).
3. **Tests & Verification (`tests/visual/cosmic-phase10.test.ts`):**
   - Verify all 4 new templates render cleanly in both portrait (`1080×1920`) and landscape (`1920×1080`), are deterministic by frame/seed, respect `showMultiplierBadge: false`, and produce zero `NaN`/`undefined` coordinates.
   - Verify EP02, EP03, EP04 briefs render every shot via `CosmicExplainerStage` cleanly without regression to Pilot V2 or legacy packs.
   - Run `npm.cmd run typecheck` and `node --test tests/visual/*.test.ts` inside `D:\studio-visual` and commit cleanly on `worker/visual`.
