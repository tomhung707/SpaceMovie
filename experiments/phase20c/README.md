# Phase 20C · thử nghiệm riêng trên Production v3.1

`small_benchmark.py` chạy ba điều kiện trong cùng thư mục CLI và giữ JSONL, nội dung trả lời, stdout/stderr ở thư mục case cục bộ. `stable-core.md` cố định lớp dùng chung. `stable_prompt()` đặt chỉ dẫn tác vụ ở giữa và JSON episode ở cuối. `mars_pair.py` chứa brief chung cho cặp mới duy nhất. `bennu.py` thay riêng hàm evidence của B và kiểm tra bằng frame giải mã. Production v3.1 dùng renderer và QA sẵn có.

## Usage cho một delivery hoặc batch

Ví dụ chạy trong worktree thử nghiệm bằng đăng nhập ChatGPT đã xác minh:

```powershell
python -X utf8 experiments/phase20c/production_usage.py compose --task animation-authoring --instruction .cache/episode-46/task.txt --episode .cache/episode-46/episode.json --output .cache/episode-46/author-prompt.txt
python -X utf8 experiments/phase20c/production_usage.py capture --case .cache/episode-46 --id ep46-author-1 --stage storyboard --stage animation-authoring --role worker --cwd . --prompt .cache/episode-46/author-prompt.txt
python -X utf8 experiments/phase20c/production_usage.py episode --id episode-46 --delivery out/deliveries/<id> --receipt .cache/episode-46/ep46-author-1-receipt.json
python -X utf8 experiments/phase20c/production_usage.py batch --delivery out/deliveries/batches/<batch> --episode out/deliveries/<id>/usage-report.json
```

Mỗi lượt có ID duy nhất trong batch. Khi nhiều stage dùng một lượt, truyền nhiều `--stage` để usage vào shared. Cho phép role `coordinator`, `worker`, `shared-batch-overhead`. Với overhead, thêm `--overhead <receipt>` khi tổng hợp batch. Với công việc thực hiện ngoài CLI, bỏ trống receipt của stage đó. Không đọc thư mục phiên toàn tài khoản. Không đưa raw trace, câu trả lời, dữ liệu đăng nhập hoặc media lên GitHub.

## Cảnh Bennu bị lỗi tương phản

```powershell
python -X utf8 experiments/phase20c/bennu.py prepare --original experiments/phase20b/fixtures/B-film.mjs --output .cache/phase20c-render/film.mjs
python -X utf8 -m unittest discover -s experiments/phase20c
```

Chuẩn bị worktree với model, tài nguyên local hợp lệ và cache cảnh Phase 20B. Có thể kiểm tra bản C bằng `experiments/phase20b/render_pair.py` với `--side C`, `--work-root` riêng và donor đã xác minh qua `--common`. Bằng chứng semantic phải gắn với SHA của preview hiện tại.
