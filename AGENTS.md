# Animation Studio — Contributor & Standalone Production Rules

## 1. Architecture & Scope
- Original 2D/2.5D Shorts (`cosmic-motion-v1` via Remotion + deterministic SVG) and original 16:9 HD-2D long-form (`@remotion/three` + pixel sprites) in `D:\animation-studio`.
- Never use Roblox, paid external video-gen APIs, or paid TTS APIs. Preserve `docs/TEAM.md` ownership boundaries and `docs/ROADMAP.md` gates.
- Animation must be a pure function of `frame` with seeded randomness. Use existing registered assets (`assets/visual.registry.json`, `assets/audio.registry.json`) before creating new ones.
- Audio timing from forced alignment is authoritative for spoken shots (`VoManifest`); never claim manual/synthetic timings are aligned to voice. Keep captions inside mobile `9:16` / landscape `16:9` safe zones.

## 2. Standalone TomHưng Production (`tomhung-production` Master Skill)
- When asked to make a TomHưng science YouTube Short from a topic (e.g. `"Làm video về..."`), **automatically activate `.agents/skills/tomhung-production/SKILL.md`** (or invoke `$tomhung-production`).
- Read `memory/brand-memory.json`, `memory/production-defaults.json`, `memory/creative-preferences.json`, and `memory/topic-history.json` before authoring project artifacts (`source-ledger.json`, `claim-ledger.json`, `script.md`, `comprehension-questions.json`, `brief.json`).
- **Runtime Lock Rule:** Treat `src/` and `contracts/` as read-only during standalone video production. Express new episodes strictly through declarative `projects/<id>/*.json`. Never modify runtime code for a single topic, never spawn Codex workers (`src/runner/`) or require Antigravity during normal single-agent production, and never render 1080p masters or upload before explicit human approval (`HUMAN_REVIEW_PENDING`).

## 3. Clean Visual Standard (Permanent User Rule)
> "Video TomHưng phải có hình ảnh sạch, chuyên nghiệp. Không hiển thị nguồn tham khảo, chú thích kỹ thuật hoặc debug text trực tiếp trên video theo mặc định. Nguồn khoa học được lưu trong metadata và publishing package."

- Enforce `DEFAULT_PRODUCTION_VISIBILITY_POLICY` (`contracts/visibility.ts`):
  - `showSourceAttribution: false`, `showTechnicalAnnotations: false`, `showDebugOverlay: false`
  - `showSubtitles: true`, `showScientificLabels: true`, `showEducationalCallouts: true`, `showScaleDisclaimerWhenRequired: true`
- Put all citations/credits into `source-ledger.json`, `claim-ledger.json`, `publish-package/description.txt`, and `publish-package/source-credits.md`. Only keep an on-screen credit when `licenseAttributionRequired: true`.

## 4. Verified CLI, Checkpoint & Verification Commands (Windows)
- Always use `npm.cmd` and `npx.cmd` on Windows PowerShell (do not alter ExecutionPolicy; avoid multi-line inline scripts or un-declared `npx` downloads).
- Standalone topic init: `npm.cmd run produce -- --topic="<topic>" --mode=quality --init-only`
- Deterministic build/VO/render/QA/publish-package: `npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only`
- Resume / Status / Dry-run: `--resume`, `--status`, `--dry-run` (preserves completed TTS/render/checkpoint state in `production-state.json`; never auto-switches accounts on quota).
- Before handoff: run `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build`. Keep `node_modules`, `.venv*`, `.cache`, `CODEX_HOME`, secrets, and rendered media out of Git, and package verified review ZIPs (with `manifest.json` SHA-256) when a review milestone completes.
