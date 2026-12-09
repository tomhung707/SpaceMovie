# License & IP Audit — Phase 8A (`cosmic-explainer-v1`)

> Last audited: Phase 8A Reference Learning Pipeline. Every external reference component is audited individually before commercial pipeline use. Unaudited AI assets and `CC BY-NC` documents are strictly excluded from commercial production assets and skills.

## 1. Reference Repository Audit: `lemomo-ai/lemo-opuscar`

Source inspected:
- Repository: `https://github.com/lemomo-ai/lemo-opuscar`
- Official Demo Page: `https://lemomo-ai.github.io/lemo-opuscar/styles/flat-space-explainer/`
- Per-file manifests checked directly: `LICENSE`, `REUSE.toml`, and `styles/flat-space-explainer/demo/CREDITS`.

| Component | Exact Path / Artifact | Audited License | Commercial Use Decision | Action Taken in Animation Studio |
|---|---|---|---|---|
| **Markdown docs & prompts** | `**.md` (`styles/*/STYLE.md`, `DEMO.md`), `styles/*/demo/prompts/**` | **`CC BY-NC 4.0`** | **REJECTED / EXCLUDED** (Non-Commercial only) | Never downloaded into commercial skills, never quoted, never copied into `SPACE_EXPLAINER_BIBLE.md` or `SKILL.md`. |
| **Demo film (`flat-space-explainer.mp4`)** | `https://lemomo-ai.github.io/lemo-opuscar-films/flat-space-explainer.mp4` (`SHA-256: 9025a2a0...e036a`) | **`CC BY 4.0`** | **ALLOWED FOR STUDY WITH ISOLATION** | Stored strictly in gitignored `.cache/reference/downloads/flat-space-explainer.mp4` for offline `rea-video` / `ffmpeg` measurement and frame-level visual study. Not redistributed or embedded in output videos. |
| **Demo film embedded third-party items (`CREDITS`)** | Fonts (`OFL-1.1`: Jost, Noto Sans SC), Voice (`Apache-2.0`: Kokoro-82M), Music samples (`CC0-1.0`: Versilian VCSL/VSCO, FreePats) | `OFL-1.1`, `Apache-2.0`, `CC0-1.0` | Verified clear in `flat-space-explainer/demo/CREDITS` | Recorded only in offline audit. Animation Studio uses local VieNeu-TTS V3 Turbo (`pnnbao97/VieNeu-TTS`) and its own `ORIGINAL-INTERNAL` audio synthesis instead. |
| **Code & non-MD scripts** | `core/`, `tools/`, `styleboard/`, `plugin/` | `MIT License` | Compatible if attributed | Not copied; Animation Studio uses its own existing Remotion + SVG + Smart Editing codebase. |
| **Proprietary/Demo Mascot ("Orbi") & Concept** | Orbi circular yellow single-eye mascot & "28 powers of ten" script | Study-only character identity / film IP | **DO NOT COPY** | Excluded completely. `cosmic-explainer-v1` uses 100% original scientific diagrams and an original diamond geometric telemetry probe (`guide-probe-v1`). |

---

## 2. Offline Analysis Toolchain Audit

| Component | Source / Commit | Audited License | Runtime Isolation |
|---|---|---|---|
| **Rea-video** | `JuneYaooo/rea-video` pinned at `c02a5b71758c57a59cab84f9803d0121a201591e` (installed in gitignored `.venv-reference`) | Audited in `docs/REA_VIDEO_AUDIT.md` (MIT repo, offline flags `--no-vlm --no-asr --no-stems`) | Paid VLM/cloud API env vars scrubbed before execution (`src/reference/rea-video-adapter.ts`). |
| **FFmpeg / FFprobe** | Local CLI binary (`D:\animation-studio` PATH) | LGPL / GPL CLI invocation (unmodified external tool) | Invoked as subprocess for metadata, keyframe extraction, loudness normalization, and MP4 muxing. |
| **VieNeu-TTS V3 Turbo & Forced Alignment** | Local `.venv-audio` (`HF_HUB_OFFLINE=1`) | Verified in `docs/AUDIO_PIPELINE.md` / `src/audio/` | Zero paid cloud TTS APIs; audio synthesis and alignment run 100% offline. |

---

## 3. Output Artifacts Clearance (`cosmic-explainer-v1`)

| Deliverable | License Assigned | Origin Separation |
|---|---|---|
| `docs/references/cosmic-explainer/cosmic-explainer-v1.stylepack.json` | `ORIGINAL-INTERNAL` | Derived from general color harmony, measured motion telemetry, and original design tokens (`#0E1438` cosmic navy, `#F5A623` amber, `#4CC9F0` orbital cyan). |
| `docs/SPACE_EXPLAINER_BIBLE.md` | `ORIGINAL-INTERNAL` | Original production guide separating `measured` offline telemetry from `visual-semantic-review` findings and original studio design rules. |
| `skills/space-explainer-style/SKILL.md` & `skills/science-explainer-script/SKILL.md` | `ORIGINAL-INTERNAL` | Clean reusable studio instructions with zero `CC BY-NC` text. |
| `src/visual/cosmic/*` & `public/{sfx,ambience,bgm}/cosmic-*.wav` | `ORIGINAL-INTERNAL` | Original procedural TypeScript/SVG/Audio code authored inside Animation Studio. |
