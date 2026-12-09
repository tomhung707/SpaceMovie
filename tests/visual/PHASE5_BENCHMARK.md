# Phase 5 HD-2D visual benchmark

## Reproduce

Run from the `worker/visual` worktree root.

```powershell
node tests/visual/render-phase5-heroes.mjs
node tests/visual/render-phase5-heroes.mjs --stills-only
node tests/visual/render-benchmark.mjs out/phase5-legacy-check
npm.cmd run typecheck
npm.cmd test
npm.cmd run explorer:build
```

The Phase 5 driver uses the production `Cinematic16x9` composition and an additional sprite sheet composition. Its default run renders the stills and motion. `--stills-only` refreshes the PNGs and `--motion-only` refreshes the video. The ignored `out/phase5-hero/metrics.json` records exact artifact sizes, hashes, and timings. FFmpeg and FFprobe must be on PATH or configured with `HD2D_FFMPEG` and `HD2D_FFPROBE`.

Measured on Windows with Node v22.23.4, an Intel i5-12400F, and Chrome ANGLE using an NVIDIA RTX 3060 Ti over Direct3D11. Motion used four render tabs. Full-run bundling took 6.906 s. The final still refresh bundled in 4.020 s. Wall times include rendering and output encoding.

## Sprite density

I picked **64×96** to retain separate eye catchlights, brow angles, cloak folds, and cleaner diagonal contours at the same world size. Both sheets use the same art, four poses, and a 192×288 nearest-neighbor enlargement beside the native-size raster. The larger frame doubles the available pixel area and preserves the same palette. The rig uses 64×96 native frames with nearest filtering and mipmaps disabled.

| Native frame | Available pixels | Covered pixels by character¹ | Sheet render | PNG bytes |
| --- | ---: | --- | ---: | ---: |
| 48×64 | 3,072 | 1,095 / 1,162 / 1,053 / 1,224 | 0.567 s | 33,456 |
| 64×96 | 6,144 | 2,197 / 2,330 / 2,144 / 2,470 | 0.601 s | 37,031 |

¹ Traveler, villager, gatekeeper, mysterious. Their palettes contained 23, 25, 25, and 20 distinct RGB colors at each density. The count is measured in the native rows of each rendered comparison PNG.

## Renders

All artifacts in this table are under `out/phase5-hero/`.

| File | Dimensions | Render | Bytes |
| --- | --- | ---: | ---: |
| `hero-night-village.png` | 1920×1080 | 1.225 s | 1,954,201 |
| `hero-mystery-forest.png` | 1920×1080 | 0.767 s | 1,813,636 |
| `hero-inn-interior.png` | 1920×1080 | 1.137 s | 1,801,349 |
| `insert-curfew.png` | 1920×1080 | 1.012 s | 1,396,028 |
| `insert-open-book.png` | 1920×1080 | 0.766 s | 1,573,821 |
| `insert-open-chest.png` | 1920×1080 | 0.977 s | 1,436,064 |
| `village-reawakening.png` | 1920×1080 | 1.205 s | 2,176,449 |
| `fallback-night-village.png` | 960×540 | 0.862 s | 635,946 |
| `fallback-mystery-forest.png` | 960×540 | 0.661 s | 515,769 |
| `fallback-inn-interior.png` | 960×540 | 0.692 s | 608,615 |
| `hero-motion-18s.mp4` | 960×540 | 52.889 s | 10,222,002 |

FFprobe reported H.264, 30 fps, 540 frames, and 18.000 seconds. Throughput including encoding was **10.21 frames/s**. The clip is a silent visual benchmark.

Two renders of the night village at local frame 31 produced the same decoded RGBA SHA-256, `149bb3ed8e0704205f006cccbc377add419474fdcb2336987e3f9d66953dd093`. Across the benchmark walk and carry shots, 118 adjacent planted-foot pairs had a maximum drift of `4.44e-16` world units, within floating-point precision. Tests also cover run, all four facings, and approach and door traversal.

I compared the two sprite sheets and inspected all three hero scenes, the three fallback previews, and the native-resolution insert frames. The curfew shutters stay indigo with a localized lantern pool. The reawakening frame lights the amber mullions and spills warm light onto the façades. The forest uses stepped silhouettes and a clear route between trunks. In the inn the hearth, misty window, rug, and tabletop read as separate layers. The sign, book and chest inserts show the crossed-out lantern, the ink sketch and the brass key on the chest lining. I also inspected the nine-shot `motion-keyframes.png` and the 12 contact frames from the encoded clip in `motion-contact-keyframes.png`, including the approach, grip, swing and release of the inn door.

The art and code were authored in this worktree. The reference informed only the combination of crisp sprites, miniature depth and practical lighting. [Lemo-Opuscar 2.5D Pixel Art reference](https://lemomo-ai.github.io/lemo-opuscar/styles/hd-2d/)

## Compatibility and limits

- `npm.cmd test` reported 45 passing tests, zero failures. `npm.cmd run typecheck` exited 0. `npm.cmd run explorer:build` exited 0 and built 219 modules. The build reported Rollup annotation and bundle-size warnings.
- The legacy benchmark rendered three 540×960, 30 fps previews and 45 keyframes. Stickman, flat cartoon and paper cutout clips took 28.44 s, 30.31 s and 28.37 s. I reviewed the midpoint walk frame for each legacy style, including the Vietnamese captions and safe areas.
- Chrome logged the `THREE.Clock` deprecation. The Canvas fallback uses approximate per-face lighting and depth ordering, so large textured faces can show faint seams.
- Verification covered sampled frames of the encoded motion clip. Continuous playback, a full pilot render, voice timing, other GPUs, and fallback motion remain unverified.

## Changed files

- Registry and preview — `assets/visual.registry.json`, `src/explorer/StyleExplorerApp.tsx`, `src/visual/styles/cinematic-pixel-v1/style.ts`.
- HD-2D stage — `src/visual/hd2d/Atmosphere.tsx`, `Hd2dLayeredFallback.tsx`, `Hd2dWebgl.tsx`, `arm.ts`, `blocks.ts`, `frame.ts`, `geometry.ts`, `motion.ts`, `presets.ts`, `projection.ts`, `scene-types.ts`, `scenery.ts`, `sprites.ts`, `tiles.ts`.
- Visual verification — `tests/visual/hd2d.test.ts`, `motion.test.ts`, `phase5-render-entry.tsx`, `render-phase5-heroes.mjs`, `PHASE5_BENCHMARK.md`.
