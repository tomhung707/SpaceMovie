# Model routing cho TomHưng Production v3.2

Phase 22 là thử nghiệm opt-in trên nhánh `experiment/phase22-model-routing`. Các lệnh `npm.cmd run tomhung` tiếp tục xử lý ticket, VieNeu-TTS, forced alignment, Lemo Native, thumbnail, QA, human approval và Music License Gate. Sau khi yêu cầu Phase 22, coordinator mở tài liệu này tại bước cần chia việc, kiểm chứng và tích hợp từng đề xuất vào ticket hiện hành.

## Phân tuyến

| Cấp | Mặc định thử nghiệm | Công việc |
| --- | --- | --- |
| 0 | Script v3.2 | Asset lookup, kiểm trùng và cache, TTS, audio, phụ đề, render, QA kỹ thuật, quản lý file, SHA-256, đóng gói và bàn giao. Router kiểm và ghim SHA-256 của bằng chứng do lệnh hiện hành tạo. |
| 1 | Luna `gpt-6-luna`, `medium` | Điều phối, lập kế hoạch, nghiên cứu đơn giản, chọn asset hoặc motion có sẵn, cảnh đơn giản, metadata, thumbnail thường và chỉnh sửa nhỏ. |
| 2 | Terra `gpt-6.1-terra`, `medium` | Kịch bản, hook, storyboard, chỉ đạo sáng tạo, animation, diễn xuất, camera thông thường và visual review. |
| 3 | Sol `gpt-6.2-sol`, `high` | Khoa học khó, kỹ thuật mới, camera hoặc chiều sâu phức tạp, hình học mới, lỗi render khó và continuity phức tạp. Có thể chọn thẳng khi tín hiệu đòi hỏi. |

Danh sách task và cài đặt model nằm trong [cấu hình thử nghiệm](../memory/model-routing-policy.json). Thay đổi bản sao bằng `--policy` để kiểm thử các ID và effort đã xác minh. Kết quả route giải thích cấp đã chọn. Model và effort do CLI thực sự báo được ghi riêng với phần CLI nhận yêu cầu.

- `economy` đưa task sáng tạo thông thường xuống Luna khi asset, motion và recipe đã đủ và yêu cầu suy luận sáng tạo ở mức thấp.
- `balanced` dùng cấp mặc định của công việc, hạ task camera hoặc zoom về Terra khi recipe có sẵn đáp ứng phạm vi và nâng thẳng lên Sol nếu tín hiệu thật sự phức tạp.
- `cinematic` ưu tiên Terra cho nhịp quan trọng và Sol khi nhịp đó cần suy luận sáng tạo cao mà thiếu recipe phù hợp.
- `single-model` dùng alias cấu hình ở `singleModel` cho tất cả task cần model. Script vẫn ở cấp 0. Có thể chọn chế độ này khi tạo plan hoặc dùng workflow v3.2 hiện hành khi môi trường chưa chạy được router.

## Tạo plan nhỏ

Gộp từng nhóm có chung ngữ cảnh, ví dụ hook với nhịp kết hoặc camera với continuity. Với clip có recipe đủ dùng, coordinator có thể xử lý nhóm đó trong task cùng cấp. Cấp 0 vẫn chạy bằng lệnh v3.2 hiện hành. Chỉ đưa brief, tiêu chí chấp nhận, đoạn đặc tả cảnh, asset ID, hợp đồng cụ thể và bằng chứng QA cần dùng. Worker chạy tuần tự, mỗi lượt là một phiên CLI mới và nhận prompt giới hạn byte. Worker xuất JSON và các quyết định hoặc cảnh báo ngắn.

Lưu ví dụ sau thành `out/phase22-episode-plan.json` và thay thông tin bằng nội dung của tập.

```json
{
  "version": 1,
  "episodeId": "phase22-example",
  "mode": "balanced",
  "tasks": [
    {
      "id": "metadata-copy",
      "kind": "metadata",
      "role": "coordinator",
      "task": "Viết tiêu đề ngắn cho video về bầu trời đêm.",
      "acceptanceCriteria": ["Tiêu đề đúng câu hỏi khoa học và rõ trên điện thoại."],
      "context": {"sceneSpec": ["TomHưng so sánh trời đêm với bức tường đầy sao."]},
      "signals": {
        "complexity": "routine",
        "assetCoverage": "covered",
        "motionCoverage": "covered",
        "recipeAvailable": true,
        "novelty": "low",
        "scientificUncertainty": "low",
        "creativeReasoning": "low",
        "priorCapabilityFailures": 0,
        "criticalBeat": false
      },
      "artifact": {"requiredKeys": ["title"], "stringLimits": {"title": 65}}
    },
    {
      "id": "check-preview-proof",
      "kind": "technical-qa",
      "files": ["out/deliveries/replace-with-actual-ticket/preview-evidence.json"]
    }
  ]
}
```

