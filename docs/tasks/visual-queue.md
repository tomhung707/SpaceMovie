# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 4 Gate A + B

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Frozen Contracts (Read Only)
- `contracts/style.schema.ts` (`StylePackSchema`, `Hd2dStyleConfigSchema`)
- `contracts/registry.schema.ts` (`VisualRegistrySchema`, `SpriteSpecSchema`)
- `contracts/visual.types.ts` (`VisualStageProps`, `Hd2dStageProps`, `MotionContactExtractor`)
- `contracts/brief.schema.ts` & `contracts/timeline.schema.ts` (`CameraPreset`, `LightingPreset`, `VfxPreset`, `CompiledShot`)

## Deliverables (Phase 4 Gate A)
1. **Preserve Legacy 2D/2.5D Styles & Tests:**
   - Do NOT remove or regress `stickman-original-v1`, `flat-cartoon-v1`, `paper-cutout-v1`, or existing `tests/visual/*.test.ts`.
2. **`cinematic-pixel-v1` StylePack (`src/visual/styles/cinematic-pixel-v1/`):**
   - Original `dimension: 'hd-2d'`, `renderer: 'hd2d-three'` `StylePack` + `STYLE.md`, registered in `assets/visual.registry.json` (`id`, `version`, `source: 'original-phase4'`, `license: 'ORIGINAL-INTERNAL'`, `preview`, `compatibleRigs: ['hd2d-sprite-v1']`).
   - Do NOT copy any character, asset, map, plot, or CC BY-NC doc from external projects.
3. **HD-2D Diorama Renderer (`src/visual/hd2d/Hd2dStage.tsx` + modules):**
   - Implement `Hd2dStage` matching `Hd2dStageProps` (replace Lead's stub).
   - Use `@remotion/three` (`<ThreeCanvas>`) + `@react-three/fiber` v9 + `three`:
     - Billboard/plane pixel sprites textured procedurally with crisp nearest-neighbor filtering (`THREE.NearestFilter`, `magFilter = NearestFilter`, `minFilter = NearestFilter`, `generateMipmaps = false`).
     - 3D miniature diorama layers (foreground, midground, background, depth, occlusion, perspective/orthographic framing, contact + cast directional shadows).
     - Directional, ambient, and point lights (lantern/candle glow, warm/cool rim contrast).
     - Atmospheric fog presets (`rain`, `fog`, `smoke`, `fire`, `dust`, `fireflies`, `wind` vegetation sway) and controlled tilt-shift + vignette overlay.
     - Lighting presets: `daylight`, `sunset`, `night`, `lantern`, `candlelight`, `moonlight`, `storm`.
     - Quality profile scaling (`preview` vs `final`: shadowMapSize, pixelScale, particle counts, bloom).
   - Also implement a clean layered 2.5D DOM/Canvas fallback (`src/visual/hd2d/Hd2dLayeredFallback.tsx`, usable when `stylePack.renderer === 'hd2d-25d'`) and benchmark WebGL stability on Windows Headless Chrome.
   - **Strict Determinism:** All animations, sprite frame selection, particles, fog drift, and lights MUST derive purely from `(localFrame, fps, seed)`. NO `useFrame` clock accumulation or unseeded `Math.random()`.
4. **Reusable Pixel-Art Asset Libraries (Registered in `assets/visual.registry.json`):**
   - **4 Original Character Archetypes** sharing one sprite specification (`pivot`, `anchor`, `bounds`, `scale`, `directions`, `animations`, `variants` for hair/outfit/palette/accessories/props):
     - `traveler`, `villager`, `gatekeeper`, `mysterious`
   - **4 Modular Environments** (`background` kinds with `supportedDimensions: ['hd-2d']` + `surfaceType`):
     - `ancient-village` (`dirt`), `forest` (`grass`), `inn` (`wood`), `ancient-ruins` (`stone`)
   - **10+ Modular Props** with interaction anchors (`grip`, `hinge`, `surface`, etc.):
     - `lantern` (`emitsLight: true`, `carryable: true`), `table-chair`, `wooden-door`, `barrel`, `book` (`carryable: true`), `key` (`carryable: true`), `signpost`, `foliage-rock`, `chest`, `window`.
5. **Extensible Motion, Interaction & Camera Grammar:**
   - **12 Motions** (`idle`, `walk`, `run`, `turn`, `sit`, `reach`, `pick-up`, `carry`, `open-door`, `place-object`, `look-around`, `shock`) separating locomotion/idle/action/reaction, honoring `shot.interaction` anchors (actor physically reaches/opens/places at target prop anchor — never standing detached beside it!), anti-foot-sliding stride displacement, and surface-aware `extractMotionContacts` (`footstep-dirt`, `footstep-wood`, `footstep-grass`, `footstep-stone`, `wooden-door`, `object-pick`, `object-place`, `cloth`) while keeping legacy `walk`/`celebrate` unchanged.
   - **Camera Presets:** `wide`, `medium`, `close-up`, `insert`, `tracking`, `push`, `pull`, `pan-left`, `pan-right`, `reveal`, `ots`, `static` (purposeful framing, no constant fake zoom).
6. **Upgrade Style Explorer (`src/explorer/`):**
   - Keep existing 9:16 2D/2.5D filters working cleanly.
   - Add `'hd-2d'` filter (`All | 2D | 2.5D | HD-2D`), `9:16` / `16:9` preview toggle, camera preset selector, lighting & VFX toggles, character/environment/prop inspector, motion & caption preset selector, storyboard keyframes preview strip, and `StylePack` + Scene config JSON export — driven by the same `Film` / `Hd2dStage` runtime.
7. **Gate A Benchmarks & Tests (`tests/visual/`):**
   - Write unit/determinism tests in `tests/visual/hd2d.test.ts` (verify registry coverage, motion contact extraction, pure deterministic transforms/frames, and fallback support).
   - Write benchmark script `tests/visual/render-hd2d-benchmark.mjs` rendering:
     - 10–15s HD-2D canary clip (`.mp4`) + 4 benchmark motion clips (forest fog walk, night village lantern walk, open door into inn, close-up prop interaction) into `out/hd2d-benchmark/`.
     - Pixel determinism check (render frame 45 twice, verify SHA-256 identical).
   - Record real measured fps, wall time, CPU/RAM/GPU/VRAM (e.g. `nvidia-smi`), WebGL console errors, and ANGLE vs fallback notes in `tests/visual/HD2D_BENCHMARK.md`.
   - Verify `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build` all pass before handoff.
