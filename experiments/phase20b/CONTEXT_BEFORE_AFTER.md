# Context trước và sau

Cùng prompt nhiệm vụ, cùng nguồn khoa học và hợp đồng API Native. A nhận bộ reference v3.1 và index đầy đủ trong gói đầu vào dây chuyền. B nhận task card theo giai đoạn cùng danh sách ứng viên đã xếp hạng. Đây là cấu hình đối chứng rộng để đo ảnh hưởng context, không khẳng định mọi lượt sản xuất v3.1 trước đây đã đọc toàn bộ các reference A trong một turn.

Ví dụ thao tác độc lập `assets "jump landing gravity zoom"` xếp `tomhung`, `contact-pulse` và `flat-camera` vào nhóm ứng viên có ích khi cần diễn xuất, đánh dấu tiếp đất hoặc lùi máy. Kết quả trả ID, mô tả, tag, Native renderer, motion, cỡ khung, mức chi tiết vector và đường dẫn source. `--broad` mở rộng khi danh sách đầu thiếu tài nguyên cụ thể. Gọi `stage qa` để nhận chỉ dẫn hẹp và reference mở theo nhu cầu. Có chín nhóm từ brand đến delivery.

Tác vụ nhỏ A dùng 30.972 input, trong đó 13.952 cached và 17.020 uncached. B dùng 27.519 input, trong đó 13.952 cached và 13.567 uncached. Số uncached giảm **20,3%**. Output tăng từ 546 lên 550 token. Cả hai qua kiểm tra cấu trúc. Mẫu nhỏ chưa chứng minh lợi ích sẽ lặp lại trong một lượt authoring lớn có trạng thái prompt cache khác.

Native ghi log đầy đủ vào file theo lượt. Console chỉ trả stage, trạng thái, thời gian, số cảnh tái dùng, cảnh báo và đường dẫn checkpoint, hoặc tối đa 20 dòng lỗi. Trace model được đọc để tổng hợp, giữ riêng ngoài gói phát hành. Pylance hoặc các stage tool không cần nạp dữ liệu binary vào context.
