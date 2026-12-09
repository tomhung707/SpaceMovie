# HD-2D Cinematic Long-Form Architecture (`cinematic-pixel`)

## 1. Core Pipeline
`StoryBible` + `LongformFilm` (`Film -> Chapter -> Scene -> Shot -> Beat`) -> Deterministic `Brief` v2.0 -> Authoritative `VieNeu-TTS` + `stable-ts` `VoManifest` (spoken shots) + Brief duration constraints (silent shots) -> `Storyboard` -> `CompiledTimeline` (`1920x1080 @ 30fps`) -> Boundary-safe Incremental Segment Render -> Global 6-track Audio Master Mux -> `final-1920x1080.mp4`.

## 2. Dual Rendering Pathways
1. **Legacy 2D/2.5D Shorts (`dimension: '2d' | '2.5d'`, `renderer: 'svg'`):**
   - Rendered via `<svg>` in `src/composition/Film.tsx` -> `VisualStage`. Unchanged for zero regression.
2. **HD-2D Cinematic (`dimension: 'hd-2d'`, `renderer: 'hd2d-three' | 'hd2d-25d'`):**
   - Routed directly inside `<AbsoluteFill>` in `Film.tsx` -> `<Hd2dStage>`.
   - Primary backend (`hd2d-three`): `@remotion/three` `<ThreeCanvas>` + `@react-three/fiber` v9 + `three` miniature 3D diorama with `NearestFilter` pixel sprite billboards/planes, directional shadows, dynamic point lights (lantern/candle/moonlight), exponential fog, and post vignettes.
   - Benchmarked fallback (`hd2d-25d`): multi-plane 2.5D parallax CSS/canvas stage preserving deterministic frame parity if headless WebGL encounters driver instability.

## 3. Timebase & Determinism
- Single integer frame timebase (`30 fps`), with exact `frame <-> ms` conversions via `contracts/timebase.ts`.
- All motion kinematics, sprites, particle drifts, wind sway, lighting flickers, and camera curves are pure functions of `(localFrame, durationFrames, fps, seed)`. No wall-clock timers or unseeded `Math.random()`.
- Seeking any frame `F` in Style Explorer (`@remotion/player`), `remotion still`, or `render-longform.ts` produces identical deterministic visuals.
