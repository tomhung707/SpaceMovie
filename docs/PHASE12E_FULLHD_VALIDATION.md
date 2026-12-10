# PHASE 12E FULL HD (`1080×1920`) QUALITY & PERFORMANCE VALIDATION

## 1. Benchmark Configuration
- **Source Project:** `cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat` (produced independently by standalone Codex), rendered from `out/cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat/render-props.json` with `staged-public` `--public-dir`.
- **Slice Rendered Sequentially:** `300` frames (`0-299`, `10.005s`, `1080×1920`, `30fps`, `concurrency: 4`).
- **Deliverables:**
  - Metrics JSON: `out/phase12e/metrics/fullhd-canary.json`
  - 2× Zoomed Comparison Sheet: `out/phase12e/contact-sheets/fullhd-png-vs-jpeg-crops.webp`
  - Tier B Canary MP4: `out/review/phase12e-fullhd-quality-canary.mp4` (`3,794,427` bytes)

## 2. Measured Performance & Quality Comparison (`PNG c=4` vs `JPEG q=90 c=4`)
| Intermediate Format | Concurrency | Wall Time (10s / 300f) | ms / Frame | Projected 50s Master | H.264 Output Bytes | SSIM (All / Y) | PSNR (Avg / Y) |
| :--- | :---: | ---: | ---: | ---: | ---: | :---: | :---: |
| **`png`** | `4` | `44.46s` (`44,457 ms`) | `148.19 ms` | ~`222.3s` (~3.7 min) | `2,824,947` B | Reference | Reference |
| **`jpeg-q90`** | `4` | **`20.32s`** (`20,317 ms`) | **`67.72 ms`** | ~**`101.6s`** (~1.7 min) | `3,794,427` B (+34.3%) | **`0.991486`** / `0.989762` | **`46.31 dB`** / `45.90 dB` |

- **Speedup:** `JPEG q=90` rendered **2.19× faster** than `PNG`, saving **`54.3%`** of render wall time on a `1080×1920` workload.

## 3. Visual Inspection Findings (`fullhd-png-vs-jpeg-crops.webp`, 2× Zoom)
1. **Character & Stroke Crispness (`F045 TomHung & Earth rim`):** TomHưng's black outline, `T` chest emblem, yellow two-peak crown, and yellow spark accents show virtually identical edge sharpness in `JPEG q=90` and `PNG`.
2. **Typography & Vietnamese Diacritics (`F270 Headline`):** Large `#FFF6E8` title lettering (`ÁNH TRĂNG CUỐI CÙNG`) against dark deep space shows crisp edges and diacritics with no perceptible mosquito noise on `JPEG q=90`.
3. **Dark-Space Gradients & Bitstream Size (`F145 Earth glow`):** At 2× zoom over smooth `#050A13 -> #12283A` glow halos, `JPEG q=90` exhibits trace 8×8 chroma/luma block quantization compared to PNG. That high-frequency micro-noise also explains why H.264 encoded `JPEG q=90` inputs to a `34.3%` larger MP4 (`3.79 MB` vs `2.82 MB`).
4. **Operational Recommendation:** Use `--image-format=jpeg --jpeg-quality=90 --concurrency=4` as the default for fast `1080×1920` approval masters (`~1.7 min` for 50s), reserving `--image-format=png --concurrency=4` (`~3.7 min`) when ultra-smooth dark halos or minimum archival H.264 size are prioritized.
