# Bảo trì TomHưng Studio

Lấy báo cáo hiện trạng bằng `npm.cmd run maintenance -- cleanup --dry-run` tại root. Lệnh chỉ đọc audit phân biệt output sinh lại, cache tiến trình, dữ liệu cần giữ và worktree ngoài dự án. Đối chiếu các thư mục đang render trước khi áp dụng.

Dùng `python -X utf8 scripts/maintenance/reclaim.py dry-run --report out/cleanup-preview.json` để xem danh sách chính xác. Đổi `dry-run` thành `apply` để xóa bytecode có source kề và bản WAV build Explorer lịch sử đang khớp byte với nguồn public. Lệnh revalidate checksum, inode, link, đường dẫn và mở độc quyền từng tệp trên Windows. Report ghi riêng bytes logic, ước lượng allocated và thay đổi free bytes toàn ổ. Các số đo toàn ổ có thể chịu ảnh hưởng bởi tác vụ khác.

Giữ cache TTS, forced alignment, Native và model đang dùng. Giữ toàn bộ approval, license, preview/master, thumbnail, source và metadata. Kho địa phương `D:\TomHung-Videos` là dữ liệu bàn giao. Lệnh dọn chỉ chạy trong repo với phạm vi rõ. Không có scheduled task.
