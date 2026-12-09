# Asset Creation & Registry Guide (Phase 4)

Every reusable visual or audio asset MUST be registered in `assets/visual.registry.json` or `assets/audio.registry.json` with:
- `id`, `version`, `source`, `license`, `preview`, plus compatibility metadata (`compatibleRigs`, `spriteSpec`, `surfaceType`, `interactionAnchors`, `trackRole`, `spatialDefault`).

## Reuse-First Resolution Rule
1. Query `resolveProjectAssets(...)` before creating anything new.
2. Prefer exact reuse of existing characters, props, backgrounds, and SFX.
3. Prefer modular variants (hair, outfit, accent color, carried prop) derived from existing licensed archetypes.
4. Only create net-new assets when registry coverage genuinely lacks the silhouette, prop interaction, or sound texture.

## License & Originality Policy
- Approved internal/commercial licenses: `ORIGINAL-INTERNAL`, `ORIGINAL-MVP`, `ORIGINAL-PHASE4`, verified `CC0` / permissive `MIT` / `Apache-2.0`.
- Blocked for commercial production unless explicitly audited & cleared: `CC-BY-NC`, `non-commercial`, `unknown`, `ai-generated-unlicensed`, `AGPL-3.0` copied source.
- Never copy sprites, audio, code, or documentation from external non-commercial references (`Lemo-Opuscar` CC BY-NC) or copyleft codebases (`OpenMontage` AGPL-3.0).
