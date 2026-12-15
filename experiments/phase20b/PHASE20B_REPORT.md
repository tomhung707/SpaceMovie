# Phase 20B · Đo token thật với Codex

Đã xác minh JSONL của Codex CLI trên đăng nhập ChatGPT hiện có. Smoke test trả usage chính thức. Một cặp tác vụ nhỏ chạy trước, sau đó hai phiên riêng viết storyboard và `film.mjs` cho cùng chủ đề Bennu. Mỗi nhánh có một lượt Codex nhìn ảnh từ MP4 và đề xuất sửa cục bộ. Cả hai clip là Native 540×960, 30 fps, 40,633 giây. Hai nhánh dùng cùng lời đọc, nguồn khoa học và công cụ nhưng dựng film độc lập.

| Thước đo | A · context v3.1 rộng | B · context theo nhiệm vụ |
|---|---:|---:|
| Tác vụ nhỏ, uncached input | 17.020 | 13.567 |
| Authoring và visual review, input | 64.374 | 60.247 |
| Cached input của hai lượt video | 48.896 | 27.904 |
| Uncached input của hai lượt video | 15.478 | 32.343 |
| Output của hai lượt video | 6.104 | 6.128 |
| Reasoning nằm trong output | 1.409 | 1.559 |
| Hai phiên video, tổng thời gian worker | 134,207 s | 134,813 s |
| Một ảnh review gửi vào phiên | 68.928 byte | 39.040 byte |
| Sửa một nhãn, cache cảnh Native | 5/6 | 5/6 |

Cặp nhỏ giảm **20,3% uncached input**. Cặp video giảm **6,4% total input**, nhưng uncached input của B tăng **109,0%**. A có prefix cache lớn hơn. Hai bên chạy theo thứ tự A rồi B, không kiểm soát được cache từ máy chủ. Ghi nhận ảnh B nhẹ hơn **43,4%**, tổng pixel giảm **27,3%**. Hệ thống chưa cung cấp số token tách riêng cho ảnh. Kết quả chưa chứng minh giảm uncached token một cách ổn định hoặc giảm quota của tài khoản.

Snapshot quota chính thức có trước và sau mỗi lượt visual review. Đây là mức sử dụng tài khoản tại thời điểm đo. Số tính riêng cho một video và usage của phiên điều phối giữ `NOT_AVAILABLE`. `gpt-6.2-sol` và `medium` là cấu hình hai nhánh yêu cầu CLI. JSONL không xác nhận giá trị hiệu lực riêng. Cặp authoring đầu bị loại vì harness nạp nhầm fixture viên bi. Báo cáo giữ số liệu của các lượt đó trong mục setup, tách khỏi kết quả Bennu.

Prototype bổ sung chín context card, lookup Native theo task, smart review 5–12 mốc có bảo vệ sự kiện, onion skin theo frame, log gọn, quy hoạch chỉnh cục bộ, resume private có fallback và báo cáo usage theo episode/batch. Hai nhánh vẫn đi qua QA production. B có cảnh báo tương phản ở sơ đồ quỹ đạo, vì thế chưa đề xuất merge. Phiên thử dừng sau đúng một cặp preview.
