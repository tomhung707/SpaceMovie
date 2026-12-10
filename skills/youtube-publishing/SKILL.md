---
name: youtube-publishing
description: Assemble a Clean Visual draft YouTube Shorts publishing package (description, source credits, 3 titles, hashtags, SRT, 9:16 thumbnail, report) with auto-upload strictly disabled.
---
# YouTube Publishing Skill (Draft Package Only)

- **Purpose:** Package everything needed to publish a TomHưng Short cleanly while keeping all scientific citations, asset licenses, and production metadata off the rendered video frames.
- **Input / Output:** Input: `brief.json`, `source-ledger.json`, `out/<id>/subtitles.srt`, preview MP4 -> Output: `projects/<id>/publish-package/` (`description.txt`, `source-credits.md`, `credits-and-licenses.md`, `titles.json`, `hashtags.txt`, `subtitles.srt`, `thumbnail-9x16.webp`, `production-report.json`, `metadata.json`).
- **Workflow:** Run `npm.cmd run produce -- publish-package <projectDir>` (or full `run` pipeline) after preview rendering -> verify every source URL from `source-ledger.json` appears in `source-credits.md` and `description.txt`.
- **Decision Rules:** **ALWAYS** set `autoUpload: false`. Never upload automatically or claim `masterRenderApproved: true` prior to `HUMAN_REVIEW_PENDING` sign-off.
- **References:** `src/production/publish-package.ts`, `contracts/visibility.ts`.
