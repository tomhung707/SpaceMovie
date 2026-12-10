# Camera Director Preset Digest (`cameraDirector` — `cosmic-motion-1.4.0`)

Always author `motionScene.cameraDirector` (evaluates smoothly across the entire VO shot duration) instead of short frame-clamped `cameraTrack` arrays! Phase 12C expands camera zoom bounds to `[1e-16, 1e6]` (log-space) and adds optional `directorMode` (`auto`, `dolly-in`, `dolly-out`, `controlled-overshoot-settle`, `retarget`) and `settleOvershoot` (`0..0.5`).

## 16 Built-in Presets & Cross-Topic Gate Status
- **Validated (`>= 2` Phase 12C/12D cosmic topics):**
  - `slow-push-in` (`universe-regression`, `moon-same-face`, `saturn-float`)
  - `pullback-reveal` (`universe-regression`, `moon-same-face`, `saturn-float`)
  - `macro-reveal` (`moon-same-face`, `saturn-float`)
- **Candidate (`< 2` Phase 12C/12D topics so far — usable declaratively, audit again in Phase 12E):**
  - Zooms: `dramatic-push-in`, `extreme-scale-pullback` (used in `universe-regression`), `zoom-through`
  - Pans / Parallax: `horizontal-pan` (used in `moon-same-face`), `vertical-pan`, `parallax-orbit-2d` (used in `moon-same-face`), `parallax-drift`
  - Tracking / Focus: `subject-tracking`, `object-follow`, `focus-shift`, `match-position`
  - Settle / Hold: `camera-settle`, `camera-hold` (**requires non-empty `justification`** — ONLY for dense static diagrams)

## Example (`cosmic-motion-1.4.0`)
```json
"cameraDirector": {
  "preset": "pullback-reveal",
  "directorMode": "controlled-overshoot-settle",
  "settleOvershoot": 0.08,
  "intent": "establish",
  "targetObjectId": "hook-saturn",
  "fromZoom": 1.18,
  "toZoom": 0.95,
  "easing": "smoothstep"
}
```
- **cameraIntent:** `establish` | `discover` | `emphasize` | `compare` | `follow` | `reveal` | `transition` | `resolve`
- **Normalized manual track alternative:** set `"progress": 0`..`"progress": 1` on `cameraTrack[]` keyframes so timing scales with real VO length.
