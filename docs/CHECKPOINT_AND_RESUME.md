# Checkpoint, Resume & Crash Recovery

Implementation: `src/production/checkpoint.ts`, `src/production/pipeline.ts`.

## Tracked State (`projects/<id>/production-state.json`)
- `topic`, `mode` (`fast | quality | premium`), `targetDurationSec`, `runtimeLock`, `status`
- `stages`: map of completed/pending/failed stages (`validate`, `asset-plan`, `speech`, `compile`, `mix`, `qa`, `preview`, `contact-sheet`, `publish-package`, `master`)
- For each stage: `status`, `inputHash` (SHA-256 of canonical inputs), `completedAt`, `wallMs`, `cacheStatus`, `outputs[]`, optional `error`
- `heartbeatAt`, `lastError`, `tokenTelemetry` (optional factual telemetry if supplied)
- `approval`: `{ status: 'pending' | 'approved' | 'changes-requested', approvedBy, approvedAt, previewHash, briefHash, runtimeVersion, notes }`

## Guarantees
1. **Atomic Writes:** State files write via temp file + rename (`writeFileAtomic`) so unexpected exits never leave half-written JSON.
2. **Idempotent Resume (`--resume`):** `canSkipStage` verifies BOTH `status === 'completed'`, matching `inputHash`, AND non-zero output file existence on disk. Changing `brief.json` invalidates dependent downstream stages cleanly while preserving cached VieNeu-TTS WAVs whose text+voice hash is unchanged.
3. **Human Approval Hash Lock:** Changing `brief.json`, `preview.mp4`, or `MOTION_RUNTIME_VERSION` after preview approval automatically invalidates approval and blocks `master` rendering.
4. **Quota / Interruption Safety:** Never switches `CODEX_HOME` accounts or clears valid checkpoints/caches.
