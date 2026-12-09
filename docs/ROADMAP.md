# Roadmap

## Gate 0–3 (Shorts MVP — Complete at `f258a16`)
- Remotion vertical composition, 3 original SVG StylePacks (`stickman-original-v1`, `flat-cartoon-v1`, `paper-cutout-v1`), Style Explorer, offline `rea-video` Reference Learning, local `VieNeu-TTS V3 Turbo` + `stable-ts` Vietnamese forced alignment, FFmpeg ducking + `-16 LUFS` loudness mastering, Multi-Agent Task Runner, and `procrastination-60s` end-to-end 1080x1920 MP4.

## Phase 4 — HD-2D Cinematic Long-Form Animation Studio
- **Landscape Target:** 1920x1080 (16:9, 30fps), preview 960x540; initial long-form target 5–8 min, architecture ready for 8–15 min.
- **Visual Style Family:** `cinematic-pixel` (`cinematic-pixel-v1`), sprite-in-3D-diorama using `@remotion/three` + `@react-three/fiber` + `three` (with benchmarked layered 2.5D fallback). Legacy StylePacks remain intact.

### Gate A — Technical Spike
- Lock Phase 4 contracts (`story-bible`, `longform`, `render-cache`, `telemetry`, 16:9 resolution, silent shots, multi-track cinematic audio).
- Build HD-2D canary (10–15s) + 4 motion benchmark clips; benchmark WebGL, fps, CPU/RAM/GPU/VRAM, and determinism.
- Expand VieNeu-TTS narrator/dialogue presets, contact-bound SFX, seamless ambience + multi-section score, SRT/VTT export, and manual-anchor alignment accuracy benchmark.
- Verify zero regression on legacy 2D/2.5D StylePacks.

### Gate B — Cinematic Pilot (`Ngôi làng không được thắp đèn sau nửa đêm`)
- Original 60–90s 16:9 pilot, 10–15 purposeful shots, >=3 camera presets, prop interaction, night lighting + shadows + fog, real VieNeu-TTS, 6-track cinematic audio mix, storyboard contact sheet, 960x540 preview review + fixes, 1920x1080 final MP4, QA & benchmark report.
- **Stop after Gate B for user artistic approval.**

### Gate C — Long-Form Validation (After Gate B Approval)
- Original 5–8 min multi-chapter film reusing Gate B assets; validate incremental segment render cache resume, single-shot invalidation without re-rendering unrelated segments, continuity, wall time, cache hit rate, and output quality.
