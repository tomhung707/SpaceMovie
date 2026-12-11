# Audit kiến trúc Phase 14C

Production Lock v1.1 `ad33c74` và nhánh Phase 14B `cb3ff86` là đối chứng. Đối chiếu mã và dữ liệu trong `out/phase14a-lemo-native-benchmark` và `out/phase14b-review`.

| Thành phần | Phân loại | Bằng chứng và giới hạn |
| --- | --- | --- |
| `world-camera.mjs` | Dùng lại trực tiếp | `pose`, phép chiếu, camera orbit/surface, cắt polygon ở near plane, depth sort và nội suy logarithmic có kiểm thử. `FRAMES` và bán kính Trái Đất trong cùng file là hằng số lịch sử. |
| `geometry.mjs` | Dùng lại một phần, có ảnh gallery | Helper SVG, starfield, ánh xạ hình chiếu và glyph dùng lại được. Một số glyph là sprite dựng hướng máy quay, chưa có mô hình chiều sâu thật. `drawWorld` chỉ xử lý thứ tự theo tâm. |
| `shots.mjs` | Riêng chủ đề, đã có MP4 | Ba hàm dựng và bảng lựa chọn gắn với beat ID của từng phim. Thay mô hình bằng cây thực thể, timeline và toán tử tổng quát cho video 14C. Đường render 14B giữ nguyên. |
| `ring-camera.mjs`, `ring-geometry.mjs` | Riêng chủ đề, đã có MP4 | Camera đi xuyên mặt phẳng vành, macro cửa sổ mẫu và chân trời mặt đất có ý nghĩa vì cùng hệ tọa độ. Thuật toán chiếu và depth dùng lại, keyframe đã biên đạo là nội dung. |
| `registry.mjs` | Mixed | 42 specimen gallery có ảnh. Các ID motion, composition và typography có thể dùng chung mã hoặc chỉ là tên biên tập. Chỉ tính mục có hành vi độc lập hoặc biến thể tạo ý nghĩa rõ. |
| `author-workers.py` | Phương pháp đo dùng lại một phần | JSONL spec-only đo đúng ba lượt, bỏ TTS, nghiên cứu, kịch bản và xây nền tảng ra khỏi phạm vi. Schema có danh sách choice gắn sẵn từng tập. |
| `render.mjs` | Dùng lại một phần, có benchmark | Chuỗi Chrome và FFmpeg ổn định. Đường nạp dữ liệu gắn route, hash cả phim làm thay đổi nhỏ mất cache xuyên cảnh. Hai cải tiến 14C là browser adapter đọc spec chung và cache theo cảnh. |
| Lemo Native 14A | Renderer đã kiểm chuẩn | `core/render` tải trang, phân đoạn capture và encode. Film worker tự viết hình học, chuyển hệ tọa độ, staging, text và đường camera. Dữ liệu `camera-trajectories.json` và MP4 cho thấy qua mép vành ở khoảng 19 giây và camera xuống bờ khoảng 21–24 giây. Dùng làm ví dụ kỹ thuật. |

Tiêu chí 14C ưu tiên ghi nhận hình ảnh kiểm tra được từ MP4 hoặc nhiều keyframe. Roll, focus transfer, bề mặt và macro dùng hệ tọa độ camera; SVG dùng thứ tự chiều sâu và layer tường minh. License MIT của Lemo áp dụng cho mã được upstream cấp quyền; 14C dùng các helper hình học nội bộ Studio từ 14B và Chrome cục bộ. Không phân phối tài nguyên demo Lemo. [Lemo LICENSE](https://github.com/lemomo-ai/lemo-opuscar/blob/439b98af08b04400f8fd8a8dd19cd773c0c96532/LICENSE)
