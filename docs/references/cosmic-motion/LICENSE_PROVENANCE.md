# Phase 10B License & Provenance Ledger

- **Project:** Animation Studio — Phase 10B Motion Graphics Engine (`cosmic-motion-v1`)
- **Reference Studied:** `https://github.com/lemomo-ai/lemo-opuscar.git`
- **Audited Reference Commit:** `439b98af08b04400f8fd8a8dd19cd773c0c96532`
- **Reference Clone Location (Isolated):** `D:\studio-references\lemo-opuscar`

## 1. Algorithmic Inspiration Under MIT License

The mathematical formulas and structural concepts studied in Phase 10B come strictly from files explicitly licensed under **MIT** in `D:\studio-references\lemo-opuscar\REUSE.toml`:

| Reference File | SPDX License | Licensor | Concepts Studied for Clean-Room TS Implementation |
| --- | --- | --- | --- |
| `core/lib.js` | `MIT` | SecondFirst Pty Ltd (LemoLab) | Fritsch–Carlson monotone cubic spline interpolation (`monotone`), synchronized multi-channel tracks (`track`), analytical damped spring (`spring`), seeded PRNG (`mulberry`), value noise (`vnoise`). |
| `styles/flat-space-explainer/demo/film.js` | `MIT` | SecondFirst Pty Ltd (LemoLab) | Affine world camera `(p - C) * z + viewportCenter`, power-law parallax zoom (`z = cam.z ** f`), log-space exponential zoom, damped wobble (`wob`), width-aware SVG clip wipes (`wipeText`), structured event export (`filmEvents`). |
| `styles/flat-space-explainer/demo/scenes.js` | `MIT` | SecondFirst Pty Ltd (LemoLab) | Expanding circular clip portals (`circleClip`/`lens`), continuous zoom handoffs, scale-matched ending transitions (`finale`), world-anchored dynamic brackets (`mapC`). |
| `styles/flat-space-explainer/demo/flat.js` | `MIT` | SecondFirst Pty Ltd (LemoLab) | Deterministic polar/Catmull-Rom organic contours, two-tone directional lighting clip technique. |
| `core/render/readcheck.mjs` | `MIT` | SecondFirst Pty Ltd (LemoLab) | Time-stepped DOM bounding-box visibility check ensuring labels remain inside viewport and meet minimum reading duration heuristics. |

Clean-room TypeScript modules in `src/visual/motion-engine/` and `src/qa/motion-graphics-qa.ts` carry explicit MIT algorithmic provenance comments while being written natively for Remotion (`React` + SVG + TypeScript `schemaVersion: '2.0'`). No raw JS files from `lemo-opuscar` are copied verbatim into production build inputs.

## 2. Strictly Excluded Components (Zero Copying Confirmed)

1. **`CC-BY-NC-4.0` Documentation & Prompts:** Zero `.md` files (`STYLE.md`, `DEMO.md`, `DIRECTOR.md`, `TECHNIQUE.md`, `FACTS.md`, `README*.md`, `plugin/**/*.md`) and zero prompt files (`prompts/**`, `style_suffix.txt`, `sheets.json`) were copied, quoted, or ingested into `D:\animation-studio`.
2. **Third-Party Characters & Marks:**
   - `Orbi` (`styles/flat-space-explainer/demo/orbi.js`, `heroes.js`) — excluded. Replaced by `guide-probe-v1` (`ORIGINAL-INTERNAL`).
   - `Clawd` (`LicenseRef-Clawd`) and third-party brand UIs (`LicenseRef-ThirdPartyMarks`) — excluded.
   - `CC-BY-4.0` reference posters, stills, and scripts — kept strictly outside `assets/`, `projects/`, and `src/`.
3. **Original Production Assets:** All cosmic vector artwork (`earth`, `sun`, `saturn`, `venus`, `mercury`, `black-hole`, `marble`, `guide-probe-v1`), StylePack `cosmic-motion-v1`, scripts, audio cues (existing `ORIGINAL-INTERNAL` / `ORIGINAL-SYNTH` registry entries + local `VieNeu-TTS V3 Turbo`), and `MOTION_GRAPHICS_BIBLE.md` are 100% original to `D:\animation-studio`.
