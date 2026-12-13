# Kiểm kê Animation Studio và TomHưng Production v3.0 RC

Ảnh chụp workspace Windows ngày 13/12/2026. Mã dùng để kiểm tra là `bc7c472` trên `experiment/phase17c-editorial-release`. `main` tại `2acde7d` tương ứng với tag `tomhung-production-v2.0`. Báo cáo ghi tên thư mục tương đối, cấu hình công khai trong repo và phép đo kích thước tệp cục bộ.

## Cấu trúc workspace

| Đường dẫn | Vai trò |
|---|---|
| [`src/`](src/) | Runtime TypeScript/React, compiler, render Remotion, motion, âm thanh, QA, Explorer và runner. |
| [`contracts/`](contracts/) | Schema và hợp đồng nội bộ cho brief, scene, visibility, timeline và dữ liệu sản xuất. |
| [`scripts/`](scripts/) | CLI sản xuất, chẩn đoán QA, công cụ âm thanh, phân tích tham chiếu. |
| [`experiments/`](experiments/) | Backend Native, cầu nối âm thanh, CLI topic, các tuyến v2.0 và công cụ nghiệm thu theo phase. Các phase cũ vẫn cung cấp một số thành phần cho CLI hiện hành. |
| [`assets/`](assets/) và [`public/`](public/) | Registry hình, âm thanh và Hook. `public/` cung cấp tài nguyên hình/âm cho renderer và chứa một số đầu ra giọng local. |
| [`memory/`](memory/) | Mặc định sản xuất, brand, lịch sử chủ đề và kênh, sở thích và cache nguồn khoa học dạng dữ liệu theo dõi bằng Git. |
| [`projects/`](projects/) | Brief và dữ liệu từng tập. Các dự án đã theo dõi bằng Git nằm cùng các bản trung gian cục bộ của dự án đang chạy. |
| [`.agents/skills/`](.agents/skills/) và [`skills/`](skills/) | Skill chủ của Codex và 31 skill chuyên môn cấp repo. |
| [`docs/`](docs/), [`tests/`](tests/) và [`fixtures/`](fixtures/) | Tài liệu vận hành, hồ sơ benchmark, kiểm thử và dữ liệu kiểm định. |
| `out/` | Preview, gói bàn giao, báo cáo, build Explorer và một số worktree riêng. Thư mục bàn giao mặc định dùng `out/deliveries/cosmic-tomhung-topic-<id>-lemo/`. |
| `.cache/` | Ticket, khóa tiến trình, audio TTS và alignment cache, model giọng, cache shot, tài nguyên local và worktree thử nghiệm. |
| `node_modules/`, `.venv-audio/`, `.venv-reference/` | Dependency đã cài. Môi trường Python giọng và môi trường công cụ phân tích tham chiếu có vai trò riêng. |

## Entrypoint và luồng sản xuất v3.0 RC

Skill [`$tomhung-production`](.agents/skills/tomhung-production/SKILL.md) nhận chủ đề từ Codex. Agent nghiên cứu và chuẩn bị `editorial.json`, `film.mjs` và module riêng của tập khi cần. Lệnh kỹ thuật bắt đầu từ `npm.cmd run tomhung`, khai báo trong [`package.json`](package.json), gọi [`experiments/phase16/topic.py`](experiments/phase16/topic.py). Trong nhánh RC, parser chọn `lemo-native` mặc định. Lựa chọn `--visual-backend tomhung-v2` có ở cùng CLI. [`memory/production-defaults.json`](memory/production-defaults.json) vẫn ghi lock đã phát hành v2.0 và entrypoint chung.

```powershell
npm.cmd run tomhung -- init "Chủ đề?"
npm.cmd run tomhung -- voice "Chủ đề?"
npm.cmd run tomhung -- preview "Chủ đề?"
npm.cmd run tomhung -- resume "Chủ đề?"
```

`voice` chuẩn bị giọng và mốc căn lời để biên tập cụm phụ đề. `preview` dựng 540×960, 30 fps, giải mã kết quả để QA và ghi checkpoint. Mỗi lệnh batch nhận danh sách chủ đề như các đối số riêng. Semantic QA và license gắn với SHA-256 của preview. Master Native 1080×1920 cần approval riêng cho từng preview và đi qua `master-preflight`. Trạng thái bàn giao là `HUMAN_REVIEW_PENDING` và `autoPublishAllowed: false`.

