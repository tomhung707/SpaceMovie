# TomHưng Production v3.3

Mở `D:\animation-studio` trong Codex Extension. Nhánh `main` dùng `lemo-native` cho chủ đề mới. Video tiếng Việt mặc định có giọng Xuân Vĩnh và nhân vật TomHưng. Preview là 540×960, 30 fps.

## Làm một Short

Mỗi video dùng một agent với model bạn đang chọn và script local cho tác vụ kỹ thuật. Chỉ chia agent hoặc đổi model khi bạn yêu cầu. Production v3.3.0 trên `main` dùng readiness fix Phase 22B cho ticket Native mới; ticket cũ giữ profile để resume và rollback. Legacy WebGL s22 vẫn là KNOWN UNRESOLVED LEGACY WEBGL ISSUE, ngoài phạm vi phát hành Shorts.

```text
$tomhung-production Làm Short về:
Nếu Trái Đất có hai Mặt Trời thì sao?
```

Agent tự nghiên cứu, kiểm chứng, chọn hook và tiêu đề, viết kịch bản và storyboard, dựng Lemo Native, phối giọng, phụ đề, nhạc và SFX. Agent cũng lên bố cục riêng cho thumbnail, tìm và tái sử dụng asset đã đăng ký trước khi tạo mới. Thư mục của tập gồm MP4, thumbnail 9:16, báo cáo QA, gói review và bản nháp phát hành.

Khi preview đạt QA kỹ thuật, pipeline chép `preview.mp4`, `thumbnail.png` và `title.txt` vào `D:\TomHung-Videos\Preview\<Tên tiêu đề video>\`. Tên thư mục giữ dấu tiếng Việt và bỏ ký tự Windows cấm. Tệp `title.txt` giữ dấu câu và chỉ có một dòng UTF-8.

Hook, thumbnail và số quan trọng dùng Anton. Phụ đề dùng Paytone One. Nhãn khoa học dùng Be Vietnam Pro Bold. Viền chữ và màu nhấn hỗ trợ đọc trên điện thoại. Khi cần thumbnail 4:5, 1:1 hoặc 16:9, yêu cầu agent xuất tỷ lệ đó từ tập hiện có. CLI tương ứng là `npm.cmd run tomhung -- thumbnail-only "<chủ đề>" --thumbnail-aspect 4:5`.

## Sản xuất theo danh sách

```text
$tomhung-production Sản xuất lần lượt 3 Shorts:
1. Chủ đề A
2. Chủ đề B
3. Chủ đề C
```

Mỗi tập có ticket, checkpoint và thư mục bàn giao riêng trong `out/deliveries/`. Agent giữ kết quả của các tập đã hoàn thành và ghi lỗi theo tập.

Chỉ khi bạn chủ động yêu cầu nhiều model, agent mới mở [router thử nghiệm opt-in](MODEL_ROUTING_POLICY.md). Workflow thông thường không gọi router.

## Tiếp tục sau quota hoặc gián đoạn

Mở cùng workspace rồi nhập `$tomhung-production Tiếp tục các video đang làm`, thêm tên chủ đề nếu có nhiều batch. Agent đọc ticket và dùng lại preview, file giọng, căn lời và segment đã kiểm chứng. Giữ nguyên đường dẫn cache, backend và profile của ticket.

Nếu đã có preview và chỉ cần chép lại sang `Preview`, yêu cầu agent bàn giao bản hiện có. Lệnh tương ứng là `npm.cmd run tomhung -- preview-export "<chủ đề>"`.

## Duyệt và xuất Full HD

Xem `preview.mp4`, thumbnail 9:16 và tiêu đề của tập cần xuất rồi nói «Tôi duyệt preview, thumbnail và tiêu đề này của [tên tập], hãy xuất master Full HD». Agent ghi SHA-256 của preview và thumbnail cùng tiêu đề đã duyệt, rồi chạy preflight và Music License Gate trước khi xuất Native master 1080×1920, 30 fps. Nếu đổi thumbnail, duyệt lại ảnh mới trước khi xuất.

Sau khi master đạt QA, agent tự động bàn giao vào `D:\TomHung-Videos\Video\<Tên tiêu đề video>\`. Mỗi thư mục có đúng `video.mp4`, `thumbnail.png` và `title.txt`. MP4 sao chép nguyên byte. Tiêu đề trong `title.txt` là một dòng UTF-8 giữ nguyên dấu câu. Tên thư mục giữ dấu tiếng Việt và bỏ ký tự Windows cấm. Khi hai video khác nhau trùng tên thư mục, video sau dùng hậu tố `(2)`, `(3)`…

Nếu bước sao chép bị gián đoạn, yêu cầu tiếp tục bàn giao master của tập đó. Agent chạy lại `master`, dùng master đã xác minh và kiểm SHA-256 của ba tệp ở đích. Bản gốc, biên nhận và QA lưu trong workspace. `autoPublishAllowed: false`.

Giọng `voice-tomhung` dùng preset Xuân Vĩnh. Audio mặc định `cinematic-balanced`. Các cảnh báo như `AUDIO_QA_INCOMPLETE` có trong báo cáo QA. Lời đọc nguyên văn, SRT đầy đủ và SRT hiển thị được bàn giao riêng.

## Tập cũ và thiết lập máy

Với ticket v2, agent dùng `--visual-backend tomhung-v2` qua các lệnh tương ứng. Tập `tomhung-production-v1.1` dùng Classic CLI, gồm `queue resume` cho hàng đợi cũ. [Hướng dẫn v2](TOMHUNG_V2_QUICK_START.md) · [Hướng dẫn Classic](TOMHUNG_CLASSIC_QUICK_START.md)

Xem yêu cầu cài đặt cục bộ khi chuyển máy và workflow CLI chi tiết dành cho agent. [Lemo và môi trường giọng](../experiments/phase17a/README.md) · [Quy trình CLI v3.3](../.agents/skills/tomhung-production/references/production-v3.md)
