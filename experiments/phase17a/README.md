# Lemo Native cho TomHưng Production v3.0

Production v3.0 dùng Lemo Native cho chủ đề mới. Preview và checkpoint Native có hậu tố `-lemo`. Ticket v2 dùng `tomhung-v2`. Mỗi tập giữ `HUMAN_REVIEW_PENDING` cho đến khi chủ dự án duyệt và giữ `autoPublishAllowed: false`.

## Chuẩn bị

Cần môi trường giọng local, FFmpeg, Chrome, Node, npm và phụ thuộc đã cài. Workspace chính dùng checkout Lemo ở `.cache/lemo-opuscar` theo [lemo-lock.json](lemo-lock.json). Trên máy mới, checkout đúng commit `439b98af08b04400f8fd8a8dd19cd773c0c96532` rồi chạy `npm.cmd ci` tại checkout Lemo. Nếu tài nguyên nằm ở vị trí khác, `LEMO_OPUSCAR_HOME` trỏ đến checkout ghim, `PLAYWRIGHT_CHROME` chọn Chrome và `TOMHUNG_RESOURCE_ROOT` chọn workspace tài nguyên.

Lemo được đọc trực tiếp từ checkout đã ghim. Nhánh chứa code cầu nối và hình gốc của TomHưng. Tài liệu, demo, font, soundtrack và media của Lemo không thuộc gói tích hợp. Đọc thông báo bản quyền và các phân lớp giấy phép tại [LICENSE của bản ghim](https://github.com/lemomo-ai/lemo-opuscar/blob/439b98af08b04400f8fd8a8dd19cd773c0c96532/LICENSE).

## Sản xuất một tập

1. Chạy npm.cmd run tomhung -- init "Chủ đề?" để mở ticket. Agent xác minh nguồn, viết editorial.json với hook trực tiếp, 4–9 nhịp và ba hướng kể chuyện. Hai mẫu hoàn chỉnh nằm trong episodes/landing và episodes/airplane.
2. Viết film.mjs theo API ngắn trong [hướng dẫn tác giả](authoring.md). Ghi nativeActing: true ở các nhịp nhân vật xuất hiện; đó là ánh xạ để preflight âm thanh và QA hình đối chiếu.
3. Chạy npm.cmd run tomhung -- plan "Chủ đề?" và npm.cmd run tomhung -- preview "Chủ đề?". Có thể đưa nhiều chủ đề làm các đối số riêng để chạy batch, hoặc dùng resume với cùng lựa chọn backend.
4. Đọc preview MP4 và contact sheet. Lưu các quan sát theo từng shot cùng previewSha256 hiện tại, rồi đưa vào lệnh semantic-review như v2.0. Tập đã xong nằm ở out/deliveries/cosmic-tomhung-topic-<id>-lemo/. Con người duyệt từng preview.

CLI cache theo nội dung film, module, renderer ghim và timeline đã căn lời. Có thể phối lại âm thanh từ ảnh đã cache nếu đầu vào hình không đổi. Preview Native 540×960 và master Native 1080×1920 cùng 30 fps. Master cần phê duyệt theo SHA-256 và qua preflight.

Với ticket v2.0, thêm `--visual-backend tomhung-v2` vào mọi lệnh của tập, kể cả status và resume. [Quick Start v3.0](../../docs/TOMHUNG_QUICK_START.md) · [Quick Start v2.0](../../docs/TOMHUNG_V2_QUICK_START.md)