### Renderer và backend

| Tuyến | Renderer | Phạm vi |
|---|---|---|
| `lemo-native` | Lemo Opuscar Native 2.0.0, Chromium/Playwright, SVG xác định theo frame và FFmpeg. Ghim commit `439b98af08b04400f8fd8a8dd19cd773c0c96532` và checksum trong [`lemo-lock.json`](experiments/phase17a/lemo-lock.json). | Backend hình mặc định của Shorts v3.0 RC. Lemo là checkout local cung cấp qua `LEMO_OPUSCAR_HOME` hoặc fallback `.cache/lemo-opuscar`. |
| `tomhung-v2` | Creative renderer của Studio. [`render.py`](experiments/phase16/render.py) gọi [`studio.mjs`](experiments/phase14c/studio.mjs), dùng [`page.tsx`](experiments/phase16/page.tsx), browser trace và FFmpeg. | Tuyến thay thế qua cùng CLI, giữ để mở và chạy dự án v2.0. |
| `cosmic-motion-v1` | Remotion với [`src/index.ts`](src/index.ts), [`src/Root.tsx`](src/Root.tsx), composition `Demo` và 2D/2.5D xác định theo frame. | Render dự án Shorts cũ qua `npm.cmd run produce`. CLI `produce` còn phục vụ speech và compile trên tuyến Native. |
| `Cinematic16x9` | Remotion + `@remotion/three`, React Three Fiber và Three.js. | Tuyến long-form HD-2D 1920×1080, kiểm thử WebGL riêng. |
| Style Explorer | Vite và Remotion Player. | Xem mẫu motion/style và chạy build Explorer. |

### Dependency được khai báo và bản cài quan sát được

| Nhóm | Dependency và phiên bản |
|---|---|
| Host Windows | Node.js 22.23.4, npm 10.9.9, Python 3.14.3 điều phối, Python 3.12.10 trong `.venv-audio`, Chrome 158.0.8127.109, Git, PowerShell, FFmpeg/FFprobe. Bản FFmpeg đo được `2026-09-28-git-84779ade26`. |
| Studio Node | React/React DOM 19.2.0, Remotion 4.0.549 với `@remotion/captions`, `cli`, `media-utils`, `noise`, `paths`, `player`, `three` và `transitions` cùng phiên bản. React Three Fiber ^9.8.2, Three.js ^0.187.0, Zod 4.6.7. |
| Node cho phát triển và browser | TypeScript ^5.9.0, Vite ^7.3.8, `@vitejs/plugin-react` ^5.1.0, Playwright Core 1.63.0, và kiểu TypeScript của Node/React/React DOM/Three.js. [Lockfile npm](package-lock.json) ghi dependency bắc cầu. Checkout Lemo có lockfile riêng và Playwright Core 1.63.0. |
| Môi trường âm thanh | [`requirements.txt`](scripts/audio/requirements.txt) ghim VieNeu 3.8.7, stable-ts 2.19.1, faster-whisper 1.2.1, CTranslate2 4.9.1, openai-whisper 20250625, Transformers 4.57.6, huggingface-hub 0.36.2, Gradio 6.17.3 và psutil 7.2.2. Lời đọc dùng preset Xuân Vĩnh của VieNeu v3 Turbo, căn lời qua pipeline Whisper local. |
| Mix và QA phía điều phối | NumPy 2.4.2 cho phối âm, Pillow 12.1.1 tạo contact sheet, OpenCV 5.0.0.93 giải mã và phân tích khung hình. `psutil` dùng để đo tiến trình. |

## Tệp được pipeline tham chiếu trực tiếp

Danh sách theo những chặng chính của CLI v3.0. Các wildcard dưới đây biểu thị tập tin theo tập hoặc theo module.

