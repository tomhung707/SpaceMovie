# TomHưng Phase 16B · Release candidate thử nghiệm

Từ Codex trong worktree Phase 16B, dùng một câu theo dạng `$tomhung-production Làm Short về [chủ đề]`. Một tin nhắn có thể gồm nhiều chủ đề.

Agent tạo ticket bằng `python -X utf8 experiments/phase16/topic.py init "Chủ đề"`. Sau khi đối chiếu nguồn, agent điền editorial.json trong thư mục ticket với nguồn, câu hỏi, ứng viên, nhịp lời và vật chứng theo từng beat. Đây là lớp biên tập cần phán đoán của model. Scene spec, phiếu chọn Hook và lời dẫn được biên dịch bằng pipeline chung.

Chạy `python -X utf8 experiments/phase16/topic.py preview "Chủ đề"`. Có thể truyền nhiều đối số chủ đề. Pipeline dùng lại checkpoint hợp lệ, cache TTS và alignment, frame theo dấu vân tay, rồi kiểm tra MP4 và tạo Review Lite riêng từng tập. Sửa đúng khâu phát sinh lỗi rồi chạy lại chính lệnh preview. Xem output và log trong out/phase16b-review và .cache/phase16b-run.

Từng preview giữ HUMAN_REVIEW_PENDING. Phase 16B chạy trên nhánh thử nghiệm. Mọi thay đổi Production Lock, master và phát hành cần phê duyệt riêng.

