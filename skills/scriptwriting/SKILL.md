---
name: scriptwriting
description: Write crisp conversational Vietnamese science narration synced to visual beats, phonetic pronunciation maps, and visual contiguity.
---
# Scriptwriting Skill (Cosmic Vietnamese)

- **Purpose:** Write natural spoken Vietnamese VO optimized for VieNeu-TTS V3 Turbo, clarity on mobile, and clean visual-verbal sync (Mayer Modality & Redundancy principles).
- **Input / Output:** Input: story spine & claim ledger -> Output: `brief.shots[].dialogueText` + `emphasisWord` anchors + `speech-settings.json` / `COSMIC_PRONUNCIATION_MAP` entries.
- **Workflow:** Draft conversational sentences (`8–18` words/beat) -> mark visual `emphasisWord` triggers -> rewrite awkward symbol strings cleanly (`"phẩy"`, `"ki lô mét trên giây"`) -> verify pronunciation map for acronyms (`NASA`, `LIGO`, `AU`).
- **Decision Rules:** Never paste identical paragraphs on screen that repeat the full VO verbatim; keep screen callouts to `2–6` anchor words.
- **Good / Bad Examples:** Good: VO `"Với tỉ lệ ấy, Mặt Trời sẽ cao tới một mét bảy tư — ngang một người trưởng thành!"` while screen highlights `"1,74 m"`. Bad: VO and card both reading a 22-word textbook sentence.
- **Quality Checklist:** Pronunciation map covers 100% foreign/unit tokens; natural commas/pauses (`pauseAfterMs`, `punctuationPauses`); zero unverified quantitative claims.
- **References:** `src/audio/tts/voices.ts`, `docs/CREATIVE_DIRECTION_BIBLE.md`, `skills/science-explainer-script/SKILL.md`.
- **Production Integration:** Drives `src/audio/emphasis-cues.ts` and `src/compiler/timeline-compiler.ts` (`timingSource: "aligned-vo"`).