| Chặng | Tệp đầu vào hoặc điểm gọi |
|---|---|
| Điều phối, cache, khóa | `package.json`, `package-lock.json`, `experiments/phase16/topic.py`, `originate.py`, `paths.py` cùng thư mục, và `experiments/phase14c/measure.py`. `memory/production-defaults.json` nhận diện điều kiện thời lượng, `memory/tomhung-channel.json` cung cấp lịch sử kênh. |
| Mở ticket, kiểm kịch bản, chọn hướng | `.cache/tomhung-production/topics/<slug>/topic.json` và `editorial.json` trong cùng ticket theo đường dẫn mặc định. `experiments/phase16/compile-topic.mjs`, `editorial-qa.mjs`, `story.mjs`, `select-direction.mjs`. Các tài liệu nguồn, claim và hook được tạo vào project của tập. |
| Speech và timing | `experiments/phase15/episodes/production.py` gọi `experiments/phase14c/voice-bridge.py`, `apply-events.py` và `scripts/production/studio-cli.ts` qua npm. `scripts/audio/local.py`, `src/audio/tts/tomhung-voice-profile.json`, các registry và preset giọng local phục vụ tổng hợp, căn lời và kiểm tra quyền giọng. `vo.manifest.json` và `timeline.json` là đầu vào tiếp theo. |
| Phụ đề | `experiments/phase16/captions.mjs`, `display-captions.mjs`, `native-subtitles.mjs`. Dữ liệu đầu vào gồm timeline đã căn lời, spec của tập và `displayPhrases` trong editorial. Ticket cũ có thể cung cấp `display-caption-edits.json`. |
| Native layout, camera, asset | `experiments/phase16/native_backend.py`, `experiments/phase17a/{lemo-lock.json,index.html,stage.mjs,inspect.mjs,asset-index.json,lib/*.mjs}`, `film.mjs` và `film-modules/*.mjs` trong ticket, `core/render/video.mjs` trong checkout Lemo. Mốc frame được chuyển qua `timing.json`. |
| Pipeline asset cho v2.0 | `experiments/phase15/plan-spec.mjs` tạo spec đã resolve và có thể dùng recipe asset của ticket. `experiments/phase16/render.py` gọi `experiments/phase14c/studio.mjs` để dựng spec hình theo stage Phase 16. |
| Music, SFX, license | `assets/audio.registry.json`, tài nguyên đã đăng ký trong `public/{sfx,bgm,ambience}/`, `experiments/phase16/sound/{direct.py,score.py,masking.py,music-gate.ts,voice.py}`, `score-registry.json` được tạo local. `native-events.json` đưa mốc chuyển động vào phối. `sound-override.json` là đầu vào tùy chọn theo tập. |
| Render QA và bàn giao | `experiments/phase16/certify.py` và `delivery.py` đọc preview MP4, timeline, render receipt, subtitle QA và license evidence. `topic.py` kiểm `checkpoint.json`, `preview-evidence.json`, `semantic-qa.json`, `qa-report.json`, `music-license-gate.json` và `approval.json` trước master. |

Các biến `TOMHUNG_RESOURCE_ROOT`, `TOMHUNG_TOPIC_CACHE` và `TOMHUNG_TOPIC_OUT` cho phép worktree dùng tài nguyên, cache và đầu ra theo workspace. Những vị trí này phụ thuộc cấu hình máy, và đường dẫn cụ thể của môi trường ngoài repo được lược khỏi báo cáo công khai.

## Skill và tài liệu hướng dẫn

- [Skill chủ `$tomhung-production`](.agents/skills/tomhung-production/SKILL.md), [Quick Start v3.0 RC](experiments/phase16/TOMHUNG_QUICK_START.md) và [Quick Start v2.0](docs/TOMHUNG_QUICK_START.md).
- [Danh mục skill](docs/SKILL_INVENTORY.md) và [thư mục skill chuyên môn](skills/) cho science research, storytelling, script, Hook, camera, diễn xuất, motion, giọng, sound design, subtitle, QA và chuẩn bị xuất bản.
- [Kiến trúc v3.0 RC](experiments/phase17b/PRODUCTION_V3_ARCHITECTURE.md), [cài đặt Native ghim](experiments/phase17a/README.md) và [API viết film](experiments/phase17a/authoring.md).
- [Production CLI](docs/PRODUCTION_CLI.md), [Contributor rules](AGENTS.md), [quyền nhạc](docs/TOMHUNG_MUSIC_RIGHTS.md) và [bằng chứng quyền preset giọng](experiments/phase16/sound/VOICE_EVIDENCE.md).

## Thư mục experiment trong Git

