# CLI Commands, Exact Schema & Pitfalls Checklist

## 1. Exact CLI Entrypoints
```powershell
# 1) Initialize topic checkpoint & check defaults/duplication (`cinematic-balanced` + `voice-tomhung` default)
npm.cmd run produce -- --topic="Điều gì xảy ra nếu Trái Đất ngừng quay?" --mode=quality --init-only

# 2) Run fast schema + Clean Visual + Brand Acting preflight BEFORE TTS
npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>

# 3) Run deterministic P05-P10 preview + Sound Director + Audio QA 2.0 + QA + bundle (resume-safe)
npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle --concurrency=4
# Optional preset/BGM overrides: --audio-preset=cinematic-energetic|original-soft  --bgm=tomhung-quirky-cosmic-bgm

# 4) Sequential multi-topic queue (each item isolated with checkpoint & heartbeat)
npm.cmd run produce -- queue add projects/cosmic-<slug-1> --queue=projects/batch-queue.json
npm.cmd run produce -- queue add projects/cosmic-<slug-2> --queue=projects/batch-queue.json
npm.cmd run produce -- queue run --queue=projects/batch-queue.json --concurrency=4
npm.cmd run produce -- queue resume --queue=projects/batch-queue.json --concurrency=4

# 4) Resume after interruption or targeted brief refinement without re-synthesizing valid VO
npm.cmd run produce -- --project=projects/cosmic-<slug> --resume --preview-only --bundle --concurrency=4

# 5) Inspect checkpoint state without mutating artifacts
npm.cmd run produce -- --project=projects/cosmic-<slug> --status

# 6) After HUMAN approval: check master gate, approve, and render 1080x1920 Full HD master
npm.cmd run produce -- --master-preflight --project=projects/cosmic-<slug>
npm.cmd run produce -- approve projects/cosmic-<slug> --by="user"
npm.cmd run produce -- master projects/cosmic-<slug> --concurrency=4 --image-format=jpeg --jpeg-quality=90
```

## 2. Registered Asset IDs (Never Invent Unregistered IDs!)
- **Visual `style`:** `"cosmic-motion-v1"` (`runtimeVersion: "cosmic-motion-1.5.0"`)
- **Compact Console & QA Fields (`qaSummary`):** Remotion raw frame progress goes to `out/cosmic-<slug>/render-preview.log` (or `render-master.log`). Read `qaSummary` from CLI output or exact top-level fields: `qa-report.json` -> `overallStatus` (`PASS` / `PASS_WITH_WARNINGS` / `FAIL`), `audio-qa-report.json` -> `status` (`pass` -> `AUDIO_QA_PASS`, `incomplete` -> `AUDIO_QA_INCOMPLETE`), `rendered-motion-qa.json` -> `status`, `creative-qa-report.json` -> `status`.
- **Character `kind`:** `"tomhung-cosmic-v1"`, `"guide-probe-v1"`
- **Celestial / Scene `MotionObjectKind`s:**
  `"earth"`, `"sun"`, `"moon"`, `"saturn"`, `"venus"`, `"mercury"`, `"black-hole"`, `"galaxy"`, `"comet"`, `"nebula-flow"`, `"diagram-graph"`, `"marble"`, `"asteroid"`, `"orbit-ring"`, `"light-ray"`, `"photon-stream"`, `"gravity-grid"`, `"atmospheric-layer"`, `"cutaway-disc"`, `"particle-field"`, `"scale-ruler"`, `"human-silhouette"`, `"clock-dial"`, `"timeline-bar"`, `"comparison-bar"`, `"thermometer"`, `"gauge"`, `"data-callout"`, `"leader-line"`, `"science-icon"`
- **Phase 10D Visual Explanation Primitives:**
  `"ocean-cutaway"`, `"hydrothermal-vent"`, `"tangent-arrow"`, `"gravity-wave-ring"`, `"distance-track"`, `"observer-viewpoint"`, `"surface-marker"`, `"split-panel"`
- **Composition Families (`compositionFamily`):**
  `"character-led-opening"`, `"side-by-side-comparison"`, `"extreme-scale-comparison"`, `"journey-follow-path"`, `"scientific-cutaway"`, `"fullscreen-science-viz"`, `"character-reaction-closeup"`, `"cause-effect-transformation"`, `"split-screen-comparison"`, `"top-down-diagram"`, `"macro-insert"`, `"pov-observer"`
  *(Always vary `compositionFamily` across consecutive shots — streak must be `< 3` and `hostBesidePlanetRatio <= 0.6`!)*
