# Reference Learning Pipeline (Gate 1)

## Pipeline Stages
```text
Reference Video (3-5 user-supplied MP4/URLs)
  -> 1. Rea-video (offline shot split, camera/production-type forensics, audio stems)
  -> 2. Style Analyzer (extract cadence, palette tendencies, caption density, framing)
  -> 3. Style DNA (contracts/reference.schema.ts -> StyleDnaSchema, ipCleared=true)
  -> 4. StylePack / Skill Generator (original StylePack tokens + STYLE.md + SVG filters)
  -> 5. Benchmark (3 shots: dialogue/interaction, walk, reaction)
  -> 6. QA (0 / 25 / 50 / 75 / 100% keyframes via `npm.cmd run qa:keyframes` + human check)
```

## Caching
- Stored in `.cache/reference/<video-id>.json` using `FileCacheStore` (`namespace: 'reference'`).
- Dependency hash: `sha256(videoSha256 + reaVideoVersion + pipelineVersion)`.
- Re-running on an unchanged reference video reuses cached `ReaVideoSummary` and `StyleDna` without re-running `rea-video`.

## IP & License Guardrails
1. **No IP Copying:** Never trace characters, logos, copyrighted artwork, scripts, or proprietary audio from reference videos. Extract abstract structural principles only (pacing, camera grammar, color harmony, stroke weight, caption placement).
2. **Schema Gate:** `StyleDnaSchema` enforces `ipCleared: z.literal(true)` and `licenseAuditPassed: z.literal(true)`.
3. **Asset Audit:** Any font, texture, or SFX introduced into `assets/*.registry.json` must have a verified permissive or original license; `contracts/validate.ts` rejects missing or non-commercial (`CC-BY-NC`, `unknown`) licenses.
