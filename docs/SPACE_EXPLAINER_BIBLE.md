# Space & Science Explainer Production Bible — `cosmic-explainer-v1`

> **Status:** Production Standard (`ORIGINAL-INTERNAL`)  
> **Target Aspect Ratios:** `1080×1920` (9:16 Shorts / 540×960 preview) and `1920×1080` (16:9 Landscape / 960×540 preview) at `30 FPS`.  
> **Reference Provenance Note:** Informed by offline `rea-video` / `ffmpeg` signal measurements on `flat-space-explainer.mp4` (`CC BY 4.0`, `.cache/reference/downloads/flat-space-explainer.mp4`) and human/multimodal frame review of extracted keyframes (`out/reference-space-explainer/reference-contact-sheet.png`). Offline `rea-video` signals are strictly separated from visual semantic interpretation. Zero `CC BY-NC 4.0` text, external mascots, or proprietary assets were copied.

---

## 1. Core Identity & Visual Language

1. **Native Vertical & Landscape Composition (Phase 8B Rule):**
   - **9:16 Portrait (`1080×1920` / `540×960`):** **NEVER** embed a small 16:9 `PlotFrame` rectangle inside a vertical canvas (unless explicitly requested via `layout: 'boxed-legacy'`). Compose directly across the full vertical cosmic canvas so hero celestial objects span 60–80% of usable width where appropriate.
   - Rotate consecutive shots through distinct vertical layouts: `full-bleed-hero`, `vertical-flow`, `split-comparison`, `immersive-diagram`, `cinematic-data`.
   - Maintain visual continuity across shots using `cosmicScene.continuity` (`persistBodyId`, `transitionMotion`, `focusTarget`).
   - **YouTube Shorts UI Safe Zones (`1080×1920`):** Keep interactive diagram text/pills inside `x: 64..910, y: 150..1400` (avoiding right-hand Shorts buttons `x > 915` and bottom description/bar); keep karaoke captions strictly within `left: 72, right: 156, bottom: 295` and progress bar at `bottom: 145`.
2. **Backdrop Depth Without Visual Clutter:**
   - Base sky: `#0E1438` (`paper`) with subtle deep radial gradient to `#070B1E` (`ink`) and subtle low-opacity layered elevation (`#182254`, `ground`).
   - Procedural starfield uses seeded PRNG (`shot.seed + index`) with crisp circular dots and sparse 4-point diamond glint stars—never `Math.random()`.
3. **Flat Geometric Vector Clarity:**
   - Zero heavy sketchy outlines or messy painterly noise. Celestial bodies use clean geometric circles, atmospheric translucent halos (`opacity: 0.14–0.28`), crisp flat terminator shading arcs, lunar craters, and basalt seafloor cutaway structures.
4. **Typography, Vietnamese Numeric Formatting & Kinetic Metric Hierarchy:**
   - **Vietnamese numbers consistently:** use `,` for decimals and `.` for thousands (`149,6 triệu km`, `1,39 triệu km`, `12.742 km`, `~29,78 km/s`).
   - **Non-to-scale honesty without visual clutter:** Keep default frames clean (`showScaleDisclaimerWhenRequired: false`, never render `"Sơ đồ không theo tỉ lệ"` or `"Minh họa không theo tỉ lệ"` by default). Whenever planetary radii and orbital distances cannot fit 1:1 on screen, express that naturally in narration, caption context, or comparative design, and log `notToScaleLabel` / caveats in metadata when needed.
   - **One Hero Number Per Shot:** e.g., `8:20`, `149,6 triệu km`, `~29,78 km/s`. Rendered large in high-contrast cream (`#FFF6E8`) with concise micro-unit label (`#4CC9F0` or `#8FA3CC`).
   - **Subtitle Safe Zones (`@remotion/captions`):**
     - `9:16` Shorts: karaoke captions inside `left: 72, right: 156, bottom: 295`, max 2 lines.
     - `16:9` Landscape: keep primary diagram framed cleanly (`PlotFrame`) and bottom `15%` uncluttered for 1–2 line cinematic captions.

---

## 2. Ten-Pillar Science-Explainer Grammar