| Thư mục | Vai trò hiện tại |
|---|---|
| [`phase14b`](experiments/phase14b/) | Cinematic World Engine, asset foundation và benchmark nội bộ. Có liên đới với họ runtime v2.0. |
| [`phase14c`](experiments/phase14c/) | Universal scene/asset engine, `voice-bridge.py`, `measure.py` và công cụ áp sự kiện. Tuyến Native hiện dùng lại cầu nối và đo tiến trình. |
| [`phase14d`](experiments/phase14d/) | Tinh chỉnh và kiểm định chất lượng cinematic, thuộc họ v2.0. |
| [`phase15`](experiments/phase15/) | Asset factory, Cinematic Camera, và lớp speech/compile được cả v2.0 lẫn Native sử dụng. |
| [`phase16`](experiments/phase16/) | CLI hằng ngày, originality, phụ đề, audio/license, renderer v2.0, adapter Native, QA, release. |
| [`phase17a`](experiments/phase17a/) | Native stage và module hình gốc, asset index, lock Lemo, test và tập mẫu. |
| [`phase17b`](experiments/phase17b/) | Năm tập validation, batch runner và fixture cache/master. Phase 17C chỉnh editorial tại đây và chỉnh chương trình trong `phase16/`. |

Phase 14A chủ yếu hiện diện dưới dạng checkout và đầu ra benchmark cục bộ. Vòng review 17C nằm trong `out/phase17c-review/`.

## Dung lượng cục bộ

Đo tổng kích thước logic của tệp theo metadata. Phép đo bỏ qua junction, symlink và các reparse point khác khi duyệt. `.venv-audio` được đo một lần ở đích junction và ghi riêng. Số byte có thể chênh lệch với dung lượng phân bổ vật lý trên ổ do nén hoặc hardlink. Các nhóm con nằm trong tổng của thư mục cha.

| Thư mục | Dung lượng | Byte | Reparse point đã bỏ qua | Lỗi đọc |
|---|---:|---:|---:|---:|
| `out` | 29.12 GiB | 31,269,538,237 | 41 | 0 |
| `.cache` | 9.62 GiB | 10,325,276,008 | 15 | 0 |
| `.venv-audio` (đích junction, đo riêng) | 5.37 GiB | 5,763,492,142 | 0 | 0 |
| `node_modules` | 2.14 GiB | 2,303,081,964 | 0 | 0 |
| `public` | 801.74 MiB | 840,683,236 | 0 | 0 |
| `.venv-reference` | 253.82 MiB | 266,144,792 | 0 | 0 |
| `.git` | 124.06 MiB | 130,089,812 | 0 | 0 |
| `projects` | 14.19 MiB | 14,879,022 | 0 | 0 |
| `src` | 1.46 MiB | 1,526,322 | 0 | 0 |
| `experiments` | 1.35 MiB | 1,416,212 | 0 | 0 |
| `docs` | 902.47 KiB | 924,125 | 0 | 0 |
| `scripts` | 805.40 KiB | 824,730 | 0 | 0 |
| `tests` | 592.96 KiB | 607,190 | 0 | 0 |
| `assets` | 123.50 KiB | 126,469 | 0 | 0 |
| `contracts` | 116.45 KiB | 119,249 | 0 | 0 |
| `skills` | 51.11 KiB | 52,341 | 0 | 0 |
| `.agents` | 49.10 KiB | 50,283 | 0 | 0 |
| `memory` | 34.38 KiB | 35,207 | 0 | 0 |
| `fixtures` | 15.28 KiB | 15,642 | 0 | 0 |

### Nhóm con lớn và đầu ra của RC

