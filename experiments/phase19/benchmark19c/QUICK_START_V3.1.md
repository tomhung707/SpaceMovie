# TomHưng Production v3.1 RC

Mở workspace của nhánh thử nghiệm trong Codex Extension. Nhập `$tomhung-production Làm Short về [chủ đề]` hoặc `$tomhung-production Sản xuất lần lượt:` rồi liệt kê nhiều chủ đề.

Agent nghiên cứu, soạn lời, lập storyboard và kế hoạch thumbnail, rồi dựng bằng Lemo Native. Ticket Native mới tự dùng Anton, Paytone One, Be Vietnam Pro Bold và Thumbnail Director. Bungee dành cho hiệu ứng tùy chọn. Ticket v3.0 cũ giữ profile khi resume.

Khi hết quota, nhập `$tomhung-production tiếp tục [chủ đề hoặc batch]`. Agent dùng checkpoint và kiểm tra preview hiện tại. Lệnh `npm.cmd run tomhung -- thumbnail-only "<chủ đề>" --thumbnail-aspect 4:5` tạo tỷ lệ riêng của thumbnail. Các lựa chọn là 9:16, 4:5, 1:1 và 16:9.

Sau khi xem một preview, xác nhận tên tập và SHA-256. Agent kiểm tra master preflight trước khi được phép dựng 1080×1920. Duyệt từng tập riêng. `autoPublishAllowed` giữ `false`.

Đây là release candidate. `main` và tag Production v3.0 tiếp tục là bản production đang phát hành.
