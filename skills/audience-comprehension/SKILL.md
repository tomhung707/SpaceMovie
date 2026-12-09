---
name: audience-comprehension
description: Runs strict blind comprehension tests on scripts and radio plays to ensure a first-time viewer understands characters, goals, motives, mystery logic, and resolution without external explanations.
---

# Audience Comprehension Skill

Never test comprehension using the author or someone who has read `story-bible.json` or `clue-payoff-map.json`.

## Blind Review Protocol
1. Provide **ONLY** `screenplay.md` (or `radio-play-transcript.md`) to a fresh-context `research` subagent. Explicitly instruct the reviewer NOT to read `story-bible.json`, `clue-payoff-map.json`, or `episode-outline.json`.
2. Require concrete answers grounded strictly in the text/audio cues for these 8 core questions:
   1. Who is TomHưng and what is he doing?
   2. Why did he come to the inn?
   3. What is the central mystery?
   4. Why is Ông Tám afraid?
   5. Why does TomHưng chase the cloaked figure?
   6. Who is Anh Thư?
   7. What actually happened 12 years ago?
   8. By the end of the episode, which problem has been solved?
3. Also ask the reviewer to list every confusing jump, unexplained prop/name, or pacing drag.
4. Fail the comprehension gate immediately if any of the 8 answers is missing, guessed, or contradicts the screenplay. Mark `humanApproval` as pending until human review.
