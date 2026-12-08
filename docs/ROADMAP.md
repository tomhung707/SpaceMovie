# Roadmap
## Gate 0 — prototype
- Remotion vertical composition; deterministic SVG motion; three reusable scenes; configurable word highlight; frame-based shot schema with validation.
## Gate 1 — reference/style
- User cung cấp 3–5 video tham khảo. Phân tích kỹ thuật chung, tạo style gốc; không sao chép nhân vật hay nội dung độc quyền.
- Build 3 shot benchmarks: dialogue/interaction, walking, reaction; review at 0/25/50/75/100%.
## Gate 2 — audio
- Adapter VieNeu-TTS V3 Turbo chính xác theo repo/version người dùng chọn. Không giả định API.
- Cache keyed by normalized text + voice + model + parameters.
- Validate Vietnamese forced alignment; use actual audio durations, correct tokenization; emit Remotion-compatible captions.
- SFX event metadata with actual contact frames; licensed asset registry; mix and duck by VO, verify peaks and loudness.
## Gate 3 — production
- Production Brief JSON, missing-asset report, storyboard stills, audio-driven animatic, user approval, per-shot render cache, final QC.
- Render two unrelated shorts in same style without editing core runtime; record wall time and AI usage.
## References (inspect before importing)
- https://github.com/OpenMontageInc/OpenMontage — rig, pose library, character QA; beta pipeline.
- https://github.com/deenukhan/animation-styles — style experiments.
- https://github.com/goodnight000/cstack — asset registry, animatic and storyboard.
- https://github.com/ninjasweb/video-engine-skill — audio-first timing and QA.
- https://github.com/lubomier/explainer-video-skill — audio caching and QA.
- https://github.com/ToBeWin/HandDraw-Skill — DSL validation patterns.
- https://github.com/remotion-dev/skills — official guidance.
No third-party source code copied into this v0.1 prototype. Review licenses and dependencies before reuse.
