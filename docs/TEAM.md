# Team 3 AI — phân công giai đoạn 1
Dùng repo Git chia worktree, mỗi agent có branch. Antigravity làm lead. Không cần orchestrator phức tạp trước khi kiểm chứng giao việc. Đây là hướng dẫn, không tự đăng nhập tài khoản của người dùng.
## Khởi tạo (ở thư mục dự án, sau khi đã kiểm tra file)
```powershell
git init -b main
git add .
git commit -m "Initial 2D animation prototype"
git worktree add ../studio-visual -b worker/visual
git worktree add ../studio-audio -b worker/audio
```
Mở hai terminal riêng; mỗi tài khoản Codex sử dụng CODEX_HOME riêng bên ngoài repo, đăng nhập đúng tài khoản sở hữu/quyền sử dụng. Không sao chép auth.json, không tự luân chuyển để né hạn mức.
## Hợp đồng làm việc
- Antigravity: sở hữu contract/schema, docs, integration, review và task queue. Khóa schema trước khi giao việc; mọi thay đổi contract yêu cầu báo lead.
- Codex A (studio-visual): sở hữu src/engine/motion.mjs, assets, render nhân vật/cảnh; ưu tiên rig chuẩn, thêm hành động, reusable scene. Chưa đổi contract.
- Codex B (studio-audio): tạo src/audio/, scripts/audio/, tests/audio/; tích hợp VieNeu-TTS V3 Turbo qua adapter local, cache per utterance, timestamp tiếng Việt, SFX từ event; không sửa src/Film.tsx trực tiếp trước khi thống nhất giao diện.
- Mỗi worker báo branch, commit, file đổi, lệnh test/kết quả, giới hạn chưa kiểm thử.
- Lead xem diff, chạy tests, typecheck, preview và chỉ merge khi đúng. Không push tự động.
## Prompt cho Antigravity
Bạn là lead Animation Studio. Đọc AGENTS.md, docs/ROADMAP.md và docs/TEAM.md. Mục tiêu kế tiếp là short 60 giây nguyên bản, kiểu 2D SVG. Giữ Remotion làm runtime duy nhất. Giao hai worker theo quyền sở hữu, kiểm tra hợp đồng trước, kiểm thử hình ảnh và audio sau. Không tự cài plugin chưa kiểm tra, không bỏ qua quyền an toàn. Nếu chưa có cầu MCP, phối hợp qua hai worktree và báo cáo commit.
