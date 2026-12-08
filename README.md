# Animation Studio — v0.1
MVP nguyên bản, 2D SVG + React + TypeScript + Remotion. Demo 12 giây, 1080x1920, 30 fps; ba cảnh dùng chung nhân vật. Caption prototype có timestamp giả lập thủ công; chưa có giọng nói; có SFX tổng hợp nguyên bản minh họa sự kiện và chưa phải pipeline 60 giây.

## Chạy Windows (PowerShell)
Cài Node.js LTS và Git. Giải nén thư mục, mở bằng Antigravity, terminal tại thư mục chứa package.json:
```powershell
npm ci
npm test
npm run typecheck
npm run studio
# sau khi duyệt: 
npm run render
```
Nếu chưa có package-lock.json, dùng npm install thay npm ci.

## Thay đổi mẫu
- projects/demo/brief.json: shot, thứ tự, thời lượng, caption word timing, event.
- assets/registry.json: màu, character/motion/background registry.
- src/engine: validation và pose theo frame.
- src/Film.tsx: bố cục SVG, nhân vật, caption, SFX.
- public/sfx/: hai âm thanh thử nghiệm tự tổng hợp; tái tạo bằng python scripts/make_sfx.py.
- docs/TEAM.md: giao việc cho 2 Codex và 1 Antigravity.
- docs/ROADMAP.md: các bước tích hợp tiếp theo và nguồn nghiên cứu.
Không đưa credential hoặc API key vào git. Kiểm tra license Remotion và tài nguyên trước sản xuất thương mại.

## Trạng thái kiểm chứng
Node 24, npm 11, Remotion 4.0.549: 5 unit tests và TypeScript check đạt.
Môi trường chạy thử cần Chromium cục bộ vì tải browser mặc định bị chặn; đây là vấn đề môi trường, không phải bước cài đặt bắt buộc trên Windows.
Nếu Windows không tải browser mặc định, dùng `npx remotion browser ensure` hoặc thêm `--browser-executable="C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"` vào lệnh render (chỉnh theo đường dẫn thực tế).
