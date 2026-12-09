# Character Bible — TomHưng (`tomhung-v1`)

> **Trạng thái:** **LOCKED v1.0.0 (Approved 2026-12-09)** — Đã duyệt & khóa chính thức sau Phase 6A.
> - **Visual Lock:** `caa41f9` (merged `1cd079f`) · `tomhung-v1` (`64x96` nearest-neighbor, 6 hướng, `hood: up/down`, 6 biểu cảm, la bàn chữ `T`)
> - **Audio Lock:** `10e40ff` (merged `bc8abb0`) · `voice-tomhung` (preset `Xuân Vĩnh`, `pnnbao-ump/VieNeu-TTS-v3-Turbo@b5daee790bf7f94da74232259b4d8388dd2b80a7`, 5 sắc thái cảm xúc)
> - **Story Engine Lock:** `d5e4000`
>
> Không được tự ý thay đổi thiết kế, bảng màu hay chất giọng `tomhung-v1` + `voice-tomhung` giữa các tập phim.

---

## 1. Hồ sơ nhân vật (Core Identity)
- **Character ID cố định:** `tomhung-v1`
- **Voice ID cố định:** `voice-tomhung` (`locked: true`, `lockVersion: "1.0.0"`, tách biệt hoàn toàn với `narrator-vi-cinematic`)
- **Concept Reference:** `docs/references/tomhung-concept.jpg`
- **Style Bible nền tảng:** `docs/HD2D_STYLE_BIBLE.md` (`cinematic-pixel-v1`, chuẩn `64x96` nearest-neighbor)
- **Vai trò:** Nam lữ khách trẻ / Nhà điều tra lãng du chuyên giải mã những truyền thuyết, lời nguyền và bí ẩn dân gian trong thế giới fantasy.
- **Tính cách cốt lõi:** Tò mò, thông minh, tốt bụng, giàu lòng trắc ẩn nhưng đôi khi liều lĩnh khi đứng trước sự thật bị che giấu.

---

## 2. Đặc điểm tạo hình bất biến (Visual Invariants)

1. **Tóc & Gương mặt:**
   - Tóc nâu đen hơi rối, mái xõa tự nhiên có chỏm tóc nhọn tạo silhouette nhận diện ngay cả trong bóng tối (`#3D2B22` nền tối, `#5A3E2E` highlight).
   - Da ấm sáng (`#DFB189`), đường viền pixel tối sạch (`#222335`), mắt to biểu cảm có điểm bắt sáng rõ.
2. **Áo choàng & Khăn quàng:**
   - **Áo choàng xanh teal sẫm** (`#254A54`, bóng `#1A343B`, viền sáng `#366673`) phủ qua vai tới ngang bắp đùi.
   - **Viền hoa văn hình học vàng đồng** dọc theo gấu áo choàng trước/sau + **họa tiết hình thoi vàng đồng** ở lưng áo choàng (nhìn rõ ở góc `back`).
   - **Khăn quàng cổ vàng nghệ có tua rua** (`#D79D3B`, bóng `#A97524`) quấn gọn quanh cổ, hai vạt rủ lệch bên vai/lưng bay nhẹ theo chuyển động.
   - **Biến thể mũ trùm (`hood`):**
     - `hood: "down"` (mặc định): mũ áo choàng gập ra sau vai, lộ rõ mái tóc nâu đen rối.
     - `hood: "up"`: mũ trùm xanh teal kéo kín đỉnh đầu, vành mũ tạo bóng đổ nhẹ lên trán và vẫn để lộ phần tóc mái đặc trưng phía trước.
3. **Trang phục bên trong, Túi & Giày:**
   - Áo sơ mi màu yến mạch xắn tay ngang khuỷu (`#DAC8AD`).
   - Thắt lưng da nâu khóa đồng, quần vải sẫm (`#3C3534`).
   - **Ủng da nâu cao cổ buộc dây** (`#6B452C`).
   - **Túi đeo chéo bằng da nâu** bên hông trái (`#6B452C`), quai chéo vắt từ vai phải sang hông.
