---
name: science-storytelling
description: Shape verified scientific facts into one cohesive 45-60s causal narrative arc with hook, escalation, payoff, and zero slide-deck fact dumping.
---
# Science Storytelling Skill

- **Purpose:** Transform verified science facts into an unbroken cause-and-effect journey anchored by one central question and TomHưng (`tomhung-cosmic-v1`).
- **Input / Output:** Input: `claim-ledger.json` + archetype -> Output: `brief.json` narrative spine + beat-by-beat `narrativePurpose`, `expectedTakeaway`, and `expectedVisualPayoff`.
- **Workflow:** Pick archetype (`what-if`, `mystery`, `paradox`, `scale-comparison`, `scientific-journey`, `cause-and-effect`, `misconception-correction`, `discovery`) -> hook in `<= 3s` -> progress Discovery -> Escalation -> Visual Payoff -> Takeaway/Loop.
- **Decision Rules:** One central question per Short; no trivia tangents breaking causality; break long sentences across multiple visual beats instead of 1-sentence=1-slide.
- **Good / Bad Examples:** Good: Earth shrinks into marble in TomHưng's hand -> pull out reveals `1.74 m` Sun dwarfing human silhouette. Bad: listing Earth radius, mass, density, and orbital tilt in separate unrelated cards.
- **Quality Checklist:** Hook `< 3s`; explicit causal link between every consecutive shot; payoff directly answers opening hook.
- **References:** `docs/SCIENCE_STORYTELLING_BIBLE.md`, `skills/science-explainer-script/SKILL.md`, `skills/storytelling-director/SKILL.md`.
- **Production Integration:** Parsed in `MotionSceneSpec.creativeBeats` (`contracts/motion.schema.ts`) and scored in Level 7/8 QA.
