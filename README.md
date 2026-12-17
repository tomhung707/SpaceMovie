# Animation Studio · TomHưng Production v3.3

Pipeline sản xuất YouTube Shorts khoa học bằng tiếng Việt. `main` dùng Lemo Native làm backend mặc định, với TomHưng và giọng Xuân Vĩnh. Agent nghiên cứu, viết kịch bản, dựng và kiểm tra preview cùng thumbnail riêng cho mỗi tập. Mỗi tập có phê duyệt riêng trước khi xuất Native master 1080×1920.

## Sản xuất hằng ngày

Mặc định một agent, model hiện tại và script local; nhiều model cần yêu cầu riêng. Production v3.3.0 phát hành riêng cho Shorts Lemo Native, với readiness fix Phase 22B. Legacy WebGL s22: KNOWN UNRESOLVED LEGACY WEBGL ISSUE; chưa xác nhận lỗi có từ baseline và không thuộc phạm vi chứng nhận Shorts.

Mở `D:\animation-studio` trong Codex Extension rồi nhập một chủ đề hoặc batch.

```text
$tomhung-production Làm Short về: Nếu Trái Đất có hai Mặt Trời thì sao?
```

Với một batch, gửi danh sách chủ đề đánh số trong cùng yêu cầu. Mỗi tập có checkpoint riêng. [Hướng dẫn sản xuất, tiếp tục và duyệt từng tập](docs/TOMHUNG_QUICK_START.md)

| Bạn cần tìm | Thư mục theo tiêu đề | Tệp |
|---|---|---|
| Bản xem trước | `D:\TomHung-Videos\Preview\<tiêu đề>\` | `preview.mp4`, `thumbnail.png`, `title.txt` |
| Bản Full HD đã duyệt và xuất | `D:\TomHung-Videos\Video\<tiêu đề>\` | `video.mp4`, `thumbnail.png`, `title.txt` |
| Hồ sơ kiểm tra và gói bàn giao | `out/deliveries/<project-id>/` | Báo cáo QA, checksum và gói review |

Số thư mục trong `Video` chỉ phản ánh các tập đã xuất thành công. Nếu thiếu một tập, kiểm tra trạng thái duyệt và biên nhận sao chép trước khi dựng lại.

## Thiết lập và vận hành

- Thiết lập Node, Python, FFmpeg, Chrome, VieNeu và checkout Lemo ghim khi chuyển máy. [Cài đặt Native](experiments/phase17a/README.md)
- Giữ backend của ticket đang chạy. [Tuyến v2.0](docs/TOMHUNG_V2_QUICK_START.md) · [Tuyến Classic v1.1](docs/TOMHUNG_CLASSIC_QUICK_START.md)
- Kiểm thử runtime bằng `npm.cmd run typecheck`, `npm.cmd test` và `npm.cmd run explorer:build`. Giữ media, cache, dependency đã cài và credential ngoài Git. [Quy tắc workspace](AGENTS.md) · [Bảo trì](docs/MAINTENANCE.md)
