---
name: narrative-continuity
description: Verifies causal consistency, character knowledge states, prop continuity, lighting/costume transitions, and scene-to-scene visual transitions across film specs.
---

# Narrative Continuity Skill

Use alongside `src/story/story-critic.ts` and `scripts/qa/pacing-audit.ts` to catch breaks in logic or staging.

## Checklist
1. **Knowledge Tracking:** Characters cannot react to or reference names, items, or clues they have not yet seen or heard unless explicitly explained.
2. **State Continuity:** Match `exitState` of shot `N` cleanly to `entryState` of shot `N+1`, including hood state (`up`/`down`), held props (`lantern`/`compass`/`book`), lighting time-of-day, and character identity shifts (`mysterious` -> `villager`).
3. **Location Bridges:** Never hard-cut to a new location without either a narrator transition, J-cut audio bridge, or physical doorway/path match-cut.
4. **No Redundant Stagnation:** Adjacent shots must visibly advance state, framing, or emotion; avoid repeating identical `exitState` or idle holds across consecutive shots.