- **Recommended Audio Assets (`assets/audio.registry.json`):**
  - Voice (`narrator` & `host` Shorts default): **`"voice-tomhung"`** (VieNeu-TTS V3 Turbo preset `Xuân Vĩnh` #14 — locked `tomhung-production-v1.0`)
  - Audio Mix Preset Default: **`"cinematic-balanced"`** (`--audio-preset=cinematic-energetic` for action/hypothetical/catastrophe/climax; `--audio-preset=original-soft` for soft calm topics), with Automatic Sound Direction (`sfx-event-timeline.json`) & Audio QA 2.0 (`audio-qa-v2-report.json`) active by default.
  - Ambience (`audioCues.ambience`): `"deep-space-bed"`
  - Underscore (`audioCues.scoreMood`): `"cosmic-curiosity-bed"` default, or `"tomhung-quirky-cosmic-bgm"` (`--bgm=tomhung-quirky-cosmic-bgm`) when commercial/Content ID rights for the user upload are verified. Always inspect `audioQaVerdict` (`AUDIO_QA_INCOMPLETE` never hidden) and `audio-qa-v2-report.json` before `approve` + `master`.

## 3. Schema Checklist to Pass L1–L7 & L11 First Try
1. **Top-level Brief fields:**
   `schemaVersion: "2.0"`, `width: 1080`, `height: 1920`, `fps: 30`, `style: "cosmic-motion-v1"`, `timingSource: "aligned-vo"`, `captionMode: "karaoke"`, `showTitleBanner: false`, `showProgressBar: true`, plus `visibilityPolicy` matching Clean Visual defaults (`showSourceAttribution: false`, `showTechnicalAnnotations: false`, `showDebugOverlay: false`, `showScaleDisclaimerWhenRequired: false`). Keep `textCues` free of `'scale-disclaimer'` / `'scale-note'` and omit `notToScaleLabel` from rendered output.
2. **Full-Shot Camera & Continuity (Zero Early-Freeze):** Always set `motionScene.cameraDirector` (`preset` + `intent` from `references/camera-preset-catalog.md`) or normalized `progress: 0..1` keyframes in `cameraTrack[]` so camera spans the full compiled VO duration without stopping at frame 44! Use matching `sceneGroupId` + `persistObjectIds` + `persistMotionPhase: true` across continuous transitions (`camera-zoom`, `zoom-through`, `foreground-wipe`, `match-position`, `focus-shift`), or distinct `sceneGroupId` when resetting composition.
3. **Layered Object Motion & Diagrams:** Attach `motionLayers` from `references/motion-registry-digest.json` to cosmic subjects (`earth-axial-spin` + `cloud-band-drift`, `accretion-disk-spin` + `infall-particle-spiral`, `galaxy-spiral-rotation`, `saturn-ring-rotation`, `comet-tail-stream`, `diagram-draw-on`). Keep `screen` cues in `space: "screen"` cleanly inside mobile safe zones.
3. **Host Placement, Acting & Absence:** Keep `tomhung-cosmic-v1` on `layerId: "world"`, away from center hero diagrams (no occlusion). On `>= 4`-shot Shorts, include `tomhung-cosmic-v1` in `>= 3` shots (hook `shot 0`, at least one mid interactive/reaction beat, and closing payoff) with `>= 2` distinct motions (`hold-object`, `point-right`, `fly`, `surprise`, `brand-signature`). Omit `tomhung-host` (`hostPresence: "offscreen"`) only in full-screen scientific diagrams/cutaways. Avoid putting `tomhung-host` into `sharedObjects` unless every shot wants it visible.
4. **`visualExplanationPlan.beats[]` Required Fields:** Every shot in `shots[]` must have a matching beat with `beatId`, `shotId`, `narration`, `scientificClaim`, `viewerQuestion`, `visualEvidence`, `subject`, `subjectAction`, `hostAction`, `hostPresence`, `cameraIntent`, `compositionFamily`, `transitionMotivation`, `expectedViewerTakeaway`, `sourceReference`, and `requiredVisualKinds`. Note: do NOT use words `"đứng yên"`, `"giữ nguyên"`, `"hold"`, `"static"` inside `subjectAction` or `cameraIntent` if the target object intentionally rotates or orbits!
5. **`comprehension-questions.json` Format:** `{ "schemaVersion": "1.0", "briefId": "cosmic-<slug>", "questions": [ { "id": "q1", "question": "...", "expectedAnswer": "...", "requiredChannels": ["narration", "visual"], "evidenceShotId": "s01_hook", "humanCheckStatus": "pending" } ] }`.
6. **Ledgers & Lightweight Packaging:** Both `source-ledger.json` and `claim-ledger.json` must validate against `SourceLedgerSchema` / `ClaimLedgerSchema` (`src/qa/space-explainer-qa.ts`) with real URLs (`https://...`) and `shotIds` covering `100%` of spoken scientific shots. Express non-1:1 scale naturally in `script.md` narration or visual design rather than printing `"Sơ đồ không theo tỉ lệ"` / `"Không theo tỉ lệ thật"` on screen. Always hand off **Review ZIP Lite** (`< 5 MB`, no MP4/WAV/repo/cache) + separate preview MP4 (`< 10 MB`) while retaining full archives locally.
