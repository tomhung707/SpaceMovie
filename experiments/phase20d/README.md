# Phase 20D · audition giọng TomHưng

Đây là công cụ thử nghiệm riêng từ checkpoint 576c3d1. Dữ liệu `voice-performance.json` mô tả role, ý đồ, cụm cần nhấn, tốc độ và điểm cue. `director.py` ánh xạ sang speed, pause và phát âm của preset hiện có. 12 loại cấu trúc hợp lệ được dùng làm route cho Originality Director. Mỗi route vẫn cần nội dung cụ thể và điểm phù hợp với đề tài.

1. Chạy `audition.py --studio ... --output ... --cache ...` trên thư mục cục bộ. Dùng WAV và manifest production hiện có. Biến thể B/C/D vận dụng tempo giữ cao độ và chỉ cắt khi RMS thực xác nhận đoạn yên.
2. Chạy `alignment.py` bằng Python trong venv audio với cùng tham số. Lượt này căn lại 12 đoạn thực tế, lưu cache theo WAV SHA trong thư mục phép thử. Reel hiển thị thời lượng, tốc độ và mốc nghe theo index.
3. `pilot.py voice` dựng lời kể mới trên v3.1 bằng setting riêng từng cảnh. `retime.py` dựng lại film từ fixture Bennu C theo manifest đã căn. `pilot.py preview` xác nhận voice donor bằng receipt và kiểm tra QA bằng pipeline gốc.
4. Ghi semantic theo SHA bản dựng hiện tại. `delivery.py` tổng hợp các biến thể, video, báo cáo và ZIP. Giữ `HUMAN_REVIEW_PENDING` cho preview; pack ngoài Git.

Dùng fresh worktree, `--resources` là workspace có SDK, âm thanh, font và cache local. Không thêm bí mật, WAV, MP4 hoặc trace vào Git. Phase 20D không thay Production Lock.
