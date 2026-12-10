---
name: character-acting
description: Direct tomhung-cosmic-v1 using deterministic FK/IK gesture targeting, 5 views, prop attachments, and 12 animation principles while preserving identity lock rules.
---
# Character Acting Skill (`tomhung-cosmic-v1`)

- **Purpose:** Make TomHưng an expressive science host who physically holds, inspects, points at, and reacts to astronomical phenomena.
- **Input / Output:** Input: beat emotional & physical intent -> Output: `TomHungStateKeyframe[]` (`facing`, `emotion`, `motion`, `lookAtObjectId`, `gestureTargetObjectId`, `handAttachment`, `fxKind`, `motionBlendFrames`).
- **Workflow:** Choose facing (`front`, `three-quarter-left`, `three-quarter-right`, `side`, `back`) -> set Tier 1 motion (`present`, `hold-object`, `point-*`, `curious`, `surprise`, `fly`, etc.) -> wire `gestureTargetObjectId` / `handAttachment` -> add anticipation + secondary crown/limb overlap (`motionLayers` `gentle-float` / `breathe-scale` / `pendulum-sway` + `tomhungStates`).
- **Decision Rules:** **NEVER** add eyes, mouth, or hair; **NEVER** distort `#101219` `T` emblem or `#FFD42A` two-peak crown; keep TomHưng active across hook, interactive explanation/discovery reaction beats, and closing payoff (~40–65% of shots, `>= 2` distinct motions) rather than appearing once as a hook logo; step `offscreen` cleanly on full-canvas diagrams; vary acting rather than idling statically.
- **Good / Bad Examples:** Good: TomHưng enters left (`three-quarter-right`), holds Earth marble (`hold-object`), points up at glowing Sun (`point-up`), steps out/shrinks cleanly at macro reveal. Bad: corner sticker repeating identical loop across 60s.
- **Quality Checklist:** `T` visible on front/3-4 & hidden on back; IK gesture error `<= threshold`; crown pivot connected; zero limb teleportation.
- **References:** `docs/CHARACTER_BIBLE_TOMHUNG_COSMIC.md`, `src/visual/motion-engine/tomhung-rig.ts`.
- **Production Integration:** Evaluated by `evaluateTomHungPose` and inspected via `data-tomhung-*` DOM attributes in Level 2/3/9 QA.
