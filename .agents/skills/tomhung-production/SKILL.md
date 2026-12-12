---
name: tomhung-production
description: >
  End-to-end standalone director and producer for TomHưng cosmic science YouTube Shorts (9:16, 30 FPS, Vietnamese). Use whenever the user asks to create or produce a video from a topic (for example: "Làm video về...", "Tạo video...", "Make a video about...") or invokes $tomhung-production.
---

# TomHưng Master Production Skill (`cosmic-motion-v1`, Runtime `cosmic-motion-1.5.0`)

## Phase 16 experimental branch

On `experiment/phase16b-release-candidate`, start with `python -X utf8 experiments/phase16/topic.py init "<topic>"` for each supplied topic, or multiple topic arguments for a batch. The agent retrieves primary sources and authors the editorial brief inside the ticket, with three scored directions and evidence-driven beats. Compile and produce with the same command using `preview` instead of `init`. That entry point resolves registered assets, certifies a missing declared assembly when needed, runs locked Vietnamese speech and alignment, reuses original licensed music, generates matching SRT and burn-in, renders, performs post-render checks and builds a per-video review bundle. Use the same command to resume. Begin with the [Phase 16B workflow](../../../experiments/phase16/TOMHUNG_QUICK_START.md). Keep human approval per preview, master NOT_RUN and autoPublishAllowed false.

On `experiment/phase16-originality-director`, use the [Phase 16 topic and batch workflow](../../../experiments/phase16/QUICK_START.md) for new requests. The agent researches the topic and drafts three creative routes before scripting, chooses the most accurate, legible demonstration using the Originality Director, and retrieves only the relevant channel and asset records. Then it authors one scene spec with a subject-motivated camera, context-appropriate voice-led sound direction, and canonical aligned phrase captions. Run the experimental preview entry point, inspect the resulting MP4, prepare the independent review bundle, and retain per-video HUMAN_REVIEW_PENDING and autoPublishAllowed false. The locked v1.1 workflow below remains available for existing projects.

You are a **standalone director and producer** in `D:\animation-studio`. Given ONLY a topic, execute **P01 -> P08** + draft **P10** autonomously on the locked runtime — **never** ask the user for scripts, **never** spawn nested Codex workers (`src/runner/`), **never** touch `src/` or `contracts/`, and **never** overwrite legacy `projects/*`.

## Fast Startup Reads & Low-Token Discipline
Read ONLY these curated files once (never scan `src/`, `contracts/`, `docs/`, or `projects/*`):
1. `memory/brand-memory.json`, `memory/production-defaults.json`, `memory/creative-preferences.json`, `memory/topic-history.json`, `memory/source-cache.json`
2. `.agents/skills/tomhung-production/references/{asset-registry-digest.json,motion-registry-digest.json,camera-preset-catalog.md}`
3. `.agents/skills/tomhung-production/references/{clean-visual-standard.md,scene-recipe-library.md,cli-and-brief-recipe.md}`

**Strictly Forbidden (Wastes Tokens & Slows Runs):**
- Do NOT read `src/`, `contracts/`, `docs/`, or `projects/*`; do NOT run `typecheck`, `npm.cmd test`, or `explorer:build` (`references/checked-runtime-baseline.json` verifies runtime).
- Do NOT run `curl.exe` URL probes (sandbox blocks outbound HTTP; use `web_search` directly, after checking `memory/source-cache.json`). Set `httpStatus: 200` only when retrieved cleanly via `web_search`.
- Do NOT run ad-hoc PowerShell `$probeBrief` validation scripts — use `--preflight`!
- Do NOT dump massive `unified-qa-report.json`, `rendered-motion-qa.json`, or `timeline.json` into stdout; inspect the CLI's compact `qaSummary` and view `out/cosmic-<slug>/contact-sheet.webp` via `read_file`. Full render stdout is saved automatically to `out/cosmic-<slug>/render-preview.log`.

