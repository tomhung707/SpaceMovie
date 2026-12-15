# Kiểm kê pipeline TomHưng v3.1

Baseline thực thi là `2e10ad3`, có luồng master đã xác minh. Tag production giữ nguyên ở `d24dafa`. Những thay đổi `Cho-Duyet` đang làm trên main nằm ngoài benchmark. Prototype chạy từ worktree riêng và chỉ tạo project benchmark mới trong worktree đó.

| Công đoạn | Thành phần hiện có | Điểm cần đo hoặc xử lý |
|---|---|---|
| Startup context | `tomhung-production/SKILL.md`, `production-v3.md`, brand memory và production defaults | Tải theo giai đoạn. Để chỉ dẫn v1/v2, QA chuyên sâu và detail asset ngoài context thông thường. |
| Research, fact checking | Skill đối chiếu nguồn và tạo claims. `compile-topic.mjs` kiểm hình dạng ledger | Nghiên cứu cần phán đoán. Kiểm schema và liên kết nguồn bằng script. Mã HTTP trong editorial là bằng chứng do người soạn cung cấp. |
| Script, hook, ending | Hook Director, `editorial-qa.mjs`, `story.mjs`, Channel Memory | Đọc các tập gần nhất theo chủ đề. Dùng kịch bản đã chốt khi chỉ sửa staging hoặc typography. |
| Storyboard | Editorial biên dịch sang `*-spec.json`, timing sau voice | Gắn blocking chi tiết với mục đích của cảnh. Giữ một bản đầu vào chính, giảm bản nháp trùng. |
| Asset discovery và generation | Digest visual, Native asset index, Universal Thumbnail registry, Asset Factory cho luồng v2 | Native dùng module đã đăng ký. Factory v2 khác backend. Mở source asset sau khi lookup index ra ứng viên. |
| Native authoring, camera, motion | `phase17a/lib`, `NativeFilm`, `TypographyFilm`, renderer Lemo đã ghim | Dùng lại pose, transform và hàm nội suy. Thử style frame chỉ khi staging khó. |
| Voice | `voice-bridge.py`, VieNeu Xuân Vĩnh, cache theo utterance | Chốt lời trước synth. Đo synth riêng với compile, tránh tạo lại câu không đổi. |
| Subtitle alignment | Forced alignment, `native-subtitles.mjs`, phrase plan và SRT | Tách chỉnh text hiển thị khỏi chỉnh lời đọc. QA phonetic và accessibility có cảnh báo riêng. |
| Music và SFX | Automatic Sound Direction, score registry, Native event mapping, mix fingerprint và License Gate | Shot event thay đổi cần đánh giá bản phối. Music License Gate gắn SHA của media. |
| Thumbnail | Universal Thumbnail Director, pose index, Anton và báo cáo mobile | Mở art plan nhỏ. Dùng QA/hash thumbnail hiện tại khi ảnh giữ nguyên. |
| Visual và motion QA | Native DOM trace tất cả frame và decoded MP4 trong `certify.py` | Contact sheet dùng để định vị cảnh. DOM và video giải mã chứng minh hai lớp khác nhau. Một cảnh chỉ cần mở full frame khi có nghi vấn. |
| Audio QA | FFmpeg decode, loudness, probe mix, bounds alignment | Các phép đo chạy tự động. Human listening và độ tin cậy alignment vẫn hiện riêng. |
| Packaging và delivery | `delivery.py`, Review Lite, Full Archive, approval/hash trước Full HD | Warm resume có thể biên dịch direction, giải mã lại và nén lại dù checkpoint render hit. Prototype thử tái sử dụng đúng snapshot cho private review. |

`topic.py preview` nhận đầu vào biên tập từ agent. Sau đó voice local, QA, thumbnail và đóng gói chạy theo script; số lần gọi model ở các công đoạn này được tách khỏi lần biên tập dùng model. Worktree prototype đóng gói kết quả riêng, không sửa entrypoint sản xuất hoặc đặt mặc định mới.

### Ngữ cảnh và log

- Mỗi vòng `compile-topic.mjs` đọc ticket, editorial và Channel Memory. A warm có thể chạy bước này dù sau đó báo `Preview checkpoint hit`.
- `refresh_evidence` xác nhận lại native trace, SRT, âm thanh và ảnh giải mã, rồi dựng lại tư liệu review. B warm kiểm tra đúng input, ảnh, MP4 và hồ sơ đã chốt trước khi dùng lại. Khi hash khác, quay lại luồng QA đầy đủ.
- `measure.py` đã ghi stdout/stderr vào file từng bước và xuất heartbeat. Prototype chỉ đưa summary vào context; khi cần lỗi thì mở phạm vi hẹp của log tương ứng.
- `src/telemetry/token-report.ts` đã đọc usage theo `turn.completed` của runner. Prototype dùng cùng quy ước trên JSONL đã định phạm vi video/lượt, giữ trường thiếu ở `NOT_AVAILABLE`. Telemetry của phiên điều phối và số lần gọi model nội bộ vẫn còn thiếu.
