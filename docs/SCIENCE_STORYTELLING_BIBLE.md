# Science Storytelling & Pacing Bible

**Scope:** Narrative architecture, visual beat engineering, and pacing rules for 45–60s science explainers with TomHưng.

---

## 1. Narrative Core (No Disconnected Fact Slides)

Every episode answers **one central question** through an unbroken causal chain rather than reading trivia bullets:
- **Eight Reusable Archetypes:**
  1. `what-if` (e.g., *"Nếu Mặt Trời biến mất ngay lúc này..."*)
  2. `mystery` (e.g., *"Vì sao bầu trời không tối ngay lập tức?"*)
  3. `paradox` (e.g., *"Sao Kim xa hơn Sao Thủy nhưng lại nóng hơn?"*)
  4. `scale-comparison` (e.g., *"Trái Đất bằng viên bi thì Mặt Trời lớn cỡ nào?"*)
  5. `scientific-journey` (following a photon or falling probe)
  6. `cause-and-effect` (e.g., *"Khóa thủy triều khiến Mặt Trăng quay đồng bộ"*)
  7. `misconception-correction` (debunking *"Mặt Trăng không tự quay"* or *"hố đen hút mọi thứ tức thì"*)
  8. `discovery` (observing phenomenon -> zooming into hidden mechanism)

### Flexible ~50s Narrative Spine (Heuristic, Not Rigid Clock)
- **0–3s Hook:** Immediate visual contrast + central question/paradox (zero long logo bumper).
- **3–10s Setup:** Ground the premise, clarify thought-experiment assumptions (`CL-01`), introduce TomHưng's physical prop or scene question.
- **10–25s Discovery:** First core scientific mechanism shown dynamically in motion + aligned anchor readout.
- **25–40s Escalation:** Causal chain deepens (gravity wave -> tangent escape -> Moon darkness -> ocean insulation).
- **40–47s Visual Payoff:** Unifying visual revelation answering *why* at an emotional or tactile human scale.
- **47–55s Takeaway / Loop:** Crisp memorable closing thought tying back to the opening question.

---

## 2. Visual Beat Architecture

One spoken sentence can span **multiple visual beats**, and two rapid clauses can share **one continuous beat**:
- **What IS a Semantic Visual Beat:** A meaningful change in `characterGesture`, `cameraAction`, `objectMovement`, `textReveal`, `measurementReveal`, `scientificTransformation`, `reaction`, `transition`, or `payoff` that delivers **new comprehension or redirects attention**.
- **What is NOT a Semantic Beat:** Starfield drift, progress bar advancement, karaoke word highlighting, and passive `idle-float` / `idle-breathe` loops. QA strips these out when auditing visual progression!

### Narrative Prohibitions
1. Never leave TomHưng frozen after voice ends (`unexplainedIdle >= 2.0s` flags Pacing QA).
2. Never put full narration sentences into giant on-screen paragraphs; use visual metaphor + concise keywords.
3. Never hide simulation assumptions (thought experiments, two-body approximations, non-to-scale diagrams).
4. Keep intentional contemplative holds (`0.4–1.2s`) around major payoffs and label them explicitly via `intentionalHoldReason`.
