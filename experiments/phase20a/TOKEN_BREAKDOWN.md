# Token telemetry và giới hạn phép đo

Toàn bộ token theo video và bước biên tập của Phase 20A ở trạng thái **`NOT_AVAILABLE`**. Cặp này cho hai nhánh chạy cùng brief, lời đọc, film và font. Các bước Python, Node, Chrome, FFmpeg, TTS offline và kiểm tra checkpoint của mỗi nhánh chạy xác định, không gọi model Codex. Giá trị `0` trong trường `NO_MODEL_IN_SCOPED_SCRIPT` chỉ dành cho phần thực thi đó. Viết kịch bản, viết film, nghiên cứu và đánh giá từ phiên điều phối nằm ngoài số 0.

| Phạm vi | Dữ liệu có | Dữ liệu thiếu |
|---|---|---|
| Cặp A/B xác định | Thời gian, render, retry, kích thước ảnh, byte log và cache | Token tổng, input cache, input uncached, output, reasoning, model/effort theo nhánh, số tool/model call của coordinator theo bước, số file read thực, quota trước/sau. |
| Nguồn JSONL được phép xác định cho một lượt | `turn.completed.usage`, `item.started/completed` khi có ID. Parser tách lượt để tránh cộng snapshot cộng dồn | API call nội bộ và snapshot quota nếu nguồn không cấp. |
| Mốc lịch sử v2 so Lemo | Dữ liệu đã làm sạch từ báo cáo cũ. Hai worker từng dùng cùng model và effort trong một lượt làm hình | Không suy ra mức tiết kiệm của v3.1 hay của Phase 20A từ phép so khác renderer đó. |

`telemetry.py` chỉ nhận một tệp JSONL của lượt đã biết. Nó cộng các turn hoàn tất, tính uncached = input − cached khi cả hai trường tồn tại, kiểm reasoning không vượt output, đếm mỗi ID công cụ một lần và không trả ra payload công cụ. Reasoning là tập con của output. Không suy quota từ token và không dùng công thức ảnh của hệ thống khác. Unit test với fixture tổng hợp kiểm tra logic parser, không dùng tệp đăng nhập hay log của dự án khác.

Một lượt đo token có thể dùng một cặp phiên model sạch, cùng model/effort và brief, chỉ chuyển các artifact cần thiết vào mỗi phiên. Ghi usage từng lượt trước khi tổng hợp theo episode. Nếu môi trường không có telemetry đó, giữ `NOT_AVAILABLE` và không nhân kết quả thời gian hoặc byte thành token.
