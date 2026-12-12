# Bản B của ba video Phase 15

Bản B kế thừa câu mở đầu, nội dung lời đọc, sáu khoảng cảnh đã căn giọng và 30 fps. Ba cách kể được chọn từ ba phương án mỗi video. Quyết định sáng tạo nằm trong các tệp direction cùng thư mục. Những thay đổi chỉ về ý nghĩa hình ảnh nằm trong storyboard và sổ kiểm chứng. Thời điểm các điểm nhấn hình ảnh theo tỷ lệ nội bộ của cảnh và cần đối chiếu bản render. Chúng không được dùng làm timestamp lời đọc.

## Kiểm tra độc lập bản A

Đọc ba resolved-spec, timeline và SFX timeline của bản A. Giải mã MP4 ở khoảng ba giây một khung và đối chiếu tại các mốc thoại quan trọng. Dùng mốc cách cảnh chính xác từ timeline. Mẫu khung hỗ trợ đánh giá bố cục và nội dung, không phải kết luận rằng người xem sẽ hiểu hoặc rằng phoneme đã đồng bộ.

| Hạng mục | Bằng chứng | Kết luận biên tập |
| --- | --- | --- |
| Số cảnh và mascot | Mỗi video có 6 cảnh. TomHưng có mặt ở các cảnh 1, 3, 6 với scale 0,59 và y 669. | Lặp có hệ thống. Chỉnh vai trò, hướng đứng, chiều cao khung, độ lớn và thời gian vào cảnh. Các tư thế và hướng đứng trong A vốn có một số khác biệt. |
| Màu, vương miện, chữ T và font | Nhất quán cả ba preview. Chữ vàng làm nổi từ khóa hook, chữ trắng cho đối thoại và nhãn. | Giữ nhận diện. Đây là thuộc tính thương hiệu, không phải lỗi tương tự. |
| Camera | Dùng các mode path, tracking, orbit, macro và dolly. Không video nào trùng sáu mode hoàn toàn. Mỗi cảnh ở mốc lấy mẫu chủ yếu xoay quanh một chủ thể trung tâm và nhiều nhãn đặt phía trên. | Có đa dạng về đường máy, thiếu đa dạng về mục đích quan sát. Dùng split hoặc trục đối chiếu khi câu thoại nói về khoảng cách hay hai nguồn tín hiệu. |
| Nhạc | Ba video dùng Nebula Reverie. Thiên hà và Siêu tân tinh trùng thứ tự vai trò và tỷ lệ gain qua sáu cảnh. Sao Hỏa có tension thay explanation ở cảnh 2. | Chọn nhạc và nhịp theo nội dung, giữ âm hiệu TomHưng ở hook. |
| SFX và kết | 14 sự kiện mỗi video. cosmic-sweep-wide xuất hiện 3–4 lần/video. Ba video có cùng ba asset âm cuối. Cảnh kết có khác biệt về ý nghĩa, nhưng đều nhấn lại bằng mascot brand-signature và cách đặt khung tương tự. | Chừa khoảng cho lời kết, gắn âm nhấn với thao tác. Không dùng dấu âm kết giống nhau chỉ do vị trí cảnh. |
| Thiên hà 5,13–12,13 giây | Sao vàng và sao xanh đi gần nhau trong một hình chiếu. Một hình chiếu không chứng minh chúng có khoảng trống theo chiều sâu. | Thêm góc nhìn thứ hai của cùng tọa độ và cùng thời gian để thấy hai đường đi lệch lớp. |
| Sao Hỏa 11,60–17,73 giây | Khi lời đọc yêu cầu nghĩ tới đinh gỉ, hình là một hạt khoáng xuyên suốt. Đến đoạn so ánh sáng, thấy quả cầu đối chiếu hạt đỏ, thiếu cách lấy mẫu ánh sáng. | Bản B hiện đinh gỉ đúng câu, kiểm tra nhu cầu tạo asset mới qua factory. Hai khung đo từ quỹ đạo và đo mẫu trong lab thay cho phép so màu minh họa đơn thuần. |
| Siêu tân tinh 29,73–37,87 giây | Khung Mặt Trời và Trái Đất cùng tia vàng giữ gần hết beat. Sau khi lời đọc đổi sang tia X do vật chất vụ nổ gặp khí xung quanh, hình không chuyển nguồn. | Chia nguồn UV Mặt Trời và tia X sau tương tác vỏ–khí thành hai khung đồng thời. Thêm chênh lệch cường độ với hai vùng hứng cùng diện tích. |
| Phụ đề | Ở 2,70 giây bản Sao Hỏa A, MP4 hết trang ở từ “xuống”. Cùng thời điểm, SRT đã chứa đoạn “xuống một hạt bụi nhỏ đến mức”. Ở 4,25 giây MP4 còn hiện “một hạt bụi nhỏ đến mức mắt thường” trong khi SRT đã hiện “mắt thường khó nhìn thấy”. | Cần dùng chung trình phân trang cho chữ trên hình và SRT rồi kiểm tra từng thời điểm. Đây là khác biệt phân đoạn, không phải phép đo đầy đủ độ chính xác alignment. |

