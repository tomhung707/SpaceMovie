# Task Queue — Codex Audio (`worker/audio`, `D:\studio-audio`) — Phase 11C: Motion-Event Sound Synchronization

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `tests/audio/`

## Strict Boundaries
- Read `contracts/motion.schema.ts`, `contracts/registry.schema.ts`, `src/audio/motion-sfx-mapper.ts`, `src/audio/audio-qa.ts`, and `assets/audio.registry.json`.
- **DO NOT** edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/explorer/`, `src/render/`, `src/qa/`, `projects/`, `docs/`, or `assets/visual.registry.json`.
- **DO NOT** alter `voice-tomhung` or `narrator-vi-explainer` voice identities or touch TTS synthesis pipelines.
- Reuse existing registered commercial-safe SFX assets in `assets/audio.registry.json` first; only synthesize new original WAV assets in `public/audio/` if a motion-event category has no clear fit (register any new asset with full license/source metadata).

## Tasks

### 1. Expand Motion-to-SFX Mapper (`src/audio/motion-sfx-mapper.ts`)
- Preserve all 6 core `MotionEventType` defaults (`camera-arrival`, `object-reveal`, `scientific-interaction`, `measurement-reveal`, `portal-transition`, `character-reaction`) for full backward compatibility.
- Add `MOTION_CATEGORY_SFX` mapping all 8 `MotionSemanticEventCategory` values (`camera-travel`, `scale-reveal`, `object-transformation`, `space-flyby`, `discovery`, `energy-pulse`, `portal`, `physical-interaction`) via `marker.motionCategory` (when set, `motionCategory` overrides `type`'s default asset unless `sfxAssetId` is explicitly specified).
- Export `motionCategoryForMarker(marker)` or resolve cleanly inside `mapMotionEventMarkersToSfx`.
- Respect existing registered SFX IDs in `assets/audio.registry.json` (verify exact IDs exist before mapping).
- Preserve voice clarity and avoid repetitive audio fatigue:
  - Enforce category-appropriate cooldowns (`camera-travel` / `space-flyby` / `portal` / `portal-transition` share whoosh/sweep cooldown throttling so rapid cuts or continuous camera moves never spam whooshes; `energy-pulse` / `object-reveal` / `discovery` share pop/pulse throttling).
  - Never emit SFX for ambient/continuous background loops (`orbit-continuous`, `nebula-drift`, etc.) unless explicitly punctuated by a discrete `MotionEventMarker`.
  - Cap SFX gain so voice-over maintains `>= 12–14 dB` headroom and deterministic cue ordering remains seek-safe.

### 2. Tests & Verification (`tests/audio/phase11c-motion-sfx.test.ts`)
- Verify every one of the 14 `MotionEventType` values maps to an existing registered SFX asset in `assets/audio.registry.json` without throwing.
- Verify deterministic output ordering when markers are supplied out of order.
- Verify anti-spam cooldowns throttle repeated `camera-travel` / `space-flyby` / `portal` / `energy-pulse` cues cleanly while keeping critical transitions audible.
- Verify gains stay within safe clarity caps (`<= 0.72` non-character, `<= CHARACTER_SFX_MAX_GAIN` for character events).
- Run `npm.cmd run typecheck` and `node --test tests/audio/*.test.ts` in `D:\studio-audio`, then commit cleanly on `worker/audio`.
