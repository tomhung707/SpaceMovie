---
name: space-explainer-style
description: Visual direction and implementation rules for original `cosmic-explainer-v1` flat-vector space and science explainers (9:16 Shorts and 16:9 Landscape).
---

# Space Explainer Style Skill (`cosmic-explainer-v1`)

Use this skill whenever designing, inspecting, or implementing scenes in the `cosmic-explainer-v1` style family.

## 1. Visual Architecture
- **StylePack ID:** `cosmic-explainer-v1` (`renderer: 'svg-cosmic'`, `dimension: '2d'`, `license: 'ORIGINAL-INTERNAL'`).
- **Declarative First:** Express every shot via `shot.cosmicScene` (`CosmicSceneSpecSchema`) inside `brief.json` rather than writing custom per-shot React components.
- **Templates Available:** `starfield-hook`, `scale-compare`, `orbit-diagram`, `light-travel`, `gravity-well`, `cutaway-layers`, `timeline-sweep`, `fact-callout`.
- **Palette Contract:**
  - `paper`: `#0E1438` (deep cosmic sky)
  - `ink`: `#070B1E` (space horizon / dark contrast outline)
  - `ground`: `#182254` (card / ring elevation)
  - `accent`: `#F5A623` (solar energy, key numeric highlights)
  - `secondary`: `#4CC9F0` (planetary/orbital trajectories, unit indicators)
  - `muted`: `#8FA3CC` (grid lines, ticks, subtle labels)

## 2. Determinism & Safety Rules
1. All star positions, photon stream phases, orbital angles, and counter interpolations MUST be pure functions of `(localFrame, durationFrames, fps, seed)`.
2. Never call `Math.random()`, `Date.now()`, or external CSS transitions/animations inside Remotion SVG layers.
3. Never import or copy proprietary mascots (including external yellow cyclops satellite mascots), scripts, or `CC BY-NC` markdown instructions.

## 3. Multi-Aspect Safe Zones
- **9:16 (`1080x1920`):** Keep main scientific diagrams centered vertically around `y = 860..980` within `x = 80..1000`, headlines at `y = 220..360`, and reserve `y >= 1420` strictly for captions and progress bar.
- **16:9 (`1920x1080`):** Place headline/metric cleanly in top-left or centered upper header (`y <= 210`), diagram centered in middle `70%`, and keep bottom `15%` uncluttered for 1–2 line cinematic captions.
- Always preview keyframes at half-resolution (`540x960` or `960x540`) before rendering `1080p`.
