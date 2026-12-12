# TomHưng Phase 16 · Quy trình thử nghiệm

Mở worktree Phase 16 và nhập `$tomhung-production Làm Short về [chủ đề]`. Có thể gửi danh sách. Skill nghiên cứu và xử lý tuần tự từng đề tài trong thư mục mới.

1. Nghiên cứu bằng nguồn gốc. Viết ba hướng kể trong chế độ quality. Chạy `select-direction.mjs` trước khi khóa kịch bản và giữ route đã chọn trong spec.
2. Đặt bốn tệp theo cùng slug. `<slug>-card.json` chứa ứng viên và bằng chứng. `<slug>-research.json` dùng format voice bridge. `<slug>-spec.json` tác giả khai báo cảnh, camera và `creativeRoute`. `<slug>-sound.json` thêm score hoặc mood cùng cue action. Ví dụ xem thư mục episodes và sound/plans.
3. Chạy `python -X utf8 experiments/phase16/originate.py <thu-muc-draft> <slug>`. Thêm `--plan-only` để chạy lựa chọn và giải quyết asset trước khi sản xuất. Thêm file recipe khai báo trong thư mục `recipes` nếu thật sự cần. Dùng lại chính lệnh đó để resume, kể cả khi chuyển từ plan sang preview.
4. Kiểm tra preview, transcript, safe zone, QA khoa học, licensure, mức âm và bản nháp mô tả. Đóng gói ba tầng. Lưu kết quả duyệt riêng theo SHA-256 cho mỗi video. Tất cả bản kết thúc ở HUMAN_REVIEW_PENDING cho đến khi người dùng duyệt.
5. Chạy lại benchmark đã đóng băng bằng `python -X utf8 experiments/phase16/benchmark.py preview`. Command đó tái sử dụng checkpoints và khung cache cho sáu video Phase 16. Xem từng thư mục và `delivery-manifest.json` trong `out/phase16-review`.

Giữ Brand Lock v1.1 trên main. Đây là workflow thử nghiệm. Bản dựng 1080p và phát hành của pipeline đang khóa vẫn cần duyệt riêng từ người dùng.

