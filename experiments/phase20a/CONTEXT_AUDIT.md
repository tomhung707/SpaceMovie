# Context và log

Ví dụ trước/sau được dựng cho cùng nhiệm vụ review motion. Bản trước mở bảy reference đầy đủ, 13.652 byte UTF-8. Bản sau chỉ đưa một task card 673 byte và mở reference đúng lúc, giảm 95,1% dung lượng text của ví dụ. Đây là kích thước dữ liệu đưa vào quy trình thử, chưa có usage của model để quy thành token.

| Lúc làm việc | Mở trước | Mở thêm khi cần |
|---|---|---|
| Khởi động | Bản tóm tắt v3.1 và ràng buộc tập | Brand memory chi tiết nếu gặp ngoại lệ. |
| Nghiên cứu | Chủ đề, câu hỏi, hai nguồn trực tiếp | Số liệu bổ sung khi kết luận phụ thuộc giá trị. |
| Dựng hình | Brief từng shot, digest asset | Module hoặc tài liệu camera khi đã chọn preset. |
| Voice và phụ đề | Lời đọc hiện hành, QA theo shot | Utterance alignment đúng câu bị cảnh báo. |
| QA hình | Compact sheet, cổng QA và điểm bất thường | MP4 quanh cut, crop text hoặc onion skin theo tình huống. |
| Gói bàn giao | Trạng thái, hash, đường dẫn | Đầy đủ log cục bộ khi cần điều tra. |

A cold sinh 6.080 byte stdout nội bộ. B cold sinh 6.078 byte trong log thô và có thể đưa vào context một tóm tắt 108 byte, tức giảm 98,2% so với mở cả stdout A. Log chuyên dụng từng bước vẫn được lưu. B warm trả 77 byte, so với 500 byte ở A warm. Đây là byte log và mẫu tóm tắt. Nếu dùng đúng entrypoint bọc log cho cả hai, cả hai đều có thể chỉ hiện một dòng, vì thế phần lợi ích do lựa chọn hiển thị được báo riêng.

Sai số lớn nhất của việc gom ngữ cảnh là bỏ mất điều kiện khoa học hoặc bằng chứng đối với quyết định QA. Task card giữ điểm vào các reference cần thiết. Khi cảnh nghi vấn, dùng video giải mã hoặc clip ngắn theo mốc, kể cả khi cần nhiều ảnh hơn. Hạn chế polling dày. Khi có lỗi, xem tối đa khoảng 20 dòng từ bước lỗi trước khi mở rộng. Kết quả hard gate và cảnh báo phải luôn có mặt trong summary bàn giao.

Phiên chạy không có điều khiển reasoning effort theo công đoạn của cùng model. So sánh effort là biến thử riêng cho phiên độc lập sau này, tách khỏi A/B đo ảnh hưởng pipeline.
