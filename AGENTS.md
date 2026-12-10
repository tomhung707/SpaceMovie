# Animation Studio — Contributor & Standalone Production Rules

## 1. Architecture & Scope
- Original 2D/2.5D Shorts (`cosmic-motion-v1` via Remotion + deterministic SVG) and original 16:9 HD-2D long-form (`@remotion/three` + pixel sprites) in `D:\animation-studio`.
- Never use Roblox, paid external video-gen APIs, or paid TTS APIs. Preserve `docs/TEAM.md` ownership boundaries and `docs/ROADMAP.md` gates.
- Animation must be a pure function of `frame` with seeded randomness. Use existing registered assets (`assets/visual.registry.json`, `assets/audio.registry.json`) before creating new ones.
- Audio timing from forced alignment is authoritative for spoken shots (`VoManifest`); never claim manual/synthetic timings are aligned to voice. Keep captions inside mobile `9:16` / landscape `16:9` safe zones.

## 2. Standalone TomHưng Production (`tomhung-production` Master Skill)
- When asked to make a TomHưng science YouTube Short from a topic (e.g. `"Làm video về..."`), **automatically activate `.agents/skills/tomhung-production/SKILL.md`** (or invoke `$tomhung-production`).
- Read `memory/brand-memory.json`, `memory/production-defaults.json`, `memory/creative-preferences.json`, `memory/topic-history.json`, and `.agents/skills/tomhung-production/references/{asset-registry-digest.json,motion-registry-digest.json,camera-preset-catalog.md,scene-recipe-library.md,clean-visual-standard.md,cli-and-brief-recipe.md}` before authoring project artifacts (`source-ledger.json`, `claim-ledger.json`, `script.md`, `comprehension-questions.json`, `brief.json`).
- **Low-Token & Runtime Lock Rule:** Treat `src/` and `contracts/` as read-only during standalone video production. Never modify runtime code, never overwrite historical `projects/*`, never write ad-hoc helper scripts in `out/`, never run full `typecheck`/`test`/`explorer:build` for a topic (runtime baseline is pre-verified), never spawn Codex workers (`src/runner/`), and never render 1080p masters or upload before explicit human approval (`HUMAN_REVIEW_PENDING`).
- **Brand Acting & Motion Standard:** On multi-shot Shorts (`>= 4` shots), TomHưng (`tomhung-cosmic-v1`) must act in `>= 3` beats (hook, `>= 1` mid interactive/reaction beat, closing payoff) with `>= 2` distinct motions, stepping offscreen only on full-canvas diagrams. Always use full-shot `cameraDirector` presets (or normalized `progress: 0..1` keyframes) and layered `motionLayers` so shots stay alive across their entire VO duration.

## 3. Clean Visual Standard (Permanent User Rule)
> "Video TomHưng phải có hình ảnh sạch, chuyên nghiệp. Không hiển thị nguồn tham khảo, chú thích kỹ thuật hoặc debug text trực tiếp trên video theo mặc định. Nguồn khoa học được lưu trong metadata và publishing package."

- Enforce `DEFAULT_PRODUCTION_VISIBILITY_POLICY` (`contracts/visibility.ts`):
  - `showSourceAttribution: false`, `showTechnicalAnnotations: false`, `showDebugOverlay: false`, `showScaleDisclaimerWhenRequired: false`
  - `showSubtitles: true`, `showScientificLabels: true`, `showEducationalCallouts: true`
- Never display default on-screen scale disclaimers (`"Sơ đồ không theo tỉ lệ"`, `"Không theo tỉ lệ thật"`, `"Minh họa không theo tỉ lệ"`) or agency sources (`NASA`, `ESA`, `NOAA`) on video frames. Express scale caveats naturally in narration or illustration, and put all citations/credits into `source-ledger.json`, `claim-ledger.json`, `publish-package/description.txt`, and `publish-package/source-credits.md`. Only keep an on-screen credit when `licenseAttributionRequired: true`.

## 4. Verified CLI, Checkpoint, Lightweight Review & Verification Commands (Windows)
- Always use `npm.cmd` and `npx.cmd` on Windows PowerShell (do not alter ExecutionPolicy; avoid multi-line inline scripts or un-declared `npx` downloads).
- Standalone topic init: `npm.cmd run produce -- --topic="<topic>" --mode=quality --init-only`
- Fast preflight before TTS: `npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>`
- Master preflight gate check: `npm.cmd run produce -- --master-preflight --project=projects/cosmic-<slug>`
- Deterministic build/VO/staged-render/QA/publish-package/bundle: `npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle`
- Resume / Status / Dry-run: `--resume`, `--status`, `--dry-run` (preserves completed TTS/render/checkpoint state in `production-state.json`; never auto-switches accounts on quota).
- **Persistent 3-Tier Review Rule:** Every milestone delivers (A) **Review ZIP Lite** (`< 5 MB`, reports + digests + WebP contact sheets + `manifest.json` SHA-256, zero `.mp4`/`.wav`/source/cache/deps), (B) separate preview **MP4s** (H.264/AAC, 24–30fps, target `< 10 MB/file`), and (C) **Full Archive** stored locally. Report exact paths, byte sizes, and SHA-256 checksums.
- Before handoff: run `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build`. Keep `node_modules`, `.venv*`, `.cache`, `CODEX_HOME`, secrets, and rendered media out of Git.
