# Đối chiếu chất lượng A/B

Một chủ đề mới, “Nếu Trái Đất nhỏ bằng một viên bi thì sao?”. Cặp chính dùng cùng script, sáu cảnh, camera, motion, voice Xuân Vĩnh, typography, thumbnail art plan và cấu hình Native 540×960 30 fps. Độ dài 39,6 giây nằm trong ngoại lệ biên tập vì câu kết đã đầy đủ. Bản thăm dò có chữ `MỘT NỬA` gần TomHưng và nhiều caption nhanh. Đã sửa chung trước khi chốt input của cả hai bên và giữ phép đo thăm dò ngoài cặp chính.

| Hạng mục | Kết quả đo trên MP4 giải mã |
|---|---|
| Hình và camera | Native markup hash theo shot trùng. Tất cả 1.188 frame được giải mã. Sai khác trung bình trên toàn ảnh là 0,034457/255 mỗi kênh. Frame có sai khác trung bình lớn nhất đạt 0,242776/255. Điểm sai khác lớn nhất của một kênh là 63, vì thế không coi video giống byte. |
| Motion | Hook thu từ địa cầu về viên bi. Macro tiến nhẹ vào kính lúp. Đã kiểm khung đầu, mốc sự kiện, nhãn, dữ liệu motion toàn cảnh và một dải onion skin. Cảnh cắt theo storyboard. Không có bộ so khớp object tự động qua mọi cut. |
| Storytelling và khoa học | Mô hình giữ khối lượng riêng. Dẫn từ bán kính đến thể tích và gia tốc bề mặt. Mốc hơn 600 triệu lần dựa trên bán kính Trái Đất 6.371 km và bán kính mẫu 1 cm. Cảnh tám đơn vị có che lớp một phần nên dựa thêm nhãn để truyền đạt số lượng. |
| Phụ đề | Display subtitle PASS, tối đa 21,22 CPS. SRT hiển thị có hash trùng, dùng cụm theo forced alignment. |
| Thumbnail | QA PASS cả hai, PNG giống byte. |
| Âm thanh | AAC giống byte, −14,18 LUFS, true peak −1,93 dBTP, Music License Gate PASS. `AUDIO_QA_INCOMPLETE` giữ vì alignment/listening còn hạn chế. |
| Semantic và approval | `PASS_WITH_WARNINGS` cho hình minh họa khối lượng. Hai MP4 có hồ sơ riêng theo SHA. Cả hai giữ `HUMAN_REVIEW_PENDING`; master-preflight bị chặn đúng. |

Tấm compact nhìn đủ chuỗi kể chuyện khi tắt tiếng và tách vùng timestamp. Cỡ mỗi tile 225×400 rõ hơn tile thực 145×258 trong contact sheet chuẩn của pilot. Gộp tám mẫu làm mất các thời điểm trung gian mà bản 24 mẫu còn cho thấy, nhất là lúc bố cục thay đổi. Giữ clip hoặc crop khi kiểm transition, phụ đề, occlusion hay timing âm thanh. Phép so không chấm hơn thua về sáng tạo vì dùng chung film.

Nguồn khoa học kiểm lại ở [NASA Earth Fact Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html) và [OpenStax, Gravitation Near Earth’s Surface](https://openstax.org/books/university-physics-volume-1/pages/13-2-gravitation-near-earths-surface).
