---
name: content-strategy
description: Select high-retention science YouTube Shorts topic angles, check topic-history duplication, and enforce audience curiosity fit using Studio Memory.
---
# Content Strategy Skill (TomHưng Science Shorts)

- **Purpose:** Turn a bare user topic into a clear, non-duplicate, high-retention 45–60s science storytelling angle tailored to Vietnamese mobile viewers.
- **Input / Output:** Input: raw topic + `memory/topic-history.json` + `memory/production-defaults.json` -> Output: curated angle, central viewer question, project slug (`cosmic-<slug>`), and audience payoff promise.
- **Workflow:** Normalize topic via `checkTopicDuplication` -> pick a single counterintuitive central question ("Điều gì xảy ra nếu...?") -> scope to 1 core mechanism + 1 memorable payoff -> avoid textbook lists of unrelated numbers.
- **Decision Rules:** Reject multi-topic sprawl in a 45–60s Short; enforce Clean Visual Standard (keep scientific citations off screen, inside metadata); prioritize intuitive visual thought experiments over jargon.
- **References:** `memory/production-defaults.json`, `memory/topic-history.json`, `src/memory/studio-memory.ts`.
