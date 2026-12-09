# Phase 6B · Thư viện âm thanh TomHưng

## Phạm vi và kết quả audit

| Thành phần | Có sẵn | Thay đổi Phase 6B |
| --- | --- | --- |
| Audio registry 2.0 | ID, đường dẫn, phiên bản, preview và rig tương thích | Nhóm ngữ nghĩa, tags, tác giả, credit, bằng chứng nhập và họ biến thể |
| SFX Mapper | Compiler sinh cue theo contact và truyền surface từ shot. Mixer chọn dirt, wood, grass hoặc stone rồi dùng footstep chung khi không có ID bề mặt | Mỗi bề mặt có ba take. Seed từ brief và shot chọn take đầu, rồi luân phiên trong shot |
| Cinematic mixer | Sáu stem, stereo pan, suy hao và low-pass theo khoảng cách, loop và crossfade ambience, VO ducking, master PCM/AAC | Preset phản xạ ngắn `wood-room`, `stone-hall`, `forest` và `dry` cho one-shot. Giữ tail trong độ dài timeline |
| Cache | TTS và align dùng cache riêng theo dữ liệu đầu vào. Render cache lưu đoạn hình câm | SHA-256 nguồn và PCM phục vụ kiểm tra tái lập và trùng lặp. Bản mix và stems vẫn render khi gọi mixer |
| Style Explorer | Sẵn bộ đọc audio registry và trình phát cảnh | Chọn ID SFX hoặc ambience, nghe bằng trình phát gốc của trình duyệt |

Pipeline authoring dùng brief và ID như trước. Variant tự động được chọn khi mix cinematic. Nếu một take tùy chọn chưa được materialize, mixer báo ID đó và dùng các take có sẵn. Cue chỉ định rõ một ID mới cần tệp của ID đó. Bản nghe asset trong Explorer phát tệp gốc đã chuẩn hóa. Dùng cinematic canary hoặc master của cảnh để đánh giá hiệu ứng vị trí, reverb và lớp âm thanh.

## Nguồn và giấy phép

Đối chiếu ngày 09/12/2026. Từng mục SFX, ambience và BGM có `source`, `author`, `license` và `attribution` trong [registry](../../assets/audio.registry.json). Import có thêm URL license, tên tệp, URL bản tải và SHA-256 nguồn.

