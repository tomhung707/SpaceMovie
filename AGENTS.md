# Animation Studio — Contributor & Standalone Production Rules

## 1. Architecture & Scope
- Original 2D/2.5D Shorts via deterministic SVG with Lemo Native as the Production v3.3 default, and original 16:9 HD-2D long-form via Remotion and `@remotion/three`. Existing v2.0 and Classic Remotion projects retain their CLI routes.
- Never use Roblox, paid external video-gen APIs, or paid TTS APIs. Preserve `docs/TEAM.md` ownership boundaries and `docs/ROADMAP.md` gates.
- Animation must be a pure function of `frame` with seeded randomness. Use existing registered assets (`assets/visual.registry.json`, `assets/audio.registry.json`) before creating new ones.
- Audio timing from forced alignment is authoritative for spoken shots (`VoManifest`); never claim manual/synthetic timings are aligned to voice. Keep captions inside mobile `9:16` / landscape `16:9` safe zones.

## 2. Standalone TomHưng Production (`tomhung-production` Master Skill)
- When asked to make a TomHưng science YouTube Short from a topic (e.g. `"Làm video về..."`), **automatically activate `.agents/skills/tomhung-production/SKILL.md`** (or invoke `$tomhung-production`).
- Follow the skill's startup list and open its references at the relevant stage. Use the existing ticket backend when resuming, and consult the legacy CLI recipe for a Classic project.
- Daily production uses one agent and the user's current model. Do not spawn subagents, run a model router, or change models or reasoning effort unless explicitly requested. Read only stage-relevant references and asset index entries; skip archive history, repository audits and benchmarks for a topic. New Native tickets in Production v3.3 inherit verified Phase 22B readiness; existing tickets retain their checkpoint profiles.
- **Low-Token & Runtime Lock Rule:** Treat `src/` and `contracts/` as read-only during standalone video production. Never modify runtime code, never overwrite historical `projects/*`, never write ad-hoc helper scripts in `out/`, never run full `typecheck`/`test`/`explorer:build` for a topic (runtime baseline is pre-verified), never spawn Codex workers (`src/runner/`), and never render 1080p masters or upload before explicit human approval (`HUMAN_REVIEW_PENDING`).
- **Brand Acting & Motion Standard** for Shorts of at least four shots requires TomHưng (`tomhung-cosmic-v1`) to act in three or more beats, including the hook, a mid-story interaction or reaction, and the payoff, with at least two distinct motions. Full-frame diagrams may use the whole canvas. Use full-shot normalized camera and layered motion in Native. In Classic projects these use `cameraDirector` and `motionLayers`.

## 3. Clean Visual Standard (Permanent User Rule)
> "Video TomHưng phải có hình ảnh sạch, chuyên nghiệp. Không hiển thị nguồn tham khảo, chú thích kỹ thuật hoặc debug text trực tiếp trên video theo mặc định. Nguồn khoa học được lưu trong metadata và publishing package."

- Enforce `DEFAULT_PRODUCTION_VISIBILITY_POLICY` (`contracts/visibility.ts`):
  - `showSourceAttribution: false`, `showTechnicalAnnotations: false`, `showDebugOverlay: false`, `showScaleDisclaimerWhenRequired: false`
  - `showSubtitles: true`, `showScientificLabels: true`, `showEducationalCallouts: true`
- Never display default on-screen scale disclaimers (`"Sơ đồ không theo tỉ lệ"`, `"Không theo tỉ lệ thật"`, `"Minh họa không theo tỉ lệ"`) or agency sources (`NASA`, `ESA`, `NOAA`) on video frames. Express scale caveats naturally in narration or illustration, and put all citations/credits into `source-ledger.json`, `claim-ledger.json`, `publish-package/description.txt`, and `publish-package/source-credits.md`. Only keep an on-screen credit when `licenseAttributionRequired: true`.

## 4. Verified CLI, Checkpoint, Lightweight Review & Verification Commands (Windows)
- Always use `npm.cmd` and `npx.cmd` on Windows PowerShell (do not alter ExecutionPolicy; avoid multi-line inline scripts or un-declared `npx` downloads).
- On `main`, start a new topic with `npm.cmd run tomhung -- init "<topic>"`. See the [Production v3.3 Quick Start](docs/TOMHUNG_QUICK_START.md) for `voice`, `preview`, `resume`, `status`, thumbnails and approval. Select `--visual-backend tomhung-v2` for existing v2 tickets. See the [Classic CLI recipe](.agents/skills/tomhung-production/references/cli-and-brief-recipe.md) for project/brief compatibility.
- **Persistent 3-Tier Review Rule:** Every milestone delivers (A) **Review ZIP Lite** (`< 5 MB`, reports + digests + WebP contact sheets + `manifest.json` SHA-256, zero `.mp4`/`.wav`/source/cache/deps), (B) separate preview **MP4s** (H.264/AAC, 24–30fps, target `< 10 MB/file`), and (C) **Full Archive** stored locally. Report exact paths, byte sizes, and SHA-256 checksums.
- Before handing off a runtime or maintenance change, run `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build`. Topic-only production checks the current preview and its QA gates. Keep `node_modules`, `.venv*`, `.cache`, `CODEX_HOME`, secrets, and rendered media out of Git.
