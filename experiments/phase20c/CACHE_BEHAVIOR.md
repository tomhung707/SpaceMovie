# Hành vi cache trong phạm vi phép đo

Trong Phase 20B, A đọc bốn đến bảy reference cùng toàn bộ asset index. B gửi thẻ theo tác vụ và shortlist. Prompt đặt chỉ dẫn nhiệm vụ, đề tài và dữ kiện trước context tái sử dụng. Visual review của cả hai còn gửi nguyên mã film. Mỗi lượt đặt một `--cd` khác nhau. Thứ tự A/B và các điểm khác biệt đó khiến cặp 20B không đủ để quy nguyên nhân cho một yếu tố.

Trong Phase 20C, C luôn bắt đầu bằng cùng nội dung UTF-8, LF và SHA của stable core. Lớp task gửi phần thực sự cần thiết. Dữ liệu riêng tập ở cuối, gồm focus và dữ kiện, asset shortlist, hoặc bằng chứng review. JSON dùng khóa sắp xếp và dấu phân cách cố định. 18 lượt nhỏ dùng chung một cwd, cùng model và effort yêu cầu, cùng quyền read-only, các phiên ephemeral độc lập và ba hoán vị. Mỗi lượt visual nhận cùng một ảnh. A vẫn dùng context rộng và toàn nguồn film. B dùng context tác vụ và chỉ hàm cảnh cần xét ở lượt nhỏ. Vì vậy thay đổi giữa A/B/C gồm cả lượng nội dung lẫn thứ tự.

| Yếu tố | Xử lý trong Phase 20C |
|---|---|
| Nội dung sử dụng chung | C cố định brand, Native, camera, kiểu chữ, khoa học, tiêu chí và hợp đồng tác vụ. |
| Reference | A đọc tập reference rộng. B và C chỉ cung cấp dữ liệu cần cho việc đang làm. Áp dụng lookup theo nhu cầu. |
| Serialization | Sắp khóa, chuẩn newline cho core. Đo bytes của phần gửi đi. |
| Timestamp, mã lượt, đường dẫn | Loại khỏi core. Mã lượt lưu trong receipt, cwd giữ cố định trong phép đo. Nội dung wrapper nội bộ của CLI ở phía provider chưa xác minh. |
| Workspace instructions và tools | Giữ cwd, bản CLI, lựa chọn read-only và prompt policy giống nhau. `--ignore-user-config` và `--ephemeral` giữ cấu hình thử nghiệm gọn. CLI chưa xuất phần system/tool definitions đã serialize. |
| Session reuse | Dùng phiên độc lập theo brief. Giữ context tách theo tập để tránh lẫn nội dung. |
| Provider | Quan sát số cached input chính thức từ turn. Không biết cache boundary, routing, TTL, timestamp nội bộ hoặc tokenizer phân bổ ảnh trong CLI. |

Tài liệu OpenAI xác nhận cơ chế prefix cho API. Đây là cơ sở cho giả thuyết, còn cấu hình API và khả năng cache thực tế của Codex subscription không được suy ra từ tài liệu đó. [OpenAI Prompt Caching](https://developers.openai.com/api/docs/guides/prompt-caching)
