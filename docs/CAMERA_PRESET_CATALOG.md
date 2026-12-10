# Camera Preset Catalog (`CameraDirectorSpec` — `cosmic-motion-1.3.0`)

All 16 presets evaluate dynamically across the full `shot.localDurationFrames` (using `startRatio..endRatio` with log-space zoom interpolation and smooth `settleRatio`), eliminating the Phase 11B early-freeze bug after frame 44.

| Preset ID | Intent Options | Primary Visual Effect | Ideal Beat Usage |
|---|---|---|---|
| `slow-push-in` | `establish`, `emphasize`, `discover` | Gentle continuous zoom in (`1.0 -> 1.14`) toward focal point | Calm narration opening, building curiosity |
| `dramatic-push-in` | `emphasize`, `discover`, `reveal` | Bold exponential zoom (`1.0 -> 1.42`) with damped settle | Climax reveal, horizon plunge, hero discovery |
| `pullback-reveal` | `reveal`, `compare`, `establish` | Continuous zoom out (`1.35 -> 0.96`) expanding world context | Revealing surrounding system, atmosphere, or companions |
| `extreme-scale-pullback` | `reveal`, `compare` | Log-space pullback across large factor (`2.8 -> 0.85`) | Cosmic scale steps (Earth -> Solar System -> Galaxy) |
| `horizontal-pan` | `compare`, `follow`, `establish` | Lateral tracking pan (`panX` default `±160px`) + mild zoom drift | Side-by-side planet comparison, tangential flight |
| `vertical-pan` | `reveal`, `follow`, `discover` | Vertical rise/descend pan (`panY` default `±190px`) | Ocean depth descent, atmospheric layers ascent |
| `subject-tracking` | `follow`, `discover` | Smoothly locks camera XY onto moving `targetObjectId` | Following orbiting moons, flying probes, comets, TomHưng |
| `object-follow` | `follow`, `transition` | Locks onto `targetObjectId` + progressive zoom tighten | Tracking spacecraft/probe/TomHưng along Bézier path |
| `macro-reveal` | `discover`, `emphasize` | Pulls smoothly from macro surface/detail (`1.85 -> 1.05`) | Starting tight on surface beacon or crater before revealing globe |
| `parallax-orbit-2d` | `establish`, `discover` | Subtle elliptical camera drift (`±70px X, ±40px Y, ±1.5 deg`) | Giving orbital/gravitational fields lush parallax depth |
| `parallax-drift` | `establish`, `resolve` | Steady diagonal cosmic drift with subtle scale flow (`1.02 -> 1.10`) | Ambient deep-space narration without rigid center lock |
| `zoom-through` | `transition`, `reveal` | Accelerating dive (`1.0 -> 2.1`) aimed into `targetObjectId` | Diving directly into black hole, atmosphere, or next scale stop |
| `match-position` | `transition`, `compare` | Slides cleanly onto `targetObjectId` screen alignment for cut handoff | Continuous visual continuity into next shot |
| `focus-shift` | `compare`, `discover` | Smoothly retargets camera from `targetObjectId` to `secondaryTargetObjectId` | Cause-and-effect ("Mặt Trời -> Trái Đất", "TomHưng -> Sao Mộc") |
| `camera-hold` | `establish`, `compare` | Intentional steady lock — **requires explicit `justification`** | Complex static schematic reading (`ocean-cutaway`, dense graph) |
| `camera-settle` | `resolve`, `emphasize` | Enters with slight overshoot zoom (`1.18`) and settles smoothly (`1.02`) | Closing payoff beat, TomHưng brand signature resolution |

## Brief Authoring Example (`brief.json`)
```json
"cameraDirector": {
  "preset": "focus-shift",
  "intent": "compare",
  "targetObjectId": "tomhung-host",
  "secondaryTargetObjectId": "jupiter-shield",
  "fromZoom": 1.12,
  "toZoom": 0.98,
  "amplitude": 1.0,
  "easing": "ease-in-out",
  "settleRatio": 0.14
}
```
