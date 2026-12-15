# Khuyến nghị áp dụng

- Storyboard và authoring nhỏ. B có median uncached thấp nhất, C cách B 88 token. Giữ workflow authoring A hiện tại và đánh giá khả năng dùng B như tùy chọn cho scene plan ngắn. Cặp video đầy đủ là một mẫu riêng, xem báo cáo chất lượng trước khi quyết định.
- Visual review. C đạt median uncached thấp nhất trên cùng targeted strip và vẫn nhận diện đúng ba kết cục. Giữ C làm tùy chọn thử nghiệm cho review có bằng chứng máy đi kèm. Provider cache biến động mạnh giữa các lượt.
- Chuyển ngay các thực hành có thể áp dụng bằng workflow hiện tại. Gửi contact sheet hoặc strip vừa đủ, giữ QA script làm nguồn số liệu và gửi riêng đoạn cần sửa. Các thực hành này đã dùng trong sửa Bennu. Bản C là bản thử nghiệm riêng chờ duyệt.
- Dùng báo cáo usage theo từng tập từ các lượt CLI có receipt chính thức. Để trống công việc ngoài phạm vi telemetry bằng `NOT_AVAILABLE`. Giữ quota của tài khoản tách khỏi số token từng tập.
- Giữ core ổn định và tập hợp asset trước khi tạo mới. Giữ phiên nghiên cứu/nội dung độc lập theo tập. Batch có thể dùng chung model TTS trong phạm vi đã kiểm tra trên hai câu, nhưng cần canary nhiều tập trước khi thay lifecycle trong workflow hiện tại.
- Không có căn cứ để chọn cấu hình chiến thắng cho mọi khâu hay chuyển token thành phần trăm quota.