| Thư mục | Dung lượng | Byte | Reparse point đã bỏ qua | Lỗi đọc |
|---|---:|---:|---:|---:|
| `out/phase14c-worktree/` | 1.90 GiB | 2,036,208,263 | 4 | 0 |
| `out/phase17c-worktree/` | 1.90 GiB | 2,035,006,445 | 8 | 0 |
| `out/phase16c-worktree/` | 1.85 GiB | 1,987,903,022 | 4 | 0 |
| `out/phase13b/` | 1.76 GiB | 1,890,435,318 | 0 | 0 |
| `out/phase17b-worktree/` | 1.61 GiB | 1,726,660,320 | 4 | 0 |
| `out/phase16b-worktree/` | 1.48 GiB | 1,593,192,322 | 4 | 0 |
| `out/phase16-new-worktree/` | 1.01 GiB | 1,083,988,229 | 4 | 0 |
| `out/phase15-benchmark/` | 943.97 MiB | 989,826,319 | 4 | 0 |
| `out/phase16-worktree/` | 917.38 MiB | 961,946,257 | 1 | 0 |
| `out/phase15-worktree/` | 907.47 MiB | 951,555,664 | 1 | 0 |
| `out/phase14d-worktree/` | 907.24 MiB | 951,306,682 | 1 | 0 |
| `out/explorer/` | 803.80 MiB | 842,842,863 | 0 | 0 |
| `out/review-bundles/` | 802.43 MiB | 841,408,357 | 0 | 0 |
| `out/phase11c-benchmarks/` | 766.21 MiB | 803,425,708 | 0 | 0 |
| `out/tomhung-ep01-last-guest/` | 657.32 MiB | 689,246,773 | 0 | 0 |
| `out/deliveries/` | 140.59 MiB | 147,420,519 | 0 | 0 |
| `out/phase17b-review/` | 126.28 MiB | 132,415,242 | 0 | 0 |
| `out/phase17c-review/` | 81.95 MiB | 85,928,010 | 0 | 0 |
| `.cache/phase16b-run/` | 1,017.92 MiB | 1,067,362,631 | 0 | 0 |
| `.cache/render-segments/` | 1,003.63 MiB | 1,052,379,582 | 0 | 0 |
| `.cache/phase14b-run/` | 663.00 MiB | 695,208,446 | 1 | 0 |
| `.cache/phase17a-studio/` | 654.82 MiB | 686,624,270 | 4 | 0 |
| `.cache/phase16c-run/` | 567.08 MiB | 594,627,698 | 0 | 0 |
| `.cache/phase16-run/` | 543.84 MiB | 570,253,055 | 0 | 0 |
| `.cache/phase17b-runtime/` | 527.55 MiB | 553,171,500 | 0 | 0 |
| `.cache/phase15-run/` | 517.99 MiB | 543,147,531 | 0 | 0 |
| `.cache/phase14a-lemo-native/` | 300.75 MiB | 315,354,875 | 0 | 0 |
| `.cache/audio-tts/` | 194.13 MiB | 203,556,610 | 0 | 0 |
| `.cache/tomhung-production/` | 115.50 MiB | 121,114,273 | 0 | 0 |
| `.cache/phase17c-runtime/` | 112.31 MiB | 117,764,524 | 1 | 0 |
| `.cache/audio-align/` | 1.44 MiB | 1,509,719 | 0 | 0 |
| `public/audio/` | 707.37 MiB | 741,732,148 | 0 | 0 |
| `public/bgm/` | 51.81 MiB | 54,321,544 | 0 | 0 |
| `public/ambience/` | 32.59 MiB | 34,176,176 | 0 | 0 |
| `public/sfx/` | 9.97 MiB | 10,453,368 | 0 | 0 |

Hai kho model dưới đây nằm ở đích junction ngoài workspace và được đo riêng. Chúng nằm ngoài tổng dung lượng `.cache/` trong bảng trên.

| Đường dẫn logic | Dung lượng đích | Byte |
|---|---:|---:|
| `.cache/huggingface/` | 928.32 MiB | 973,409,042 |
| `.cache/speech-models/` | 279.57 MiB | 293,146,655 |

## Worktree và branch

Git ghi nhận 22 worktree. Commit và trạng thái dưới đây là ảnh chụp trước commit inventory.

