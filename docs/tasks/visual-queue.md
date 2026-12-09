# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 8: `cosmic-explainer-v1` Visual Engine & Style Explorer

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Strict Boundaries & Reference Context
- Read `docs/SPACE_EXPLAINER_BIBLE.md`, `skills/space-explainer-style/SKILL.md`, `docs/references/cosmic-explainer/cosmic-explainer-v1.stylepack.json`, `contracts/brief.schema.ts` (`CosmicSceneSpecSchema`), `contracts/style.schema.ts` (`renderer: 'svg-cosmic'`), `contracts/registry.schema.ts`, `src/visual/VisualStage.tsx`, and `src/explorer/StyleExplorerApp.tsx`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/render/`, `src/reference/`, `src/audio/`, `docs/`, `skills/`, or `assets/audio.registry.json`.
- **100% Originality Rule:** ZERO copying of external mascots (no circular single-eye yellow mascot), zero copying of Lemo-Opuscar assets/scripts/CC BY-NC docs. Use the original deep-space palette (`#0E1438` sky, `#070B1E` ink, `#182254` ground, `#F5A623` solar amber, `#4CC9F0` orbital cyan, `#8FA3CC` muted) and an original geometric diamond/hex telemetry probe (`guide-probe-v1`) if `showGuideProbe` is true.
- **ZERO Regression:** Keep `stickman-original-v1`, `flat-cartoon-v1`, `paper-cutout-v1`, and `cinematic-pixel-v1` (plus TomHưng EP01) 100% intact.

## Tasks
1. **Create Original `cosmic-explainer-v1` StylePack (`src/visual/styles/cosmic-explainer-v1/style.ts`):**
   - Match `docs/references/cosmic-explainer/cosmic-explainer-v1.stylepack.json` (`id: 'cosmic-explainer-v1'`, `dimension: '2d'`, `renderer: 'svg-cosmic'`, `license: 'ORIGINAL-INTERNAL'`, `compatibleRigs: ['cosmic-vector-v1', 'stickman-v1']`).
   - Register in `src/visual/styles/index.ts` (included in `listStylePacks()` and `listStylePacks('2d')` and `listStylePacks('all')`).
2. **Build `src/visual/cosmic/CosmicExplainerStage.tsx` (with modular helpers under `src/visual/cosmic/`):**
   - Pure deterministic function of `(shot.seed, localFrame, shot.localDurationFrames, fps, width, height)` — ZERO `Math.random()`, ZERO wall-clock timers.
   - Support BOTH `1080x1920` (9:16 Shorts) and `1920x1080` (16:9 Landscape) cleanly:
     - Layered seeded starfield + subtle twinkling 4-point diamond stars + subtle concentric atmosphere glow.
     - Implement all 8 declarative `shot.cosmicScene?.template` layouts:
       1. `starfield-hook` — Dramatic glowing star/planet state flip + pulsing warning halo + hero headline + metric badge.
       2. `scale-compare` — Dual proportion spheres/ratio bars + `compareRatio` factor badge + ticked comparison ruler.
       3. `orbit-diagram` — Sun/planet orbital rings, moving bodies along elliptical/circular phase arcs, tangent velocity escape arrow / vector callout.
       4. `light-travel` — Emitter star -> planet distance beam with traveling dotted photon pulses + interpolated elapsed timer (`metricValue` / `metricUnit`).
       5. `gravity-well` — Warped concentric spacetime grid mesh + gravity dip / wave release ring.
       6. `cutaway-layers` — Planet crust/mantle/subsurface thermal pockets cutaway with clean radial callout leader lines.
       7. `timeline-sweep` — Horizontal progressive milestone bar animating cleanly across stages/bodies with highlighted active marker.
       8. `fact-callout` — Bold oversized numeric readout centerpiece + crisp sublabel badge + optional original `guide-probe-v1` telemetry sweep.
     - Also provide a clean fallback rendering when `shot.cosmicScene` is omitted (mapping `shot.background`, `shot.motion`, `shot.camera`) so benchmark/legacy shots render cleanly in `cosmic-explainer-v1`.
     - Keep all headlines/metrics inside `9:16` (`y <= 1420`) and `16:9` subtitle-safe bounds.
3. **Wire `VisualStage.tsx` & Motion Contacts:**
   - In `src/visual/VisualStage.tsx`: if `stylePack.renderer === 'svg-cosmic'`, delegate cleanly to `<CosmicExplainerStage shot={shot} localFrame={localFrame} fps={fps} width={width ?? 1080} height={height ?? 1920} stylePack={stylePack} />`.
   - In `src/visual/motions/contacts.ts`: preserve existing behavior AND handle cosmic motions (`orbit`, `scale-reveal`, `pulse-callout`, `trajectory`) safely (returning deterministic contact events like `cosmic-pop` or `cosmic-scale-ping` or empty when desired without throwing on `spriteContacts`).
4. **Register Assets in `assets/visual.registry.json`:**
   - Add `styles`: `cosmic-explainer-v1` (`renderer: 'svg-cosmic'`, `dimension: '2d'`, `license: 'ORIGINAL-INTERNAL'`).
   - Add `rigs`: `cosmic-vector-v1` (`rigType: 'flat-vector-diagram'`, `license: 'ORIGINAL-INTERNAL'`).
   - Add `characters`: `cosmic-probe` (`rigId: 'cosmic-vector-v1'`, `license: 'ORIGINAL-INTERNAL'`).
   - Add `backgrounds`: `deep-space`, `solar-orbit`, `planetary-scale`, `gravity-grid` (`supportedDimensions: ['2d']`, `compatibleRigs: ['cosmic-vector-v1', 'stickman-v1']`).
   - Add `motions`: `orbit`, `scale-reveal`, `pulse-callout`, `trajectory` (`compatibleRigs: ['cosmic-vector-v1', 'stickman-v1']`, `emitsContacts` matching registered SFX or empty).
   - Add/extend expressions compatibility cleanly if needed (`neutral`, `focused`, `surprised` already exist — add `'cosmic-vector-v1'` to their `compatibleRigs`!).
5. **Integrate into Style Explorer (`src/explorer/`):**
   - Add curated sample shots for `cosmic-explainer-v1` (e.g., `starfield-hook`, `scale-compare`, `light-travel`, `orbit-diagram`, `timeline-sweep`) that load automatically when switching to `cosmic-explainer-v1` in `StyleExplorerApp.tsx`.
   - Support switching aspect ratio (`9:16` ↔ `16:9`), switching cosmic diagram templates/motions, previewing palette/captions, and exporting `StylePack` JSON using the shared `Film` + `VisualStage` runtime.
6. **Tests & Verification (`tests/visual/cosmic-explainer.test.ts`):**
   - Test `VisualRegistrySchema` & `StylePackSchema` parse cleanly.
   - Test `<CosmicExplainerStage>` renders cleanly in SSR/React (`renderToStaticMarkup`) for all 8 templates in BOTH `1080x1920` and `1920x1080` and produces deterministic SVG markup across non-sequential frame seeks.
   - Test `listStylePacks` includes `cosmic-explainer-v1` while legacy styles + EP01 remain green.
   - Run `npm.cmd run typecheck`, `node --test tests/visual/*.test.ts`, and `npm.cmd run explorer:build`.
   - Keep `.cache/`, `out/`, and rendered media untracked; commit cleanly on `worker/visual`.