Các mức complexity là `routine`, `standard` và `complex`. Coverage nhận `covered`, `partial` hoặc `missing`. Novelty, scientific uncertainty và creative reasoning nhận `low`, `medium` hoặc `high`. Thêm `context.qaEvidence` nếu khai báo lỗi năng lực trước đó. Bốn nhóm context đều là danh sách đoạn ngắn. Role mặc định của task cần model là `worker`.

```powershell
python -X utf8 scripts/production/model_routing.py plan out/phase22-episode-plan.json
python -X utf8 scripts/production/model_routing.py run out/phase22-episode-plan.json --output out/phase22-episode
python -X utf8 scripts/production/model_routing.py resume out/phase22-episode-plan.json --output out/phase22-episode
python -X utf8 scripts/production/model_routing.py batch out/phase22-episode/model-routing-report.json --output out/phase22-batch/model-routing-batch-report.json
```

Với mỗi lượt model, router gọi native Codex CLI bằng tài khoản đăng nhập sẵn. Dùng `--executable` nếu binary native thiếu trên PATH hoặc cần chọn đúng bản đã kiểm chứng. Router truyền prompt qua stdin, dùng phiên ephemeral, sandbox read-only, tắt multi-agent, giới hạn thời gian và nhận JSONL cùng schema kết quả. Coordinator xem JSON trong `artifacts/`, đối chiếu khoa học, tiêu chí sáng tạo, asset và QA, rồi đưa phần phù hợp vào ticket. Khi chấp nhận một đoạn, lưu SHA-256 của đề xuất, đường dẫn đích và mọi chỉnh sửa đáng kể. Router xác thực cấu trúc và digest. Đề xuất về cảnh, câu chữ hoặc kỹ thuật cần bước kiểm chứng ngữ nghĩa trước khi áp dụng.

## Sửa, tiếp tục và escalations

`routing-checkpoint.json` ghi trạng thái trước mỗi lượt. `resume` yêu cầu plan và policy cùng hash, kiểm lại các artifact đã chấp nhận và tiếp tục từ task chưa đạt. Một tiến trình giữ khóa mỗi run. Khi artifact cấp 0 chưa tồn tại, tạo bằng lệnh production tương ứng rồi resume.

Mặc định có tối đa một lượt tự sửa cho mỗi task. Chỉ lỗi năng lực cụ thể, sau lượt sửa và với `allowEscalation: true`, mới đi lên một cấp. Router dừng ở cấp 3, hoặc khi chạm giới hạn escalations cấu hình. Artifact sai cấu trúc, worker thất bại, quota, model không khả dụng, transport, thiếu số đo, phiên gián đoạn và lệch model báo cáo đều không tăng cấp. Với gián đoạn, lỗi môi trường, quota, lỗi transport hoặc model không khả dụng, router pause và cho phép một `resume` cùng cấp theo mặc định sau khi nguyên nhân đã được xử lý. Với lỗi cấu trúc hoặc lỗi worker đã hết lượt sửa, coordinator xem báo cáo rồi mở scope mới nếu cần.

## Usage và reuse

`model-routing-report.json` ghi lượt theo vai trò, model và effort yêu cầu, model và effort CLI báo nếu có, token, retry, escalation và thời gian routing. Bản gộp batch nhóm theo model yêu cầu và từ chối tập hoặc ID attempt trùng. Thiếu telemetry thì tổng tương ứng giữ `NOT_AVAILABLE` và có subtotal quan sát được khi phù hợp. Reasoning token nằm trong output theo Phase 20. Số liệu của nhiều model không quy đổi sang quota hay mức tiết kiệm. `--quota` lấy một snapshot toàn tài khoản qua reader Phase 20B nếu endpoint sẵn. Có thể chạy `resume` với `--delivery out/deliveries/<ticket>` để gắn SHA-256 của preview và asset reuse đã đối chiếu. Thêm `--production-seconds` khi có số đo thời gian sản xuất đầy đủ.

Khi Sol giải quyết một kỹ thuật mới hữu ích, cân nhắc yêu cầu `reuseCandidates` trong JSON trả về. Mỗi ứng viên có `id`, `description`, `parameters`, `compatibleScenes`, `detailLevels`, `cameraRequirements`, `example`, `knownLimitations`, `previewReference` và `validationEvidence`. `parameters`, `compatibleScenes` và `detailLevels` là danh sách chuỗi. Router đánh dấu chờ coordinator review. Coordinator đối chiếu thư viện asset, motion và recipe, thử bằng preview phù hợp rồi đăng ký ứng viên có giá trị với chủ sở hữu thư viện. Các task thông thường có thể nhận recipe đã đăng ký qua một đoạn context ngắn.

Kiểm chứng cục bộ bằng `python -X utf8 tests/test_model_routing.py`. Adapter dùng các chế độ headless, JSONL và structured output của Codex. [Tài liệu Codex CLI](https://developers.openai.com/codex/cli/reference/) · [Ví dụ Codex với JSONL](https://developers.openai.com/blog/eval-skills)
