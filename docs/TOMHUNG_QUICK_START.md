# Hướng dẫn TomHưng Production Studio

Shorts mới dùng [TomHưng Production v2.0](../experiments/phase16/TOMHUNG_QUICK_START.md). Trong Codex, nhập `$tomhung-production Làm Short về [chủ đề]` hoặc đưa danh sách chủ đề để agent chạy lần lượt. Phần dưới đây là hướng dẫn vận hành dự án đang dùng `tomhung-production-v1.1`.

Tài liệu vận hành chính thức để sản xuất YouTube Shorts khoa học vũ trụ TomHưng (`9:16`, `30 FPS`, tiếng Việt, runtime `cosmic-motion-1.5.0`) ngay trong **Codex Extension (Antigravity)** tại `D:\animation-studio`.

---

## 1. Cấu hình mặc định đã khóa (`tomhung-production-v1.1`)

| Thành phần | Giá trị mặc định đã khóa | Tùy chọn linh hoạt |
| --- | --- | --- |
| **Giọng đọc Shorts** | **`voice-tomhung`** (`Xuân Vĩnh` #14, VieNeu-TTS V3 Turbo local `.venv-audio`) | Cố định cho mọi Shorts từ v1.0 trở đi |
| **Audio Mix Preset** | **`cinematic-balanced`** (BGM rõ nét, tách 2 kHz, `shorts-14lufs`, Mobile 1–4 kHz SNR `>= 13 dB`) | `--audio-preset=cinematic-energetic` (chủ đề hành động, giả định, thảm họa, cao trào)<br>`--audio-preset=original-soft` (nội dung nhẹ nhàng, êm dịu) |
| **Sound Direction & QA** | **Automatic Sound Direction** + **Audio QA 2.0** bật mặc định | Xuất kèm `sfx-event-timeline.json` & `audio-qa-v2-report.json` |
| **Nhạc nền (BGM)** | `tomhung-nebula-reverie` + `deep-space-bed` | Dùng bản nhạc đã qua Music License Gate cho master và release công khai. |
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

## Hook Director

Quy trình tạo Short tự khởi tạo `hook-plan.json` khi bạn gửi chủ đề. Sau nghiên cứu, skill chấm 3–5 phương án, chốt câu hỏi và cảnh trả lời, rồi dựng dòng chữ chính, camera và âm nhấn. Với video mới, ưu tiên đọc thẳng câu hỏi trung tâm trong câu đầu tiên. Tạo lại riêng câu hook khi thay lời. Kiểm tra `hook-qa-report.json` và L14 trong unified QA. Xem giây đầu trên điện thoại khi tắt tiếng rồi bật lại để nghe điểm nhấn. Tiêu đề chính và hai tiêu đề thay thế đi cùng chung câu hỏi trong publish package.

[Hook Visual Bible](TOMHUNG_HOOK_VISUAL_BIBLE.md) · [Hook Director Skill](../skills/hook-director/SKILL.md)

### Nhạc và thư mục bàn giao

Mỗi video có một thư mục `out/deliveries/<project-id>/` với preview, báo cáo và các gói review. `--resume` giữ lựa chọn nhạc đã phối và tiếp tục từ checkpoint. Music License Gate đọc track của bản phối, so SHA-256 và đối chiếu với preview. Cổng này phải đạt trước master và trước `publish-package --public`. Lệnh `publish-package` mặc định xuất nháp review. Production Lock v1.1 đã chốt thiết kế Hook Director, reel A/B và bản phối Nebula Reverie. Mỗi master vẫn cần duyệt riêng. [Bằng chứng quyền âm nhạc](TOMHUNG_MUSIC_RIGHTS.md)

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

# Ví dụ đổi sang energetic hoặc phối lại một video cũ bằng nhạc đã xác minh.
npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle --concurrency=4 --audio-preset=cinematic-energetic
npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --resume --preview-only --bundle --concurrency=4 --bgm=tomhung-nebula-reverie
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

Khi hết quota, dùng `--status` để xem checkpoint. Khi quota khả dụng lại, dùng `--resume` hoặc `queue resume` với cùng dự án và hàng đợi. Các bước còn hợp lệ tiếp tục dùng cache.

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
   npm.cmd run produce -- approve projects/cosmic-<slug> --by="user" --notes="Nghe & xem preview đạt"
   npm.cmd run produce -- --master-preflight --project=projects/cosmic-<slug>
   npm.cmd run produce -- master projects/cosmic-<slug> --concurrency=4 --image-format=jpeg --jpeg-quality=90
   npm.cmd run produce -- publish-package projects/cosmic-<slug> --public
   ```
   - File Full HD bàn giao tại `out/deliveries/cosmic-<slug>/master.mp4`. Lệnh `--public` tạo gói phát hành thủ công trong thư mục `public-release/` của video.
   - Bộ tài liệu đăng thủ công lên YouTube nằm tại `projects/cosmic-<slug>/publish-package/` (`description.txt`, `titles.json`, `hashtags.txt`, `subtitles.srt`, `thumbnail-9x16.webp`, `source-credits.md`, `credits-and-licenses.md`).
