# TomHưng Production v3.2.0

Một đường chạy production cho topic Shorts là `npm.cmd run tomhung`. Skill điều phối nghiên cứu, biên tập, dựng và QA. Ticket mới dùng Lemo Native, Xuân Vĩnh, Voice C, Cinematic Balanced, Signature Sound, Typography 2.0 và Thumbnail Director. Ticket v3.1 trở về cấu hình và bằng chứng của chính nó khi resume. Legacy v2 và Classic giữ entrypoint cũ trong tài liệu lưu trữ.

## Cách thực hiện

1. Mở workspace trong Codex Extension. Gõ `$tomhung-production Làm Short về [chủ đề]`. Có thể đưa danh sách để sản xuất tuần tự.
2. Tại bước editorial, đưa TomHưng vào một trải nghiệm cụ thể có cơ chế khoa học, đổi nhịp giữa câu hỏi, giải thích và bất ngờ. Scene quan trọng dùng role phù hợp cho tốc độ đọc, thêm semantic mark khi hình ảnh hoặc âm thanh thực sự cần chú ý.
3. Duyệt preview tại `D:\TomHung-Videos\Preview\<tiêu đề>`. Mỗi folder chứa MP4, thumbnail 9:16 và tiêu đề UTF-8. Báo cáo và nguồn ở delivery đầy đủ dưới `out/deliveries`.
4. Hết quota thì gõ `$tomhung-production Tiếp tục [chủ đề hoặc batch]`. Skill đọc trạng thái ticket và dùng `resume` trước khi cân nhắc dựng lại.
5. Khi duyệt một tập, nêu tiêu đề và bản preview/thumbnail đã xem. Pipeline ghi approval gắn với SHA của cả hai và tiêu đề, chạy master preflight rồi mới xuất Native 1080×1920, 30 fps vào `D:\TomHung-Videos\Video`.

Lời nói gọn, chú trọng phát âm tiếng Việt, bám alignment. Dùng cấp cụm khi word confidence thấp. Voice C điều khiển nhịp và khoảng nghỉ qua tham số thực thi của VieNeu và `atempo`. Giữ (AUDIO_QA_INCOMPLETE) nếu còn bất định. Tỉ lệ nhanh hơn trong audition dùng để tham khảo, không ép vào từng tập.

Chữ Anton cho Hook, thumbnail và số quan trọng, Paytone One cho phụ đề, Be Vietnam Pro Bold cho nhãn. Typography 2.0 dùng viền tối có bo, semantic palette, chuyển động ngắn cho từ được chọn trước. Highlight dùng ranh giới cụm nếu chưa đủ tin cậy ở từng từ. Xem loại dữ liệu trong `typography-qa.json`.

Dựng và camera phức tạp dùng hợp đồng đầy đủ. Dùng context ngắn cho tra cứu asset và planning. Dùng compact contact sheet, crop và phần source liên quan khi review hoặc sửa. Giữ kiểm thử Native, phụ đề, âm thanh, license và duyệt riêng. Token chưa quy thuộc hiển thị `NOT_AVAILABLE`. `autoPublishAllowed` là `false`.
