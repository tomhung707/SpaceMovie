# LLM Brief Prompt Template (ChatGPT / Gemini)

Use this prompt template to generate structured JSON compatible with `src/brief/prompt-schema.ts` -> `scripts/reference/generate-brief.ts`.

## System / User Prompt
```text
Hãy viết kịch bản video dọc 9:16 (khoảng 60 giây, tiếng Việt tự nhiên, 9–12 cảnh) và xuất DUY NHẤT một khối JSON hợp lệ theo schema dưới đây.

Ràng buộc bắt buộc:
- Tuyệt đối không sao chép nhân vật, thương hiệu hay lời thoại có bản quyền.
- Chỉ dùng các ID đã đăng ký trong hệ thống:
  - style: "stickman-original-v1"
  - character: ["minh"]
  - background: ["room", "street", "desk"]
  - motion: ["idle", "walk", "think", "celebrate"]
  - expression: ["neutral", "worried", "happy"]
  - camera: ["static", "push", "pull", "pan-left", "pan-right"]
  - transitionIn.type: ["cut", "fade", "slide", "wipe"] (cảnh đầu tiên bắt buộc overlapFrames = 0)
  - sfxHints.type: ["footstep", "success"] (không cần thêm footstep thủ công cho motion "walk" vì motion tự phát contact event)
- Tổng lời thoại tiếng Việt khoảng 135–165 từ để đạt nhịp ~60 giây (2.4–2.7 từ/giây).

Định dạng JSON đầu ra:
{
  "schemaVersion": "1.0",
  "id": "slug-khong-dau",
  "title": "TIÊU ĐỀ NGẮN IN HOA (<= 45 ký tự)",
  "targetDurationSec": 60,
  "style": "stickman-original-v1",
  "seed": 42,
  "speakingRateWps": 2.5,
  "scenes": [
    {
      "id": "s01",
      "narration": "Câu thoại tiếng Việt ngắn, tự nhiên.",
      "background": "room",
      "character": "minh",
      "motion": "think",
      "expression": "worried",
      "camera": "push",
      "transitionIn": { "type": "cut", "overlapFrames": 0 }
    }
  ]
}
```

## Compile Command
```powershell
npm.cmd run brief:generate -- path\to\llm-output.json out\my-60s-project
npm.cmd run qa:report -- out\my-60s-project\brief.json --out=out\my-60s-project\qa
```
