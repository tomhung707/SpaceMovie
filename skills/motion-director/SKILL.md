---
name: motion-director
description: >
  Directs purposeful camera choreography, layered cosmic animations, continuous transitions, and TomHưng motion integration for `cosmic-motion-v1`. Always activate alongside `tomhung-production` when planning shots and authoring `brief.json`.
---

# Motion Director Skill (`cosmic-motion-v1`)

Never let a cosmic short look like a static PowerPoint slide with tiny 5% micro-zooms or a dead camera after frame 44.

## Mandatory Beat Planning (`motionDirectionPlan`)
Before writing `brief.json`, specify a `motionDirectionPlan` beat for every shot:
1. `primarySubject` & `primaryMotionPreset` (from `references/motion-registry-digest.json`)
2. `secondaryMotionPresets` (clouds, corona/lensing shimmer, atmospheric drift, crown bounce)
3. `cameraPreset` & `cameraIntent` (`establish | discover | emphasize | compare | follow | reveal | transition | resolve`)
4. `transitionType` (`camera-zoom | scale-handoff | zoom-through | foreground-wipe | match-position | focus-shift | iris-portal | morph | layer-occlusion`)
5. `tomHungAction` (active acting/prop interaction or purposeful `offscreen`)
6. `motionEventSfx` (`camera-travel`, `scale-reveal`, `space-flyby`, `discovery`, `energy-pulse`, `portal`, `physical-interaction`)

## Camera Rules (Zero Early-Freeze!)
- **NEVER cap camera keyframes at frame < 40/45.** Either use `motionScene.cameraDirector` (evaluates cleanly across the whole `shot.localDurationFrames`) OR use normalized `progress: 0..1` keyframes in `cameraTrack`.
- Every shot MUST move continuously unless it has an explicit `camera-hold` justification (`intentionalHoldReason` / `cameraDirector.justification`, e.g. reading a dense diagram).
- Pair every camera move with a clear viewer intent (`establish`, `discover`, `emphasize`, `compare`, `follow`, `reveal`, `transition`, `resolve`).
- Combine macro/micro transitions smoothly with `sceneGroupId` + `persistObjectIds` + `persistMotionPhase: true` so spinning planets and orbiting moons never reset across cuts.

## Layered Cosmic Life
- **Earth:** always pair `earth-axial-spin` (`primary`) + `cloud-band-drift` (`secondary`) unless a beat explicitly simulates Earth stopping (`expectedRotationRule: "non-rotating"`).
- **Black Hole:** `accretion-disk-spin` + `infall-particle-spiral` + `gravitational-lensing-shimmer` (or `tidal-stretch`).
- **Galaxy:** always use `kind: "galaxy"` with `galaxy-spiral-rotation` — never hand-place 50 static `marble` dots as fake stars.
- **Saturn:** `saturn-ring-rotation` + `saturn-ring-shimmer` for layered ring depth.
- **Comet / Asteroid:** `comet-tail-stream` / `asteroid-tumble`.
- **Scientific Diagrams:** use `kind: "diagram-graph"` with `diagram-draw-on`, `wave-pulse-propagate`, or `vector-flow-pulse`.

## Keep Voice & Readability Clean
- Keep screen-space titles/subtitles in `space: "screen"` so camera zooms/pans never shake subtitles or callouts.
- Throttle discrete `motionEvents` (no SFX triggers inside continuous ambient loops) to keep `>= 12–14 dB` speech clarity headroom.
- Always follow Clean Visual Standard (`showSourceAttribution: false`, `showTechnicalAnnotations: false`, `showDebugOverlay: false`).
