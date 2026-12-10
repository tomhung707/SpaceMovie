# Phase 11C Reference Motion Breakdown — `flat-space-explainer`

**Source Repo:** `D:\studio-references\lemo-opuscar` (`https://github.com/lemomo-ai/lemo-opuscar`)  
**Verified Commit:** `439b98af08b04400f8fd8a8dd19cd773c0c96532`  
**Audited Files (MIT-licensed demo code only):**
- `styles/flat-space-explainer/demo/film.js`
- `styles/flat-space-explainer/demo/scenes.js`
- `styles/flat-space-explainer/demo/flat.js`

> **License & Provenance Boundary:** Only mathematical techniques, camera choreography patterns, easing principles, and SVG layering patterns from the MIT-licensed `demo/*.js` source code are studied here. We do **NOT** copy the `Orbi` mascot, `Lemo-Opuscar` artwork/SVGs, demo script, or CC BY-NC-SA documentation/prompts.

---

## 1. Timeline Architecture & Continuous Motion Structure (`TL`)

`scenes.js` line 5 defines a contiguous 52-second timeline across nested scale transitions:
`TL = { dive: 10.0, solar: 12.0, earth: 17.0, cloud: 25.9, hand: 26.9, skin: 33.6, blood: 35.0, lens: 40.9, virus: 42.2, fin: 45.8, end: 52.0 }`.

| Window | Visual Beat (`film.js` / `scenes.js`) | Camera Behavior | Object / UI Motion | Pacing & Viewer Takeaway |
|---|---|---|---|---|
| `0.00–1.25s` | Tight galaxy closeup on iris/core + character wake-up | Camera starts zoomed (`z = 7.0`) centered near hero, holding tightly on opening visual (`0.3s` scan, `0.56s` blink, `1.03s` focus) | Immediate secondary life (sparkles breathe, lens iris scans, character blinks) within 1 second | Eliminates dead freeze in opening 3 seconds |
| `1.25–4.40s` | Dramatic scale pullback revealing full spiral galaxy & UI readout | **Log-space pullback** (`expEase`) from `z = 7.0 -> 1.0` over `1.25..2.85s` with subtle overshoot settle into continuous slow drift (`z = 1.0 -> 1.025`) | Title word-stagger (`2.5s..3.43s`) via `spr` + `clipPath`, subtitle `wipeText`, scale-ribbon ticks stagger in (`3.85..4.40s`) | Every frame has purposeful movement: camera reveals scale while UI populates |
| `4.40–10.00s` | Character discovers Our Sun & locks target | Camera tracks slightly while shifting composition toward target (`4.4..7.3s`), then builds anticipation for dive | Character turns (`4.4s`), fires dotted sight dots one-by-one (`6.25..7.2s`), target lock ring springs in (`7.3s`), leader line draws + label wipes in (`7.62..8.2s`) | Motion leads viewer eye step-by-step from host -> beam -> Sun -> readout |
| `10.00–17.00s` | Dive into Solar System (`TL.dive -> TL.earth`) | Exponential zoom dive (`z = 1.07 -> ...`) bridges galaxy into Sun + orbiting Earth inside clipped portal/nested group (`inG`, `circleClip`) | Orbiting bodies advance smoothly on `eAt(t)` log track; zero abrupt jump cut | Shot boundary is camouflaged by continuous forward camera travel |
| `17.00–25.90s` | Earth & ISS scale beat (`TL.earth -> TL.cloud`) | Sustained framed scale reveal on Earth limb without freeze | Continents/clouds/orbit markers stay continuously legible while scale ribbon readout updates | Motion supports narration ("Earth = basketball, ISS < 1cm") |
| `25.90–45.80s` | Cloud cut -> hand -> skin -> blood -> lens -> virus | Nested `circleClip` and `layerOf(cam, depth)` scale handoffs keep descending down powers of ten (`e = -0.4 -> -4.32 -> -6.3`) | Background shifts cleanly (`CLOUD_CUT` plate toggle for contrast) while foreground organisms/cells stay alive | Multi-scale storytelling uses continuous zoom + scale handoffs instead of static slides |
| `45.80–52.00s` | Finale Scale Ribbon (`TL.fin -> TL.end`) | Corner HUD smoothly expands into center-stage summary (`ribbonLayout(t)`: `x0: 1220->200`, `L: 580->1520`, `y: 1000->690`) | Track dots pop sequentially (`backE`), stops pulse with `wob`, hero badge becomes final stop glyph | Closing payoff unifies the whole journey graphically |

---

## 2. Core Algorithmic Techniques Translated for `cosmic-motion-v1` (Original Re-Implementation)

1. **Log-Space Camera Zoom + Continuous Drift:** Zoom scaling interpolates in `Math.log(zoom)` (`expEase` / `logSpaceLerp`) so scale transitions feel perceptually uniform across wide factors (e.g. `4.0 -> 1.0` or `0.8 -> 1.4`) and never pause dead mid-shot unless intentionally justified.
2. **Power-Law Multi-Layer Parallax (`layerOf`):** Each layer depth `f` scales by `Math.pow(cam.zoom, f)` and pans by `lerp(cx, cam.x, f)` (`stars: 0.16`, `nebula: 0.42`, `world: 1.0`, `foreground: 1.32`). Foreground elements naturally sweep across during pans and zooms.
3. **Analytic Damped Spring & Decaying Wobble (`spr`, `wob`):** Titles, lock rings, and hero reactions rise with damped spring settle (`omega ~ 15–18`, `damping ~ 7.5–9`) instead of flat linear fades.
4. **Clipped Text Wipes (`wipeText`):** Supporting text and callouts wipe horizontally/vertically via `<clipPath>` in `0.25–0.45s` cleanly timed to landmarks/VO beats, avoiding blurry fades or jittering positions.
5. **Anticipation + Follow-Through + Nested Clipped Portals (`inG`, `circleClip`):** Character reactions compress before impulse and settle afterwards; scene transitions (`iris-portal`, `zoom-through`, `foreground-wipe`) carry viewer attention smoothly across scale jumps.
6. **Staggered UI/Data Reveal + Synced Micro-Events:** Scale rulers, sight lines, and counters animate in staggered steps (`0.05–0.15s` apart) with light audio ticks rather than popping on all at once.

---

## 3. Translation to Phase 11C Studio Deliverables

- **Declarative Camera Director (`camera-presets.ts`):** Give standalone agents 16 full-duration presets (`slow-push-in`, `dramatic-push-in`, `pullback-reveal`, `extreme-scale-pullback`, `subject-tracking`, `zoom-through`, etc.) so they never author `frame: 0..44` micro-tracks that freeze afterwards.
- **Layered Motion Composition (`motion-library.ts`):** Separate `primary` (e.g., axial Earth rotation / orbit), `secondary` (cloud band drift / breathing), `environmental` (nebula drift / twinkle), `lighting` (corona pulse / lensing shimmer), and `interaction` (impact flash / tidal stretch) channels so multi-layer life composes declaratively without bespoke per-shot code.
- **Original Assets Only:** All vector SVGs (`galaxy`, `comet`, `nebula-flow`, `diagram-graph`, upgraded `earth`/`sun`/`black-hole`/`saturn`) and mascot `tomhung-cosmic-v1` remain 100% original studio artwork.
