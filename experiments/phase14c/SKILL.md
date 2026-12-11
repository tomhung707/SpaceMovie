---
name: tomhung-production-14c-experimental
description: Produce a private TomHưng preview from one topic using the isolated universal engine.
---

Dùng `tomhung-production` v1.1 cho nguồn khoa học, Hook Director, Xuân Vĩnh, Signature Sound, Nebula Reverie, Music License Gate và mốc human review. Runtime production tiếp tục khóa. Thực thi trong worktree 14C.

1. Tách nguồn, script, storyboard và scene spec. Chỉ mở các index compact và decision guide khi author. Lưu nguồn cùng claim và câu hỏi hiểu bài. Đo riêng lượt AI nếu người dùng đã cấp quyền và có telemetry, cùng thời gian từng bước xác định.
2. Soạn spec theo `SCENE_SPEC.schema.json`. Kiểm tra gap bằng `node experiments/phase14c/studio.mjs gaps <spec.json>`. Ghi đề xuất asset và kiểm thử nếu còn thiếu.
3. Dùng `npm.cmd run produce -- speech <project>` rồi `npm.cmd run produce -- compile <project>` sau preflight để sinh lời căn giọng, score, SFX và Audio QA. Tái sử dụng TTS và alignment. Cắt label và dùng phrase caption nếu chất lượng word alignment thấp.
4. Dùng `node experiments/phase14c/studio.mjs render <spec.json> <timeline.json> <output-name> <master-audio.m4a>`. Lệnh lặp tận dụng cache theo cảnh. Kiểm cả thương hiệu và khoa học trong preview giải mã. Khi cần render nhanh ảnh thử, dùng `stills` với danh sách frame.
5. Bàn giao preview riêng, báo cáo, SHA-256 và archive riêng. Giữ `HUMAN_REVIEW_PENDING` và `autoPublishAllowed: false`.