| # | Pillar | Core Production Rule |
|---|---|---|
| 1 | **Visual Language** | Deep navy `#0E1438` + Solar Amber `#F5A623` + Orbital Cyan `#4CC9F0` + Crisp Cream `#FFF6E8`; clean flat vector geometry & subtle concentric halos. |
| 2 | **Motion Grammar** | Deterministic frame-pure physics animations: smooth orbital arcs, dotted photon streams, animated scale-bar sweeps, tangent inertia drift, numeric count-ups. No idle jitter. |
| 3 | **Camera Grammar** | Steady diagram framing while internal data animates; controlled `push` / `pull` / `zoom` only when shifting physical scale; circular insert magnifiers where needed. |
| 4 | **Typography** | Large bold metric counters + uppercase micro unit labels + readable Vietnamese captions (`<= 2` lines) with dark backing/crisp stroke. |
| 5 | **Scale Visualization** | Always translate incomprehensible astronomical quantities into ratio bars, ticked distance rulers, photon timers, or everyday physical analogies. |
| 6 | **Sound Design** | Clean, airy science-explainer identity: soft whooshes (`cosmic-whoosh`), subtle UI pops (`cosmic-pop`), crystalline scale pings (`cosmic-scale-ping`), orbit shimmer (`cosmic-orbit-chime`), warm sub-impact (`cosmic-impact-soft`), plus gentle space bed (`deep-space-bed`) & curious marimba/synth pulse (`cosmic-curiosity-bed`). |
| 7 | **Narration** | Concise active-voice Vietnamese (`narrator-vi-explainer` via offline VieNeu-TTS V3 Turbo) where every spoken clause cues a single unmistakable diagram beat via forced alignment. |
| 8 | **Pacing** | **Shorts target:** 3–5.5s per conceptual visual beat; 0.1–0.3s clean lead-in/tail-out; transition overlap `6` frames where crossfading or wiping; zero unintentional dead air. |
| 9 | **Hook & Payoff** | **First 3 seconds:** state an immediate curiosity paradox ("Nếu Mặt Trời tắt phụt ngay lúc này...") paired with an unmistakable visual state flip. **Final shot:** concise visual takeaway closing the loop. |
| 10 | **Scientific Accuracy** | Verify every physical fact (`149.6M km`, `c ≈ 300,000 km/s`, `8m20s` for light & gravity waves, Earth tangential velocity `~30 km/s`, surface freezing below `-73°C` in year 1). Clearly distinguish schematic diagrams from 1:1 true scale. |

---

## 3. Declarative Scene Templates (`CosmicSceneSpec` — 10 Templates)

Shots using `style: "cosmic-explainer-v1"` stay lightweight and declarative via `shot.cosmicScene.template` + `shot.cosmicScene.layout`:
1. `starfield-hook` — Dramatic hero star vanishing into dashed phantom outline, `00:00` timer, explicit thought-experiment tag.
2. `scale-compare` — Stacked/split proportional comparison (`×109`), Vietnamese formatted diameters, zoomed planetary callout.
3. `orbit-diagram` — Extinguished central focus, elliptical orbit curve, prominent straight **tangent velocity escape arrow** (`~29,78 km/s`).
4. `light-travel` — Top emitter → vertical photon pulse beam (9:16) or horizontal (16:9) → receiving planet, interpolated `8:20` timer.
5. `gravity-well` — Warped spacetime grid rings + radially expanding gravitational wave propagating at `c`.
6. `reflected-sunlight` — Sun, Earth, and visibly drawn **Moon** with incident & reflected solar rays cutting off while Moon stays physically present in darkness.
7. `cutaway-layers` — Planet crust/ice cover, deep insulated liquid ocean layer, and geothermal core cutaway.
8. `hydrothermal-ecosystem` — Seafloor vertical cross-section showing abyssal darkness, volcanic vent chimney, rising mineral plume, chemosynthetic bacteria, and tubeworms.
9. `timeline-sweep` — Vertical causal milestone spine (`9:16`) or horizontal timeline (`16:9`) tying cause → effect → payoff together.
10. `fact-callout` — High-impact numeric statistic centerpiece + subtle optional `guide-probe-v1` telemetry sweep.

## 5. Science Fact-Check & Review Bundle Gate (Phase 8B+)
- Every script must ship verified `source-ledger.json`, `claim-ledger.json` (100% claim coverage, `0` unsourced quantitative claims), `science-factcheck-report.json`, and dedicated `runSpaceExplainerQa` (`qa-report.json`, `pacing-report.json`).
- Every video review milestone must export a self-contained Review Bundle ZIP at `out/review-bundles/<phase>-review.zip` containing `preview*.mp4`, WebP contact sheets, ledgers/reports/JSONs, `README.md`, and SHA-256 `manifest.json` (never Full HD unapproved renders, `node_modules`, `.git`, `.venv*`, caches, or secrets).

---

## 4. What Offline Reference Analysis Measures vs Does Not Measure

- **Measured offline (`rea-video` + `ffmpeg`):** file SHA-256, resolution/fps/duration, hard pixel luminance cut count, dominant quantized palette clusters, RMS/Peak dBFS, rough optical zoom/pan slope, edge density, and flat color ratio.
- **Not understood by offline `rea-video`:** scientific metaphor quality, narrative curiosity hook, accuracy of physics claims, readability of Vietnamese labels, or aesthetic proportion. Those **must** always undergo visual semantic contact-sheet/keyframe inspection plus human artistic review.
