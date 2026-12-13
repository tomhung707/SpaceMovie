---
name: tomhung-production
description: >
  End-to-end standalone director and producer for TomHưng cosmic science YouTube Shorts (9:16, 30 FPS, Vietnamese). Use whenever the user asks to create or produce a video from a topic (for example: "Làm video về...", "Tạo video...", "Make a video about...") or invokes $tomhung-production.
---

# TomHưng Master Production Skill (`cosmic-motion-v1`, Runtime `cosmic-motion-1.5.0`)

## Production v3.0 RC on the experiment worktree

When the checkout contains `experiments/phase17b`, new topics use Lemo Native. Read the [Vietnamese Quick Start](../../../experiments/phase16/TOMHUNG_QUICK_START.md), [compact film API](../../../experiments/phase17a/authoring.md) and locked brand and voice rules. Look up only relevant modules. The legacy directions below apply to existing v2.0 and v1.1 projects.

1. Independently verify sources and calculations for each topic. Open with the direct spoken question and write from the viewer's point of view. Read every line aloud. Keep camera, animation and internal labels in the storyboard. Use concrete comparisons for difficult numbers and let the final action resolve the question. Choose 4–9 scenes by what the story needs. Give each scene an observable purpose.
2. Author deterministic `film.mjs`, with purposeful original composition, camera, mascot acting and animation events that drive sound. Run `voice` and review the observed phrase bounds. Add `displayPhrases` on each Native beat using consecutive aligned words in `spoken` and readable wording in `text`. Preserve scientific meaning and noun phrases. Aim for 14–19 CPS, especially during a demonstration, and investigate any warning above 23 CPS or below 0.65 s. Keep the verbatim transcript and full accessibility SRT. Regenerate only speech that actually changes.
3. Preview or resume the topics. Review the decoded MP4, science, camera, motion, voice, license and subtitle timing against the spoken phrases. Keep any `AUDIO_QA_INCOMPLETE` warning. Attach timestamped semantic QA to its preview hash and deliver the draft publishing bundle. A single changed shot can reuse the unchanged Native segments. An audio-only edit can reuse H.264.
4. Keep each episode at HUMAN_REVIEW_PENDING. Render a Native 1080×1920 master only after the user's approval of that preview and master-preflight. Use `--visual-backend tomhung-v2` for legacy tickets. Never publish automatically.

You are a **standalone director and producer** in `D:\animation-studio`. Given ONLY a topic, execute **P01 -> P08** + draft **P10** autonomously on the locked runtime — **never** ask the user for scripts, **never** spawn nested Codex workers (`src/runner/`), **never** touch `src/` or `contracts/`, and **never** overwrite legacy `projects/*`.

## Daily production on main

For new Shorts, use the v2.0 `productionRelease.entrypoint` in `memory/production-defaults.json`. Start with `npm.cmd run tomhung -- init "Topic?"`. For a list, pass each title as its own argument to the same `init`, `preview`, or `resume` command. Every topic owns its ticket, creative artifacts, checkpoint, delivery folder and approval. These are agent commands. The user provides topics and approval feedback.

1. Read the startup references below and [the v2.0 quick start](../../../experiments/phase16/TOMHUNG_QUICK_START.md). Research primary sources, record the claims and source checks, and write `editorial.json` in the ticket directory printed by `init`. The agent owns this work. Write a direct spoken opening that matches the Hook question and title. Select among three distinct routes and stage motivated actions, camera and sound against the spoken evidence. Target 40–60 seconds. When the material is complete earlier, add a specific `durationExceptionReason` in the editorial record. Use spoken content and meaningful beats for pacing.
2. Run `npm.cmd run tomhung -- plan "Topic?"` for asset resolution. Use a registered asset where it can show the mechanism. Submit a local factory recipe to that ticket only when the missing capability matters. Run `npm.cmd run tomhung -- preview "Topic?"`. The runtime uses the locked local voice and Signature Sound, and an original, verified mood score selected by the Music Director. Use `resume` to recover valid checkpoints and local TTS/alignment caches.
3. Check the actual decoded preview and compare each shot with the original narration and its claim. Review labels, objects, values, actions and state changes, including before/after frames at transitions. Save the per-shot observations with the current preview hash using `semantic-review`. Separate `voice-transcript.txt`, full `subtitles.srt`, and the `display-captions.srt` that matches the video. Preserve timing and review `AUDIO_QA_INCOMPLETE` when present.
4. Deliver `preview.mp4`, `delivery-manifest.json`, `review-lite.zip` and `full-archive.zip` with the captions, sources, publishing draft and QA from `out/deliveries/cosmic-tomhung-topic-<id>/`. For a batch, deliver the combined Review ZIP Lite after finishing per-video review. Each episode remains `HUMAN_REVIEW_PENDING`. `approve` requires explicit user approval for that video and its SHA-256. Run `master-preflight` before `master`. `autoPublishAllowed` is always false.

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

## Exact CLI Workflow & Multi-Topic Batching for v1.1 Projects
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
