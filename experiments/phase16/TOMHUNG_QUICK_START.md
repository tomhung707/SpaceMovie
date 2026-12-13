# Quick Start TomHưng Production v3.0 RC

Mở checkout v3.0 RC trong Codex Extension, từ nhánh thử nghiệm Phase 17C hoặc nhánh bảo trì kế thừa. Bản RC mặc định dùng Lemo Native ghim và giọng Xuân Vĩnh. Checkout `main` dùng [Quick Start v2.0](../../docs/TOMHUNG_QUICK_START.md).

## Gõ một yêu cầu trong Codex

```text
$tomhung-production Làm Short về:
Nếu Trái Đất có hai Mặt Trời thì sao?
```

```text
$tomhung-production Sản xuất lần lượt 3 Shorts:
1. Chủ đề A
2. Chủ đề B
3. Chủ đề C
```

Agent tự nghiên cứu, xác minh nguồn, viết hook, script và storyboard, rồi dựng phim Native, phối âm và chạy QA. Mỗi tập có preview, gói review và bản nháp phát hành. Bạn chỉ cần duyệt preview.

## Lời đọc và phụ đề

Agent mở thẳng bằng câu hỏi, đọc thử kịch bản và chọn số cảnh theo diễn biến. Chỉ dẫn máy quay nằm trong storyboard. Sau bước giọng, agent biên tập phụ đề hiển thị theo từng cụm căn lời, ưu tiên 14–19 ký tự/giây và rà mọi cảnh báo trên 23. Lời đọc nguyên văn, SRT đầy đủ và SRT hiển thị được lưu thành ba tệp riêng. Báo cáo QA ghi các cảnh báo căn lời còn thiếu bằng chứng.

## Tiếp tục hoặc sửa

Gõ «Tiếp tục các video đang làm» trong cùng workspace. Agent dùng lại các checkpoint hợp lệ kể cả sau khi khởi động lại máy. Khi đổi một cảnh hoặc hook, nêu tên video và phần cần sửa. Lời chưa đổi dùng lại TTS và alignment. Cảnh có chuỗi SVG giống hệt dùng lại bản render. Khi đổi nhạc hoặc gain, bộ phối có thể giữ nguyên H.264.

## Duyệt master

Nói rõ bạn duyệt tập nào và preview nào. Agent kiểm SHA-256, lưu duyệt riêng cho một tập, chạy master preflight và mới dựng thật 1080×1920, 30 fps. Một phiên bản preview mới cần duyệt lại. Tệp master và bản nháp ở workspace; `autoPublishAllowed: false`.

## Lệnh nội bộ dành cho agent

- `npm.cmd run tomhung -- init "Chủ đề?"` mở ticket.
- `npm.cmd run tomhung -- voice "Chủ đề?"` chuẩn bị giọng và mốc căn lời trước phần hình khi cần.
- `npm.cmd run tomhung -- preview "Chủ đề?"` hoặc `resume` nhận một hoặc nhiều chủ đề. Sau khi xem video giải mã, dùng semantic-review với SHA của preview.
- `npm.cmd run tomhung -- master-preflight "Chủ đề?"` và `master` dùng sau khi người dùng đã duyệt đúng SHA.
- Dự án v2.0 dùng `--visual-backend tomhung-v2` ở mọi lệnh. Khi dùng Native, lỗi được báo theo tập.

Setup Native và voice theo [cài đặt đã ghim](../phase17a/README.md). Dùng [film API](../phase17a/authoring.md) và compact lookup theo chủ đề. Ticket có thể thêm `sound-override.json` cho mood, score đã xác minh, arc, vùng mute hoặc masking windows rồi resume.

Mỗi beat Native dùng `displayPhrases: [{ "spoken": "cụm lời đã căn", "text": "cụm dễ đọc" }]`. `spoken` bám đúng thứ tự và ranh giới token do alignment trả về. `text` giữ ý khoa học, ngắt sau cụm nghĩa và nằm gọn trong hai dòng. Chạy `voice` trước để có mốc thực. Sửa kế hoạch cụm từ nếu thay đổi lời đọc. Các ticket cũ có thể tiếp tục dùng phụ đề nguyên văn hoặc `display-caption-edits.json`.

Ticket batch nghiệm thu Phase 17C ở `D:/animation-studio/.cache/phase17c-runtime`. Khi tiếp tục đúng batch này, agent dùng thư mục đó làm `TOMHUNG_TOPIC_CACHE`, gọi từ worktree Phase 17C và đặt `TOMHUNG_RESOURCE_ROOT` là workspace gốc. Dự án mới dùng profile cục bộ của checkout. Giữ nguyên đường dẫn cache giữa các lượt resume.
