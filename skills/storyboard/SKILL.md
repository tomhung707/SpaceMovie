---
name: storyboard
description: Translate an approved science script into a declarative Shot/VisualExplanationPlan storyboard with varied composition families, TomHưng acting states, and camera intent.
---
# Storyboard Skill (`cosmic-motion-v1`)

- **Purpose:** Author beat-by-beat declarative scene plans (`visualExplanationPlan` + `creativeDirectionPlan` + `shots[]`) directly consumable by `buildStoryboard` and `compileTimeline`.
- **Input / Output:** Input: `script.md`, `claim-ledger.json`, `assets/visual.registry.json` -> Output: `brief.json` ready for `npm.cmd run produce` + compiled `storyboard.json`.
- **Workflow:** Map every semantic beat (`narration`, `scientificClaim`, `viewerQuestion`, `visualEvidence`, `subject`, `subjectAction`, `hostAction`, `hostPresence`, `cameraIntent`, `compositionFamily`, `transitionMotivation`, `expectedViewerTakeaway`, `sourceReference`, `requiredVisualKinds`) -> assign distinct `sceneGroupId` per shot across non-continuous cuts -> pick non-repetitive `compositionFamily`s -> separate Level 1/2 cues from Level 3 captions.
- **Decision Rules:** Require explicit scientific evidence primitives (`ocean-cutaway`, `hydrothermal-vent`, `tangent-arrow`, `gravity-wave-ring`, `distance-track`, `observer-viewpoint`, `surface-marker`, `split-panel`, etc.) instead of passive sphere slides; keep `tomhung-host` offscreen (`hostPresence: 'offscreen'`) whenever diagrams need the full canvas; keep `showSourceAttribution=false`, `showTechnicalAnnotations=false`, `showDebugOverlay=false`.
- **References:** `contracts/motion.schema.ts`, `contracts/visibility.ts`, `.agents/skills/tomhung-production/references/cli-and-brief-recipe.md`.
