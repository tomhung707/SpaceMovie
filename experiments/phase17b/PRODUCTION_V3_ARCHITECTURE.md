# Kiến trúc TomHưng Production v3.0 RC

Phase 17B kế thừa 4cda7f0. Native tiếp tục gọi renderer thật của Lemo ở commit ghim. Cầu nối dùng contract film.mjs, Forced Alignment và timeline frame của Studio. Lỗi renderer có log theo shot, heartbeat và retry giới hạn. TomHưng v2.0 vẫn dùng được bằng lựa chọn explicit trong CLI.

Agent nghiên cứu từ topic, rồi tạo ledger, hook, storyboard và editorial. Có thể chạy voice trước khi xong hình. Cảnh Native tự quyết định hình học, màu, camera và diễn xuất. Các mốc sự kiện đặt SFX đúng frame. Giọng Xuân Vĩnh, phụ đề cấp cụm, Signature Sound, score, kiểm tra masking và Music License Gate dựa vào pipeline đã có. Master 1080×1920 dùng viewport trực tiếp trên Native. Fixture đo sọc nửa pixel để chứng minh ảnh master có chi tiết mà bản phóng từ preview thiếu.

Cache Native lấy SHA-256 chuỗi SVG toàn bộ frame trong từng shot. Cùng markup, stage, cài đặt, viewport, browser, renderer và số frame cho phép dùng lại segment. Segment concat theo số frame rồi mux AAC. Master có cache tách preview. Audio-only dùng lại hình; cảnh đổi hình hoặc timing nhận khóa mới. Điều này giả định film thuần theo frame và SVG nội tuyến trong CSP hiện tại.

Batch ghi lỗi từng tập và tiếp tục tập độc lập. Preview, semantic review, mix và license cùng gắn SHA-256. Gate theo từng tập kiểm preview, bản duyệt, film và runtime trước master. Master có Music License Gate riêng và dùng bản phối đã duyệt. Media và report cá nhân nằm cục bộ.

Đợt kiểm định dùng năm cảnh quan khác nhau, gồm vườn macro, sân quảng trường, phố và xe, đáy biển và đường chạy sóng áp suất. Module Earth đã dùng ở ba tập. Các tập truy module bằng compact index theo nhu cầu.