4. **Phụ kiện nhận diện (Signature Gear):**
   - **La bàn đồng cổ có khắc chữ `T`** (`#C99742`) đeo móc ngay bên hông thắt lưng / túi da; dùng để kiểm tra hướng hoặc phát hiện bất thường trong không gian.
   - **Đèn dầu đồng cổ** phát ánh sáng vàng ấm (`#F4A261` / `#FFD166`), là nguồn sáng chủ đạo dẫn đường trong các cảnh đêm.
   - **Sổ ghi chép bìa da / giấy ngà** để ghi manh mối và phác ký hiệu tại hiện trường.

---

## 3. Bảng màu chuẩn (Swatches)
| Thành phần | Mã Hex | Ghi chú |
| --- | --- | --- |
| Charcoal / Dark Pant & Ink Shadow | `#3D3532` | Quần sẫm & bóng sâu |
| Dark Hair Base | `#3D2B22` | Tóc nâu đen rối |
| Warm Skin | `#DFB189` | Da mặt & cẳng tay |
| Oatmeal Rolled Shirt | `#DAC8AD` | Áo sơ mi trong xắn tay |
| Golden Fringed Scarf | `#D79D3B` | Khăn quàng vàng đặc trưng |
| Deep Teal Cloak | `#254A54` | Áo choàng chính |
| Leather Boots & Satchel | `#6B452C` | Túi đeo chéo & ủng buộc dây |
| Brass Compass (`T`) & Lantern Trim | `#C99742` | Móc la bàn chữ T, khóa thắt lưng, khung đèn |

---

## 4. Góc nhìn, Biểu cảm & Tương tác bắt buộc
- **Sprite Grid:** `64x96` px, bottom-center pivot `(0.5, 1.0)`, `THREE.NearestFilter`.
- **6 Góc nhìn (Directions):** `front`, `back`, `left`, `right`, `three-quarter-left`, `three-quarter-right`.
- **6 Biểu cảm chính (kèm `neutral` & `blink`):**
  1. `happy` / nhẹ nhõm (mắt cong ấm áp, nụ cười mỉm)
  2. `sad` (mày rũ xuống, ánh nhìn trầm lắng)
  3. `scared` (đồng tử mở to, mày nhíu lo âu, giọt mồ hôi nhẹ)
  4. `surprised` (mắt mở tròn, miệng chữ O nhỏ, tia chú ý)
  5. `suspicious` / `focused` (mắt nheo nghi ngờ, một bên mày nhếch)
  6. `determined` (ánh mắt sắc, đôi mày xếch quyết tâm)
- **Hành động & Tương tác đạo cụ:** tương thích đầy đủ motion library HD-2D (`idle`, `walk`, `run`, `turn`, `sit`, `reach`, `pick-up`, `carry`, `open-door`, `place-object`, `look-around`, `shock`) với neo tay/vật chuẩn cho **đèn dầu (`lantern`), la bàn (`compass`), sách/sổ (`book`), cửa gỗ (`wooden-door`), chìa khóa (`key`)**.

---

## 5. Quy tắc Giọng nói (`voice-tomhung`)
- Giọng nam trẻ miền Bắc/trung tính trong trẻo, giàu nhịp cảm xúc tò mò và chân thành; **khác biệt rõ rệt với giọng người dẫn chuyện (`narrator-vi-cinematic`) và ông gác cổng (`voice-gatekeeper`)**.
- Hỗ trợ 5 sắc thái cảm xúc chuẩn hóa trong `src/audio/tts/tomhung-voice-profile.json`: `normal`, `worried`, `surprised`, `determined`, `relieved`.
- Phát âm tên `"TomHưng"` ổn định qua `pronunciationMap`, trong khi phụ đề hiển thị nguyên vẹn `"TomHưng"`.
