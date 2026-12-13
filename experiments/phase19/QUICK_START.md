# Phase 19 · Thumbnail và typography

Nhánh thử nghiệm chạy trên mốc v3.0. Font đang chờ duyệt. Với ticket Native mới trên nhánh này, bước preview dựng thêm thumbnail và đưa ảnh JPG, đặc tả, QA và gợi ý frame vào gói review. Ảnh PNG Full HD nằm trong thư mục tập và Full Archive. Thumbnail dùng Anton ở chế độ ứng viên để người duyệt có hình thực tế. Font trong video mặc định tiếp tục theo v3.0.

## Lệnh cho một tập hoặc batch

```powershell
npm.cmd run tomhung -- init "Chủ đề A" "Chủ đề B"
npm.cmd run tomhung -- resume "Chủ đề A" "Chủ đề B"
npm.cmd run tomhung -- thumbnail-only "Chủ đề A" "Chủ đề B"
npm.cmd run tomhung -- thumbnail-variants "Chủ đề A"
npm.cmd run tomhung -- regenerate-thumbnail "Chủ đề A"
npm.cmd run tomhung -- thumbnail "Chủ đề A" --thumbnail-2160
```

Agent vẫn thực hiện biên tập và authoring theo skill. Các lệnh thumbnail dùng cảnh Native và timeline đã có, không chạy TTS, alignment hoặc render lại video. Tái dùng ảnh khi khóa input và checksum đầu ra khớp. Ảnh 2160×3840 được chụp trực tiếp tại kích thước gốc trong Chrome của Lemo.

## Duyệt font trong video

```powershell
npm.cmd run tomhung -- init "Chủ đề thử riêng" --typography-candidate
```

Thử trên ticket riêng. Candidate dùng Anton cho Hook và số lớn, Paytone One cho phụ đề, Be Vietnam Pro Bold cho nhãn khoa học. Font và giấy phép đã ghim tại `assets/fonts/phase19/registry.json`. Font thiếu hoặc mã glyph vắng sẽ dừng bản thử để sửa. Viền chữ bo, nền phụ đề trong suốt và highlight giữ nguyên mốc căn chỉnh từng cụm. File SRT accessibility đi theo luồng v3 hiện tại.

Các bộ `compositions` và `motionLibrary` mô tả layout và chuyển động. Thumbnail dùng ba concept nhẹ, chọn một để render thường ngày và render cả ba theo lệnh variants. Bản thử giữ approval theo đúng SHA của preview. Thay hình thumbnail và render lại bản master đã duyệt là hai thao tác riêng.

Cả font chính thức lẫn thumbnail đều ở `HUMAN_REVIEW_PENDING`. Khi người dùng đã duyệt đích danh preview theo SHA và master preflight đạt, dùng lệnh master v3 hiện hành. `autoPublishAllowed` giữ `false`.