| Nguồn | Quyết định |
| --- | --- |
| Kenney Impact Sounds và RPG Audio | Nhập chín mẫu CC0 1.0 của Kenney, gồm bốn take bước chân grass/wood và năm âm đạo cụ. Lưu credit tự nguyện. Trang tải trực tiếp trả HTTP 403 trong lần thử này. Tệp lấy theo tên gốc từ bản sao công khai đã đối chiếu theo danh mục, sau đó cố định SHA-256. [Impact Sounds](https://kenney.nl/assets/impact-sounds) · [RPG Audio](https://kenney.nl/assets/rpg-audio) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| Freesound | Nguồn ứng viên cho ambience thu thực địa. Xét từng recording. Ưu tiên CC0, kiểm tra credit và thay đổi khi dùng CC BY, loại CC BY-NC khỏi thư viện thương mại. Đợt này chưa nhập mẫu. [Freesound license FAQ](https://freesound.org/help/faq/#licenses) |
| Sonniss GDC Bundle | Giấy phép v2.0 cho phép đồng bộ vào dự án thương mại. Giới hạn cung cấp lại âm thanh rời khiến bộ này không phù hợp với kho SFX redistributable hoặc trình phát riêng từng asset. Đợt này chưa nhập mẫu. [Sonniss GDC EULA](https://sonniss.com/gdc-bundle-license/) |
| Animation Studio | 34 tệp âm thanh procedural nội bộ, gồm 3 `ORIGINAL-SYNTH` và 31 `ORIGINAL-INTERNAL`. Các recipe Phase 6B dùng DSP và seed cục bộ, không dùng sample bên ngoài. Voice/TTS nằm ngoài phạm vi kiểm đếm và kiểm tra quyền này. |

## Danh mục

| Nhóm | Tổng | Mới | Ví dụ |
| --- | ---: | ---: | --- |
| Foley | 16 | 8 | Bước chân bốn bề mặt, ba take mỗi bề mặt |
| Ambience | 9 | 1 | Rừng, làng đêm, lò sưởi và loop mưa mái hiên |
| Props | 7 | 6 | Sổ tay, chốt cổng, túi tiền, cửa đóng, khung đèn, la bàn cơ |
| Cinematic | 5 | 1 | Impact, reveal, drone, whoosh qua ngưỡng cửa |
| Fantasy | 2 | 2 | La bàn bắt hướng và phát hiện bất thường |
| BGM | 4 | 0 | Nhạc dẫn bí ẩn, căng thẳng và kết |
| **Tổng** | **43** | **18** | **67.733.288 byte (64,60 MiB)** |

18 WAV mới chiếm 6.528.348 byte (6,23 MiB). Thư viện có 41 tệp stereo và 2 tệp mono có sẵn, đều PCM16 ở 48 kHz. Hash trùng lặp dùng cùng biểu diễn PCM16 stereo 48 kHz cho toàn bộ danh mục, bỏ qua header WAV. Không tìm thấy tệp trùng PCM trong 43 clip. Phép thử cho hai ID trỏ cùng audio đã bị từ chối. Hash này phát hiện PCM giống hệt. Các bản cắt, nén lại hoặc chỉnh gain cần đối chiếu bằng tai hoặc bằng fingerprint riêng khi quy mô tăng.

43 clip là mốc đầu cho mục tiêu khoảng 300. Khi có brief tập tiếp theo, ưu tiên lấp tín hiệu còn thiếu theo địa điểm, động tác hoặc chủ đề nhạc rồi bổ sung thêm take cho cue được dùng nhiều. Ambience thu thực địa và BGM dài là nhóm dễ tăng dung lượng nhất.

## Âm nhận diện la bàn

| ID | Ý nghĩa | Độ dài file |
| --- | --- | ---: |
| `tomhung-compass-click` | Hai tiếng gõ đồng gần nhau cho thao tác cơ | 0,240 s |
| `tomhung-compass-activate` | Hai tiếng gõ và quãng D5–A5 khi bắt được hướng | 1,380 s |
| `tomhung-compass-anomaly` | Giữ motif, thêm dao động lệch tần và phản xạ `stone-hall` khi không gian bất thường | 2,440 s |

Chọn một trạng thái cho mỗi nhịp cảnh. Canh tiếng gõ đầu với hình, rồi giữ khoảng trống cho câu thoại hoặc phản ứng. File nghe ba trạng thái theo thứ tự ở `out/phase6b/tomhung-compass-audition.wav`.

## Tái sử dụng

Dùng [workflow build và audit](../../src/audio/README.md#phase-6b-sound-library) và [skill sound-design](../../src/audio/skills/sound-design/SKILL.md). Giữ bản sao source OGG trong bộ lưu trữ dự án nếu cần build lại khi mirror mất. Registry và recipe được version hóa. Source media, bản dựng và preview nằm trong các đường dẫn local đã ignore.

## Kiểm thử và benchmark

Chạy trên Windows với Node 22.23.4, Python 3.14, NumPy 2.4.2, SciPy 1.17.1 và FFmpeg bản 28/09/2026. Với nguồn OGG đã có local, một lần build và kiểm toàn danh mục mất 1,47 s. Audit lại mất 0,46 s. Hai lần dựng từ cùng nguồn cho cùng 43 hash PCM.

`node scripts/audio/benchmark-sound-library.ts` biên dịch brief canary rồi render hai lần qua pipeline sáu stem. Timeline dài 501 frame ở 30 fps (16,7 s). Mỗi bề mặt chạy đủ ba take. Ba crossfade ambience dài 500 ms, preset `stone-hall` thêm 337 ms tail cho la bàn. Loop mưa qua kiểm tra seam, với bước nhảy 0 LSB và chênh RMS lần lượt +0,017/+0,661 dB theo kênh.

| Đầu ra | LUFS-I | True peak |
| --- | ---: | ---: |
| Master PCM | −16,00 | −1,65 dBTP |
| AAC | −16,02 | −1,79 dBTP |

Hai lượt mix đo được 4,32 s và 4,99 s, cùng SHA-256 cho cả PCM và AAC. Bản mux preview 960×540 qua QA, với chênh thời điểm đầu và cuối A/V đều 0 s. Đã xem sáu keyframe. Kết quả, timeline, preview và các stem nằm trong `out/phase6b/canary/`.

Một kiểm thử hồi quy trên timeline pilot cũ 66,57 s bỏ VO cho PCM trùng hash giữa mixer đối chứng và Phase 6B khi thiếu cả tám take mới. QA master của pilot cũng đạt khi thiếu loop mưa chưa được timeline sử dụng và báo lại ID loop đó.

`npm.cmd test` đạt 52/52 trên worker/audio. `npm.cmd run typecheck` đạt. Bản tích hợp Visual chạy được Explorer build và Chrome headless tại 1280×900 và 390×844. Cả ba WAV la bàn đều tải và phát/tạm dừng trên hai viewport, và giao diện phục hồi được khi chuyển từ tệp lỗi sang tệp hợp lệ. Kiểm tra build đầy đủ cần chạy lại khi Lead tích hợp hai nhánh.

Canary dùng timing tổng hợp, bốn cảnh thử và cue la bàn đặt thủ công. Việc canh cue với tương tác đạo cụ trong tập 1, kiểm tra với thoại đã align và duyệt âm sắc trên tai nghe/loa vẫn cần bản dựng tập 1.
