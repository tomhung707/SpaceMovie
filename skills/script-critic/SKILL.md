---
name: script-critic
description: Audit Vietnamese science Shorts scripts deterministically and editorially for 3s curiosity hook, causal flow, Clean Visual compliance, concise timing, and payoff resolution.
---
# Script Critic Skill

- **Purpose:** Catch weak hooks, dead air, bloated trivia, unverified quantitative claims, or visual-to-text mismatches *before* TTS synthesis or rendering.
- **Input / Output:** Input: `script.md`, `source-ledger.json`, `claim-ledger.json` -> Output: pass/fix list across 8 narrative gates.
- **Workflow:** Verify central question appears within first `<= 3s` -> verify each shot advances cause-and-effect -> check spoken length fits 45–60s (`~115–160` natural Vietnamese words) -> verify every quantitative fact maps to a verified claim ID -> check text cues are short Level 1/2 anchors with zero source/tech/debug clutter.
- **Decision Rules:** Cut secondary trivia numbers if they break causal momentum (`L17`); forbid fabricated statistics (`L12`); never treat synthetic duration estimates as real voice alignment.
- **References:** `docs/SCIENCE_STORYTELLING_BIBLE.md`, `memory/creative-preferences.json`, `skills/science-explainer-script/SKILL.md`.
