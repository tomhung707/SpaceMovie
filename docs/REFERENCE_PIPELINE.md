# Reference Learning Pipeline (Gate 1)

## Pipeline Stages
```text
Local Reference Video (3-5 user-supplied MP4s or self-rendered test video)
  -> 1. Audited JuneYaooo/rea-video offline (.venv-reference) + FFmpeg forensics (src/reference/analyzer.ts)
  -> 2. Style DNA Extractor (7 pillars + confidence + evidence, src/reference/style-dna-extractor.ts)
  -> 3. Style Skill Generator (SKILL.md + StylePack JSON + LICENSE_AUDIT.md, src/reference/style-skill-generator.ts)
  -> 4. Production Brief Generator (60s Brief + Storyboard from ChatGPT/Gemini JSON, src/brief/brief-generator.ts)
  -> 5. QA & Benchmark Harness (assets, timeline, transitions, captions, SFX, src/qa/qa-runner.ts)
```

## Security & License Audit
- `JuneYaooo/rea-video` audited at commit `c02a5b71758c57a59cab84f9803d0121a201591e` (**Apache-2.0**) in [REA_VIDEO_AUDIT.md](archive/REA_VIDEO_AUDIT.md).
- Runs offline only with `--no-vlm --no-whole --no-ocr --no-asr --no-speakers --no-stems --no-packaging --no-survey --no-moments` and scrubbed API env vars. Zero paid APIs.

## Test Data vs Real Reference Separation
- Every analysis, `ExtendedStyleDna`, generated `StylePack`, and `SKILL.md` carries explicit `dataOrigin`:
  - `self-rendered-demo-test` — pipeline verification using `out/demo-preview.mp4` (`version: "0.1.0-test"` + prominent `TEST DATA NOTICE` banner in `SKILL.md`).
  - `external-reference` — real user-supplied reference videos (`ipCleared: true`, `licenseAuditPassed: true`).

## CLI Commands (Windows PowerShell)
```powershell
# 1. Analyze local video -> Style DNA -> SKILL.md + StylePack JSON (cached in .cache/reference/)
npm.cmd run ref:analyze -- out/demo-preview.mp4 --data-origin=self-rendered-demo-test --out=out/reference-demo-test

# 2. Generate 60s brief.json + storyboard.json + asset-report.json from ChatGPT/Gemini prompt JSON
#    Prompt template: docs/LLM_BRIEF_PROMPT_TEMPLATE.md
npm.cmd run brief:generate -- fixtures/brief/sample-60s-prompt-input.json out/brief-60s-test

# 3. Run QA & Benchmark Harness
npm.cmd run qa:report -- out/brief-60s-test/brief.json --out=out/brief-60s-test/qa
```

## Caching
- Stored in `.cache/reference/` via `FileCacheStore` (`src/cache/cache-store.ts`).
- Dependency hash: `sha256(videoSha256 + analyzerVersion + engine + reaVideoCommit + dataOrigin)`.
- Re-running on an unchanged video hits cache automatically (`cacheHit: true`).
