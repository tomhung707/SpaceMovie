# Cache, resume và chi phí kiểm tra sớm

Đã dùng cùng kịch bản, timeline căn lời và audio đầu vào Xuân Vĩnh cho hai bên. Bước chung mất 150,147 giây, gồm 119,604 giây speech và 27,116 giây compile/mix offline. Lượt synth chung không trúng cache ở sáu câu. Hai bên render ở cache độc lập với 0/6 shot cache hit mỗi bên. Cả hai có thể đọc score đã được cấp phép và dependency đã cài trước khi chạy.

| Mốc | A hiện tại | B prototype |
|---|---:|---:|
| Cold wall-clock, giây | 66,399 | 63,683 |
| Native picture cold, giây | 41,546 | 39,440 |
| Retry Native cold | 0 | 0 |
| Style frame riêng, giây | — | 1,366 |
| Key stills riêng, giây | — | 1,557 |
| Warm wall-clock, giây | 4,015 | 0,025 |

Đo một lượt A rồi B, trên cùng máy, không xóa cache hệ điều hành hoặc Chrome. Chênh 2,716 giây ở cold chưa đủ để kết luận B dựng nhanh hơn. Style frame và key stills trực tiếp tốn thêm 2,923 giây ở pilot, trước thời gian agent xem và phản hồi. Chưa quan sát vòng sửa cold nào tránh được nhờ hai bước đó trong pair chính.

Warm A xác nhận checkpoint render, nhưng vẫn chạy biên dịch direction, xác minh preview và đóng gói. B đọc snapshot hash để chỉ dùng lại private review đã kiểm. Thời gian 0,025 giây là chi phí kiểm trên đúng fixture, không phải thời gian làm video. Nếu nội dung, QA, thumbnail, tài liệu hoặc input hash đổi, prototype trả lỗi và phải quay về luồng kiểm tra đủ. Prototype vẫn là nhánh riêng. Gắn runtime fingerprint toàn diện và đường fallback tự động là việc cần kiểm chứng trước khi đưa vào đường sản xuất.

Cache được ưu tiên theo thứ tự câu thoại và alignment, native timeline/shot, music/audio fingerprint, thumbnail và báo cáo review. Đổi voice cần dựng lại timing. Đổi caption hiển thị hoặc motion ảnh hưởng fingerprint của cảnh. Cổng license và approval kiểm SHA riêng trước master mỗi lần, kể cả khi private review dùng lại bằng chứng.
