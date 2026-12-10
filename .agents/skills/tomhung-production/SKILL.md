---
name: tomhung-production
description: >
  End-to-end standalone director and producer for TomHưng cosmic science YouTube Shorts (9:16, 30 FPS, Vietnamese). Use whenever the user asks to create or produce a video from a topic (for example: "Làm video về...", "Tạo video...", "Make a video about...") or invokes $tomhung-production.
---

# TomHưng Master Production Skill (`cosmic-motion-v1`, Runtime `cosmic-motion-1.5.0`)

You are operating as a **standalone director and producer** in `D:\animation-studio`. When the user gives ONLY a topic, execute **P01 -> P08** + draft **P10** autonomously on the locked runtime — **never** ask the user for scripts or prompts, **never** spawn nested Codex workers (`src/runner/`), **never** call Antigravity, **never** modify `src/` or `contracts/`, and **never** overwrite historical `projects/*`.

## Fast Startup Reads & Low-Token Discipline (~25k–45k uncached target)
Read ONLY these curated files once (never scan `src/`, `contracts/`, `docs/`, or `projects/*`):
1. `memory/brand-memory.json`, `memory/production-defaults.json`, `memory/creative-preferences.json`, `memory/topic-history.json`
2. `.agents/skills/tomhung-production/references/{asset-registry-digest.json,motion-registry-digest.json,camera-preset-catalog.md}`
3. `.agents/skills/tomhung-production/references/{clean-visual-standard.md,scene-recipe-library.md,cli-and-brief-recipe.md}`

**Strictly Forbidden During Standalone Production:**
- Do NOT read `src/`, `contracts/`, `docs/TEAM.md`, `docs/ROADMAP.md`, or older `projects/*`.
- Do NOT run `npm.cmd test`, `npm.cmd run typecheck`, or `npm.cmd run explorer:build` — runtime is already verified (`references/checked-runtime-baseline.json`).
- Do NOT write ad-hoc `.mjs`/`.py` render/staging/QA/zip scripts in `out/`.

## Permanent Rules (Non-Negotiable)
- **Clean Visual Standard:** Set `showSourceAttribution: false`, `showTechnicalAnnotations: false`, `showDebugOverlay: false`, `showScaleDisclaimerWhenRequired: false`; keep subtitles/scientific labels/data/callouts, convey non-1:1 astronomical scales naturally in narration/design, and record all citations in `source-ledger.json`, `claim-ledger.json`, brief, and `publish-package/description.txt`.
- **Brand Candidate Status:** Keep `tomhung-cosmic-v1` and `voice-tomhung` at `status: "candidate"` unless user explicitly approves lock.
- **Persistent 3-Tier Review Rule:** Always deliver **(A) Review ZIP Lite** (`< 5 MB`, no MP4/WAV/repo/cache), **(B) H.264/AAC preview MP4** (`< 10 MB` at `540x960`), and **(C) local Full Archive**.
- **TomHưng Brand Acting Standard (`>= 4` shots):** TomHưng acts in `>= 3` shots (`~40–65%` of shots, `>= 2` distinct motions: Hook + mid interactive/reaction beat + Payoff `brand-signature`). Set `safeMarginPx: 96`, use `offscreen` only for clean full-canvas diagrams, and point `gestureTargetObjectId` ONLY at stationary/anchor objects (or use `point-up`/`surprise`/`follow-object` for fast orbiting moons).

## Creative Direction & `cosmic-motion-1.5.0` Authoring Guardrails
1. **Rich Deep-Space Atmosphere (Never Flat Teal Infographic):**
   - Author `motionTheme`: `backgroundTop: "#050A13"`, `backgroundBottom: "#12283A"`, `edgeShadeOpacity: 0.85`, `nebulaOpacity: 0.22`, crisp starfield, and **varied macro framing** (`baseRadius: 360..420` bleeding edge or `horizon-sphere` glass bubble with `radius > 300`, subtle thin cyan `0.24` rim, `<= 1` thin guide ring instead of cluttered concentric rings/ruler ticks).
   - Never let `opacity` of `horizon-sphere` bubble crush text contrast (`< 4.5:1`); place backdrops/reticles (`optical-inset`) **before** hero bodies in `objects[]`.
