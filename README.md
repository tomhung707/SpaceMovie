# Animation Studio · TomHưng Production v3.2

Pipeline sản xuất YouTube Shorts khoa học bằng tiếng Việt. `main` dùng Lemo Native làm backend mặc định, với TomHưng và giọng Xuân Vĩnh. Agent nghiên cứu, viết kịch bản, dựng và kiểm tra preview cùng thumbnail riêng cho mỗi tập. Mỗi tập có phê duyệt riêng trước khi xuất Native master 1080×1920.

## Sản xuất hằng ngày

Mở `D:\animation-studio` trong Codex Extension rồi nhập một chủ đề hoặc batch.

```text
$tomhung-production Làm Short về: Nếu Trái Đất có hai Mặt Trời thì sao?
```

Xem cách tiếp tục sau quota, đổi tỷ lệ thumbnail, chọn đúng preview để duyệt và xuất master. [Quick Start v3.2 tiếng Việt](docs/TOMHUNG_QUICK_START.md)

## Thiết lập và vận hành

- Thiết lập Node, Python, FFmpeg, Chrome, VieNeu và checkout Lemo ghim khi chuyển máy. [Cài đặt Native](experiments/phase17a/README.md)
- Giữ backend của ticket đang chạy. [Tuyến v2.0](docs/TOMHUNG_V2_QUICK_START.md) · [Tuyến Classic v1.1](docs/TOMHUNG_CLASSIC_QUICK_START.md)
- Kiểm thử runtime bằng `npm.cmd run typecheck`, `npm.cmd test` và `npm.cmd run explorer:build`. Giữ media, cache, dependency đã cài và credential ngoài Git. [Quy tắc workspace](AGENTS.md) · [Bảo trì](docs/MAINTENANCE.md)
