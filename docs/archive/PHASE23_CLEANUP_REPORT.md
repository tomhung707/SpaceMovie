# Phase 23 — Kết quả bảo trì

Đã hoàn tất phần việc an toàn trên `maintenance/phase23-production-cleanup`. Chưa đủ điều kiện xác nhận `PRODUCTION_V3.3_READY_FOR_APPROVAL`: WebGL legacy HD-2D không tái tạo đúng pixel cảnh `s22` sau seek khác thứ tự, tái hiện ở cả lượt đầy đủ và lượt kiểm tra tập trung. Không hạ threshold, không sửa test để che lỗi và không mở vòng R&D mới.

- Baseline Phase 22B: `933eee8743a6217b5bd9441a704f9d921cf86b23`. Kế thừa đủ 5 file từ `da06ce3` bằng cherry-pick `9a0adba`.
- Rollback: `rollback/phase23-before-cleanup-20261217`. `main` và tag production v3.2 giữ nguyên `4e3c5952c183186aa82412c4e00b799d2caf9133`. Chưa merge main, chưa tạo tag phát hành.
- Markdown: 261 trước → 262 sau khi thêm báo cáo này; chuyển 7 tài liệu vào `docs/archive/`, sửa 13 liên kết, 0 lỗi liên kết nội bộ và 0 file UTF-8 không hợp lệ. Không xóa Markdown; 3 nhóm script trùng thuộc project giữ nguyên. Các báo cáo lịch sử còn được script đóng gói gọi vẫn giữ đường dẫn. Không có code trùng hoàn toàn trong phạm vi đã audit.
- Xóa 59 bytecode cũ: 773,215 byte logic; cấp phát danh nghĩa NTFS 888,832 byte; byte trống đo ngay trước/sau tăng 888,832. Đồng thời xóa 1818 file bundle QA vừa tạo (2,746,688,664 byte), không tính chúng là tiết kiệm tồn cũ.
- Worktree: 32 → 32; không cái nào đủ điều kiện xóa theo audit. Giữ toàn bộ branch, asset, source audio, font, model, TTS/alignment cache, approval và thành phẩm. Không gỡ dependency khi thiếu bằng chứng consumer.
- Đối chiếu 82,559 file được bảo vệ theo SHA-256: 0 khác biệt nội dung. Có 66 artifact build/QA legacy và 23 file fixture compile/mix được test tái tạo; không tuyên bố các file QA đó giữ nguyên byte. Các master/preview/thumbnail trong library được giữ nguyên.
- Native ticket mới tự nhận `phase22b-ready`; ticket cũ không tự đổi profile. Không đổi renderer Lemo ghim, Voice C, Typography 2.0 hay creative direction. Daily workflow: một agent, model hiện tại, chỉ đọc tài liệu theo công đoạn; routing/multi-agent chỉ khi được yêu cầu.
- Startup policy: 20,318 → 13,931 byte UTF-8 cần đọc ban đầu. Phần brand/defaults còn lại dời đến công đoạn cần dùng. Đây không phải telemetry token; bộ cùng file đầy đủ hiện là 21,042 byte. Không có số token chính thức cho phiên này.
- Kiểm thử chuẩn: 311/312 đạt, 0 lỗi, 1 skip WebGL opt-in. Typecheck và Explorer build đạt. Python 74 test đạt; Native editorial/typography 6 test đạt. Approval/Music License Gate, preview export, cache/resume/batch và legacy route được các bộ này kiểm tra. Smoke CLI thực tế init/status đạt trong cache riêng; master-preflight của preview chưa duyệt bị chặn đúng.
- Quét lại đủ 832 frame của mỗi MP4 đối chứng: phát hiện 5 glitch bản cũ tại 35, 105, 231, 448, 751; bản sửa không còn 5 lỗi này, 0 timestamp lỗi, 0 frame trùng pixel liền nhau. Giữ raw REVIEW của các entrance frame 1,2,6 và dùng lại review cùng SHA đã xác minh. Source readiness/continuity không đổi so với `1cb082c`.
- Cảnh báo tồn tại: WebGL `s22` FAIL; `AUDIO_QA_INCOMPLETE` và các nghi vấn master lịch sử giữ nguyên. Chưa tự duyệt hay xuất master mới. Không đăng video.

Chạy một video bằng `$tomhung-production Làm Short về: <chủ đề>`; batch dùng danh sách đánh số. Resume trên cùng workspace và ticket, không đổi profile. Preview giao vào `D:\TomHung-Videos\Preview\<tiêu đề>\`; chỉ sau khi duyệt đúng preview/thumbnail/title mới xuất Full HD vào `D:\TomHung-Videos\Video\<tiêu đề>\`. Mỗi thư mục có đúng 3 file theo Quick Start.

Hồ sơ chi tiết, danh sách giữ lại và ZIP review lưu cục bộ tại `out/phase23-production-cleanup/`. Snapshot nguồn là commit chứa báo cáo này. Không đưa video, cache, credential hay thư mục out lên Git.
