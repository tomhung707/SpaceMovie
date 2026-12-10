# Task Queue — Codex Visual (`worker/visual`, `D:\studio-visual`) — Phase 11A: Clean Visual Standard & Style Explorer Toggles

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `tests/visual/`

## Strict Boundaries
- Read `contracts/visibility.ts`, `contracts/motion.schema.ts`, `src/visual/motion-engine/CosmicMotionStage.tsx`, `src/visual/motion-engine/typography.tsx`, and `src/explorer/StyleExplorerApp.tsx`.
- **DO NOT** edit `contracts/`, `src/compiler/`, `src/composition/`, `src/audio/`, `src/render/`, `src/qa/`, `projects/`, `docs/`, `skills/`, or `assets/audio.registry.json`.
- **DO NOT redesign `tomhung-cosmic-v1`** (`#FFFFFF` asymmetric body, black `T` emblem, `#FFD42A` crown, small limbs, `candidate` status). Preserve HD-2D and legacy styles.

## Tasks
1. **Production Visibility Gating (`src/visual/motion-engine/CosmicMotionStage.tsx`):**
   - Import `DEFAULT_PRODUCTION_VISIBILITY_POLICY`, `classifyTextCueLayer`, `isTextCueVisible`, `resolveTypographyHierarchyLevel`, `shouldRenderNotToScaleLabel` from `../../../contracts/visibility.ts`.
   - Resolve `visibilityPolicy = timeline?.visibilityPolicy ?? timeline?.motionTimeline?.visibilityPolicy ?? DEFAULT_PRODUCTION_VISIBILITY_POLICY`.
   - In `sceneLayers(...)`:
     - Filter `shot.motionScene?.textCues ?? []` using `isTextCueVisible(cue, visibilityPolicy, debug)`.
     - Gate `scaleLabel = shot.motionScene?.notToScaleLabel` using `shouldRenderNotToScaleLabel(scaleLabel, visibilityPolicy, debug)` and attach `data-text-layer="scale-disclaimer" data-hierarchy-level="2"` on the rendered `<text>` element.
   - Ensure `InspectionOverlay` and `debugRig` stay strictly hidden in production renders unless `visibilityPolicy.showDebugOverlay` or Explorer `debug` flags are enabled:
     - `const effectiveDebug = debug ?? (visibilityPolicy.showDebugOverlay ? { safeZones: true, rig: true, focalTarget: true, collision: true, debugOverlay: true } : undefined);`
2. **Typography Layer & Hierarchy Metadata (`src/visual/motion-engine/typography.tsx`):**
   - Emit `data-text-layer={classifyTextCueLayer(cue)}`, `data-hierarchy-level={String(resolveTypographyHierarchyLevel(cue))}`, and `data-license-attribution={cue.licenseAttributionRequired ? '1' : undefined}` on the `<g data-motion-text={cue.id} ...>` element so DOM/Chrome QA and tests can verify text classification and typography priority (`1` Primary, `2` Supporting, `3` Subtitle) without changing layout geometry when visible.
   - Preserve exact existing visuals/safe-zone bounds for all visible cues.
3. **Style Explorer Inspection Toggles (`src/explorer/StyleExplorerApp.tsx`):**
   - Extend `debugLabels` (`Record<keyof ExplorerDebugOverlay, string>`) with the 3 new fields in `ExplorerDebugOverlaySchema`:
     - `sourceAttribution: 'Nguồn tham khảo'`
     - `technicalAnnotations: 'Chú thích kỹ thuật'`
     - `debugOverlay: 'Lớp debug'`
   - Keep all debug checkboxes unchecked (`false`) by default so Explorer matches the Clean Visual Standard out-of-the-box and lets reviewers toggle inspection layers explicitly.
4. **Clean Visual Visual-Layer Tests (`tests/visual/clean-visual-standard.test.ts`):**
   - Render `CosmicMotionStage` / `Film` with `renderToStaticMarkup`:
     - Verify `source-attribution`, `technical-annotation`, `debug-overlay`, and `notToScaleLabel` with agency attribution (`"Sơ đồ hóa tổng hợp đáy biển NOAA"`, `"Nguồn NASA"`) do NOT appear under `DEFAULT_PRODUCTION_VISIBILITY_POLICY`.
     - Verify `scientific-label`, `educational-callout`, `data-value`, `title`, and genuine `scale-disclaimer` (`"Không theo tỉ lệ thật"`) DO render with `data-text-layer` and `data-hierarchy-level`.
     - Verify `licenseAttributionRequired: true` still renders in production even when `showSourceAttribution: false`.
     - Verify enabling `MotionExplorerDebugContext` (`sourceAttribution`, `technicalAnnotations`, `debugOverlay`) reveals those layers for inspection.
   - Run `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build` in `D:\studio-visual`.
   - Commit cleanly on `worker/visual` (never commit `out/`, `node_modules/`, or caches).
