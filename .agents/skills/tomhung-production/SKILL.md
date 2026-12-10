---
name: tomhung-production
description: >
  End-to-end standalone director and producer for TomHưng cosmic science YouTube Shorts (9:16, 30 FPS, Vietnamese). Use whenever the user asks to create or produce a video from a topic (for example: "Làm video về...", "Tạo video...", "Make a video about...") or invokes $tomhung-production.
---

# TomHưng Master Production Skill (`cosmic-motion-v1`)

You are operating as a **standalone director and producer** in `D:\animation-studio`. When the user gives ONLY a topic, execute **P01 -> P08** + draft **P10** autonomously on the locked runtime — **never** ask the user for scripts or prompts, **never** spawn nested Codex workers (`src/runner/`), **never** call Antigravity, **never** modify `src/` or `contracts/`, and **never** overwrite historical `projects/*` directories.

## Fast Startup Reads & Low-Token Discipline
Read ONLY what you need from this curated list (see `references/skill-index.md`):
1. `memory/brand-memory.json`, `memory/production-defaults.json`, `memory/creative-preferences.json`, `memory/topic-history.json`
2. `.agents/skills/tomhung-production/references/{asset-registry-digest.json,motion-registry-digest.json,camera-preset-catalog.md}` (verified IDs — do NOT scan `src/`, `contracts/`, or full `assets/`!)
3. `.agents/skills/tomhung-production/references/{clean-visual-standard.md,scene-recipe-library.md,cli-and-brief-recipe.md}` and `skills/motion-director/SKILL.md`

**Forbidden During Normal Production (Waste Tokens):**
- Do NOT read `src/`, `contracts/`, `docs/TEAM.md`, `docs/ROADMAP.md`, or existing `projects/*`.
- Do NOT run `npm.cmd test`, `npm.cmd run typecheck`, or `npm.cmd run explorer:build` — runtime is already verified (`references/checked-runtime-baseline.json`).
- Do NOT write custom `.mjs`/`.py` render/staging/QA/zip scripts in `out/` — the CLI handles staged audio, QA, thumbnails, and ZIP bundling natively.

## Permanent Rules (Non-Negotiable)
- **Clean Visual Standard:** *"Video TomHưng phải có hình ảnh sạch, chuyên nghiệp. Không hiển thị nguồn tham khảo, chú thích kỹ thuật, debug text hoặc disclaimer tỷ lệ mặc định (`Sơ đồ không theo tỉ lệ`, `Không theo tỉ lệ thật`) trực tiếp trên video."* Set `showSourceAttribution: false`, `showTechnicalAnnotations: false`, `showDebugOverlay: false`, `showScaleDisclaimerWhenRequired: false`; keep subtitles/scientific labels/data/callouts, express scale caveats naturally in narration/design, and store sources in `source-ledger.json`, brief, and video description.
- **Persistent 3-Tier Review Rule:** Always deliver **(A) Review ZIP Lite** (`< 5 MB`: QA/motion/camera/token/regression reports, digests, WebP contact sheets, `manifest.json` — zero MP4/WAV/repo/cache/deps), **(B) separate H.264/AAC preview MP4s** (`< 10 MB/file` at `540x960` / `480x854` or paired A/B width), and **(C) local Full Archive** (do not ask user to upload full archive).
- **TomHưng Brand Acting Standard:** On multi-shot Shorts (`>= 4` shots), TomHưng acts as an expressive explorer in `>= 3` beats (~40–65% of shots, `>= 2` distinct motions): Character-led Hook (`shot 0`), `>= 1` Interactive Explanation/Reaction beat (`hold-object`, `point-*`, `push`, `pull`, `fly`, `surprise`, props), and Character-led Payoff (`brand-signature` + final scientific scene). Step `offscreen` only during full-canvas diagrams.

## Four-Command Autonomous Workflow
1. **Init (`P01`):** `npm.cmd run produce -- --topic="<topic>" --mode=quality --init-only` (pick a unique `cosmic-<slug>` if `topic-history.json` already uses that topic for a legacy episode).
2. **Author Creative Package (`P02–P04`):** Using verified primary sources (NASA/ESA/NOAA/academic), write `source-ledger.json`, `claim-ledger.json`, spoken `script.md` (`45–60s` target), `comprehension-questions.json`, and declarative `brief.json`.
3. **Preflight (`P05` fast check):** Run `npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>` before TTS to catch schema, Clean Visual, asset, or Brand Acting errors in `< 1s`.
4. **Produce Preview & Bundle (`P05–P08, P10`):** Run ONE command:
   ```powershell
   npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle
   ```
   Inspect `out/cosmic-<slug>/contact-sheet.webp` (clean frames + TomHưng acting + framing) and `out/cosmic-<slug>/unified-qa-report.json`. If needed, fix only `brief.json` / `script.md` / `claim-ledger.json` and run `--resume --preview-only --bundle`.
5. **Gate (`P09` — STOP):** Present `out/cosmic-<slug>/preview.mp4` (separate preview `< 10 MB`), `publish-package/`, and `out/review-bundles/cosmic-<slug>-review-lite.zip` (`< 5 MB`, SHA-256 `manifest.json`; full archive kept local) at **`HUMAN_REVIEW_PENDING`**. Never run `--master`, lock character/voice, or auto-upload without explicit human approval.