## Cách kiểm chứng cho bản B

- **Thiên hà.** Cảnh đầu nhận ra hai đĩa. Cảnh hai giữ đúng hai ngôi sao qua hai phép chiếu. Cảnh ba đuôi xuất phát từ mép đĩa. Cảnh bốn chuyển từ khí loãng đến điểm đặc. Cảnh năm phân biệt sao mới và khí sáng. Cảnh cuối thể hiện hợp nhất có điều kiện. Tài sản dùng hình học gốc của studio và kết quả không phải ảnh quan sát Hubble. [Tiến hóa thiên hà](https://science.nasa.gov/universe/galaxies/evolution/) · [Hubble quan sát cặp Râu Ăng-ten](https://science.nasa.gov/asset/hubble/antennae-galaxies/)
- **Sao Hỏa.** Ví dụ đinh gỉ minh họa quá trình, không ngụ ý đất Sao Hỏa là sắt kim loại. Hình hạt có lớp bao nâu là sơ đồ một trường hợp. Sắc màu và góc chiếu không phải dữ liệu đo. Ferrihydrit pha basalt cho kết quả khớp nhất trong phép so của nghiên cứu trích dẫn. Giọt nước kết cảnh gắn nhãn dấu vết nước xưa. [NASA Mars Facts](https://science.nasa.gov/mars/facts/) · [Valantinas và cộng sự, Nature Communications 2025](https://www.nature.com/articles/s41467-025-56970-z)
- **Siêu tân tinh.** Nhận ra đây là câu hỏi giả định. So năng lượng ở 2r với r cần giả thiết phát đẳng hướng, môi trường truyền giống và vùng hứng bằng nhau. Viền ôzôn chỉ biểu diễn định tính, không hàm ý mất toàn bộ khí quyển. Đặt hai nguồn trong hai bố cục khi chuyển từ UV Mặt Trời sang tia X của vật chất vụ nổ. Không dùng ngưỡng xa/gần chung cho mọi loại vụ nổ. [NASA về độ sáng và khoảng cách](https://imagine.gsfc.nasa.gov/science/activities/try_l2/supernovae.html) · [Gehrels và cộng sự về ôzôn](https://acd-ext.gsfc.nasa.gov/People/Jackman/Gehrels_2003.pdf) · [Chandra về tia X đến muộn](https://chandra.si.edu/press/23_releases/press_042023.html)

Các khung đơn đã qua phép thử Chrome 540 × 960 trong worktree dựng cảnh. Kiểm tra toàn bộ bản MP4, đối chiếu file SRT và Music License Gate áp dụng lên bản phối bàn giao riêng.
