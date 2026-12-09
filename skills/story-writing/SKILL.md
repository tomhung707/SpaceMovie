---
name: story-writing
description: Write original 5-15 minute HD-2D mystery episodes for TomHưng using structured arcs (3-Act, Story Circle, Save the Cat, Show Don't Tell, Setup/Payoff) and validate deterministically with Story Critic.
---

# HD-2D Story Writing Skill

1. **Minimal Context Loading:** Never dump entire repository or series logs into prompts. Generate a compact slice via `extractEpisodeContextSlice()` (`src/story/series-memory.ts`) and follow `docs/STORY_PRODUCTION_PROMPT.md`.
2. **Structural Blueprint (`docs/STORY_STRUCTURE.md`):**
   - **Hook <= 15s:** Open in-media-res with a striking HD-2D visual anomaly or clue question.
   - **Act Escalation:** Advance through `1-you` -> `8-change`, ensuring Act 2 tension beats Act 1 and crests at a clear crisis before Act 3 payoff.
   - **Setup/Payoff & Clue Discipline:** Every Hồi 3 twist must trace back to visible Setup/Foreshadowing props planted in Act 1/2A.
   - **Show, Don't Tell:** Express discovery and emotion through sprite actions, lighting contrasts, and prop `insert` shots (`lantern`, `compass`, `book`, `key`, `wooden-door`).
3. **Deterministic Validation Before Production:**
   - Output `EpisodeOutline` JSON (`contracts/story-engine.schema.ts`).
   - Run `npx.cmd tsx scripts/qa/story-critic.ts <outline.json> <series-memory.json>` (0 model quota). Fix all deterministic `FAIL` items before drafting dialogue or generating audio.
