# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 8B: Native Vertical Motion Graphics & Scientific Accuracy

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Strict Boundaries & Reference Context
- Read `contracts/brief.schema.ts` (updated `CosmicSceneSpecSchema` with `reflected-sunlight`, `hydrothermal-ecosystem`, `layout`, `notToScaleLabel`, `continuity`, `annotations`), `docs/SPACE_EXPLAINER_BIBLE.md`, `projects/cosmic-pilot-sun-vanish/brief.json`, and `projects/cosmic-pilot-sun-vanish/script.md`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/render/`, `src/audio/`, `projects/`, `docs/`, or `assets/audio.registry.json`.
- **100% Originality & Zero Regression:** Keep `stickman-original-v1`, `flat-cartoon-v1`, `paper-cutout-v1`, `cinematic-pixel-v1`, and 16:9 cosmic explorer rendering intact! Keep `node --test tests/visual/*.test.ts` green.

## Core Phase 8B Upgrade Requirements
V1 placed a 16:9 `PlotFrame` rectangle (`960×550`) centered vertically inside a 9:16 frame, repeating `[title top -> small box middle -> subtitle bottom]` across every shot. **Eliminate that boxed slide-deck look in vertical mode.**

1. **Remove Embedded 16:9 Box in Native 9:16 Portrait (`src/visual/cosmic/`):**
   - In `CosmicExplainerStage.tsx` & `scene.ts`, when `width < height` (9:16 portrait) and `scene.layout !== 'boxed-legacy'`, DO NOT draw `<PlotFrame />` rectangle! Instead compose directly across the full vertical starfield canvas (`1080×1920`), keeping interactive diagrams and labels strictly inside YouTube Shorts safe bounds (`x: 64..910`, `y: 150..1400`, clearing top status `y < 140`, right-hand Shorts buttons `x > 915`, and bottom caption/UI `y > 1410`).
   - Still keep clean `PlotFrame` framing in 16:9 landscape (`width >= height`) or when `layout === 'boxed-legacy'`.

2. **Implement 5 Distinct Native Vertical Layouts (`scene.layout`) + Object Continuity:**
   - Support `'full-bleed-hero'`, `'vertical-flow'`, `'split-comparison'`, `'immersive-diagram'`, and `'cinematic-data'` with distinct typography placement, diagram scale (main celestial objects filling ~60–80% of usable width `560–760px` where suited), and badge/metric composition so consecutive shots visually evolve instead of repeating the same static box.
   - Use `scene.continuity` (`persistBodyId`, `transitionMotion`: `'zoom-in' | 'zoom-out' | 'pan-down' | 'morph'`) to drive smooth deterministic entry/exit scaling, pan drift, or focus glow across shots.
   - Render `scene.notToScaleLabel` cleanly inside safe bounds (e.g. crisp pill tag `"Minh họa không theo tỉ lệ"` near the lower-left or upper-left of the safe diagram margin, never clipped or covered by captions/Shorts icons).

3. **Upgrade All Required Scientific Diagrams (`CelestialDiagrams.tsx`, `ExplanatoryDiagrams.tsx`, `CosmicGraphics.tsx`):**
   - **`starfield-hook` (`HookDiagram`):** Large hero Sun (60–80% usable width in `full-bleed-hero`) smoothly transitioning into a glowing dashed phantom outline (`00:00`) with small blue Earth anchored cleanly below; subtle radial shock/fade rings.
   - **`light-travel` (`LightDiagram`):** In 9:16 portrait (`vertical-flow`), align emitter **top** → dotted photon beam descending vertically → Earth **bottom**, paired with large crisp animated `8:20` timer and `"149,6 triệu km"` readout (keep horizontal layout in 16:9!).
   - **`gravity-well` (`GravityDiagram`):** Full-width multi-ring warped spacetime grid with a radially propagating cyan gravitational ripple wave traveling outward at light speed from center toward Earth.
   - **`orbit-diagram` (`OrbitDiagram`):** Large tilted elliptical orbit, faded/extinguished central Sun (`sun-ghost`), Earth clearly breaking off along a prominent golden **straight tangent vector arrow** (`~29,78 km/s`) + dotted orbital continuation vs glowing solid tangent ray so the tangential escape physics is unmistakable.
   - **NEW `reflected-sunlight` (`ReflectedSunlightDiagram`):** MUST visibly include **Mặt Trời**, **Trái Đất**, and **Mặt Trăng**! Animate sunlight beams reflecting off the Moon toward Earth, then extinguish beams as the Sun goes dark while keeping **Mặt Trăng** visibly drawn in darkened silhouette with lunar craters + clear label (`"Mặt Trăng · Không tự phát sáng"`).
   - **`scale-compare` (`ScaleDiagram`):** In `split-comparison` 9:16 portrait, stack **Mặt Trời** (upper panel/arc, large dominant solar curve) over **Trái Đất** (lower panel, true tiny relative sphere + zoom callout ring + `×109` ratio badge + `"1,39 triệu km"` vs `"12.742 km"` Vietnamese numeric formatting).
   - **`cutaway-layers` (`CutawayDiagram`):** Large clean planetary cutaway (surface ice crust, deep liquid ocean layer, hot core heat arrows) with generous leader labels inside `x <= 905`.
   - **NEW `hydrothermal-ecosystem` (`HydrothermalDiagram`):** Native vertical seafloor cross-section — dark abyssal water column (zero solar rays at top surface ice), rocky ocean floor ridge, central basalt hydrothermal vent chimney with rising warm mineral-sulfide plume particles, glowing stylized **chemosynthetic bacteria** & **tubeworm clusters** anchored on the vent rock, clear labels (`"Miệng phun thủy nhiệt"`, `"Vi khuẩn hóa tổng hợp"`, `"Không cần ánh nắng"`).
   - **`timeline-sweep` (`TimelineDiagram`):** In `cinematic-data` 9:16 portrait, vertical luminous spine from top → bottom connecting milestone nodes (`00:00`, `8:20`, `Tiếp tuyến & Trăng tối`, `Hóa tổng hợp`) cleanly inside `x: 72..900`.
   - **`fact-callout` (`FactDiagram`):** Upgraded kinetic numeric typography + radial telemetry arcs cleanly framed without boxy outline in portrait.

4. **Update Style Explorer (`src/explorer/cosmicSamples.ts`, `src/explorer/StyleExplorerApp.tsx`):**
   - Add samples and labels for ALL 10 templates including `'reflected-sunlight'` and `'hydrothermal-ecosystem'`, plus allow selecting/previewing `layout` variants cleanly in Style Explorer in both `9:16` and `16:9`.

5. **Tests & Verification (`tests/visual/cosmic-explainer.test.ts`):**
   - Test all 10 templates render deterministically in both `1080×1920` and `1920×1080`.
   - Assert portrait V2 mode does NOT render the boxed `PlotFrame` rectangle (`rx="25"` / fixed frame) when `layout !== 'boxed-legacy'`.
   - Assert `reflected-sunlight` contains Moon element/label, `orbit-diagram` contains tangent arrow path, `hydrothermal-ecosystem` contains chimney/plume/bacteria elements, and `notToScaleLabel` renders when supplied.
   - Run `npm.cmd run typecheck`, `node --test tests/visual/*.test.ts`, and `npm.cmd run explorer:build`.
   - Keep `out/` and `.cache/` untracked; commit cleanly on `worker/visual`.
