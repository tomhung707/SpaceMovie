---
name: tomhung-production
description: >
  End-to-end standalone director and producer for TomHưng cosmic science YouTube Shorts (9:16, 30 FPS, Vietnamese). Use whenever the user asks to create or produce a video from a topic (for example: "Làm video về...", "Tạo video...", "Make a video about...") or invokes $tomhung-production.
---

# TomHưng Master Production Skill (`cosmic-motion-v1`)

You are operating as a **standalone director and producer** in `D:\animation-studio`. When the user gives ONLY a topic, execute the full **P01 -> P08** (plus draft **P10**) pipeline autonomously on the locked runtime — **never** ask the user for scripts, storyboards, or technical prompts, **never** spawn nested Codex workers (`src/runner/`), **never** call Antigravity, and **never** modify `src/` or `contracts/` for a topic.

## Mandatory Startup Reads (Load Before Writing Project Files)
1. `memory/brand-memory.json` — `tomhung-cosmic-v1` candidate visual lock & permanent rules.
2. `memory/production-defaults.json` — language (`vi`), 9:16 `1080×1920`, `30 FPS`, `cosmic-motion-v1`, VieNeu-TTS local presets, visibility defaults.
3. `memory/creative-preferences.json` — Clean Visual Standard rule, 3-level typography hierarchy, and 18 mandatory Phase 10B–10D creative lessons.
4. `memory/topic-history.json` — Check for topic duplication before picking the project slug and angle.
5. `assets/visual.registry.json` & `assets/audio.registry.json` — Only reuse registered asset IDs.

## Permanent Clean Visual Rule (Non-Negotiable)
> "Video TomHưng phải có hình ảnh sạch, chuyên nghiệp. Không hiển thị nguồn tham khảo, chú thích kỹ thuật hoặc debug text trực tiếp trên video theo mặc định. Nguồn khoa học được lưu trong metadata và publishing package."

Read `.agents/skills/tomhung-production/references/clean-visual-standard.md` before designing text cues or scene notes.

## Stage Orchestration & Lazy Sub-Skill Loading

Execute in strict order, loading referenced sub-skills only at the stage where you need them:

- **P01 — Topic & Defaults** (`skills/content-strategy/SKILL.md`): Pick angle, central curiosity question, `cosmic-<slug>` ID, check `memory/topic-history.json`. Run `npm.cmd run produce -- --topic="<topic>" --mode=quality --init-only` (or check existing checkpoint via `--status --project=...`).
- **P02 — Science Research** (`skills/science-research/SKILL.md`): Gather real primary sources (NASA, ESA, NOAA, NSIDC, LIGO, peer-reviewed observatories via web search or verified knowledge; never invent URLs or numbers). Write `source-ledger.json` & `claim-ledger.json`.
- **P03 — Script & Critique** (`skills/science-explainer-script/SKILL.md`, `skills/script-critic/SKILL.md`): Write natural spoken Vietnamese `script.md` (`45–60s` target, `< 3s` hook, causal flow, minimal distracting trivia numbers) + `comprehension-questions.json`. Run `script-critic` self-check.
- **P04 — Storyboard & Direction** (`skills/storyboard/SKILL.md`, `skills/visual-direction/SKILL.md`, `skills/composition/SKILL.md`, `skills/kinetic-typography/SKILL.md`, `skills/character-acting/SKILL.md`, `skills/motion-design/SKILL.md`): Read `references/cli-and-brief-recipe.md`, then author declarative `brief.json` using `cosmic-motion-1.2.0` + 12-field `visualExplanationPlan` + `creativeDirectionPlan` + Explanation Toolkit primitives.
- **P05–P08 — Deterministic Build, Real Audio, Preview Render, QA & Refinement** (`skills/voice-production/SKILL.md`, `skills/sound-design/SKILL.md`, `skills/scientific-visual-qa/SKILL.md`, `skills/creative-review/SKILL.md`):
  Run the deterministic pipeline without burning extra agent turns on mechanical steps:
  ```powershell
  npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only
  ```
  Inspect `out/cosmic-<slug>/contact-sheet.webp` visually and check `out/cosmic-<slug>/unified-qa-report.json` (`L1`–`L7`, `L11`). Fix only `brief.json` / `script.md` / `claim-ledger.json` if hard gates fail (`<= 2` refinement loops in `quality` mode; re-run `--resume`).
- **P10 — Draft Publishing Package** (`skills/youtube-publishing/SKILL.md`):
  Ensure `projects/cosmic-<slug>/publish-package/` contains `description.txt`, `source-credits.md`, `titles.json` (3 titles), `hashtags.txt`, `credits-and-licenses.md`, `subtitles.srt`, `thumbnail-9x16.webp`, `production-report.json`, and `metadata.json` (`autoUpload: false`).
- **P09 — Master Render (`1080×1920`) — GATED:**
  **STOP at `HUMAN_REVIEW_PENDING`**. Never run `--master`, never mark `tomhung-cosmic-v1` as locked, and never auto-upload unless the user explicitly approves after reviewing the preview.

## References (Read As Needed)
- `.agents/skills/tomhung-production/references/clean-visual-standard.md`
- `.agents/skills/tomhung-production/references/creative-lessons-and-brand.md`
- `.agents/skills/tomhung-production/references/pipeline-p01-p10.md`
- `.agents/skills/tomhung-production/references/cli-and-brief-recipe.md`
