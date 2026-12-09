# Space & Science Explainer Production Bible — `cosmic-explainer-v1`

> **Status:** Production Standard (`ORIGINAL-INTERNAL`)  
> **Target Aspect Ratios:** `1080×1920` (9:16 Shorts / 540×960 preview) and `1920×1080` (16:9 Landscape / 960×540 preview) at `30 FPS`.  
> **Reference Provenance Note:** Informed by offline `rea-video` / `ffmpeg` signal measurements on `flat-space-explainer.mp4` (`CC BY 4.0`, `.cache/reference/downloads/flat-space-explainer.mp4`) and human/multimodal frame review of extracted keyframes (`out/reference-space-explainer/reference-contact-sheet.png`). Offline `rea-video` signals are strictly separated from visual semantic interpretation. Zero `CC BY-NC 4.0` text, external mascots, or proprietary assets were copied.

---

## 1. Core Identity & Visual Language

1. **Backdrop Depth Without Visual Clutter:**
   - Base sky: `#0E1438` (`paper`) with subtle deep radial gradient to `#070B1E` (`ink`) and subtle low-opacity layered elevation (`#182254`, `ground`).
   - Procedural starfield uses seeded PRNG (`shot.seed + index`) with crisp circular dots and sparse 4-point diamond glint stars—never `Math.random()`.
2. **Flat Geometric Vector Clarity:**
   - Zero heavy sketchy outlines or messy painterly noise. Celestial bodies use clean geometric circles, atmospheric translucent halos (`opacity: 0.14–0.28`), crisp flat terminator shading arcs, and subtle ring ellipses.
3. **Typography & Kinetic Metric Hierarchy:**
   - **One Hero Number Per Shot:** e.g., `8:20`, `149.6M km`, `30 km/s`, `-73°C`. Rendered large in high-contrast cream (`#FFF6E8`) with concise micro-unit label (`#4CC9F0` or `#8FA3CC`).
   - **Crisp Callout Leaders:** Short hairline pointer lines (`#8FA3CC` / `#F5A623`) connecting label pills directly to the orbital path, planet, or tangent vector.
   - **Subtitle Safe Zones (`@remotion/captions`):**
     - `9:16` Shorts: keep interactive diagrams inside `y: 260..1380` so upper safe header and bottom karaoke captions (`bottom: 285px`) + progress bar never collide.
     - `16:9` Landscape: keep primary diagram slightly above center or balanced cleanly so bottom `10%` cinematic subtitles never cross orbits or planet labels.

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

## 3. Declarative Scene Templates (`CosmicSceneSpec`)

Shots using `style: "cosmic-explainer-v1"` stay lightweight and declarative via `shot.cosmicScene.template`:
1. `starfield-hook` — Dramatic hero planet/star state flip, pulsing alert ring, oversized hook question/metric.
2. `scale-compare` — Side-by-side proportion circles/bars, scale factor pill, ticked comparison ruler.
3. `orbit-diagram` — Sun/planet circular/elliptical orbits, dotted trail, radial velocity or tangent-escape vector arrow.
4. `light-travel` — Glowing emitter, receiving planet, animated photon dot stream, live elapsed timer readout.
5. `gravity-well` — Concentric warped spacetime grid rings + curvature dip + force release pulse.
6. `cutaway-layers` — Planet crust/mantle/core or thermal-retention cutaway showing subsurface heat pockets.
7. `timeline-sweep` — Progressive horizontal timeline milestone markers (`8 phút`, `1 tuần`, `1 năm`, `Vĩnh viễn`) with sliding indicator.
8. `fact-callout` — High-impact numeric statistic centerpiece + subtle optional `guide-probe-v1` telemetry sweep + clear takeaway badge.

---

## 4. What Offline Reference Analysis Measures vs Does Not Measure

- **Measured offline (`rea-video` + `ffmpeg`):** file SHA-256, resolution/fps/duration, hard pixel luminance cut count, dominant quantized palette clusters, RMS/Peak dBFS, rough optical zoom/pan slope, edge density, and flat color ratio.
- **Not understood by offline `rea-video`:** scientific metaphor quality, narrative curiosity hook, accuracy of physics claims, readability of Vietnamese labels, or aesthetic proportion. Those **must** always undergo visual semantic contact-sheet/keyframe inspection plus human artistic review.
