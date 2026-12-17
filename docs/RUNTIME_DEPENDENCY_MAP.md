# Đường gọi runtime TomHưng

Bản đồ gốc Phase 18 được đối chiếu lại trong bảo trì Phase 23. Đối chiếu [CLI](../package.json) và [hướng dẫn hiện hành](TOMHUNG_QUICK_START.md) trước khi thay đổi đường dẫn. Inventory import/literal path không chứng minh vắng consumer động; giữ module chưa xác minh, test fixture và tuyến rollback.

## Sản xuất hằng ngày

| Chặng | Static, dynamic và dữ liệu quyết định |
|---|---|
| CLI và checkout | `package.json` chạy `python -X utf8 experiments/phase16/topic.py`. `topic.py` import `originate`, `paths`, `delivery`. Production v3.2 mặc định `lemo-native`. Chọn rõ `tomhung-v2` khi mở ticket v2 trên main. `memory/production-defaults.json` khai báo release trong `productionRelease`. |
| Ticket và originality | `topic.py` lấy `topic.json`, `editorial.json`, `film.mjs` theo slug + backend. `channel_index()` nối `memory/tomhung-channel.json` và cache channel. Node gọi `compile-topic.mjs` → `story.mjs` và `editorial-qa.mjs`. Tài liệu nguồn/claim, hook, spec và sound plan đi qua kiểm tra CLI. |
| TTS và forced alignment | `originate.py` thêm `phase15/episodes` vào `sys.path` để gọi `production.py`. `paths.py` trỏ vào `phase14c/measure.py`. `production.py` tải `voice-bridge.py` và `apply-events.py` từ Phase 14C qua `importlib.util.spec_from_file_location`. Nó gọi `npm.cmd run produce` (init/preflight/speech/compile) qua `scripts/production/studio-cli.ts`. Đây là đường gọi Native đang dùng. |
| Tài nguyên audio và model | Studio cần `assets/audio.registry.json`, `assets/visual.registry.json`, `assets/hook-presets.json`, `src/audio/tts/tomhung-voice-profile.json`, `scripts/audio/local.py`, local .venv-audio, model cache, preset Xuân Vĩnh và public audio. `resource_links()` chuẩn bị dependency/model bằng junction, và phục hồi `public/sfx`, `bgm`, `ambience` và audio dùng chung. `vo.manifest.json` và `timeline.json` là đầu vào căn lời. |
| Native dựng hình | `native_backend.py` được nạp theo backend. Kiểm commit và checksum từ `phase17a/lemo-lock.json`, browser và Node/FFmpeg. Dùng `phase17a/index.html`, `stage.mjs`, `inspect.mjs`, `asset-index.json`, `lib/*.mjs` cùng `film.mjs` và `film-modules` của tập. Lệnh render gọi `core/render/video.mjs` trong checkout Lemo. FFmpeg ghép segment và mux. |
| Phụ đề và mix | `display-captions.mjs` → `captions.mjs` và `native-subtitles.mjs`. Biên cụm từ lấy từ timeline. `sound/direct.py` dùng `score.py`, `masking.py`, registry âm thanh, score-registry local và native-events. `voice.py` kiểm cache receipt, preset và model. `music-gate.ts` kiểm license và payload âm thanh. |
| QA, cache và master | `certify.py` kiểm FFprobe, decoded MP4, trace, subtitle, mix và hook. `topic.py` + `delivery.py` khóa preview, manifest, semantic review và phê duyệt theo SHA-256. `originate.py` fingerprint runtime/authoring inputs và dùng checkpoint nếu evidence cùng hash. `approval.json` là điều kiện bắt buộc cho master. |
| v2, Classic, HD-2D | `--visual-backend tomhung-v2` gọi `phase15/plan-spec.mjs` và `phase16/render.py` → `phase14c/studio.mjs` / `phase16/page.tsx`. Classic `produce` dùng Remotion. `src/Root.tsx` khai báo comp `Demo`, `Cinematic16x9` và reel mascot. HD-2D và Explorer vẫn có consumer. |

## Biến môi trường và dữ liệu có liên đới

- Candidate Phase 23 thêm `nativeRenderProfile: phase22b-ready` vào defaults của ticket mới. `topic.py` chọn `scripts/production/native_ready_phase22b.py` → `native-ready-phase22b.mjs` để đợi typography và font trước READY. Ticket cũ giữ profile đã lưu; không sửa checkout Lemo ghim. Motion Continuity QA chạy qua `scripts/qa/motion_continuity.py` trên MP4 đã giải mã. Router `scripts/production/model_routing.py` là entrypoint opt-in riêng, không được import hoặc gọi từ `topic.py`; chỉ chạy khi được yêu cầu rõ ràng.

- `TOMHUNG_RESOURCE_ROOT`, `TOMHUNG_TOPIC_CACHE`, `TOMHUNG_TOPIC_OUT`, `TOMHUNG_SCORE_ROOT`, `TOMHUNG_MIX_STORAGE` phân biệt tài nguyên, ticket/checkpoint, delivery và mix. `LEMO_OPUSCAR_HOME` trỏ checkout Lemo ghim. `PLAYWRIGHT_CHROME` chọn Chrome local. `measure.py` truyền `HF_HOME`, thư mục tạm và cache đo thời gian cho subprocess.
- TTS đã căn lời, Native segment, model, asset, nhạc và license cùng checkpoint cần giữ để resume. Phase 17A C2, 17B và 17C là evidence bảo toàn. Fixtures regression tham chiếu trực tiếp `out/demo-preview.mp4`, `out/phase12/`, dữ liệu video Trái Đất ngừng quay, vo manifest và WAV của các dự án fixture. Thư mục `out/` vừa có đầu ra vừa có đầu vào kiểm thử.
- Build Explorer phát hành các SFX/ambience trong registry mà UI nghe thử, ở đúng URL công khai. Dev server đọc `public/` theo cơ chế Vite thông thường. Render production có bước staging riêng cho tập.
- Compile donor Native giữ WAV đối thoại, ambience và các WAV mà Level 6/Audio QA v2 đọc. Classic/v2 vẫn xuất đủ track thô. Cache full phục vụ được donor. Yêu cầu full cần cả stem QA và track thô. Kiểm tra cấu trúc WAV, tốc độ lấy mẫu, số kênh và đúng số mẫu theo timeline trước khi dùng lại.
- Startup Codex đọc [skill chủ](../.agents/skills/tomhung-production/SKILL.md), route của checkout và memory tối thiểu. Tài liệu chuyên môn, logo/mascot, digest asset và rules legacy được mở theo công đoạn, không cần load toàn bộ danh mục.

## Công cụ riêng và ranh giới cleanup

`phase16/benchmark.py` có lệnh tái lập trong [Quick Start benchmark](../experiments/phase16/QUICK_START.md). `comparisons16b.py`, `review16c.py` và `phase17a/showcase.py` là entrypoint độc lập của nghiệm thu cũ. Giữ chúng để tái lập evidence cho đến khi kiểm tra người dùng và retention. Phase 17B có test/fixture batch, cache và master, nên toàn bộ phase này không phải ứng viên gỡ.

Vòng Phase 18 không di chuyển file runtime hay loại dependency. Những kết luận ở đây dựa trên caller đã quan sát, dynamic import, cấu hình, đường dẫn tài nguyên và test; consumer chưa xác minh vẫn cần giữ.