| Worktree | Branch | HEAD |
|---|---|---|
| `.` | `main` | `2acde7d` |
| `.cache/fair-tomhung-lemo-v2/studio/` | Detached HEAD | `2acde7d` |
| `.cache/phase14b-worktree/` | `experiment/phase14b-cinematic-world` | `cb3ff86` |
| `.cache/phase17a-studio/` | `experiment/phase17a-lemo-native-integration` | `4cda7f0` |
| `out/phase14c-worktree/` | `experiment/phase14c-universal` | `6cb2b80` |
| `out/phase14d-worktree/` | `experiment/phase14d-cinematic-quality` | `210d48b` |
| `out/phase15-assets/` | `experiment/phase15-assets-worker` | `e9bcc97` |
| `out/phase15-benchmark/` | `experiment/phase15-benchmark-worker` | `1305454` |
| `out/phase15-camera/` | `experiment/phase15-camera-worker` | `f29f86f` |
| `out/phase15-worktree/` | `experiment/phase15-mega-asset-library` | `0e91952` |
| `out/phase16-audio-worktree/` | `experiment/phase16-sound-worker` | `7c8a66e` |
| `out/phase16-b-worktree/` | `experiment/phase16-b-revisions` | `caf99f8` |
| `out/phase16-new-worktree/` | `experiment/phase16-new-episodes-worker` | `d5664ed` |
| `out/phase16-worktree/` | `experiment/phase16-originality-director` | `d0149ec` |
| `out/phase16b-worktree/` | `experiment/phase16b-release-candidate` | `4baa4fd` |
| `out/phase16c-worktree/` | `experiment/phase16c-release-candidate` | `54432f4` |
| `out/phase17a-verification/` | Detached HEAD | `4cda7f0` |
| `out/phase17b-worktree/` | `experiment/phase17b-production-v3` | `117ef47` |
| `out/phase17c-worktree/` | `experiment/phase17c-editorial-release` | `bc7c472` |
| `out/tomhung-v11-rollback/` | Detached HEAD | `ad33c74` |
| `../studio-audio/` | `worker/audio` | `fd80647` |
| `../studio-visual/` | `worker/visual` | `644616d` |

Có 20 branch cục bộ. Các branch gắn worktree đã liệt kê ở trên. Branch cục bộ chưa gắn worktree trong ảnh chụp gồm:

- `rollback/tomhung-production-v1.1-before-v2.0` tại `ad33c74`.

Remote-tracking refs quan sát trong checkout gồm `origin/experiment/phase17a-lemo-native-integration`, `origin/experiment/phase17b-production-v3`, `origin/experiment/phase17c-editorial-release`, `origin/main`.

## Thành phần cần xác minh trước một đợt cleanup riêng

| Thành phần | Dấu hiệu trong phạm vi rà soát | Việc cần kiểm tra thêm |
|---|---|---|
| `experiments/phase16/benchmark.py`, `comparisons16b.py`, `review16c.py` và `experiments/phase17a/showcase.py` | Các entrypoint benchmark, so sánh, tập mẫu chạy riêng. `topic.py` có tuyến điều phối production riêng. | Tra cứu lệnh trong hồ sơ nghiệm thu và khả năng chạy lại các bản đã bàn giao. |
| `out/*-review`, `out/*-benchmark*` và các cache phase cũ | Chủ yếu là đầu ra tái lập, hồ sơ người dùng đã duyệt và dữ liệu kiểm định. Một số test đang dùng fixture từ `out/`, ví dụ demo preview và audio Phase 12. | Kiểm kê consumer theo test, checksum và yêu cầu lưu trữ trước khi xem xét di chuyển. |
| Worktree song song của Phase 15 và 16, worktree rollback và worktree detached | Làm nhiệm vụ thử nghiệm, nghiệm thu hoặc phục hồi. Một số môi trường local có thể chia sẻ tài nguyên bằng junction. | Đối chiếu nhánh đã push, thay đổi local, junction, dữ liệu sinh ra và khả năng tái lập. |
| `.venv-reference`, Gradio và `ref:analyze` | Thuộc nhóm phân tích tham chiếu hoặc tiện ích audio. `topic.py` đi qua CLI và bộ tổng hợp local. | Rà công cụ phân tích, UI, import động và quy trình thiết lập trước khi kết luận dependency dư. |
| `tomhung-v2`, Remotion, `phase14c/voice-bridge.py`, `phase15/episodes/production.py`, registry và asset cũ | Có đường gọi trực tiếp ở tuyến v2.0, speech/compile Native hoặc long-form. | Bảo toàn để phục vụ các tuyến đang chạy và khả năng rollback. |

Việc rà soát dựa trên cấu hình, điểm gọi và tài liệu trong checkout. Import động, lệnh thủ công và tham chiếu từ các worktree khác cần kiểm chứng riêng trước khi xác định một thành phần có thể bỏ.
