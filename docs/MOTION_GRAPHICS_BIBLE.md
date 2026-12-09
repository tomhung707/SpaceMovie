# Motion Graphics Bible (`cosmic-motion-v1`)

- **Version:** `cosmic-motion-1.0.0` (`MOTION_RUNTIME_VERSION`)
- **Dimension / Renderer:** `2.5d` / `svg-motion`
- **Formats Supported:** Mobile `1080×1920` (9:16), Landscape `1920×1080` (16:9), `30 FPS` integer frame timebase
- **Status:** Original clean-room TypeScript + SVG engine integrated with Remotion, VieNeu-TTS V3 Turbo local, forced alignment, `@remotion/captions`, and Production CLI.

---

## 1. Core Architectural Rule: Separate Worlds & Pure Frame Determinism
1. **Strict Space Separation:**
   - **World Space (`depth > 0`):** Celestial bodies, probes, rulers, orbit paths, particle streams, and deformable spacetime grids rendered inside `ParallaxLayer` matrices.
   - **Typography Screen Space (`depth = 0`):** Titles, kickers, counters, and leader-anchored callouts evaluated in crisp screen coordinates via `worldToScreen()` so text stays razor-sharp regardless of camera zoom (`0.05×..100×`).
   - **Subtitle Safe Space (`y > 1400` in 9:16):** Reserved exclusively for `CaptionLayer` (`@remotion/captions` karaoke) and progress indicators so typography and visuals never collide with Shorts UI overlays.
2. **Seek Safety:** Every transform, spline (`monotoneSpline`), analytical spring (`dampedSpring`), wobble (`decayingWobble`), and seeded starfield (`mulberry32`) is a pure function of frame `f` — zero mutable global state and zero wall-clock clocks.

## 2. Camera Grammar (`CameraRig2D`)
- **Affine + Power-Law Parallax:** Layers scale exponentially by depth factor `f` (`z = cam.zoom ** f`, focus shifted toward screen center by `f`). Default depths: `stars: 0.16`, `nebula: 0.42`, `world: 1.0`, `foreground: 1.32`.
- **Log-Space Scaling:** Magnifying transitions (`camera-zoom`, `scale-handoff`, `iris-portal`) default to `zoomSpace: 'log'` so perceived velocity remains uniform across orders of magnitude.
- **Focal Retargeting & Scene Continuity:** Camera keyframes can target world coordinates `(x, y)` or track any dynamic object (`targetObjectId` + `targetOffset`). Adjacent shots sharing `motionScene.sceneGroupId` compile into one atomic render segment so cameras never snap across segment cuts.
- **Anti-PowerPoint Rule:** Do not substitute continuous blind push-in zooms for visual storytelling. Every camera move must establish scale, isolate a clue, bridge scenes, or follow physical motion.

## 3. Persistent Scene Graph & Art Direction
- Declare continuous objects once in `motionTimeline.sharedObjects` and refine tracks per shot in `motionScene.objects`.
- **Distinct Original Visuals (`ORIGINAL-INTERNAL`):**
  - Never fall back to one uniform orange circle for planets/stars. Use `earth`, `sun`, `saturn`, `venus`, `mercury`, `black-hole`, `marble`, `photon-stream`, `gravity-grid`, `scale-ruler`, `particle-field`, and `guide-probe-v1`.
  - Thematic backgrounds shift away from flat solid navy boxes toward multi-stop deep teal, slate indigo, and warm amber/cyan atmospheric gradients with subtle seeded starfields.
- **Guide Probe (`guide-probe-v1`):** Original hexagonal brass-and-cyan scientific drone supporting `idle`, `fly`, `turn`, `look`, `react`, and `inspect` poses synchronized to narrative beats. Do not copy external mascots (`Orbi`, `Clawd`).

## 4. Kinetic Typography & Continuous Transitions
- **Typography:** Prefer `masked-rise`, width-aware `clip-wipe`, `word-stagger`, `line-stagger`, `metric-counter` (`vi-decimal`, `clock-mmss`, `integer`, `ratio`), and `emphasis-pop`. Generous clip padding (`height = 1.91 × fontSize`) protects tall Vietnamese diacritics (`ặ`, `ệ`, `ồ`, `ử`).
- **Vietnamese Dwell Gate:** Readable non-ticking cues must remain unclipped on screen for at least `max(1.2, words / 3.5 + 0.55)` seconds, verified directly in Chromium (`scripts/qa/measure-motion-readability.mjs`).
- **Transitions:** Prefer motivated `match-cut`, `camera-zoom`, `scale-handoff`, `iris-portal`, `morph`, and `layer-occlusion` over repetitive crossfades.

## 5. Audio-Motion Synchronization Discipline
- Emit high-signal semantic markers (`camera-arrival`, `object-reveal`, `scientific-interaction`, `measurement-reveal`, `portal-transition`, `character-reaction`) compiled through `src/audio/motion-sfx-mapper.ts`.
- Enforced cooldowns (`whoosh >= 24 frames`, `pop >= 18 frames`, global `>= 8 frames`) and gain caps prevent repetitive whoosh/pop spam so VieNeu-TTS narration remains effortless to follow at `-16 LUFS`.
