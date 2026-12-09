---
name: series-continuity
description: Maintain persistent canon, character development, inventory, timeline, and open mystery loops in `projects/tomhung-series/series-memory.json` while isolating unapproved ideas.
---

# Series Continuity & Canon Gate Skill

1. **Approved Canon vs Draft Ideas:**
   - Approved facts live in canonical sections (`worldRules`, `locations`, `characters`, `relationships`, `inventory`, `previousEpisodes`, `unresolvedMysteries`, `timeline`) with `status: "approved-canon"`.
   - New episode pitches and unverified brainstorms MUST stay in `unapprovedIdeas` (`status: "draft-idea"`) via `proposeIdea()`.
   - `extractEpisodeContextSlice()` enforces `includesDraftIdeas: false` so unapproved ideas never leak into production prompts.
2. **Protagonist Lock Check:** Validate every episode outline via `checkCharacterLockCompliance()` (`tomhung-v1`, `voice-tomhung`, distinct from narrator).
3. **Post-Episode Promotion Gate:** Only call `promoteEpisodeToCanon()` after the episode completes human review (`humanApproval.status === "approved"`). Update inventory states, resolved vs newly opened `unresolvedMysteries`, and timeline order monotonically.
