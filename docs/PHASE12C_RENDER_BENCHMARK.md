# PHASE 12C RENDER BENCHMARK REPORT

## 1. Benchmark Design & Methodology
- **Script:** `scripts/qa/benchmark-phase12c-render.ts` -> raw data saved at `out/phase12cd/metrics/render-benchmark.json`.
- **Subject Composition:** `cosmic-phase12c-universe-regression` (`Demo`, 30fps) rendered via Remotion CLI (`node_modules/@remotion/cli/remotion-cli.js`) on local hardware (RTX 3060 Ti, i5-12400F, 32 GB RAM).
- **Confounding Variables Controlled & Noted:**
  - Passed episode-only `--public-dir out/cosmic-phase12c-universe-regression/staged-public` (`12.7 MB`) rather than full repository `public/` (`> 500 MB`) so bundle/copy time matches standalone production (`stageEpisodePublicDir`).
  - `540p_png_c3_cold` ran first; subsequent `c=2, 4, 6` runs benefitted from warm Chromium/OS caches.
  - 1080p checks used a `90`-frame (`3.0s`) canary slice across hook + transition rather than full-length 1080p masters (awaiting human review).
  - Image quality measured against matching PNG baseline via FFmpeg `ssim` + `psnr` (`spawnSync` capturing `stderr`).

## 2. Measured Results (`out/phase12cd/metrics/render-benchmark.json`)

| Case ID | Resolution | Frames | Concurrency | Format | Wall (ms) | ms/Frame | Size (bytes) | SSIM vs PNG | PSNR (dB) |
| :--- | :--- | ---: | ---: | :--- | ---: | ---: | ---: | ---: | ---: |
| `540p_png_c3_cold` | `540x960` | 150 | 3 | PNG | 51,580 | 343.87 | 801,978 | baseline | baseline |
| `540p_png_c2_warm` | `540x960` | 150 | 2 | PNG | 43,212 | 288.08 | 801,292 | — | — |
| `540p_png_c4_warm` | `540x960` | 150 | 4 | PNG | **35,565** | **237.10** | 801,850 | — | — |
| `540p_png_c6_warm` | `540x960` | 150 | 6 | PNG | 37,333 | 248.89 | 801,506 | — | — |
| `540p_jpeg_q80_c4` | `540x960` | 150 | 4 | JPEG q=80 | 36,311 | 242.07 | 1,195,529 | 0.982196 | 42.643 |
| `540p_jpeg_q90_c4` | `540x960` | 150 | 4 | JPEG q=90 | 60,424 | 402.83 | 1,173,058 | 0.984449 | 44.390 |
| `1080p_png_c4` | `1080x1920` | 90 | 4 | PNG | 86,975 | 966.39 | 1,330,608 | baseline | baseline |
| `1080p_jpeg_q90_c4` | `1080x1920` | 90 | 4 | JPEG q=90 | **50,938** | **565.98** | 2,263,691 | **0.986606** | **45.892** |

## 3. Practical Engineering Takeaways
1. **Preview (`540x960`):** `PNG` + `concurrency=4` was fastest (`237.10 ms/frame`) and kept sharp vector edges without JPEG encoding spike (`c=6` showed slight diminishing returns at `248.89 ms/frame`).
2. **Full HD (`1080x1920`) Candidate:** At 4× pixel area, PNG readback/compression dominated (`966.39 ms/frame`), whereas `JPEG q=90` at `c=4` cut render time by **41.4%** (`565.98 ms/frame`) with `SSIM = 0.986606` and `PSNR = 45.892 dB`. Final master default awaits human visual inspection of candidate 1080p output after Phase 12C/12D sign-off.
3. **Full-Episode End-to-End Render Times (540x960, `c=3`, PNG):** `44.23s` Universe = `229.46s`; `45.73s` Moon = `293.18s`; `50.50s` Saturn = `399.01s`.
