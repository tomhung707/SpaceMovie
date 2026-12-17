# QA and delivery

Review the decoded MP4 and contact sheet. Validate the visual mechanism, camera, motion, mascot acting, clean frame, subtitle phrase and timing, voice clarity, audio alignment and license. Record per-shot observations with the current preview SHA-256 using `semantic-review`. Carry every hard fail and warning into the handoff.

Run Phase 22B continuity on the full decoded MP4: `python -X utf8 scripts/qa/motion_continuity.py <preview.mp4> --timeline <aligned-timeline.json> --output <episode-folder>/motion-continuity.json --exact-duplicates`. Review a compact contact sheet first; open flagged decoded neighbors when needed. Candidates require review, not automatic dismissal. Check motion extrema and keep observations bound to the preview hash. Retain `AUDIO_QA_INCOMPLETE` until evidence supports closing it.

Provide a per-video preview, Review ZIP Lite with its manifest and a local Full Archive. Reports, WebP and digests belong in Review ZIP Lite (target under 5 MB). Share MP4 separately. Preserve the current preview and checkpoint during review.

Keep `HUMAN_REVIEW_PENDING` and `autoPublishAllowed: false`. Run `approve` only with the person's explicit approval of that preview and its SHA-256. Then run `master-preflight` before Native 1080×1920 master. Keep publishing as an explicit user action.
