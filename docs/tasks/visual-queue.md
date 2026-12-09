# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 5 Artistic Quality Upgrade

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Frozen Contracts (Read Only)
- `contracts/` — Do NOT edit any schema or contract file!
- `src/compiler/`, `src/composition/`, `src/render/`, `src/audio/`, `assets/audio.registry.json` — Read-only!

## Artistic Reference (Principles Only — Zero Copying)
- Study `https://lemomo-ai.github.io/lemo-opuscar/styles/hd-2d/` visual principles: crisp nearest-neighbor multi-tone pixel characters, richly textured miniature dioramas, warm practical lantern/hearth glow contrasted against cool night moonlight, clear foreground depth framing, and grounded contact shadows.

## Phase 5 Deliverables
1. **Pixel Sprites Upgrade (`src/visual/hd2d/sprites.ts`, `arm.ts`, `motion.ts`, `assets/visual.registry.json`):**
   - Benchmark **48x64** vs **64x96** sprite density (retaining `THREE.NearestFilter` & crisp pixel art integrity — NO smooth vector blur, NO Minecraft voxel cubes) and update `assets/visual.registry.json` (`spriteSpec.frameWidth` / `frameHeight`, bump versions to `2.0.0`, `source: 'original-phase5'`).
   - Add dark tinted outlines, 3-tone clothing folds & rim highlights, layered hair/hoods/hats/scarves, expressive eyebrows & eye catchlights (`neutral`, `worried`, `focused`, `surprised`, `happy`, `blink`), 2–3 frame delayed cloak/scarf follow-through lag, idle breathing, and anticipation crouch before `reach`/`pick-up`/`open-door`/`shock`.
   - Replace floating 3D voxel-cube arms (`arm.ts`) with crisp integrated pixel limbs aligned cleanly to interaction anchors (`signpost`, `lantern`, `wooden-door`, `table-chair`, `book`, `key`) and zero foot sliding.
2. **Environment, Architecture & Insert Props (`src/visual/hd2d/scenery.ts`, `blocks.ts`, `sprites.ts`, `Hd2dWebgl.tsx`, `Hd2dLayeredFallback.tsx`):**
   - Upgrade procedural textures (`makeGrain`): scalloped roof shingles (`roof-slate`, `roof-clay`), timber-and-plaster (`timber`), mossy cobblestones (`cobble`), beveled wood planks (`wood`), mossy stone masonry (`stone-brick`), textured bark & leaf clusters (`foliage`).
   - **State-Aware Curfew Lighting on Village Windows (CRITICAL FIX):**
     - In `ancient-village`, windows MUST be **dark/shuttered** (cool moonlit indigo glass, `glow: false`) during `night` / `moonlight` UNLESS `shot.entryState` includes `'reawakening'` or `'warm_lantern'` (or a `window` prop has `state: 'lit'`). When lit (`s12`/`s13` payoff), emit warm amber mullioned glow & light spill!
   - **3 Hero Scenes:**
     - `ancient-village`: 3 varied architectural buildings (2-story gabled timber inn/house with overhanging eaves/porch, stone-base cottage with chimney/dormer, wooden gatehouse archway), stone well, wooden fences, cobblestone road, foreground pine/fence framing.
     - `forest`: Organic asymmetrical multi-tiered pixel-textured foliage trees (gnarled trunks with roots & mossy stones, fallen log, fern tufts, stepping-stone trail, foreground dark boughs framing left/right edges).
     - `inn`: Lived-in warm interior — stone hearth fireplace with glowing embers & chimney hood, wall shelves with bottles/jars/books, woven floor rug, counter, wooden tables with mugs/candles, framed window.
   - **Readable Insert Props:**
     - `signpost` (`state: 'curfew-warning'` or default): textured front sign face showing clear pixel-art crossed-out lantern warning icon + carved lines (readable muted!).
     - `book` (`state: 'open'`): open leather chronicle with cream parchment pages & sketched village lantern symbol.
     - `chest` (`state: 'open'`) + `key`: open lid chest with gleaming brass key inside.
3. **Lighting, Fog & Shadows (`Hd2dWebgl.tsx`, `Atmosphere.tsx`, `presets.ts`):**
   - Eliminate bright horizontal fog bands across character silhouettes; keep ground mist low (`y < 0.45`), cool slate-indigo (`#263852`), low opacity (`0.06–0.10`), and avoid obscuring foreground sprites.
   - Replace flat ground circle with feathered radial contact shadow (`opacity: 0.52–0.60`); lower sprite `emissiveIntensity` (`0.08–0.12`) so point lights cast rich warm/cool contrast on characters.
   - Keep bloom tightly centered on active glow sources, subtle vignette, and gentle outer-edge-only tilt-shift (`<= 2.5px`).
4. **Camera Framing & Depth (`presets.ts`, `frame.ts`):**
   - Vary pitch & height across `wide` (~21°), `medium` (~13°), `close-up` (~10°), `insert` (~28° centered on signpost/open-book/open-chest), `ots` (~11° low shoulder framing), `tracking`/`push`/`pull`/`reveal`, leveraging foreground depth objects.
5. **Hero Benchmarks, Tests & Commit:**
   - Update `tests/visual/hd2d.test.ts` (sprite resolution, dark-vs-lit village windows, anti-foot-slide invariants, zero regression on legacy 2D/2.5D styles).
   - Create `tests/visual/render-phase5-heroes.mjs` rendering 3 1920×1080 hero stills (`out/phase5-hero/hero-night-village.png`, `hero-mystery-forest.png`, `hero-inn-interior.png`), sprite comparison (`48x64` vs `64x96`), and an 18s 960×540 motion clip (`out/phase5-hero/hero-motion-18s.mp4`), recording metrics in `tests/visual/PHASE5_BENCHMARK.md`.
   - Pass `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run explorer:build` and commit cleanly on `worker/visual` (keep `out/` and `.cache/` untracked).
