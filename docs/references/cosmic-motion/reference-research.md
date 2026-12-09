# Phase 10C — Reference Research & Practical Studio Mapping

**Research Date:** `2026-12-10`  
**Owner:** Antigravity Lead (`D:\animation-studio`)  
**Policy:** Study principles, physics-grounded visuals, and MIT motion math only. Never copy proprietary mascots (`Orbi`, `Clawd`), copyrighted art/scripts, or `CC BY-NC 4.0` markdown/prompts.

---

## 1. Verified Primary & Educational Sources

| Topic | Source | Canonical Verified URL | Accessed | Core Takeaway | Concrete Studio Mapping |
|---|---|---|---|---|---|
| **Visual Language & Film Grammar** | Khan Academy & Pixar (*Pixar in a Box: Storytelling*) | `https://www.khanacademy.org/computing/pixar/storytelling` | `2026-12-10` | Shape language builds personality; silhouette must read cleanly without interior detail; staging & beats guide attention visually before dialogue. | `TomHưng Cosmic` silhouette (`#FFFFFF` blob + two-peak `#FFD42A` crown + black `T` emblem); 8 composition families + `narrativePurpose` / `expectedVisualPayoff` per beat. |
| **12 Principles of Animation** | Thomas & Johnston (*The Illusion of Life* synthesis) | `https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation` | `2026-12-10` | Volume-preserving squash/stretch, anticipation, follow-through/overlapping action (crown & limbs lag body), arcs, staging, secondary action, timing, appeal. | `tomhung-rig.ts` damped spring crown pivot + arm arc FK/IK + bounded squash (`<= 0.16`) + anticipation before jump/fly/point + motion blending. |
| **Multimedia Learning (12 Principles)** | Richard E. Mayer (UCSB Cognitive Theory of Multimedia Learning) | `https://psych.ucsb.edu/people/faculty/richard-mayer` | `2026-12-10` | **Coherence** (zero clutter), **Signaling** (focus viewer eye), **Spatial & Temporal Contiguity** (labels near graphic, animation synced to speech), **Redundancy avoidance** (don't read slide verbatim), **Personalization & Modality**. | Eliminate slide bullet walls; world-anchored leader-lines near objects; sync reveals to `emphasisWord` timestamps; keep TomHưng as visual guide interacting with diagrams. |
| **Vertical Retention & Shorts Format** | YouTube Creators — Shorts (`create/shorts` & Help) | `https://www.youtube.com/creators/create/shorts/` ; `https://support.google.com/youtube/answer/10343433` | `2026-12-10` | Instant 0–3s hook (no long brand intro), mobile-safe center column clearing bottom UI/captions & right-edge buttons, rhythmic visual pattern changes tied to ideas, clean payoff/loop. | Brand signatures constrained to `0.5–1.5s`; mobile-safe caption & callout zones (`top <= 1420px`, clear right-rail); semantic beat evolution every ~2–5s. |
| **Clean-Room Motion Math** | `lemomo-ai/lemo-opuscar` MIT files only (`D:\studio-references\lemo-opuscar`, commit `439b98af`) | Isolated local MIT audit (`docs/LEMO_OPUSCAR_TECHNICAL_AUDIT.md`) | `2026-12-10` | Fritsch-Carlson monotone splines, analytical springs, log-space zoom interpolation, affine camera rig + depth parallax, width-aware clipping, measured readability dwell. | Already adapted cleanly into `src/visual/motion-engine/{math,camera,typography,transitions}.ts` (`ORIGINAL-INTERNAL`); extended in Phase 10C for unified `text+subtext` dwell + character rig anchoring. |
| **Lunar Tidal Locking (Generalization B6)** | NASA Science (*Moon Facts*, *Tidal Locking*, *NSSDC Moon Fact Sheet*) | `https://science.nasa.gov/moon/facts/` ; `https://science.nasa.gov/moon/tidal-locking/` ; `https://nssdc.gsfc.nasa.gov/planetary/factsheet/moonfact.html` | `2026-12-10` | Moon's rotation period (`27.3217 d` = `655.720 h`) equals its orbital revolution (`27.3217 d`) — synchronous tidal locking keeps near side facing Earth; eccentricity (`0.0549`) & obliquity (`6.68 deg`) cause libration (~59% visible over time). | Benchmark 6 source & claim ledgers + rotating lunar landmark face tracking synchronously around Earth. |

---

## 2. Translation from Theory to Code, Schema & QA

1. **Anti-Slideshow Schema (`contracts/motion.schema.ts`):** Every beat declares `heroObject`, `focalTarget`, `compositionFamily`, `colorAndLighting`, `cameraAction`, `transitionIntent`, and `expectedVisualPayoff` — turning visual layout from ad-hoc coordinates into validated storytelling structure.
2. **Mayer Signaling + Spatial Contiguity -> Level 2 & 3 QA:** Labels attach via `anchorObjectId` or targeted composition slots; Level 2 Rendered Visual QA detects when TomHưng or labels occlude each other, and Level 3 checks gesture target distance error (`data-tomhung-gesture-error-px`).
3. **Multimedia Redundancy Removal -> Level 5 & 7 Creative QA:** Visual callouts present concise 2–6 word anchor labels, numerical counters, or diagrams while TomHưng + narration explain *why* and *how* causality unfolds.
4. **Pixar Film Grammar -> Camera Direction:** `CameraKeyframeSchema` pairs zoom/pan tracks with intentional holds (`intentionalHoldReason`) so the viewer is never shaken by unmotivated continuous camera drift.
