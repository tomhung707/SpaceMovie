# Telemetry của Codex trong Phase 20B

CLI đã cài là `codex-cli 0.175.0`. `codex login status` trả `Logged in using ChatGPT`. Các phiên thử chạy `codex exec --json --ephemeral --ignore-user-config --sandbox read-only` từ thư mục fixture riêng và dùng tài khoản đang có. Phiên CLI chỉ nhận brief công khai, tài nguyên Native của benchmark và ảnh của chính lượt benchmark. Không đọc phiên của công việc khác. [Tài liệu OpenAI về lượt thử JSONL](https://developers.openai.com/blog/eval-skills)

| Nguồn | Đã quan sát | Cách báo cáo |
|---|---|---|
| `turn.completed.usage` | Input, cached input, output và reasoning output | Các giá trị gốc trong JSON. Uncached tính bằng input trừ cached. Reasoning là tập con của output. |
| Structured events | Open/complete từng turn và item | Số lượt đo, tool từ item đã hoàn tất. Số cuộc gọi inference bên trong turn chưa có. |
| Model và effort | CLI nhận cùng cờ `-m gpt-6.2-sol` và effort `medium` cho hai nhánh | Ghi requested. `--json` hiện không xuất model hiệu lực hoặc effort trong completion. |
| Official session usage | Schema cục bộ có `thread/tokenUsage/updated`; CLI JSONL cung cấp usage mỗi turn trong đúng phiên thí điểm | Ghi turn CLI hiện có. Không tìm thêm trong lịch sử phiên. |
| Official quota | Endpoint cục bộ `account/rateLimits/read` trả cửa sổ 300 và 10.080 phút | Ghi cửa sổ đã lọc ở lượt review trước và sau. Snapshot là số chung của tài khoản, có độ làm tròn. Quota riêng video `NOT_AVAILABLE`. |
| Input ảnh và tệp | Hình ảnh được gửi qua `--image`, có số lượng, kích thước và byte. File đọc bởi harness có thể đếm ở biên context | Token riêng ảnh, file read nội bộ của model và việc model sử dụng từng vùng hình vẫn `NOT_AVAILABLE`. |
| Historical sanitized reports | Phase 20A, v2 so Lemo | Dùng làm mốc phương pháp. Không gộp số liệu khác chủ đề, renderer và phiên. |

Smoke test đã chạy bằng một prompt ngắn, một turn, không dùng tool. Thu được 26.424 input, 13.952 cached, 12.472 uncached, 67 output và 0 reasoning token. Parser tái sử dụng bộ đọc của Phase 20A và kiểm trên JSONL thật. Báo cáo chỉ giữ usage, loại event, thời gian và nguồn. Raw stdout của Codex nằm trong cache cục bộ, ngoài Git và ZIP.
