# Quyết định đề xuất sau pilot

1. Ưu tiên digest và giới hạn stdout. Mẫu context giảm 95,1% theo byte còn summary log cold giảm 98,2% so với mở stdout A. Có thể áp dụng nguyên tắc này theo tác vụ ngay khi chạy. Các số đó chưa xác minh mức giảm uncached input hoặc output token.
2. Dùng compact sheet làm lần xem đầu. Pilot chọn tám frame theo hook, sự kiện và ending, giảm khoảng 34,4% byte ảnh so với WebP chuẩn. Kết quả này dưới mục tiêu giảm 50–80%. Giữ contact sheet dày, video giải mã và clip theo mốc cho các kiểm tra cần mật độ khung hình.
3. Giữ Style Frame và Key Stills theo nhu cầu. Chi phí thử 2,923 giây cộng công đọc ảnh. Trong pair chính, hai bước chưa chứng minh giảm vòng sửa hoặc cải thiện chất lượng vì giữ nguyên đầu vào. Chọn style frame khi bố cục/lớp sâu khó, và key stills khi chuyển trạng thái hoặc dữ liệu dễ hiểu nhầm.
4. Thử resume hash-bound cho bước review cục bộ theo từng tập. Chỉ mở rộng sau khi chứng minh chuỗi phụ thuộc đủ, có fallback khi đổi input và có kiểm thử lỗi corrupt/tamper. master preflight và phê duyệt vẫn độc lập.
5. Đo token bằng phiên độc lập lấy usage chính thức, cùng model và effort, với thứ tự A/B cân bằng. Hoãn hai chủ đề còn lại theo điểm dừng trong brief vì cặp đầu chưa có telemetry token phân theo arm. Trong lần thử sau, kiểm tra chủ đề trùng trước khi chọn ứng viên.

Trạng thái `EFFICIENCY_AUDIT_READY_FOR_REVIEW`. Prototype không tự thay mặc định, tiến sang Phase 20B, render master, hoặc dùng quota chưa đo để kết luận.
