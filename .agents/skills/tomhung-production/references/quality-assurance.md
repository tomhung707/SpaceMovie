# QA and delivery

Review the decoded MP4 and contact sheet. Validate the visual mechanism, camera, motion, mascot acting, clean frame, subtitle phrase and timing, voice clarity, audio alignment and license. Record per-shot observations with the current preview SHA-256 using `semantic-review`. Carry every hard fail and warning into the handoff.

Provide a per-video preview, Review ZIP Lite with its manifest and a local Full Archive. Reports, WebP and digests belong in Review ZIP Lite (target under 5 MB). Share MP4 separately. Preserve the current preview and checkpoint during review.

Keep `HUMAN_REVIEW_PENDING` and `autoPublishAllowed: false`. Run `approve` only with the person's explicit approval of that preview and its SHA-256. Then run `master-preflight` before Native 1080×1920 master. Keep publishing as an explicit user action.
