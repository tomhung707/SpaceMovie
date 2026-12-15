# Bennu · sửa cảnh quỹ đạo

Từ 27,23 đến 34,67 giây là cảnh quan sát hạt đá. B tuy dùng màu riêng, nhưng quỹ đạo nhạt trên nền sáng, nhãn cùng hàng và thiếu kết nối trực tiếp. C đặt nền tối che khu vực quỹ đạo, giữ lớp sao và Bennu ở không gian phía sau, dùng ba kiểu nét và gắn ba callout vào đường tương ứng. Ba nhãn nằm ở ba cao độ. Giữ thứ tự hé lộ và cú zoom từ bề mặt ra toàn Bennu ở cảnh trước.

Kiểm lại frame 941, 987 và 1027 từ MP4 giải mã. Positive test xác nhận liên kết và nét trội ở C. Negative test dùng B và biến thể đổi sai đường nối hoặc mất màu tương phản. Tỉ lệ màu đặt cạnh viền tối lần lượt 15,308 / 11,878 / 12,971. Kiểm tra pixel tại ba điểm trên từng đường dẫn xác nhận cả ba liên kết có trên MP4 C. Các tỷ lệ ở đây áp dụng cho cặp màu nét và viền chủ định của fixture.

Năm cảnh dùng lại nguyên file cảnh có cùng SHA. Cảnh s05 dựng mới trong 7,762 giây render Native, tổng lần này 29,828 giây. Voice, bản phối, alignment, SRT và sự kiện âm thanh có SHA giống B. Lần đầu worktree thiếu SFX runtime, rồi thiếu chứng từ TTS cục bộ. Tài nguyên SFX và WAV/chứng từ đúng checksum đã được phục hồi từ nguồn hiện có, không synth lại giọng. Bước xác minh lại dùng bản render có sẵn.

Native, phụ đề và giấy phép đạt. Cảnh s03 vẫn có cảnh báo so sánh hai cú bật diễn ra lần lượt. Cảnh s04 vẫn có nét mảnh trên nền sáng. Kết luận semantic C là `PASS_WITH_WARNINGS`, audio vẫn `AUDIO_QA_INCOMPLETE`, trạng thái `HUMAN_REVIEW_PENDING`.
