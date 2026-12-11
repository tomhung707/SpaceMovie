# HƯỚNG DẪN SỬ DỤNG NHANH — TOMHƯNG PRODUCTION STUDIO (`TOMHUNG_QUICK_START.md`)

Tài liệu thao tác hằng ngày để tạo và xuất YouTube Shorts kiến thức vũ trụ TomHưng (`9:16`, `30 FPS`, tiếng Việt, `cosmic-motion-1.5.0`) bằng Codex CLI trên Windows.

---

## 1. Mở Codex tại `D:\animation-studio`
Mở PowerShell tại đúng thư mục gốc của studio trước khi chạy Codex:
```powershell
cd D:\animation-studio
codex.cmd
```
*(Hoặc chạy một lần không tương tác qua CLI:)*
```powershell
codex.cmd exec --sandbox workspace-write --json -C D:\animation-studio "Làm video Short về <chủ đề của bạn>."
```
> Skill `.agents/skills/tomhung-production/SKILL.md` được Codex tự động nhận diện từ thư mục dự án.

---

## 2. Tạo video mới chỉ từ tên chủ đề
Trong phiên Codex tại `D:\animation-studio`, chỉ cần nhập một câu mô tả chủ đề:
> `"Làm video Short về tại sao bầu trời có màu xanh?"`

Codex sẽ tự động đi qua quy trình chuẩn (`P01 -> P08`, dừng ở `HUMAN_REVIEW_PENDING`):
1. Khởi tạo khung thư mục bằng `npm.cmd run produce -- --topic="<chủ đề>" --mode=quality --init-only`.
2. Tra cứu nguồn khoa học gốc (`NASA` / `ESA` / `NOAA` / `NIST`) qua `web_search` và kiểm tra `memory/source-cache.json`.
3. Tạo `source-ledger.json`, `claim-ledger.json`, `script.md`, `comprehension-questions.json`, `brief.json`.
4. Chạy `npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>` để bắt lỗi schema / Clean Visual / thương hiệu trước khi thu giọng.
5. Chạy `npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle --concurrency=4` để tổng hợp giọng VieNeu-TTS, mix âm thanh `-14 LUFS`, xuất preview `540×960`, contact sheet WebP và gói duyệt Lite `< 5 MB`.

*(Kiểm thử nhanh trước khi tạo mà không ghi file:)*
```powershell
npm.cmd run produce -- --dry-run --topic="<chủ đề>" --mode=quality
```

---

## 3. Chỉnh sửa video đã có
Chỉnh trực tiếp các file nội dung trong `projects/cosmic-<slug>/` (chỉ sửa nội dung của project đó, **không sửa `src/` hay `contracts/`**):
- Sửa lời thoại: `projects/cosmic-<slug>/script.md` và trường `dialogueText` tương ứng trong `brief.json`.
- Sửa hình ảnh, bố cục, camera hoặc `claim-ledger.json`: `projects/cosmic-<slug>/brief.json`.

Sau đó kiểm tra nhanh và render lại phần thay đổi (tận dụng cache TTS cho các câu không đổi lời thoại):
```powershell
npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>
npm.cmd run produce -- --project=projects/cosmic-<slug> --resume --preview-only --bundle --concurrency=4
```

---

## 4. Tiếp tục project bị gián đoạn
Kiểm tra checkpoint hiện tại mà không làm thay đổi file:
```powershell
npm.cmd run produce -- --project=projects/cosmic-<slug> --status
```
Chạy tiếp từ checkpoint chưa hoàn tất (`--resume` giữ nguyên các đoạn giọng VieNeu-TTS và alignment hợp lệ đã cache):
```powershell
npm.cmd run produce -- --project=projects/cosmic-<slug> --resume --preview-only --bundle --concurrency=4
```
Nếu cần xem chi tiết log render đầy đủ của Remotion: mở `out/cosmic-<slug>/render-preview.log`.

---

## 5. Xuất master 1080p (`1080×1920`) sau khi duyệt preview
Hệ thống chặn render `1080p` mặc định cho đến khi có phê duyệt của con người. Thực hiện đúng 3 bước:
```powershell
# Bước 1: Kiểm tra điều kiện xuất master
npm.cmd run produce -- --master-preflight --project=projects/cosmic-<slug>

# Bước 2: Phê duyệt bản preview hiện tại
npm.cmd run produce -- approve projects/cosmic-<slug> --by="user" --notes="Preview approved"

# Bước 3: Xuất master 1080x1920 (JPEG q=90 nhanh ~2.2x so với PNG; bỏ --image-format nếu muốn PNG gốc)
npm.cmd run produce -- master projects/cosmic-<slug> --concurrency=4 --image-format=jpeg --jpeg-quality=90
```
File thành phẩm xuất tại `out/cosmic-<slug>/cosmic-<slug>-1080x1920.mp4` (log tại `out/cosmic-<slug>/render-master.log`).

---

## 6. Vị trí gói đăng (`publish-package`)
Mọi tài liệu phục vụ đăng YouTube Shorts nằm tại:
- `projects/cosmic-<slug>/publish-package/`
  - `description.txt` (mô tả video + danh sách nguồn khoa học đầy đủ)
  - `titles.json` (gợi ý tiêu đề)
  - `hashtags.txt` (thẻ gợi ý)
  - `subtitles.srt` (phụ đề đồng bộ giọng đọc)
  - `thumbnail-9x16.webp` (ảnh thu nhỏ dọc)
  - `source-credits.md`, `credits-and-licenses.md`, `metadata.json`

Gói duyệt nhẹ (`< 5 MB`) nằm tại `out/review-bundles/cosmic-<slug>-review-lite.zip` và video preview nằm tại `out/cosmic-<slug>/preview.mp4`.

---

## 7. Đổi chủ đề mà không chỉnh runtime
- **Không cần chạm tới `src/`, `contracts/` hay cài thêm thư viện** khi chuyển từ chủ đề này sang chủ đề khác (`hố đen`, `sao Kim`, `vành đai Trái Đất`, `lịch sử ánh sáng vũ trụ`...).
- Toàn bộ cảnh quay, chuyển động, camera, đồ thị (`diagram-graph`), mặt cầu (`horizon-sphere`), tia sáng (`beamStyle: "ray"`), biểu cảm TomHưng và âm thanh đều được khai báo qua JSON trong `projects/cosmic-<slug>/brief.json`.
- Nếu tạo biến thể góc nhìn mới trên cùng một chủ đề cũ, đặt tên project riêng (ví dụ `projects/cosmic-<slug>-v2`) để không ghi đè dữ liệu cũ.
