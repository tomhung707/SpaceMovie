---
name: cinematography
description: Direct CameraRig2D with motivated shot scales, log-space zooms, focus/scale handoffs, and intentional static holds without aimless drifting.
---
# Cinematography Skill

- **Purpose:** Ensure every `cameraTrack` move serves narrative focus, scale comprehension, or smooth transition continuity.
- **Input / Output:** Input: scene objects & focal targets -> Output: `CameraKeyframe[]` + `transitionIntent` + `intentionalHoldReason`.
- **Workflow:** Pick shot scale (`establishing`, `medium`, `close-up`, `extreme-close-up`) -> set `targetObjectId` -> use `log` zoomSpace for large scale jumps -> arrive cleanly (`0` velocity) before key text reads -> hold purposefully when needed.
- **Decision Rules:** Ban unmotivated back-and-forth zoom oscillation; do not warp perceived physical speed (e.g. photon travel) with misleading exponential spikes; keep hero in viewport unless explicitly exiting.
- **Good / Bad Examples:** Good: `pull-out-reveal` (`log-zoom` from `2.4x` marble to `0.58x` `1.74 m` Sun + human reference) settling into static hold. Bad: drifting zoom `1.0 -> 1.07 -> 1.0` on every shot regardless of content.
- **Quality Checklist:** All `targetObjectId`s exist; monotone/smooth arrival; hero visibility preserved; hold reasons documented.
- **References:** `docs/CINEMATIC_MOTION_BIBLE.md`, `src/visual/motion-engine/camera.ts`.
- **Production Integration:** Evaluated deterministically in `camera.ts` and verified in Level 3 Trajectory QA & `FAULT_CAMERA_LOST_HERO`.
