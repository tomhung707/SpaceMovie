# World Engine 14B

Thử nghiệm chạy trong `experiment/phase14b-cinematic-world`, dựa trên Production Lock v1.1 `ad33c74`. Mã thử nghiệm nằm trong `experiments/phase14b`. Runtime v1.1, tài nguyên đã đăng ký, dự án cũ và đường xuất master giữ nguyên.

1. `prepare-inputs.py` đóng gói luồng thời gian từ ba dự án và đối chiếu metadata của Xuân Vĩnh, Hook Director và Music License Gate. `prepare-universe.py` chuẩn bị riêng một dự án donor có đúng voice và câu Hook trực tiếp.
2. `specs/*.json` chọn phương án, điểm chú ý, nhãn và độ nhấn theo shot ID đã căn giọng. `validateSpec` đối chiếu cảnh với timeline. Nội dung mới có hình học đặc thù vẫn cần công thức hoặc staging mới trước khi đăng ký bộ chọn.
3. `world-camera.mjs` giữ vị trí, vector hướng nhìn, phép chiếu phối cảnh, zoom logarithmic, vùng gần bị cắt, thứ tự sâu và khung toạ độ lồng. `geometry.mjs` và `ring-geometry.mjs` tạo hình bằng SVG procedural và phân cấp chi tiết. Che khuất được xử lý theo giải pháp phù hợp từng asset, ví dụ giao tia với hình cầu và lớp trước/sau của vành. SVG chưa có Z-buffer toàn cục.
4. `shots.mjs` chuyển shot và frame thành staging khoa học, camera và điểm ngắm của nhân vật. `presentation.tsx` dùng lại mascot, rig, Hook Director và caption renderer v1.1. Trái Đất có vành đi từ quỹ đạo tới bờ ở cùng hệ tọa độ. Hố đen cắt có chủ đích giữa hai điểm nhìn. Vũ trụ đổi hệ đơn vị qua mốc nhận diện.
5. `render.mjs` dùng Vite, Chrome cục bộ và FFmpeg. Chữ ký checkpoint gồm bundle và timeline/spec. Mỗi frame cần cặp JPEG/metadata. Khi resume, cặp sẵn có bỏ qua capture và file MP4 được encode lại. AAC từ donor được sao chép. Ứng dụng kiểm chuẩn Remotion và Lemo Native đọc cùng hàm frame.

## Phase 14A và nguồn gốc

| Nguồn Phase 14A | Vai trò quan sát được | Cách xử lý ở 14B |
| --- | --- | --- |
| Lemo `core/render` tại `439b98a` | Khởi tạo browser, tải trang, chia đoạn frame và ghép video. | B trong kiểm chuẩn chạy nguyên bản. C dùng browser capture và FFmpeg của studio, tránh phụ thuộc mã renderer upstream khi chuyển tiếp. |
| `film/camera.mjs` | Worker Phase 14A tự viết đường camera, toán chiếu và chuyển từ quỹ đạo đến mặt đất. | Tổng quát hóa camera và giữ tuyến khoa học có giá trị ở `ring-camera.mjs`. |
| `film/world.mjs` | Worker tự viết bề mặt Trái Đất, lớp vành, hạt, bóng, chân trời và môi trường bờ biển. | Tách hình học dùng lại, đổi vật liệu và tích hợp rig TomHưng. |
| `film/film.mjs` | Worker tự ghép nhịp cảnh, mặt nạ chuyển lớp, label và mốc so sánh. | Biến các mục có thể lặp thành chỉ dẫn cảnh. Hook và caption do studio điều khiển. |
| `film/build.mjs` | Bộ điều phối dành riêng cho film, gọi backend, xuất camera trace và MP4. | Chuyển thành bench và checkpoint của studio. |
| Inventory, quỹ đạo và log worker | Xác minh thứ tự các lần đổi điểm nhìn, nguồn gốc asset và chi phí authoring. | Dùng làm đối chứng lịch sử. Xem `TOKEN_BENCHMARK.json` và `renderer-benchmark.json` cho phạm vi đo. |

Xem `LICENSE_REPORT.md` cho quyền và nguồn gốc. Kết quả là bản thử nghiệm 540×960, 30 fps. Việc dùng vào pipeline phát hành cần kiểm chứng tương thích sau duyệt chất lượng và chi phí.

## Tái hiện ở workspace thử nghiệm

Chạy trong `D:/animation-studio/.cache/phase14b-worktree`, nơi có deps v1.1 dùng chung và package Playwright đã cài từ Phase 14A. Máy thử có Chrome hệ thống, FFmpeg, Python/Pillow và psutil. Dữ liệu donor và cache đã có tại `D:/animation-studio/.cache/phase14b-run`.

```powershell
python experiments/phase14b/prepare-inputs.py
node --test experiments/phase14b/registry.test.mjs
node experiments/phase14b/render.mjs full rings hole universe reel
node experiments/phase14b/render.mjs gallery
```

Lặp lệnh `full` với ID tập để resume. Dùng `PHASE14B_REVIEW_DIRECTORY` nếu cần render song song vào thư mục QA riêng. Kiểm chuẩn backend chạy tuần tự qua `python experiments/phase14b/run-benchmark.py cal-C cal-B cal-A`; B cần bundle và Phase 14A cục bộ. `inspect_review.py` giải mã preview và tạo so sánh A/B. Worker Codex chỉ cần khi soạn spec mới, và không phải bước bắt buộc để render lại các spec đã lưu.
