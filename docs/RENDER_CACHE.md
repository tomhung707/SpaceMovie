# Incremental Render Cache (`src/render/segment-renderer.ts`)

## Why Segment Caching Exists
Multi-minute HD-2D videos (5–15 min = 9,000–27,000 frames) cannot be re-rendered from scratch when a single shot changes or when rendering stops mid-run.

## Segment Planning & Boundary Transitions
- `planRenderSegments(timeline, options)` groups shots so that **any transition with `overlapFrames > 0` remains fused with its adjacent shot inside the same segment**.
- Segment splits only happen on clean cuts (`transitionIn.overlapFrames === 0`), preventing lost transition frames or duplicate frames on FFmpeg concat.

## Dependency Hash Keys
Each segment's SHA-256 `dependencyHash` covers:
- `engineVersion` (`RENDER_ENGINE_VERSION`)
- `qualityProfile` (`preview` vs `final`), `width`, `height`, `fps`
- `style` + `assetVersions` (style, characters, backgrounds, props used in that segment)
- Normalized segment shot data (`camera`, `lighting`, `vfx`, `motion`, `interaction`, `captions`, `seed`)

Changing a single shot only invalidates the segment containing that shot; unrelated chapters/segments hit cache cleanly.

## Atomic Outputs & Resume
- Segments render muted video-only to `<segId>.<rand>.tmp.mp4` and atomically rename to `<segId>.mp4`.
- `render-manifest.json` updates after every segment so interrupted runs skip all validated cached segments on resume.
- After concatenation (`-c:v copy`), the global 6-track mastered WAV is muxed once with `AAC 192k` + `ffprobe` stream/duration verification.