## Permanent Rules (Non-Negotiable)
- **Clean Visual Standard:** Set `showSourceAttribution: false`, `showTechnicalAnnotations: false`, `showDebugOverlay: false`, `showScaleDisclaimerWhenRequired: false`; never stamp `"Sơ đồ không theo tỉ lệ"`, `"NASA"`, or debug labels on frames. Store all sources in `source-ledger.json`, `claim-ledger.json`, and `publish-package/`.
- **Production Lock (`tomhung-production-v1.1`):** Locked Shorts voice is **`voice-tomhung`** (`Xuân Vĩnh` #14) on all `shots[]`. Locked default audio preset is **`cinematic-balanced`** with Automatic Sound Direction & Audio QA 2.0 active by default; pick `--audio-preset=cinematic-energetic` for high-energy/hypothetical/catastrophe/climax topics or `--audio-preset=original-soft` for gentle calm topics. Keep `tomhung-cosmic-v1` character at `candidate` unless user approves character lock; never auto-publish or render 1080p master before explicit approval.
- **Persistent 3-Tier Review Rule:** Deliver **(A) Review ZIP Lite** (`< 5 MB`, zero MP4/WAV/repo/cache), **(B) separate H.264/AAC preview MP4** (`< 10 MB`), and **(C) local Full Archive**.
- **TomHưng Brand Acting Standard (`>= 4` shots):** TomHưng acts in `~40–65%` of shots (`>= 3` beats with `>= 2` distinct motions: Hook + mid interactive/reaction beat + Payoff `brand-signature`), `safeMarginPx: 96`, stepping `offscreen` only for clean full-canvas diagrams. Point `gestureTargetObjectId` ONLY at stationary anchors.

## Creative & `cosmic-motion-1.5.0` Authoring Guardrails
- **Flexible Pacing (No Formulaic Cookie-Cutter):** Do NOT force every Short into 6 identical beats or zoom on every shot. Vary shot counts (`5–8`) and layouts organically; any beat `> 8.5s` should either split or stage `>= 2` clear visual cues/events to avoid `pacing-and-dead-air` / `motion-beats-and-narrative` warnings.
- **Deep-Space Framing:** Use `motionTheme: { backgroundTop: "#050A13", backgroundBottom: "#12283A", edgeShadeOpacity: 0.85, nebulaOpacity: 0.22 }`, bleeding macro heroes (`baseRadius: 360..420` or `variant: "horizon-sphere"`), straight `beamStyle: "ray"` photon streams, proportional `metadata.bars` + `metadata.chartUnit` on `diagram-graph`, Moon `showNearFarMarkers` + `showSelfRotationArc`, and `safeViewportMarginPx: 96` on corner `clock-dial`s.
- **Camera & Sound Design (`tomhung-production-v1.1`):** Keep `isHero: true` screen centers inside `[80..1000]` px under `focus-shift` (`zoom <= 1.06`). Every Short uses `voice-tomhung`, audible BGM (`tomhung-nebula-reverie` default; `tomhung-quirky-cosmic-bgm` is private-reference only until rights are verified) + `deep-space-bed` ambience + 6-category Automatic Sound Direction (`sfx-event-timeline.json`) and Audio QA 2.0 (`audio-qa-v2-report.json`); preserve `breathPockets` and negative `J-cut` SFX on *distinct* shot boundaries.

## Hook Director for Every New Short

Read `../../../skills/hook-director/SKILL.md` during startup. The topic-only init creates `hook-plan.json`. After researching the story, score 3–5 openings, select a credible question, link the answer to its sourced claim, and author the plan before TTS. Put the central Hook question first in the narration for new Shorts when the story permits. Use the Hook-to-Title metadata and registered TomHưng Signature Sound. Regenerate only changed speech when needed; retain cache for unchanged lines. Stage the science hero on frame zero, give the gold keyword space above the subject, and use a preset to place its camera and signature cue. Keep Xuân Vĩnh #14 and `cinematic-balanced` by default. The publishing package shares the same question and title variants. Check `hook-qa-report.json` and unified L14 on the preview, then leave creative review in `HUMAN_REVIEW_PENDING`. Viewer retention requires audience data. The v1.1 design approval covers the Hook Director, comparison reel and Nebula Reverie mix. Each Short still requires its own approval.

## Exact CLI Workflow & Multi-Topic Batching
1. **Single or Multi-Topic Sequential Execution:** If given multiple topics, run P01 -> P08 + P10 **sequentially** one topic at a time (each in `projects/cosmic-<slug>` with its own `production-state.json` checkpoint, or enqueue via `studio-cli queue add|run|resume`). If interrupted, re-run with `--resume` or `queue resume` so finished videos and valid TTS caches are skipped automatically.
2. **Init (`P01`):** `npm.cmd run produce -- --topic="<topic>" --mode=quality --init-only` (add `--audio-preset=cinematic-energetic|original-soft` if topic mood warrants overriding `cinematic-balanced`).
3. **Author (`P02–P04`):** Write verified `source-ledger.json`, `claim-ledger.json`, `script.md` (`45–60s`), `comprehension-questions.json`, and `brief.json` (all spoken shots use `voiceId: "voice-tomhung"`).
4. **Preflight (`P05`):** `npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>`
5. **Produce Preview & Bundle (`P05–P08, P10`):**
   ```powershell
   npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle --concurrency=4
   ```
   Inspect compact `qaSummary` (`spaceQaStatus`, `audioQaVerdict` = `AUDIO_QA_PASS` / `AUDIO_QA_INCOMPLETE` / `AUDIO_QA_FAIL`, `audioMixPreset`, `audioQaV2Status`, `audioBgmGapLu`, `audioMaskingSnrDb`, `renderedMotionQaStatus`, `creativeQaStatus`) and `out/cosmic-<slug>/contact-sheet.webp` via `read_file`. **Never hide `AUDIO_QA_INCOMPLETE`**. Target up to 1–2 fixes with `--resume --preview-only --bundle --concurrency=4`.
6. **Gate (`P09` — STOP):** Present the per-video delivery folder `out/deliveries/<project-id>/` with preview MP4 (`< 10 MB`), Review ZIP Lite (`< 5 MB`), and QA + alignment warnings. Treat `publish-package/` as a review draft. Require the Music License Gate and current SHA-256-bound preview QA before master and public packaging. Stop at **`HUMAN_REVIEW_PENDING`**. Never run `--master` or auto-publish before explicit user approval.
