# TomHưng Production v2.0

Trong Codex, nhập một chủ đề hoặc cả danh sách. Agent tự tìm nguồn, chọn Hook, viết lời đọc và storyboard, tạo bản xem trước rồi đối chiếu hình với từng ý trong lời thoại.

```text
$tomhung-production Làm Short về Vì sao bầu trời ban ngày có màu xanh?
$tomhung-production Sản xuất lần lượt 3 Shorts về [chủ đề 1], [chủ đề 2], [chủ đề 3]
```

Mỗi tập có thư mục `out/deliveries/cosmic-tomhung-topic-<id>/`, kèm `preview.mp4`, Review ZIP Lite và Full Archive cục bộ. Kiểm tra SHA-256 trong `delivery-manifest.json` và cảnh báo trong `qa-report.json`. Một batch có thêm Review ZIP Lite tổng hợp trong `out/deliveries/batches/`. Duyệt và xuất master theo từng tập.

## Lệnh dành cho agent và người vận hành

Ví dụ lệnh dưới đây áp dụng trên checkout `tomhung-production-v2.0`. Trên main v3.0, thêm `--visual-backend tomhung-v2` vào mỗi lệnh để dùng ticket v2. Môi trường máy cần Node 22, `npm.cmd ci`, Chrome, FFmpeg/FFprobe và VieNeu-TTS Xuân Vĩnh đã khóa. Python điều phối cần `psutil`, `numpy`, `opencv-python` và `Pillow`. Tài nguyên giọng nói và căn lời nằm trong `.venv-audio` và `.cache` của studio. Một checkout riêng có thể đặt `TOMHUNG_RESOURCE_ROOT` trỏ tới thư mục studio chứa bộ tài nguyên địa phương. `PHASE14C_CHROME` cho phép dùng đường dẫn Chrome đã cài nếu nằm ngoài vị trí mặc định.

```powershell
npm.cmd run tomhung -- init "Chủ đề A?" "Chủ đề B?" "Chủ đề C?"
npm.cmd run tomhung -- plan "Chủ đề A?" "Chủ đề B?" "Chủ đề C?"
npm.cmd run tomhung -- preview "Chủ đề A?" "Chủ đề B?" "Chủ đề C?"
npm.cmd run tomhung -- status "Chủ đề A?"
npm.cmd run tomhung -- resume "Chủ đề A?" "Chủ đề B?" "Chủ đề C?"
```

Sau `init`, agent đọc nguồn và tự ghi `editorial.json` vào thư mục ticket được in ra. Tệp gồm `audience`, `misconception`, `takeaway`, `legacyHero`, `mood`, `hook`, `terms`, `altTitles`, `verifiedAt`, `sources`, `routes` và `beats`. Mỗi nguồn cần `id`, `title`, `publisher`, `url`, `facts` và `httpStatus` được quan sát. Mỗi route cần `id`, `structure`, `angle`, `demonstration`, `discovery`, `emotion`, `ending`, `rationale` và `scores`. Mỗi beat cần `id`, `speech`, `claim`, `question`, `objective`, `sources` và danh sách `objects` có dạng `[id, asset, [x,y,z], radius, settings]`. Dùng `story.mjs` và các catalog trong skill để chọn cấu trúc, camera, hành động và vật chứng. Chỉ thêm tệp `recipes/<asset-id>.json` vào ticket khi `plan` báo thiếu một năng lực cần thiết của asset.

Khi hết quota trong lúc viết, tiếp tục từ ticket và tài liệu đã lưu ở `.cache/tomhung-production/topics/<id>/`. Khi phối hoặc render bị gián đoạn, dùng `resume` với các tiêu đề cũ theo đúng thứ tự. Work item đã hoàn tất và khớp hash dùng lại preview. Lời đọc và căn lời được lưu theo nội dung và phiên bản giọng. Dùng `status` để xem mục nào đã đến `PREVIEW_RENDERED`.

Mục tiêu 40–60 giây. Với tập dưới 40 giây đã đủ nội dung, agent ghi lý do cụ thể ở `durationExceptionReason` và QA ghi `FORMAT_EXCEPTION`. Ba lớp chữ được giao riêng. `voice-transcript.txt` chứa lời đọc nguyên văn. `subtitles.srt` là bản đầy đủ cho accessibility. `display-captions.srt` mô tả cụm chữ trên hình trong MP4. Đọc cảnh báo còn lại trong `subtitle-qa.json` và `audio-qa-v2-report.json`.

## Duyệt master

Agent so sánh MP4 với nguồn và lời thoại, nhập một nhận xét cho từng cảnh, rồi lưu bằng chứng theo đúng SHA-256. Mỗi dòng `reviewedShots` có `shot`, `observation` và `result` (`PASS`, `PASS_WITH_WARNINGS` hoặc `FAIL`).

```powershell
npm.cmd run tomhung -- semantic-review "Chủ đề A?" --evidence "duong-dan-semantic-review.json"
npm.cmd run tomhung -- approve "Chủ đề A?" --sha256 "SHA-256-PREVIEW-ĐÃ-DUYỆT" --by "Tên người duyệt"
npm.cmd run tomhung -- master-preflight "Chủ đề A?"
npm.cmd run tomhung -- master "Chủ đề A?"
```

Chỉ chạy `approve` sau khi người dùng đã duyệt đúng preview đó. Preflight kiểm tra lại checkpoint, QA hình, audio, Music License Gate và chính tệp phê duyệt. Master xuất 1080×1920 từ các cảnh đã duyệt vào thư mục của tập. `autoPublishAllowed` là `false`.

## Rollback về v1.1

Tạo một worktree riêng từ tag `tomhung-production-v1.1` để vận hành tạm bằng lệnh `npm.cmd run produce`. Tag chỉ mốc `ad33c74`, cũng là checkpoint `rollback/tomhung-production-v1.1-before-v2.0`. Dữ liệu sản xuất v2.0 vẫn nằm trong workspace hiện tại.

```powershell
git worktree add --detach out/tomhung-v11-rollback tomhung-production-v1.1
```
