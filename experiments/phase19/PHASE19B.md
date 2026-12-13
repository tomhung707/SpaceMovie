# Phase 19B · Premium Thumbnail Composer

Áp dụng trên nhánh thử nghiệm. Cấu hình đã được chọn cho bản thử là Anton cho thumbnail, Hook và số lớn, Paytone One cho phụ đề, Be Vietnam Pro Bold cho nhãn khoa học. Bungee có thể dùng khi cần hiệu ứng chữ đặc biệt. Giấy phép và checksum font vẫn được kiểm tra từ registry Phase 19.

## Workflow

Với video Native, agent có thể ghi `thumbnailArt` trong `editorial.json` gồm ý tưởng, các dòng headline, vùng nhấn màu, artwork, pose và lưu ý khoa học. Preview tạo thumbnail riêng từ vector và mascot đã đăng ký. Dữ liệu frame từ video phục vụ gợi ý cover, còn ảnh xuất đăng dùng bố cục riêng.

```powershell
npm.cmd run tomhung -- thumbnail-only "Chủ đề A" "Chủ đề B"
npm.cmd run tomhung -- thumbnail-variants "Chủ đề A"
npm.cmd run tomhung -- thumbnail-concept "Nếu Trái Đất có hai Mặt Trời?" --evidence experiments/phase19/premium/concepts.json
```

`thumbnail-concept` dựng ảnh từ brief đã được kiểm chứng mà không cần tạo video hay TTS. Có thể nhận một danh sách chủ đề khớp với brief. Muốn thử font trong một video mới, khởi tạo ticket riêng bằng `--typography-candidate`. Các video đã được duyệt tiếp tục theo snapshot tương ứng.

Tìm asset bằng `premium/registry.json`, thư viện Native và Channel Memory trước khi tạo thêm. Dùng lớp tiền, trung và hậu cảnh để bảo vệ vương miện, mặt và chữ T. Thay đổi bố cục theo câu chuyện. Lưu lý do nếu một vật thể được cố ý mở rộng ra mép. Dùng cụm phụ đề đã căn lời, xét số liệu, câu đối lập và ý mới trong ngữ cảnh cảnh quay trước khi tô màu.

## QA và duyệt

Công cụ xuất ảnh đối chiếu với và không có mascot cùng mask cô lập. QA đo phần nét mascot và chữ thực sự còn hiện, phát hiện mặt bị che, đường chia cắt qua mascot và ảnh láng giềng trùng. Gallery giữ ảnh Native, kích thước mô phỏng 360×640 và 180×320, cùng crop giữa khung hình vuông và 4:5 để người duyệt kiểm tra trực tiếp.

Qua QA kỹ thuật vẫn giữ `HUMAN_REVIEW_PENDING`. Chỉ human approval của đúng preview SHA được dùng trước master. `autoPublishAllowed` giữ `false`. Không áp các ảnh mới vào metadata của Batch 01 đã duyệt.
