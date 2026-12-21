# Animation Studio · TomHưng

YouTube Shorts khoa học bằng tiếng Việt. TomHưng đặt câu hỏi, bước vào tình huống và kể lại điều vừa khám phá bằng hoạt hình dọc.

[**Xem video nổi bật**](#video-nổi-bật) · [Sản xuất hằng ngày](#sản-xuất-hằng-ngày) · [Thiết lập và vận hành](#thiết-lập-và-vận-hành)

## Video nổi bật

<table>
  <tr>
    <td width="33%" align="center"><a href="showcase/saturn-rings.mp4"><img src="showcase/saturn-rings.webp" alt="TomHưng bay về phía vành đai Sao Thổ" width="225"></a></td>
    <td width="33%" align="center"><a href="showcase/wringing-water-in-space.mp4"><img src="showcase/wringing-water-in-space.webp" alt="Nước quấn quanh chiếc khăn TomHưng đang vắt" width="225"></a></td>
    <td width="33%" align="center"><a href="showcase/two-suns.mp4"><img src="showcase/two-suns.webp" alt="TomHưng đứng dưới hai Mặt Trời" width="225"></a></td>
  </tr>
  <tr>
    <td align="center"><strong>Bay xuyên vành đai Sao Thổ</strong><br>Những dải sáng nhìn từ xa hóa thành vô số mảnh băng.<br><a href="showcase/saturn-rings.mp4">Xem MP4</a></td>
    <td align="center"><strong>Vắt khăn trong vũ trụ</strong><br>TomHưng vắt khăn và thấy nước bám quanh tay.<br><a href="showcase/wringing-water-in-space.mp4">Xem MP4</a></td>
    <td align="center"><strong>Hai Mặt Trời, hai lần hoàng hôn?</strong><br>Thử ngắm đường chân trời từ một thế giới có hai sao chủ.<br><a href="showcase/two-suns.mp4">Xem MP4</a></td>
  </tr>
</table>

[Mở thư mục video và ảnh bìa](showcase/)

## Sản xuất hằng ngày

TomHưng Production v3.3 dùng **Lemo Native** trên `main`, với nhân vật TomHưng và giọng Xuân Vĩnh. Một phiên Codex dùng model hiện tại và script local để nghiên cứu, viết kịch bản, dựng Shorts và tạo thumbnail. Mỗi tập có checkpoint và cần duyệt riêng trước khi xuất master **1080 × 1920**.

Mở workspace trong Codex Extension và nhập một chủ đề hoặc danh sách chủ đề đánh số.

```text
$tomhung-production Làm Short về: Nếu Trái Đất có hai Mặt Trời thì sao?
```

| Đầu ra | Thư mục mặc định trên Windows | Tệp |
| --- | --- | --- |
| Bản xem trước | `D:\TomHung-Videos\Preview\<tiêu đề>\` | `preview.mp4`, `thumbnail.png`, `title.txt` |
| Master đã duyệt | `D:\TomHung-Videos\Video\<tiêu đề>\` | `video.mp4`, `thumbnail.png`, `title.txt` |
| Hồ sơ bàn giao | `out/deliveries/<project-id>/` | Báo cáo QA, checksum và gói review |

Nếu đang tiếp tục một tập, kiểm tra trạng thái duyệt và biên nhận sao chép trước khi dựng lại. [Hướng dẫn sản xuất, tiếp tục từ checkpoint và duyệt từng tập](docs/TOMHUNG_QUICK_START.md)

## Thiết lập và vận hành

- [Cài đặt Lemo Native](experiments/phase17a/README.md) với Node, Python, FFmpeg, Chrome, VieNeu và checkout Lemo ghim phiên bản.
- Giữ backend của ticket đang chạy. [Hướng dẫn v2.0](docs/TOMHUNG_V2_QUICK_START.md) · [Hướng dẫn Classic v1.1](docs/TOMHUNG_CLASSIC_QUICK_START.md)
- Kiểm thử thay đổi runtime với `npm.cmd run typecheck`, `npm.cmd test` và `npm.cmd run explorer:build`. [Quy tắc workspace](AGENTS.md) · [Hướng dẫn bảo trì](docs/MAINTENANCE.md)

Production v3.3.0 gồm bản sửa readiness Phase 22B cho Shorts Lemo Native. Legacy WebGL cảnh `s22` vẫn là vấn đề đã biết và nằm ngoài phạm vi chứng nhận này.
