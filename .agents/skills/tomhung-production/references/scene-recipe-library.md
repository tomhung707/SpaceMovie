# Scene Recipe Library (`cosmic-motion-v1`)

Copy and adapt these 5 verified declarative `motionScene` patterns to save turns and guarantee Clean Visual + TomHưng Brand Acting compliance.

## 1. Character-Led Opening Hook (`character-led-opening`)
- Hero object (`motionLayers`: e.g. `earth-axial-spin` + `cloud-band-drift` or `accretion-disk-spin`, `persistMotionPhase: true`) at `(610, 740)` + `tomhung-host` at `(250, 990)` facing `three-quarter-right`, switching from `curious` (`look-at` / `hold-object`) to `surprised` (`surprise` / `point-right`) around frame `24`, with `cameraDirector: { preset: "slow-push-in", intent: "establish" }`.
- Level 1 concise hook `title` (`<= 4` words, `y: 230..255`). No source/tech/debug cues.

## 2. Character-Interactive Science Beat (`side-by-side-comparison` or `journey-follow-path`)
- Place TomHưng holding a `propKind` (`"magnifying-glass"`, `"ruler"`, `"telescope"`, `"marble"`, `"notebook"`) or `motion: "point-right"` / `"push"` / `"pull"` / `"fly"` with `gestureTargetObjectId` & `lookAtObjectId` pointed at an active visual diagram (`tangent-arrow`, `gravity-wave-ring`, `distance-track`, `clock-dial`).
- Never leave TomHưng `idle-float` beside an inactive sphere.

## 3. Fullscreen Science Diagram / Cutaway (`scientific-cutaway` / `split-screen-comparison` / `fullscreen-science-viz`)
- Omit `tomhung-host` (`hostPresence: "offscreen"`) so `ocean-cutaway`, `diagram-graph`, `split-panel`, `cutaway-disc`, `gravity-grid`, or `photon-stream` fills the middle safe zone (`x: 540, y: 740`, `baseRadius: 210..260`) cleanly with `cameraDirector: { preset: "camera-hold", intent: "compare", justification: "Hold steady so viewer reads layered diagram clearly" }` OR gentle `slow-push-in`.
- Never put on-screen `scale-disclaimer`, `scale-note`, or `notToScaleLabel` badges (`showScaleDisclaimerWhenRequired: false`). When scale differs from 1:1 and could mislead, clarify it naturally in narration or visual design.

## 4. Extreme Scale / Distance Pullback (`extreme-scale-comparison`)
- Pair `distance-track` or `scale-ruler` with giant/tiny cosmic bodies (or `human-silhouette`) and animate `tomhung-host` stepping/shrinking cleanly (`scale` track or `baseRadius: 72..95`) or pointing at the comparison bar (`gestureTargetObjectId`), proving scale visually.

## 5. Character-Led Discovery Payoff (`cause-effect-transformation` or `character-led-opening`)
- Keep the central scientific system visible (e.g., `orbit-ring` + `sun` + `earth`, or `black-hole` + `observer-viewpoint`) alongside `tomhung-host` triggering `"brand-signature"` (`brandSignatureVariant: "crown-bounce"` or `"fly-wave"`) and `emotion: "proud"` while Level 1 payoff headline answers the opening question.
- Never end on an empty backdrop without scientific evidence.
