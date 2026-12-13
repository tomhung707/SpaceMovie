# TomHưng × Lemo Native · Phase 17A

Nhánh thử nghiệm dùng Lemo Native mặc định cho preview TomHưng. Production Lock v2.0 vẫn dùng được bằng lựa chọn visual backend tomhung-v2. Preview và checkpoint Native có hậu tố -lemo để không đè tập v2.0 trùng chủ đề. Tập Native đang ở HUMAN_REVIEW_PENDING và giữ autoPublishAllowed false.

## Chuẩn bị

Cần workspace TomHưng có sẵn môi trường voice local, FFmpeg, Chrome, Node, npm và phụ thuộc dự án. Ghim Lemo bằng lemo-lock.json. Có thể dùng checkout đã ghim từ benchmark hoặc clone từ repo chính thức rồi checkout đúng commit 439b98af08b04400f8fd8a8dd19cd773c0c96532. Cài dependency bằng npm.cmd ci tại checkout Lemo. Đặt LEMO_OPUSCAR_HOME trỏ tới checkout này. Nếu Chrome ở vị trí khác mặc định, đặt PLAYWRIGHT_CHROME tới executable. Khi dùng worktree riêng, TOMHUNG_RESOURCE_ROOT có thể trỏ về workspace lưu voice và tài nguyên hiện có.

Lemo được đọc trực tiếp từ checkout đã ghim. Nhánh chứa code cầu nối và hình gốc của TomHưng. Tài liệu, demo, font, soundtrack và media của Lemo không thuộc gói tích hợp. Đọc thông báo bản quyền và các phân lớp giấy phép tại [LICENSE của bản ghim](https://github.com/lemomo-ai/lemo-opuscar/blob/439b98af08b04400f8fd8a8dd19cd773c0c96532/LICENSE).

## Sản xuất một tập

1. Chạy npm.cmd run tomhung -- init "Chủ đề?" để mở ticket. Agent xác minh nguồn, viết editorial.json với hook trực tiếp, 4–9 nhịp và ba hướng kể chuyện. Hai mẫu hoàn chỉnh nằm trong episodes/landing và episodes/airplane.
2. Viết film.mjs theo API ngắn trong [hướng dẫn tác giả](authoring.md). Ghi nativeActing: true ở các nhịp nhân vật xuất hiện; đó là ánh xạ để preflight âm thanh và QA hình đối chiếu.
3. Chạy npm.cmd run tomhung -- plan "Chủ đề?" và npm.cmd run tomhung -- preview "Chủ đề?". Có thể đưa nhiều chủ đề làm các đối số riêng để chạy batch, hoặc dùng resume với cùng lựa chọn backend.
4. Đọc preview MP4 và contact sheet. Lưu các quan sát theo từng shot cùng previewSha256 hiện tại, rồi đưa vào lệnh semantic-review như v2.0. Tập đã xong nằm ở out/deliveries/cosmic-tomhung-topic-<id>-lemo/. Con người duyệt từng preview.

CLI cache theo nội dung film, module, trình render ghim và timeline đã căn lời. Có thể phối lại âm thanh từ ảnh đã cache nếu đầu vào hình không đổi. Voice và alignment tiếp tục dùng cache hiện có. Phase 17A kiểm chứng 540×960, 30 fps; Native master nằm ngoài bản thử nghiệm.

Để dùng lại v2.0 trong nhánh này, thêm --visual-backend tomhung-v2 vào mọi lệnh tomhung của tập, kể cả status và resume. Quy trình local được mô tả ở [Quick Start v2.0](../phase16/TOMHUNG_QUICK_START.md).
