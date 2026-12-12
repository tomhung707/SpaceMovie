# Bản quyền và điều kiện phát hành Phase 16

Đối chiếu các trang YouTube chính thức ngày 12/12/2026. Bản này là hồ sơ kiểm tra nội bộ trước phát hành. Quyết định đối tác và kiếm tiền thuộc YouTube.

## Tính nguyên bản và nội dung tái sử dụng

Đánh giá cả video lẫn mô hình nội dung trên kênh. Bản sắc lặp lại có thể đi cùng phần giải thích, câu chuyện và minh họa khác nhau rõ rệt. Nội dung ít thay đổi giữa video và sản xuất hàng loạt theo mẫu có thể rơi vào nội dung thiếu xác thực. Sự cho phép của tác giả và đánh giá reuse của YouTube là hai việc riêng. Hồ sơ so sánh nội bộ dùng để biên tập và kiểm tra giá trị giáo dục của từng video. [YouTube channel monetization policies](https://support.google.com/youtube/answer/1311392)

## Spam và metadata

Đối chiếu thumbnail, tiêu đề, câu mở đầu và câu trả lời trong video. Cảnh mô phỏng Sao Kim, hiện tượng siêu tân tinh gần Trái Đất và giả định Mặt Trăng biến mất phải được mô tả đúng là giả định hoặc minh họa. YouTube cấm nội dung và metadata gây hiểu nhầm, thao túng tương tác, lách phát hiện hoặc sản xuất tự động hàng loạt để tạo nhiều bản gần như giống nhau. [YouTube Spam Policy](https://support.google.com/youtube/answer/2801973)

## Disclosure AI

YouTube yêu cầu disclosure khi nội dung được tạo hoặc chỉnh sửa đáng kể bằng AI và trông chân thực. Trang chính thức đưa nhạc tạo bằng AI và việc làm cho người thật dường như nói hay làm điều họ không làm vào các ví dụ cần khai báo. Hoạt hình 2.5D và công cụ hỗ trợ phụ đề phải được phân biệt với cảnh chân thực giả lập và giọng tổng hợp. Trong bản bàn giao, ghi rõ lời dẫn tổng hợp từ preset Xuân Vĩnh và hoạt cảnh minh họa. Trước khi đăng, chủ kênh xem lại phần AI use của từng video dựa vào bản master, giọng và cách trình bày thực tế. Ghi nhạc là bản tổng hợp âm thanh viết bằng mã, sáng tác nguyên gốc cho studio. [YouTube disclosure for altered or synthetic content](https://support.google.com/youtube/answer/14328491)

## Quyền sử dụng thương mại

Kiểm tra video, nhạc, giọng và mọi mẫu âm thanh bên ngoài theo giấy phép tương ứng. Nhạc Dreamcore từ nguồn chưa xác minh tiếp tục nằm ngoài danh mục phát hành. Giọng Xuân Vĩnh được dùng theo xác nhận của nhà phát hành về preset tích hợp, với kiểm tra SDK, model và manifest riêng. Giữ credit và provenance theo từng tài nguyên. [YouTube commercial-use rights guidance](https://support.google.com/youtube/answer/2490020) · [Quyền giọng Xuân Vĩnh](VOICE_EVIDENCE.md)

## Original scores

| Tên | Nhóm cảm xúc | Tổ chức âm nhạc |
| --- | --- | --- |
| Orbital Ink | Cosmic curiosity | Ostinato ngắt, tiết tấu 4/4, dây gẩy và phím nỉ |
| Spectral Traces | Scientific discovery | Ô nhịp năm phách, gõ gỗ đối đáp và phần giải nâng dần |
| Quiet Aperture | Mystery | Drone thấp đổi nốt, ngân kính xen khoảng nghỉ |
| Through the Cloud Deck | Adventure | Nhóm sáu móc đơn, nhạc cụ hơi và tiếng chổi gõ |
| Inverse Square | Tension and danger | Nhịp 3–3–2, tiếng dây nghẹt, nốt ngân cao và kết mở |
| The Tidal Clock | Calm wonder | Điệu ba phách, piano nỉ, celeste và hợp âm kéo dài |

Các bản này có giai điệu, hòa âm, tiếng nhạc cụ và diễn biến được viết riêng trong score.py. Sóng tổng hợp được tạo trực tiếp bằng mã, với nguồn âm gốc không dùng loop, sample, stem hay bản thu bên ngoài. Animation Studio cấp quyền sử dụng nội bộ cho video TomHưng, gồm sử dụng thương mại. Credit đề xuất là tên bản nhạc và “Original score by Animation Studio for TomHưng.” Registry chứa SHA-256 của WAV, SHA-256 của audition, người tạo, nguồn và quyền sử dụng từng bản.

Cổng nhạc chạy lại đối với MP4 đã mux. SHA-256 của luồng AAC phải khớp chính xác với bản phối, SHA-256 nguồn WAV phải khớp registry. Luồng giọng và giấy phép nhạc có hồ sơ độc lập. Bản nhạc có giấy phép rõ vẫn cần người dùng duyệt video và xác minh chính sách phát hành ở cấp kênh.

