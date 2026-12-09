---
name: science-explainer-script
description: Original Vietnamese science and space explainer scriptwriting methodology optimized for 45-65s Shorts with audio-authoritative narration and visual diagrams.
---

# Science Explainer Scriptwriting Skill

Use this skill when authoring scripts and `brief.json` storyboards for `cosmic-explainer-v1` science explainers.

## 1. Story & Hook Structure (45–65s Short)
1. **0–3s Curiosity Hook (`starfield-hook`):** Open with one immediate paradox or dramatic question + instant visual contrast. Zero channel intro or greeting fluff.
2. **3–12s First Physics Reveal (`light-travel` / `fact-callout`):** Explain the non-obvious delay or scale mechanism using real numbers (`8 phút 20 giây`, `149.6 triệu km`).
3. **12–28s Escalating Consequence (`orbit-diagram` / `gravity-well`):** Show what happens step-by-step geometrically (e.g., Earth shoots off on a tangent at `30 km/s` simultaneously when the last photon fades).
4. **28–45s Timeline & Contrast Twist (`timeline-sweep` / `cutaway-layers`):** Rapid thermal or scale progression (`1 tuần`, `1 năm`, `-73°C`), then pivot to a surprising real science twist (e.g., deep ocean hydrothermal vents surviving near magma heat).
5. **45–58s Memorable Payoff (`fact-callout`):** Land one crisp perspective shift closing the opening question cleanly.

## 2. Vietnamese Narration & Alignment Discipline
- Write concise conversational clauses (10–18 words per shot) so **each shot corresponds cleanly to 1 visual diagram update**.
- Write numbers in clear speakable Vietnamese inside `dialogueText` (or verify pronunciation map for `"149,6 triệu ki-lô-mét"`, `"8 phút 20 giây"`, `"-73 độ C"`), while displaying crisp compact numerals (`8:20`, `30 km/s`, `-73°C`) in `cosmicScene`.
- Never rely on wall-clock synthetic timing once real VieNeu-TTS audio is generated; compile timeline with `timingSource: "aligned-vo"`.

## 3. Scientific Verification Gate
Before rendering:
- Verify every constant against primary astronomy physics (speed of light & gravitational wave propagation both at `c ≈ 299,792 km/s`, 1 AU `≈ 149.6M km` → `~499s = 8m19s`, Earth orbital speed `≈ 29.78 km/s`).
- Confirm schematic animations never contradict the narration (e.g., light pulses must vanish *after* `8:20`, not immediately at `t=0`; orbital escape trajectory must be tangent to the circular orbit, not radial outward!).
