# Camera Director Preset Digest (`cameraDirector` — `cosmic-motion-1.3.0`)

Always author `motionScene.cameraDirector` (evaluates smoothly across the entire VO shot duration) instead of short frame-clamped `cameraTrack` arrays!

## 16 Built-in Presets
- Zooms: `slow-push-in` (1.0→1.14), `dramatic-push-in` (1.0→1.42), `pullback-reveal` (1.35→0.96), `extreme-scale-pullback` (2.8→0.85), `macro-reveal` (1.85→1.05), `zoom-through` (1.0→2.1 into target)
- Pans / Parallax: `horizontal-pan`, `vertical-pan`, `parallax-orbit-2d`, `parallax-drift`
- Tracking / Focus: `subject-tracking` (lock `targetObjectId`), `object-follow` (track + tighten), `focus-shift` (`targetObjectId` → `secondaryTargetObjectId`), `match-position` (transition alignment)
- Settle / Hold: `camera-settle` (payoff overshoot → 1.02), `camera-hold` (**requires non-empty `justification`** — ONLY for dense diagrams/cutaways)

## Example
```json
"cameraDirector": {
  "preset": "focus-shift",
  "intent": "compare",
  "targetObjectId": "tomhung-host",
  "secondaryTargetObjectId": "jupiter-main",
  "fromZoom": 1.12,
  "toZoom": 0.96,
  "easing": "ease-in-out"
}
```
- **cameraIntent:** `establish` | `discover` | `emphasize` | `compare` | `follow` | `reveal` | `transition` | `resolve`
- **Normalized manual track alternative:** set `"progress": 0`..`"progress": 1` on `cameraTrack[]` keyframes so timing scales with real VO length.
