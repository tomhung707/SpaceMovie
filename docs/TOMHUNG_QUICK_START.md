# HƯỚNG DẪN SỬ DỤNG HẰNG NGÀY — TOMHƯNG PRODUCTION STUDIO (`tomhung-production-v1.0`)

Tài liệu vận hành chính thức để sản xuất YouTube Shorts khoa học vũ trụ TomHưng (`9:16`, `30 FPS`, tiếng Việt, runtime `cosmic-motion-1.5.0`) ngay trong **Codex Extension (Antigravity)** tại `D:\animation-studio`.

---

## 1. Cấu hình mặc định đã khóa (`tomhung-production-v1.0`)

| Thành phần | Giá trị mặc định đã khóa | Tùy chọn linh hoạt |
| --- | --- | --- |
| **Giọng đọc Shorts** | **`voice-tomhung`** (`Xuân Vĩnh` #14, VieNeu-TTS V3 Turbo local `.venv-audio`) | Cố định cho mọi Shorts từ v1.0 trở đi |
| **Audio Mix Preset** | **`cinematic-balanced`** (BGM rõ nét, tách 2 kHz, `shorts-14lufs`, Mobile 1–4 kHz SNR `>= 13 dB`) | `--audio-preset=cinematic-energetic` (chủ đề hành động, giả định, thảm họa, cao trào)<br>`--audio-preset=original-soft` (nội dung nhẹ nhàng, êm dịu) |
| **Sound Direction & QA** | **Automatic Sound Direction** + **Audio QA 2.0** bật mặc định | Xuất kèm `sfx-event-timeline.json` & `audio-qa-v2-report.json` |
| **Nhạc nền (BGM)** | `cosmic-curiosity-bed` + `deep-space-bed` | `--bgm=tomhung-quirky-cosmic-bgm` (nhớ xác minh quyền YouTube Content ID trước khi công khai) |
| **Hình ảnh & Thương hiệu** | Clean Visual (`0` nguồn/debug/cảnh báo tỷ lệ trên video), `tomhung-cosmic-v1`, camera/motion v1.5.0 | Bảo toàn 100%, không tự đăng video |

---

## 2. Cách sử dụng hằng ngày trong Codex Extension (Antigravity)

1. Mở **Antigravity** tại workspace `D:\animation-studio` và mở **Codex Extension**.
2. Chỉ cần nhập **1 chủ đề** hoặc **danh sách nhiều chủ đề**:
   - **1 video:**
     > `"Làm video Short về: Tại sao bầu trời ban đêm lại tối?"`
   - **Nhiều video tuần tự:**
     > `"Sản xuất lần lượt 3 video Shorts sau: (1) Điều gì xảy ra nếu Mặt Trời nguội đi 10%? (2) Sao Thổ có nổi được trên mặt nước không? (3) Tại sao sao neutron quay nhanh đến vậy?"`
3. Codex sẽ tự động dùng skill `$tomhung-production`, nghiên cứu nguồn khoa học gốc, viết kịch bản, kiểm tra `--preflight`, tạo giọng `voice-tomhung`, chạy Automatic Sound Direction + Audio QA 2.0, xuất **preview `540×960`**, **contact sheet WebP** và **Review ZIP Lite (`< 5 MB`)**, rồi **dừng ở `HUMAN_REVIEW_PENDING`** (tuyệt đối không tự render 1080p master và không tự đăng).

---

## 3. Lệnh CLI chuẩn (nếu chạy thủ công trong PowerShell tại `D:\animation-studio`)

### Sản xuất 1 video
```powershell
# Kiểm tra nhanh cấu hình & trùng chủ đề (không ghi file)
npm.cmd run produce -- --dry-run --topic="<chủ đề>" --mode=quality

# Khởi tạo khung project -> (viết brief/script/ledgers) -> Preflight trước TTS
npm.cmd run produce -- --topic="<chủ đề>" --mode=quality --init-only
npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>

# Tạo giọng, mix âm thanh (mặc định cinematic-balanced), QA & xuất preview + bundle
npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle --concurrency=4

# Ví dụ đổi sang energetic cho chủ đề thảm họa/giả định, hoặc dùng nhạc nền upload:
npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle --concurrency=4 --audio-preset=cinematic-energetic
npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle --concurrency=4 --bgm=tomhung-quirky-cosmic-bgm
```

### Sản xuất nhiều chủ đề tuần tự & Resume khi gián đoạn
Mỗi video có checkpoint độc lập tại `projects/cosmic-<slug>/production-state.json` (và trạng thái hàng đợi ở `projects/batch-queue.json`). Khi gián đoạn, chạy tiếp mà **không làm lại** các video đã hoàn thành hoặc câu thoại TTS đã cache:
```powershell
# Kiểm tra tiến độ từng video
npm.cmd run produce -- --project=projects/cosmic-<slug> --status

# Tiếp tục 1 video bị gián đoạn
npm.cmd run produce -- --project=projects/cosmic-<slug> --resume --preview-only --bundle --concurrency=4

# Hàng đợi tuần tự nhiều chủ đề (maxGpuConcurrency=1, autoUpload=false)
npm.cmd run produce -- queue add projects/cosmic-<slug-1> --queue=projects/batch-queue.json
npm.cmd run produce -- queue add projects/cosmic-<slug-2> --queue=projects/batch-queue.json
npm.cmd run produce -- queue run --queue=projects/batch-queue.json --concurrency=4
npm.cmd run produce -- queue resume --queue=projects/batch-queue.json --concurrency=4
```

---

## 4. Checklist kiểm tra trung thực trước khi xuất Master `1080×1920`

Trước khi duyệt `approve` và render `1080p`, **luôn kiểm tra đủ 4 mục sau** (hệ thống không bao giờ che giấu cảnh báo):

1. **Nghe & xem preview (`out/cosmic-<slug>/preview.mp4` + `contact-sheet.webp`):**
   - Kiểm tra giọng `Xuân Vĩnh`, nhạc nền, SFX khớp nhịp hành động, phụ đề không tràn vùng an toàn di động `9:16`.
2. **Kiểm tra trạng thái Alignment & Audio QA 2.0 (`out/cosmic-<slug>/audio-qa-report.json` & `audio-qa-v2-report.json`):**
   - Nếu `alignmentConfidenceStatus` (hoặc `audioQaVerdict`) là **`AUDIO_QA_INCOMPLETE`**, mở `audio-qa-report.json` xem danh sách token confidence thấp từ CTC alignment, nghe lại đúng giây đó trên `preview.mp4` để chắc chắn chữ karaoke không lệch nhịp thoại rồi mới duyệt.
   - Kiểm tra `mixQualityStatus: "PASS"`, `clippingDetected: false`, `speechBandMaskingSnrDb >= 11–13 dB`.
3. **Kiểm tra QA hình ảnh, chuyển động & khoa học (`qaSummary`):**
   - `spaceQaStatus` không `FAIL`, `renderedMotionQaStatus` và `creativeQaStatus` rõ ràng, toàn bộ số liệu/tuyên bố khớp `source-ledger.json` & `claim-ledger.json`.
4. **Duyệt & Xuất Master Full HD `1080×1920` (chỉ chạy sau khi bạn hài lòng):**
   ```powershell
   npm.cmd run produce -- --master-preflight --project=projects/cosmic-<slug>
   npm.cmd run produce -- approve projects/cosmic-<slug> --by="user" --notes="Nghe & xem preview đạt"
   npm.cmd run produce -- master projects/cosmic-<slug> --concurrency=4 --image-format=jpeg --jpeg-quality=90
   ```
   - File Full HD xuất tại `out/cosmic-<slug>/cosmic-<slug>-1080x1920.mp4`.
   - Bộ tài liệu đăng thủ công lên YouTube nằm tại `projects/cosmic-<slug>/publish-package/` (`description.txt`, `titles.json`, `hashtags.txt`, `subtitles.srt`, `thumbnail-9x16.webp`, `source-credits.md`, `credits-and-licenses.md`).
