# Kiểm tra pipeline giọng Xuân Vĩnh

Baseline lấy WAV lời đọc thực tế, kèm manifest và timeline cũ. Ba nhóm là hook và hài ở tập nhắn tin Sao Hỏa, giải thích số liệu ở tập Sao Kim và hồi hộp rồi hé lộ ở tập Sao Thủy. Sáu đoạn từ 4,791–8,228 giây hợp thành ba mẫu 12,9–16,4 giây. Các đoạn trích được nối bằng khoảng nghỉ ngắn như nhau giữa bốn phương án. Chi tiết âm tiết ước tính, tốc độ câu, khoảng nghỉ, vùng năng lượng, pitch ước tính và word confidence có trong `PAUSE_ANALYSIS.json`.

| Nguyên nhân có thể tạo cảm giác chậm | Bằng chứng |
|---|---|
| Kịch bản | Đoạn văn thường dùng nhiều chủ ngữ lặp và giải thích nối tiếp. Bennu viết lại từ hành động, dùng câu ngắn cho chuyển ý và dành đủ câu để phân biệt cú nhảy với hạt đá đã quan sát. |
| Tốc độ phát | Cấu hình `normal` gọi preset Xuân Vĩnh với hệ số 1,02. Lời trích A đạt khoảng 4,15 âm tiết viết mỗi giây, hoặc 5,70 khi loại các vùng RMS im lặng. |
| Punctuation và segmentation | Runtime cắt theo dấu câu, synth từng mệnh đề, áp dụng fade mép 4 ms và thêm pause. Preset normal có dấu phẩy 125 ms, câu 245 ms, chấm lửng 335 ms và đuôi 80 ms. Tiếng nghỉ tự nhiên sau infer có thể cộng với khoảng nghỉ chèn. |
| Timeline | Padding ngoài WAV của sáu cảnh khảo sát là khoảng 5–31 ms. Không có dấu hiệu padding là nguyên nhân chính trong mẫu. Đây là phần đuôi khung hình tính trên timeline gốc, chưa phải độ trễ từng chữ. |
| Sau synth | Tốc độ hiện đi qua FFmpeg `atempo` trên PCM lời đọc trước alignment. Không đo được hỗ trợ SSML, điều khiển pitch hay cảm xúc gốc. Các preset emotion của studio là bộ tốc độ/ngắt và ý đồ diễn, không được gửi vào text. |
| Alignment, phụ đề | Stable TS trên faster-whisper-base căn transcript với WAV. Cache phụ thuộc SHA WAV và transcript, nên audio đổi cần căn lại. Các span confidence thấp dùng cụm; caption SRT verbatim tách khỏi chữ hiển thị. |
| Mix | Cinematic-balanced dùng ducking và âm thanh theo event ở timeline. Accent Signature Sound được tính lại theo preview. Mục tiêu lời đọc rõ, SFX chỉ đánh dấu hành động, nhạc dưới lời. |

Ngưỡng silence là RMS dưới −42 dBFS trong ít nhất 80 ms. Vùng nhiễu nền và hơi thở có thể ảnh hưởng kết quả. Phát hiện pitch bằng tự tương quan chỉ khi hữu thanh, có rủi ro nhầm quãng tám. Các số âm tiết tính theo tiếng viết trong transcript, số đếm đây phần lớn đã viết bằng chữ. Chỉ một người nghe tiếng Việt có thể xác nhận giữ âm cuối, thanh điệu và mức tự nhiên.
