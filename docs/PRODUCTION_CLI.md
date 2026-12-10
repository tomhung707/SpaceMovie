# Standalone Production CLI (`npm.cmd run produce`)

Entrypoint: `scripts/production/studio-cli.ts` (`npm.cmd run produce -- ...`).

## Topic & Flag Interface (Standalone Mode)
```powershell
# Initialize a new project checkpoint + template from topic (P01)
npm.cmd run produce -- --topic="Điều gì xảy ra nếu Trái Đất ngừng quay?" --mode=quality --duration=45-60 --init-only

# Plan-only dry run without rendering or mutating outputs
npm.cmd run produce -- --topic="..." --mode=quality --dry-run

# Execute deterministic P05-P10 stages on authored brief/ledgers (halts at HUMAN_REVIEW_PENDING)
npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only

# Resume cleanly from last completed stage checkpoint
npm.cmd run produce -- --project=projects/cosmic-<slug> --resume --preview-only

# Inspect checkpoint state
npm.cmd run produce -- --project=projects/cosmic-<slug> --status
```

## Subcommands Preserved for Compatibility
- `init <projectDir> --topic="..."`, `validate <projectDir>`, `asset-plan <projectDir>`, `speech <projectDir>`, `compile <projectDir>`, `qa <projectDir>`, `preview <projectDir>`, `run <projectDir>`, `resume <projectDir>`, `approve <projectDir> --by="..."`, `master <projectDir>`, `publish-package <projectDir>`, `bundle <projectDir> --out=<zip>`, `queue <add|status|run|resume>`.

## AI-Assisted vs Deterministic Boundary
- **AI-assisted (`P01`–`P04`):** Topic framing, real web/ledger scientific research, Vietnamese script, semantic `brief.json` storyboard. Node scripts explicitly refuse to pretend synthetic placeholder briefs are researched scripts (`--init-only` prepares clean skeletons & exits with next-step guidance).
- **Deterministic (`P05`–`P10`):** Local VieNeu-TTS V3 Turbo + alignment, double-pass `mix-cinematic.ts` stems & repeat checksum, Remotion preview + WebP contact sheet, Chrome L2/L3 DOM readability + `runUnifiedTenLevelQa`, draft `publish-package/`, and review bundle packaging.
