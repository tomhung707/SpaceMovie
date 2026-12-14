# TomHưng Production v3.1

Mở `D:\animation-studio` trong Codex Extension. Nhánh `main` dùng `lemo-native` cho chủ đề mới. Video tiếng Việt mặc định có giọng Xuân Vĩnh và nhân vật TomHưng. Preview là 540×960, 30 fps.

## Làm một Short

```text
$tomhung-production Làm Short về:
Nếu Trái Đất có hai Mặt Trời thì sao?
```

Agent tự nghiên cứu, kiểm chứng, chọn hook và tiêu đề, viết kịch bản và storyboard, dựng Lemo Native, phối giọng, phụ đề, nhạc và SFX. Agent cũng lên bố cục riêng cho thumbnail, tìm và tái sử dụng asset đã đăng ký trước khi tạo mới. Thư mục của tập gồm MP4, thumbnail 9:16, báo cáo QA, gói review và bản nháp phát hành.

Hook, thumbnail và số quan trọng dùng Anton. Phụ đề dùng Paytone One. Nhãn khoa học dùng Be Vietnam Pro Bold. Viền chữ và màu nhấn hỗ trợ đọc trên điện thoại. Khi cần thumbnail 4:5, 1:1 hoặc 16:9, yêu cầu agent xuất tỷ lệ đó từ tập hiện có. CLI tương ứng là `npm.cmd run tomhung -- thumbnail-only "<chủ đề>" --thumbnail-aspect 4:5`.

## Sản xuất theo danh sách

```text
$tomhung-production Sản xuất lần lượt 3 Shorts:
1. Chủ đề A
2. Chủ đề B
3. Chủ đề C
```

Mỗi tập có ticket, checkpoint và thư mục bàn giao riêng trong `out/deliveries/`. Agent giữ kết quả của các tập đã hoàn thành và ghi lỗi theo tập.

## Tiếp tục sau quota hoặc gián đoạn

Mở cùng workspace rồi nhập `$tomhung-production Tiếp tục các video đang làm`, thêm tên chủ đề nếu có nhiều batch. Agent đọc ticket và dùng lại preview, file giọng, căn lời và segment đã kiểm chứng. Giữ nguyên đường dẫn cache, backend và profile của ticket.

## Duyệt và xuất Full HD

Xem `preview.mp4` của tập cần xuất rồi nói rõ «Tôi duyệt preview này của [tên tập], hãy xuất master Full HD». Agent đối chiếu SHA-256 của preview, kiểm Music License Gate và chạy preflight trước khi xuất Native master 1080×1920, 30 fps. Mỗi tập và mỗi bản preview mới có phê duyệt riêng. `autoPublishAllowed: false`.

Giọng `voice-tomhung` dùng preset Xuân Vĩnh. Audio mặc định `cinematic-balanced`. Các cảnh báo như `AUDIO_QA_INCOMPLETE` có trong báo cáo QA. Lời đọc nguyên văn, SRT đầy đủ và SRT hiển thị được bàn giao riêng.

## Tập cũ và thiết lập máy

Với ticket v2, agent dùng `--visual-backend tomhung-v2` qua các lệnh tương ứng. Tập `tomhung-production-v1.1` dùng Classic CLI, gồm `queue resume` cho hàng đợi cũ. [Hướng dẫn v2](TOMHUNG_V2_QUICK_START.md) · [Hướng dẫn Classic](TOMHUNG_CLASSIC_QUICK_START.md)

Xem yêu cầu cài đặt cục bộ khi chuyển máy và workflow CLI chi tiết dành cho agent. [Lemo và môi trường giọng](../experiments/phase17a/README.md) · [Quy trình CLI v3.1](../.agents/skills/tomhung-production/references/production-v3.md)
