# Architecture & Locked Contracts

## 1. Dependency DAG (Zero Circular Imports)
- `contracts/` — Pure TypeScript + Zod. Imports nothing from `src/`.
- `src/visual/` — Imports ONLY `contracts/`, `react`, `@remotion/noise`, `@remotion/paths`. Never imports `src/audio/`, `src/compiler/`, or `node:*`.
- `src/audio/` — Imports ONLY `contracts/`. Never imports `src/visual/`, `src/compiler/`.
- `src/cache/` — Node-only SHA-256 dependency-hash cache (`node:fs`, `node:crypto`) importing `contracts/cache.schema.ts`.
- `src/compiler/` — Imports `contracts/` (receives `MotionContactExtractor` via dependency injection so the compiler never creates a visual <-> audio cycle).
- `src/composition/` — Thin Remotion integration shell gluing `VisualStage`, `CaptionLayer` (`@remotion/captions`), and `AudioTrackLayer`.
- `src/explorer/` — Vite + `@remotion/player` Style Explorer previewing `Film` with `StylePack` overrides.

## 2. Single Timebase & Frame Validation
- Canonical timebase: `fps = 30` (`contracts/timebase.ts`).
- `durationMsToFrames(ms, fps) = Math.max(1, Math.ceil((ms / 1000) * fps))` (never clips real VO audio).
- `CompiledTimelineSchema` enforces:
  - Every shot's `localDurationFrames === globalEndFrame - globalStartFrame`.
  - Every transition `overlapFrames < min(prev.localDurationFrames, shot.localDurationFrames)`.
  - Every caption token & SFX cue is valid in BOTH **local** (`0 <= frame < shot.localDurationFrames`) and **global** (`0 <= frame < totalFrames`) coordinates.

## 3. Brief -> Storyboard -> Timeline Separation
1. `brief.json`: Narrative intent, style ID, `timingSource` (`synthetic` or `aligned-vo`), shot motions/backgrounds/dialogue, caption styling.
2. `storyboard.json`: Authoritative per-shot `durationFrames` (`audio-vo` when `VoManifest` is present, else `brief-manual`), normalized captions (`@remotion/captions` shape), manual events.
3. `timeline.json`: Resolved global shot spans, transition overlaps, merged contact + manual SFX cues, VO spans, and ducking configuration.

## 4. Cache Invalidation Rules (`.cache/<namespace>/`)
- `reference`: keyed by `videoId`, invalidated by `sha256(videoFile + reaVideoVersion + analyzerSchemaVersion)`.
- `audio-tts`: keyed by `shotId-textHash`, invalidated by `sha256(normalizedText + voiceId + model + params)`.
- `audio-align`: keyed by `shotId-alignHash`, invalidated by `sha256(audioFileHash + normalizedText + alignerId + alignerVersion)`.
- `render-shot`: keyed by `shotId-renderHash`, invalidated by `sha256(compiledShot + stylePackVersion + visualRegistryVersion)`.

## 5. Windows Command Rules
- Do NOT alter PowerShell `ExecutionPolicy`.
- Always invoke `npm.cmd` and `npx.cmd` in PowerShell.
- Chrome path fallback for Remotion headless rendering: `C:\Program Files\Google\Chrome\Application\chrome.exe`.
