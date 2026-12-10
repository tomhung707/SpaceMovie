# TomHưng Production Playbook (Phase 11A)

## Purpose
Operational blueprint from bare topic to verified `HUMAN_REVIEW_PENDING` preview and draft publishing package in `D:\animation-studio`.

## Brand & Creative Pillars
- **Host Character:** `tomhung-cosmic-v1` (`candidate` — asymmetric white body, crisp `#101219` outline, black `T` emblem on front/3-4 views, gold two-peak crown, small dark limbs; zero face additions).
- **Voice Identity:** `narrator-vi-explainer` / `voice-tomhung` (`candidate` local VieNeu-TTS V3 Turbo in `.venv-audio`).
- **Clean Visual Standard:** Zero on-screen agency attributions (`NASA`, `ESA`, `NOAA`, `NSIDC`, `LIGO`), claim IDs, technical notes, or debug overlays in production frames (`contracts/visibility.ts`). All citations live in `source-ledger.json`, `claim-ledger.json`, and `publish-package/source-credits.md`.
- **Three-Level Typography:** Level 1 Primary (hook/data/key takeaway), Level 2 Supporting (planet labels, units, concise `"Không theo tỉ lệ thật"` when required), Level 3 Subtitle (forced-aligned karaoke captions).

## 10-Stage Flow (`P01`–`P10`)
1. `P01 Topic`: Normalize topic, check `memory/topic-history.json`, establish central question & slug `projects/cosmic-<slug>`.
2. `P02 Research` (AI-assisted): Verify primary scientific sources, author `source-ledger.json` & `claim-ledger.json`. Report missing sources honestly; never invent citations.
3. `P03 Script` (AI-assisted): Natural Vietnamese Short (`45–60s` target, `<3s` hook, causal progression, minimal trivia), `script.md` + `comprehension-questions.json` audited via `script-critic`.
4. `P04 Storyboard` (AI-assisted): Declarative `brief.json` with 12-field `visualExplanationPlan`, `creativeDirectionPlan`, Explanation Toolkit objects, distinct `sceneGroupId`s, and Clean Visual cues.
5. `P05 Audio` (Deterministic CLI): VieNeu-TTS V3 Turbo + alignment + semantic SFX/BGM mix + repeat-mix SHA-256 + common-origin `stems/`.
6. `P06 Animatic` (Deterministic CLI): Timeline compilation + low-res Remotion preview (`540×960`, `30fps`) + `4×3` WebP contact sheet.
7. `P07 Quality Control` (Deterministic CLI): `L1` runtime/schema, `L2` Chrome DOM readability, `L3` rig checks, `L4` scientific claim/scale checks, `L5` pacing, `L6` audio loudness/headroom/pronunciation/SFX sync, `L7` 100-point Creative rubric, `L11` Semantic & Clean Visual QA.
8. `P08 Refinement`: Bounded declarative fixes (`--resume`) up to mode loop budget (`fast: 1`, `quality: 2`, `premium: 3`). Stop if hard gate remains unresolved.
9. `P09 Master Render` (Gated): `1080×1920` ONLY after explicit user preview approval (`approve`).
10. `P10 Publishing Package` (Draft only, `autoUpload: false`): `description.txt`, `source-credits.md`, `titles.json`, `hashtags.txt`, `credits-and-licenses.md`, `subtitles.srt`, `thumbnail-9x16.webp`, `production-report.json`, `metadata.json`.
