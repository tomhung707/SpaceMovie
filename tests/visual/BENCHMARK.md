# Visual Gate 1 benchmark

Run from the repository root in PowerShell.

```powershell
node --test 'tests/visual/*.test.ts'
npm.cmd run explorer:build
node tests/visual/render-benchmark.mjs
```

The renderer uses the checked-in [benchmark brief](../../src/visual/benchmark.brief.json) and the production Remotion `Demo` composition. It bundles once, then produces one 12-second H.264 preview at 540×960 and 30 fps per StylePack, plus five PNGs for each of the three shots. Media renders use concurrency 2. The runner writes previews, keyframes and a `results.json` with frame numbers, contacts and wall times to `out/visual-benchmark/`. It accepts an alternate output directory as its first argument and a Chrome path in `REMOTION_CHROME_EXECUTABLE`.

| Shot | Local keyframes at 0 / 25 / 50 / 75 / 100% | Local contacts |
| --- | --- | --- |
| Dialogue with Minh | 0 / 30 / 60 / 89 / 119 | — |
| Lan walking | 0 / 30 / 60 / 89 / 119 | Footsteps 15 / 45 / 75 / 105 |
| Bảo's reaction | 0 / 30 / 60 / 89 / 119 | Success on landing at 45 |

Measured on Windows with an i5-12400F, 32 GiB RAM, Node 22.23.4 and Chrome 158.0.8127.108. Wall times exclude the shared bundle and composition selection.

| StylePack | MP4 | 15 PNG keyframes |
| --- | ---: | ---: |
| Stickman Original | 28.40 s | 6.77 s |
| Flat Cartoon | 28.85 s | 8.82 s |
| Paper Cut-out 2.5D | 29.81 s | 7.81 s |

The preview contains synthetic caption timing and registered SFX. Real voice timing, full-resolution render throughput and physical mobile devices were outside this check.

Start the interactive preview with `npm.cmd run explorer`. Select a sample shot, filter the styles, and use the contact buttons to pause and seek to the matching frame. The caption controls feed both playback and exported JSON. Local saves are stored per StylePack in the browser.

The Visual worktree lacks the Lead-owned `src/cache/cache-store.ts` because the repository ignores `cache/`. A temporary integration copy verified the full suite and typecheck using the existing file from the Lead worktree. The Visual test suite and benchmark run directly in the Visual worktree.
