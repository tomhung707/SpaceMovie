# Kiến trúc Phase 17A

`npm run tomhung` giữ đầu vào đề tài. Originality Director chọn hướng kể từ thẻ editorial và lịch sử kênh. Native được chọn mặc định trong nhánh này. Luồng v2.0 dùng lại renderer, scene compiler, asset resolver và QA cũ khi chạy với `--visual-backend tomhung-v2`.

Với Native, cùng ledger và lời thoại được chuyển qua preflight, VieNeu Xuân Vĩnh, forced alignment và trình biên dịch display caption của Studio. Spec chuyển giao gần như chỉ chứa mã nhịp, diễn giải và nhận diện. Film và module SVG tự viết giữ quyền quyết định bố cục/camera. Cầu nối cung cấp `window.DUR`, `window.render(t)`, `window.READY`, `window.EV` và phép ghép phụ đề theo frame. `core/render/video.mjs` vẫn chịu trách nhiệm chụp frame và mã hóa hình.

Nhịp animation xuất theo frame toàn video. Bảng map khớp shot với phép làm tròn của mixer, gồm cả frame cuối. Studio chọn SFX đã đăng ký, thêm Signature Sound và chọn một trong sáu score theo mood. Đường mix, ducking, kiểm chứng voice, Music License Gate và mux AAC được tái sử dụng. Bản C1 trong phép thử dùng AAC chung của A/B; C2 có phối âm đầy đủ với cùng H.264 của C1.

Khóa cache gộp phiên bản Lemo, browser, mã film, module và timeline. Một inspection dùng chính API browser của Lemo và lưu trace phụ đề, hành động, nhãn và sự kiện theo frame. Stage render/mux có hash riêng, checkpoint cuối gắn SHA bản preview, license và QA. QA đọc MP4 thực, so accessibility SRT với transcript, so display SRT với mốc frame, kiểm vùng chữ và mascot, đo LUFS/true peak rồi lưu contact sheet. Semantic review theo từng shot gắn đúng SHA phiên hiện tại.

Thư viện nội bộ lưu module ảnh và mascot gốc. Tag trong compact index dùng để tìm part phù hợp, với param riêng của từng module. Gallery có file thumbnail và checksum. Phần riêng của một tập giữ trong film hoặc module đi kèm; quy trình mở cho motion, transition, diagram, physics, chữ và VFX mới khi cần.

Hai backend dùng ticket riêng cho chủ đề trùng tên. Demo chỉ xuất preview 540×960, 30 fps. Production Lock v2.0 thuộc main. Preview Native giữ HUMAN_REVIEW_PENDING và autoPublishAllowed false. Master Native chưa nằm trong phạm vi kiểm chứng Phase 17A.
