---
name: visual-direction
description: Direct hero objects, focal targets, visual metaphors, and contextual color moods per visual beat without falling back to repetitive slide cards.
---
# Visual Direction Skill

- **Purpose:** Give every beat clear visual intent: one hero object, unambiguous focal point, expressive color script, and tangible payoff.
- **Input / Output:** Input: scripted beats -> Output: `CreativeBeatPlan` (`heroObject`, `focalTarget`, `colorAndLighting`, `expectedVisualPayoff`, `colorMood`).
- **Workflow:** Assign 1 hero per beat -> choose `colorMood` (`light`, `darkness`, `temperature`, `danger`, `mystery`, `discovery`) -> specify `motionDirectionPlan` (`primaryMotionPreset`, `secondaryMotionPresets`, `cameraPreset`, `cameraIntent`, `transitionType`) -> verify figure-ground separation.
- **Decision Rules:** Ban top-title/center-circle/bottom-caption slide monotony and static cosmic scenes; pair `cameraDirector` intents (`establish`, `discover`, `emphasize`, `compare`, `follow`, `reveal`, `transition`, `resolve`) with active layered motion (`motionLayers`).
- **Good / Bad Examples:** Good: dark silhouette lighting (`darkness` mood) sweeps across Moon as Sun photons shut off. Bad: same cyan ring badge centered at `y=900` across 8 cuts.
- **Quality Checklist:** Consecutive beats vary focus/mood cleanly; contrast separation verified; clear visual payoff per beat.
- **References:** `docs/CREATIVE_DIRECTION_BIBLE.md`, `src/visual/motion-engine/CosmicMotionStage.tsx`.
- **Production Integration:** Encoded in `CreativeBeatPlanSchema` (`contracts/motion.schema.ts`) and audited in Level 7 Visual Direction rubric.