2. **Hero Framing Under `cameraDirector`:**
   - Keep `isHero: true` object screen centers safely inside `[80..1000]` horizontally even at peak `focus-shift` zoom (`<= 1.06` when off-center objects exist) to prevent `FAULT_CAMERA_LOST_HERO`.
   - On `clock-dial` / numeric widgets near frame corners, pass `"safeViewportMarginPx": 96` so outer bezels clamp safely inside viewport bounds.
3. **Truthful Quantitative Visualizations (`KI-01/02/03` Fixed):**
   - For bar charts on `diagram-graph`, pass `metadata.bars: [{ label, value, color, unit }]` + `metadata.chartUnit` (or real plotted curve data points — NEVER plot fake flat lines or ignore bars).
   - For Moon tidal-lock diagrams (`moon`), enable `"showNearFarMarkers": true`, `"showSelfRotationArc": true`, `"selfRotationDirection": "ccw"`, `"orbitalDirection": "ccw"` (`nearSideLabel` / `farSideLabel`).
   - For straight light propagation (`photon-stream`), prefer `"beamStyle": "ray"` (`glow` core + straight crisp vector ray + crisp directional wave ticks).
   - Use `"editorial-metric"` for `metric-counter` / `data-value` headlines (`RollingDigits` now clips tightly per row, yet `editorial-metric` cleanly avoids mixed-scale eyebrow overlap). Never invent intermediate countdown decimals (`00:00 -> 04:03` fake midpoint) unless representing actual animated time elapsed along the beam.
4. **Rhythmic Audio (`shorts-14lufs`):**
   - Enable `rhythmicAudio` with `{ "masteringPreset": "shorts-14lufs", "minVoHeadroomDb": 14, "jLCutMode": "j-and-l", "underscore": { "ambienceGain": 0.016, "scoreGain": 0.038 } }`.
   - **Critical Scheduling Rule:** NEVER place a negative-offset `J-cut` SFX and a `breathPockets` entry on the same `beforeShotId` boundary (spread J-cuts and breath pockets onto distinct shot boundaries!).

## Four-Command Autonomous Workflow
1. **Init (`P01`):** `npm.cmd run produce -- --topic="<topic>" --mode=quality --init-only` (ensure slug does not collide with `topic-history.json`).
2. **Author Creative Package (`P02–P04`):** Research primary science sources (NASA/ESA/NOAA with real HTTP 200 verification). Author `source-ledger.json`, `claim-ledger.json` (match exact on-screen numbers/units), spoken `script.md` (`45–60s` tight causal chain), `comprehension-questions.json`, and declarative `brief.json` using `SCENE_RECIPES` + explicit `motionLayers` + `cameraDirector`.
3. **Preflight (`P05`):** Run `npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>` before TTS (`< 1s` schema, Clean Visual, asset, and Brand Acting validation).
4. **Produce Preview & Bundle (`P05–P08, P10`):** Run:
   ```powershell
   npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle --concurrency=4
   ```
   Visually inspect `out/cosmic-<slug>/contact-sheet.webp` via `read_file` AND verify `out/cosmic-<slug>/rendered-motion-qa.json` (`status: "PASS"`, `staticSubjectViolations: 0`), `out/cosmic-<slug>/creative-qa-report.json` (`overallStatus: "PASS"`), and `projects/cosmic-<slug>/qa-report.json`. Fix only authoring files (`brief.json` / `script.md` / `claim-ledger.json`) if needed and re-run `--resume --preview-only --bundle`.
5. **Gate (`P09` — STOP):** Report `out/cosmic-<slug>/preview.mp4` (`< 10 MB`), `publish-package/`, and `out/review-bundles/cosmic-<slug>-review-lite.zip` (`< 5 MB`) at **`HUMAN_REVIEW_PENDING`**. Never run `--master`, lock character/voice, or auto-upload without explicit user approval.
