# Camera Director Preset Digest (`cameraDirector` — `cosmic-motion-1.5.0`)

Always author `motionScene.cameraDirector` (evaluates smoothly across the entire VO shot duration) instead of short frame-clamped `cameraTrack` arrays! Phase 12C–12E expand camera zoom bounds to `[1e-16, 1e6]` (log-space) and add optional `directorMode` (`auto`, `dolly-in`, `dolly-out`, `controlled-overshoot-settle`, `retarget`) and `settleOvershoot` (`0..0.5`).

## 16 Built-in Presets & Cross-Topic Gate Status
- **Validated (`>= 2` Phase 12C/12D/12E cosmic topics):**
  - `slow-push-in` (`universe-regression`, `moon-same-face`, `saturn-float`, `phase12e-universe-recovery`)
  - `pullback-reveal` (`universe-regression`, `moon-same-face`, `saturn-float`, `phase12e-moon-saturn-canary`)
  - `macro-reveal` (`moon-same-face`, `saturn-float`, `phase12e-universe-recovery`)
  - `extreme-scale-pullback` (`universe-regression`, `phase12e-universe-recovery`)
  - `horizontal-pan` (`moon-same-face`, `phase12e-moon-saturn-canary`)
  - `focus-shift` (`moon-same-face`, `phase12e-universe-recovery` — keep zoom `<= 1.06` or center offscreen margin safe so secondary heroes remain in frame!)
- **Candidate (`< 2` cross-topic runs so far — usable declaratively):**
  - Zooms: `dramatic-push-in`, `zoom-through`
  - Pans / Parallax: `vertical-pan`, `parallax-orbit-2d`, `parallax-drift`
  - Tracking / Focus: `subject-tracking`, `object-follow`, `match-position`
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
