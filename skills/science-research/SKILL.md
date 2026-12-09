---
name: science-research
description: Verify primary astronomy and physics claims against NASA, ESA, NOAA, and LIGO sources into source-ledger.json and claim-ledger.json before writing visuals.
---
# Science Research Skill

- **Purpose:** Guarantee zero unverified numbers, false causal claims, or hidden thought-experiment assumptions in cosmic explainer videos.
- **Input / Output:** Input: topic question -> Output: `source-ledger.json` (`httpStatus` 200 canonical URLs + exact supported facts) and `claim-ledger.json` (`thought-experiment-premise` / `scientific-fact` / `simplified-model`, applicability conditions, `shotIds`).
- **Workflow:** Search primary agency pages -> fetch & extract actual factual text (never trust URL string alone) -> separate observed data from simplified models -> cross-link every `shotId` & on-screen metric to claim IDs.
- **Decision Rules:** Reject any numeric ratio without verified formula/source; qualify non-to-scale diagrams; require `arbitraryVisualNumberNote` for purely illustrative counts.
- **Good / Bad Examples:** Good: Moon rotation = `27.3217 d` = orbit `27.3217 d` per NSSDC + libration caveat (`~59%` visible). Bad: claiming `"Mặt Trăng không tự quay"` or inventing arbitrary surface temperature drop timelines.
- **Quality Checklist:** 100% HTTP-200 canonical sources; 100% bidirectional shot<->claim coverage; applicability conditions explicit.
- **References:** `docs/ADVANCED_QA_BIBLE.md`, `docs/references/cosmic-motion/reference-research.md`, `skills/science-explainer-script/SKILL.md`.
- **Production Integration:** Validated deterministically by `src/qa/space-explainer-qa.ts` (`runSpaceExplainerQa`) and Level 4 checks in `src/qa/advanced-qa.ts`.
