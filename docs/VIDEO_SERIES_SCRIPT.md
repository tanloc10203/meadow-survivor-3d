# 🎬 KỊCH BẢN & BÁO CÁO SẢN XUẤT SERIES VIDEO HƯỚNG DẪN VIBE CODE GAME 3D WEB (MEADOWFALL)

> **Dự án mẫu:** Meadowfall (`v1.0.44`) — https://game.tanloc.online  
> **Mã nguồn công khai:** https://github.com/tanloc10203/meadow-survivor-3d  
> **Stack tối ưu từ đầu:** TypeScript + Vite + Three.js + Rust/WebAssembly (`sim.wasm`) + Web Audio API + Vercel  
> **Mục tiêu series:** Chia hành trình xây dựng một con game 3D sinh tồn (Vampire Survivors × PUBG) chạy **60–120 FPS ngay trên trình duyệt & điện thoại** thành **6 video độc lập, dễ xem, dễ làm theo**, mỗi tập có **1 thành quả thị giác rõ ràng** để tối ưu giữ chân (Retention) và tỉ lệ nhấp (CTR).

---

## 1. Chiến lược chia tập tối ưu (6 Tập + Shorts)

Thay vì quay 1 video dài 2 tiếng dễ chán và rớt người xem sau phút thứ 3, hãy chia theo **6 cột mốc sản phẩm** — đặc biệt **Tập 1 giải quyết ngay nhu cầu lớn nhất của khán giả: dựng bản đồ thảo nguyên cỏ 3D đẹp & siêu nhẹ chỉ bằng code**.

| Tập | Chủ đề cốt lõi | Thời lượng tối ưu | Thành quả cuối tập ("Wow Moment") | Đối tượng hút mạnh nhất |
| :-: | :--- | :-: | :--- | :--- |
| **Tập 1** | **Dựng bản đồ Thảo Nguyên Cỏ 3D & Nhân vật** | `10 – 12 phút` | Sân đấu cỏ xanh nắng, rừng thông, đá, nhân vật cầm súng chạy & Dash mượt 60 FPS (0 file ảnh/3D ngoài) | Người thích đồ họa 3D web, Three.js, muốn học dựng map cỏ |
| **Tập 2** | **Đàn quái 3D, Tự bắn & Lên cấp kiểu MOBA** | `10 – 13 phút` | 3 loại lính tách bạch màu sắc (Slime Gai, Dơi Ma, Golem), 4 vũ khí tự động, cột sáng Level Up + chọn 3 thẻ | Người mê thể loại Vampire Survivors / làm gameplay loop |
| **Tập 3** | **Lút súng PUBG 3D, Phụ kiện & Máy bay Thả Thính** | `11 – 14 phút` | 6 súng 3D cầm tay & rơi trên đất, cường hóa `+N`, máy bay C-130 bay ngang + âm thanh động cơ + Minimap | Khán giả chơi PUBG / thích cơ chế loot & âm thanh procedural |
| **Tập 4** | **6 Bậc Boss Thả Bom, 7 Bản Đồ Biến Hình & Đếm Ngược Đột Kích** | `12 – 15 phút` | Boss nhảy từ trời tạo Vùng Bay hất tung, map biến đổi Thảo Nguyên → Dung Nham → Nhật Thực, màn 5 Boss | Game thủ thích màn đấu Boss kịch tính & hiệu ứng cháy nổ |
| **Tập 5** | **Tối ưu 120 FPS thực chiến bằng Rust + WebAssembly** | `9 – 12 phút` | Đẩy 250 quái + 360 hạt xuống `sim.wasm` (`0.51 ms/frame`), 19 draw calls, chế độ `⚡ 120 FPS` | Dev quan tâm hiệu năng WebGL, Rust/WASM, tối ưu game |
| **Tập 6** | **UI Chuẩn Game Indie (Icon SVG, Mobile, Auto-Update) & Deploy Domain** | `10 – 13 phút` | Bộ 39 icon SVG thiết kế riêng, Kho súng 3D, Settings, Mobile HUD, tự báo cập nhật + Online realtime + Tên miền riêng | Người muốn đóng gói sản phẩm thật & tung lên mạng cho bạn bè chơi |

---

## 2. Kiến trúc chuẩn ngay từ Tập 1 (Sơ đồ dùng để giải thích trong video)

> 💡 **Mẹo quay video:** Đưa 2 sơ đồ dưới đây lên màn hình khoảng 20–30 giây ở Tập 1 & Tập 5 để khán giả hiểu rõ mình đang **làm kỹ thuật bài bản (Clean Architecture)** chứ không phải copy-paste code rác vào 1 file duy nhất.

### 2.1. Cấu trúc thư mục sạch (Tách Logic · Render · UI · WASM)

```text
meadow-survivor-3d/
├── index.html                  # Khung DOM gọn cho HUD, Minimap, Menu & Modals
├── rust-sim/src/lib.rs         # Nhân vật lý Spatial Grid + Quái + Hạt biên dịch ra public/sim.wasm
├── api/                        # Vercel Serverless Functions (/api/visits, /api/online)
└── src/
    ├── main.ts                 # Điểm nối gọn giữa GameEngine và các UI Controller
    ├── style.css               # Giao diện PC + Mobile Responsive + Animation GPU
    ├── types/game.ts           # Toàn bộ TypeScript interfaces/types dùng chung
    ├── game/                   # Tầng Logic & 3D (KHÔNG đụng trực tiếp vào DOM)
    │   ├── engine.ts           # Vòng lặp game (requestAnimationFrame, input, physics, combat)
    │   ├── world.ts            # Bản đồ 3D (đất, cỏ instanced, cây thông, đá, ánh sáng)
    │   ├── biomes.ts           # 7 chủ đề bản đồ đổi màu mượt theo từng Boss
    │   ├── pools.ts            # InstancedMesh pools (Hero, 3 lính, Boss, súng, đồ rơi, VFX)
    │   ├── textures.ts         # Sinh texture cỏ, bóng mờ, vòng sáng bằng Canvas2D
    │   ├── combatMath.ts       # Công thức sát thương, chí mạng, giảm hồi chiêu Dash
    │   ├── bossAi.ts           # AI chiêu thức Boss (dịch chuyển, choáng, thiên thạch, thả bom)
    │   ├── spatialHash.ts      # Lưới không gian O(N) cho va chạm & tìm mục tiêu
    │   ├── wasmSim.ts          # Bộ nạp & giao tiếp zero-copy với Rust sim.wasm
    │   ├── audio.ts            # Web Audio API tổng hợp tiếng súng, nổ, máy bay, đếm ngược
    │   ├── minimap.ts          # Vẽ Minimap & Bản đồ chiến thuật (cache nền tĩnh)
    │   ├── armoryPreview.ts    # Studio 3D offscreen tự chụp ảnh súng & Boss cho Kho súng
    │   ├── session.ts          # Lưu & khôi phục ván chơi (kể cả khi đang mở bảng Lên cấp)
    │   ├── config.ts           # Hằng số cân bằng, nâng cấp, độ khó, đồ họa
    │   └── lootConfig.ts       # 6 khẩu súng, 5 phụ kiện, 5 độ hiếm, 6 bậc Boss
    └── ui/                     # Tầng Giao diện (nhận snapshot qua callbacks)
        ├── hud.ts              # Thanh Máu/Dash/XP, Loadout bar, Weapon chips, Thẻ lên cấp
        ├── settingsModal.ts    # Modal Cài đặt ngay trong Tạm dừng
        ├── armoryModal.ts      # Kho súng 3D & Bảng tỉ lệ rớt Boss
        ├── guideModal.ts       # Hướng dẫn chơi 4 bước minh họa 3D
        ├── changelogModal.ts   # Nhật ký cập nhật 2 cột
        ├── updateService.ts    # Tự dò version mới + màn hình tải bản cập nhật 0→100%
        ├── visitCounter.ts     # Đếm lượt truy cập & người đang online realtime
        ├── touchInput.ts       # Joystick ảo & nút Dash cho điện thoại
        └── components/         # Component UI tái sử dụng (icons.ts, tooltip.ts, floatPool.ts, dom.ts)
```

### 2.2. Vòng đời chạy App & Vòng lặp 1 khung hình (60–120 FPS)

```mermaid
flowchart LR
  A["1. Khởi động<br/>Vite + main.ts"] --> B["2. Sinh tài nguyên 0-asset<br/>Canvas2D Textures + Merged 3D"]
  B --> C["3. Nạp Rust WASM<br/>public/sim.wasm"]
  C --> D["4. Dựng World & Pools<br/>InstancedMesh (~19 draw calls)"]
  D --> E["5. Vòng lặp 60–120 FPS"]
  E --> F["Input & Di chuyển Hero"]
  F --> G["Vật lý Quái & Hạt<br/>(Rust WASM ~0.5ms)"]
  G --> H["Vũ khí, Đạn, Boss AI & Loot"]
  H --> I["Ghi Matrix trực tiếp +<br/>Upload 1 phần lên GPU"]
  I --> J["Three.js Render +<br/>Cập nhật HUD (10Hz)"]
  J --> E
```

---

## 3. Kịch bản chi tiết từng Tập Video

---

### 🌿 TẬP 1: Dựng Bản Đồ Thảo Nguyên Cỏ 3D Siêu Nhẹ & Nhân Vật Chạy Bắn Chỉ Bằng Code

- **Tiêu đề YouTube gợi ý:**
  1. *Vibe Code Game 3D Thảo Nguyên Trên Web Chỉ Bằng Code (Không Blender, 60 FPS Mượt!)*
  2. *Hướng Dẫn Dựng Bản Đồ Cỏ 3D Siêu Đẹp Bằng Three.js + AI Trong 10 Phút*
- **Ý tưởng Thumbnail:** Chia đôi màn hình — bên trái là cửa sổ prompt ngắn gọn, bên phải là khung cảnh thảo nguyên cỏ xanh nắng + nhân vật đứng giữa vòng đá có vòng chân Cyan phát sáng. Chữ to tối đa 3 từ: **`MAP CỎ 3D`**.
- **Thời lượng mục tiêu:** `10 – 12 phút`.

#### A. Hook giữ chân (0:00 – 0:35)
- **Cảnh quay:** Quay 5 giây gameplay bản hoàn chỉnh (chạy trên thảo nguyên nắng, né đàn quái, thả thính), rồi phóng to vào mặt cỏ, rừng thông và nhân vật.
- **Lời thoại mẫu:**
  > *"Rất nhiều bạn hỏi mình làm sao dựng được cái bản đồ thảo nguyên cỏ 3D nhìn vừa trong trẻo vừa mượt 60 FPS ngay trên trình duyệt mà không cần mở Blender hay tải nặng cả trăm MB ảnh texture. Hôm nay mình sẽ mở series Vibe Code lại từ con số 0 bằng TypeScript và Three.js. Kết thúc tập 1 này, bạn sẽ có ngay một bản đồ thảo nguyên 3D hoàn chỉnh kèm nhân vật cầm súng chạy, xoay mượt và lướt Dash!"*

#### B. Timeline phân đoạn
1. **`0:35 – 2:00` | Khởi tạo dự án chuẩn TypeScript + Vite + Three.js**
   - Chạy `npm create vite@latest` chọn `Vanilla + TypeScript`, cài `three` và `@types/three`.
   - Giải thích nhanh nguyên tắc **tách sẵn thư mục** `src/types`, `src/game`, `src/ui` ngay từ đầu để sau này nâng cấp 30 phiên bản không bị nát code.
2. **`2:00 – 4:45` | Bí quyết dựng Bản Đồ Cỏ 3D (Điểm nhấn tập 1!)**
   - Giải thích **vì sao phải sinh Texture cỏ bằng Canvas2D (`textures.ts`)**:
     - Nếu chỉ tô 1 màu xanh phẳng thì sân nhìn như miếng nhựa.
     - Nếu tải ảnh PNG 2K thì nặng tải và dễ bị lặp ô vuông xấu.
     - Dùng Canvas2D vẽ ngẫu nhiên các đốm nắng tối + hàng trăm cọng cỏ nhỏ rồi lặp (seamless tile) → dung lượng **0 KB ảnh ngoài**, mở trang là hiện tức thì!
   - Dựng sân đấu tròn (`world.ts`): mặt đất cỏ, vòng đá trung tâm, cột đá, đá tảng, rừng thông 2 tầng tán, **2.000 cụm cỏ 3D và hoa nhỏ dùng `InstancedMesh`**.
   - Nhấn mạnh con số "ăn tiền": *2.000 ngọn cỏ + hàng trăm cây thông nhưng chỉ tốn đúng **4 draw calls** GPU!*
3. **`4:45 – 7:30` | Ánh sáng nắng trong trẻo & Dựng Nhân Vật 3D Low-Poly**
   - Thiết lập ánh sáng 2 nguồn nhẹ: `HemisphereLight` (trời xanh nhạt + hắt đất xanh lá) + `DirectionalLight` (nắng vàng ấm) + sương mù `FogExp2` tạo chiều sâu.
   - Dựng nhân vật ở `pools.ts` (`buildPlayerMesh`): ghép đầu, mắt chớp tự nhiên, băng trán cam, kính xanh, ba lô, tay chân vung theo nhịp chạy, khẩu M416 3D và **Vòng định vị Cyan + mũi tên dưới chân** để luôn nhìn rõ nhân vật.
4. **`7:30 – 9:45` | Điều khiển mượt, Camera bám theo & Kỹ năng Dash (`Space`)**
   - Viết vòng lặp `requestAnimationFrame` với `dt` clamp (`<= 0.05s`) để chạy ổn định mọi máy.
   - Di chuyển `WASD` + trượt né va chạm cột đá/cây (`colliderHash`) + lướt nhanh `Space` (bùng hạt bụi + vòng chân chuyển sáng băng).
5. **`9:45 – 11:00` | Demo thành quả & Dẫn sang Tập 2**
   - Chạy vòng quanh bản đồ, test góc camera, bật bảng FPS chứng minh ~15 draw calls / 60 FPS.
   - **CTA:** *"Map cỏ đẹp và nhân vật chạy cực mượt rồi — Tập 2 mình sẽ thả hàng trăm con quái vào đây, làm tự động ngắm bắn và hiệu ứng lên cấp cột sáng vàng kiểu Liên Minh!"*

#### C. Prompt Vibe Code mẫu (Gõ trực tiếp khi quay)
```text
Tạo project game 3D web bằng Vite + TypeScript + Three.js với kiến trúc tách biệt:
- src/types/game.ts, src/game/ (textures.ts, world.ts, pools.ts, engine.ts, config.ts), src/ui/
- KHÔNG dùng file ảnh hay model 3D bên ngoài (100% procedural).
1. textures.ts: sinh CanvasTexture cỏ thảo nguyên nối liền mạch (đốm sáng tối + nét cỏ nhỏ), texture bóng tròn mờ dưới chân, và texture vòng sáng.
2. world.ts: dựng đấu trường tròn bán kính 68m gồm mặt đất cỏ, vòng đá trung tâm, cây thông low-poly, đá tảng, 2000 bụi cỏ & hoa nhỏ bằng InstancedMesh (không dùng shadowMap để tối ưu GPU).
3. pools.ts: dựng nhân vật low-poly (đầu tròn mắt chớp, băng trán cam, áo xanh cầu vai trắng, ba lô, tay chân đung đưa, cầm M416) + 1 vòng định vị màu Cyan có mũi tên hướng dưới chân.
4. engine.ts: vòng lặp mượt, camera góc nhìn top-down bám theo nhân vật, di chuyển WASD/mũi tên, va chạm vật cản mượt, và nút Space để lướt Dash kèm hạt bụi.
```

---

### ⚔️ TẬP 2: Đàn Quái 3D Tách Bạch Thị Giác, Tự Bắn & Lên Cấp Kiểu Vampire Survivors × Liên Minh

- **Tiêu đề YouTube gợi ý:**
  1. *Code Đàn Quái 3D & Hệ Thống Lên Cấp Kiểu Liên Minh Cho Game Web (Tập 2)*
  2. *Cách Làm Quái, Đạn & Hiệu Ứng Lên Cấp Không Bị Rối Mắt Khi Đông Quái*
- **Ý tưởng Thumbnail:** Nhân vật ở giữa bùng cột sáng vàng Level Up, xung quanh là đàn Slime Gai đỏ có sừng, Dơi Ma cánh đỏ và Golem Hắc Diện + 3 thẻ nâng cấp sáng rực. Chữ: **`LÊN CẤP 3D`**.
- **Thời lượng mục tiêu:** `10 – 13 phút`.

#### A. Hook giữ chân (0:00 – 0:30)
- **Cảnh quay:** Màn hình đầy quái đuổi theo, nhân vật tự bắn nổ đạn chí mạng, nhặt ngọc XP bùng cột sáng vàng lên cấp + chọn Tinh Thể Xoay quét sạch vòng quái.
- **Lời thoại mẫu:**
  > *"Ở tập 1 mình đã có bản đồ cỏ 3D và nhân vật chạy mượt. Hôm nay chúng ta sẽ biến nó thành một game sinh tồn gây nghiện thật sự: 3 loại quái không bao giờ lẫn vào cỏ hay vật phẩm, hệ thống va chạm lưới không gian `SpatialHash`, 4 vũ khí tự động và pha lên cấp bùng cột sáng vàng kiểu Liên Minh!"*

#### B. Timeline phân đoạn
1. **`0:30 – 3:00` | Thiết kế 3 loại lính tách bạch thị giác (`pools.ts` + `config.ts`)**
   - Giải thích bài học thực tế: *Nếu làm Slime màu xanh lá trên nền cỏ xanh + Golem màu xám giống đá tảng → chơi lâu cực rối mắt!*
   - Giải pháp bake màu đa sắc vào `vertexColors` (0 draw call tăng thêm):
     - **Slime Gai**: đỏ san hô + 2 sừng vàng + mắt đen-trắng.
     - **Dơi Ma**: thân tím đậm + sải cánh đỏ thẫm rộng + mắt vàng chói (bay qua vật cản).
     - **Golem Hắc Diện**: giáp đá đen + cầu vai cam cháy + mắt đỏ rực (trâu, chậm).
   - Hiệu ứng nháy trắng HDR (`Color(2.4, 2.4, 2.4)`) + đẩy lùi vật lý khi trúng đạn.
2. **`3:00 – 5:30` | `SpatialHash` O(N) & 4 Vũ khí tự động**
   - Giải thích nhanh vì sao check va chạm `for` lồng `for` 200 quái × 100 đạn sẽ lag (`20.000` phép tính/frame), còn chia ô lưới `SpatialHash` chỉ cần kiểm tra vài ô lân cận.
   - Code 4 vũ khí tự động: **Súng chính tự ngắm mục tiêu gần nhất**, **Tinh Thể Xoay (2 → 8 viên)**, **Sét Thảo Nguyên (1 → 5 tia)** và **Sóng Xung Kích đẩy lùi 360°**.
3. **`5:30 – 8:30` | Ngọc XP, Thanh Máu/Level Trên Đầu & Hiệu Ứng Lên Cấp MOBA**
   - Ngọc XP tinh thể có vòng sáng (xanh/vàng/tím) + nam châm hút về người.
   - Thanh `Level + HP phân vạch + XP` ngay trên đầu nhân vật (vẽ bằng 1 `CanvasTexture` cập nhật khi giá trị đổi).
   - Hiệu ứng lên cấp: cột sáng vàng vọt lên trời + 20 tia hạt bay lên + âm thanh hợp âm Web Audio (`audio.ts`) + tăng chỉ số nền theo cấp (`+4% DMG, +8 HP, -1.5% hồi Dash`).
4. **`8:30 – 11:00` | 10 Thẻ Nâng Cấp & Cân Bằng Hút Máu / Hồi Chiêu Dash**
   - Modal chọn 1 trong 3 thẻ (hỗ trợ cả chuột lẫn phím `← → / 1 2 3`).
   - Nhấn mạnh 2 chỉ số dễ làm hỏng game nếu không cân bằng:
     - **Huyết Ấn Hút Máu (`lifesteal`)**: có trần hồi tối đa `11 HP/giây` và tạm dừng `0.48s` sau khi dính đòn để súng mạnh không bị bất tử.
     - **Nhịp Gió (`haste`)**: cộng dồn thẳng `-14%/cấp` và đồng bộ công thức giảm hồi chiêu Dash (`computeDashCooldown`) hiển thị rõ `Dash · 1.4s (-39%) [Space]`.
5. **`11:00 – 12:00` | Test trận ngắn & Dẫn sang Tập 3**

#### C. Prompt Vibe Code mẫu
```text
Bổ sung hệ thống chiến đấu và lên cấp cho game:
1. Tạo 3 loại quái InstancedMesh (0 draw call tăng thêm) bake màu đa sắc trong vertexColors để tách bạch khỏi cỏ & đá:
   - Slime Gai (đỏ san hô, 2 sừng vàng, mắt đen con ngươi trắng)
   - Dơi Ma (thân tím đậm, cánh đỏ thẫm rộng, mắt vàng, bay qua đá/cây)
   - Golem Hắc Diện (đá đen, cầu vai cam cháy, mắt đỏ rực, máu trâu)
2. Viết src/game/spatialHash.ts (lưới không gian 2D) xử lý tách đàn quái, va chạm đạn và tìm quái gần nhất.
3. Thêm 4 vũ khí tự động (Súng tự ngắm, Tinh thể xoay 2->8 viên, Sét đánh diện rộng, Sóng xung kích đẩy lùi) và 10 thẻ nâng cấp (gồm Hút máu có trần 11 HP/s và Nhịp Gió giảm hồi chiêu vũ khí & Dash -14%/cấp cộng dồn).
4. Thêm Ngọc XP phát sáng, thanh Level/HP/XP trên đầu nhân vật kiểu MOBA, cột sáng vàng khi lên cấp và âm thanh Web Audio tổng hợp.
```

---

### 🪂 TẬP 3: Biến Thành Game Lút Đồ Kiểu PUBG — 6 Súng 3D, Phụ Kiện & Máy Bay C-130 Thả Thính

- **Tiêu đề YouTube gợi ý:**
  1. *Thêm Cơ Chế PUBG Vào Game Sinh Tồn 3D: 6 Súng, Phụ Kiện & Máy Bay Thả Thính!*
  2. *Code Máy Bay C-130 Bay Ngang Thả Thính + Minimap Chiến Thuật Bằng Three.js*
- **Ý tưởng Thumbnail:** Máy bay C-130 bay trên trời thả thùng thính đỏ-xanh khói đỏ bốc lên + khẩu DP-28 súng đĩa phát sáng vàng trên đất + thanh Loadout PUBG dưới đáy. Chữ: **`THẢ THÍNH 3D`**.
- **Thời lượng mục tiêu:** `11 – 14 phút`.

#### A. Hook giữ chân (0:00 – 0:30)
- **Cảnh quay:** Tiếng động cơ máy bay gầm vang dần, C-130 lướt ngang bầu trời thả thùng thính khói đỏ, nhân vật chạy theo mũi tên chỉ hướng mở thính nhận DP-28 Huyền Thoại xả đạn 4 tia.
- **Lời thoại mẫu:**
  > *"Game survivor bắn mỗi 1 kiểu súng chơi 2 phút là chán. Tập 3 này mình sẽ ghép cơ chế gây nghiện nhất của PUBG vào: 6 khẩu súng 3D xoay lơ lửng trên đất, 5 phụ kiện lắp vào cộng dồn chỉ số, đổi súng không mất đồ, và cứ 42 giây lại có máy bay C-130 gầm rú bay ngang thả Thùng Thính!"*

#### B. Timeline phân đoạn
1. **`0:30 – 3:30` | Kho 6 khẩu súng 3D thực chiến (`lootConfig.ts` + `pools.ts`)**
   - Giải thích vì sao loại súng bắn tỉa chậm (Kar98k/AWM) và chỉ giữ 6 khẩu xả đạn sướng tay: `M416`, `AKM`, `Vector`, `UMP45`, `S12K` (Shotgun), `DP-28` (súng đĩa).
   - 5 bậc độ hiếm (`Thường → Hiếm → Sử Thi → Huyền Thoại → Thần Thoại`) + cơ chế **Cường hóa `+1`** khi nhặt trùng khẩu đang cầm (`+12% DMG, +5% tốc bắn`, cộng dồn vô hạn).
2. **`3:30 – 6:15` | 5 Phụ kiện, Đổi súng giữ linh kiện & Chống rối mắt vật phẩm**
   - 5 phụ kiện: Nòng giảm giật (`+DMG`), Băng đạn nhanh (`+Tốc bắn & giảm hồi Dash`), Scope (`+Chí mạng & tầm`), Đạn xuyên (`+Xuyên`), Áo giáp (hiện trực tiếp lên ngực nhân vật!).
   - Thiết kế hình khối vật phẩm tách khỏi lính: bệ **Khung Hình Thoi Xoay**, phụ kiện dạng **Hộp Tiếp Tế có 2 đai trắng-vàng**, tự biến mất sau `60s` (nhấp nháy cảnh báo 8s cuối) để sân không bị rác.
   - Thanh Loadout kiểu PUBG dưới đáy màn hình + nút `F` đổi súng + chữ bay lên (`+18% DMG`, `+50% HP`) mỗi khi lút.
3. **`6:15 – 9:30` | Máy bay C-130, Âm thanh động cơ 3D & Thùng Thính**
   - Dựng máy bay C-130 low-poly bằng 1 mesh gộp duy nhất (`mergeGeometries`), có bóng rọi xuống mặt đất.
   - Tổng hợp tiếng động cơ cánh quạt bằng **Web Audio API** (lọc nhiễu + sóng răng cưa, tăng giảm âm lượng theo khoảng cách thực tới người chơi cho tới khi bay khuất!).
   - Thùng thính rơi dù → chạm đất bốc cột khói đỏ → mở chọn 1 trong 3 trang bị hiếm!
4. **`9:30 – 12:00` | Minimap chiến thuật trung tâm & Bản đồ phóng to (`M`)**
   - Tạo `minimap.ts`: vẽ sẵn nền sân đấu ra 1 canvas cache tĩnh (chỉ tốn `0.18 ms/lần vẽ` thay vì vẽ lại toàn bộ mỗi frame!), hiện vị trí Hero, đường bay nét đứt C-130, Thính, Đồ hiếm, Medkit (nhấp nháy khi máu ≤ 40%) và Boss.
   - Mũi tên la bàn đỏ trên HUD chỉ hướng & số mét tới Thùng Thính gần nhất.

#### C. Prompt Vibe Code mẫu
```text
Thêm hệ thống Loot & Airdrop kiểu PUBG cho game:
1. Tạo src/game/lootConfig.ts với 6 khẩu súng 3D (M416, AKM, Vector, UMP45, S12K, DP-28), 5 độ hiếm (Thường -> Thần Thoại), và 5 phụ kiện (Nòng, Băng đạn, Scope, Đạn xuyên, Áo giáp hiện trực tiếp trên ngực nhân vật).
2. Quy tắc loot:
   - Nhặt súng trùng loại đang cầm -> Cường hóa +1 (+12% DMG, +5% tốc bắn).
   - Bấm F đổi sang súng khác -> giữ nguyên toàn bộ phụ kiện & cấp cường hóa.
   - Vật phẩm rơi đặt trên Khung Hình Thoi xoay (khác hẳn bóng tròn của quái), tự biến mất sau 60s (nháy 8s cuối).
3. Máy bay C-130 bay ngang mỗi 42s kèm tiếng động cơ Web Audio theo khoảng cách, thả Thùng Thính có dù & cột khói đỏ; chạm thính mở bảng chọn 1 trong 3 trang bị hiếm.
4. Thêm thanh Loadout PUBG ở đáy màn hình, mũi tên chỉ hướng Thính, và Minimap tròn trung tâm (bấm hoặc nhấn M để phóng to, dùng canvas nền tĩnh cached để không tụt FPS).
```

---

### 🌋 TẬP 4: 6 Bậc Boss Thả Bom Đáp Đất, 7 Bản Đồ Biến Hình & Đếm Ngược Kiểu Đột Kích

- **Tiêu đề YouTube gợi ý:**
  1. *Code Boss Thả Bom Đáp Đất & 7 Bản Đồ Biến Hình Tự Động (Thảo Nguyên → Dung Nham!)*
  2. *Cách Làm Màn 5 Boss Huyền Thoại + Giọng Đếm Ngược Đột Kích Cho Game 3D Web*
- **Ý tưởng Thumbnail:** Bản đồ Dung Nham đỏ rực, Siêu Boss khổng lồ đang đáp đất tạo 2 vòng Vùng Bay đỏ-vàng hất tung quái, chữ đếm ngược lớn **`3`**. Chữ: **`BOSS THẢ BOM`**.
- **Thời lượng mục tiêu:** `12 – 15 phút`.

#### A. Hook giữ chân (0:00 – 0:35)
- **Cảnh quay:** Giọng đọc *"Five, Four, Three, Two, One — Boss incoming!"*, bầu trời tối dần chuyển sang Dung Nham, vòng đỏ **Vùng Bay** hiện lên trên mặt đất, Boss lao thẳng từ mây xuống nổ 3 tầng sóng xung kích hất tung đàn quái lên không trung!
- **Lời thoại mẫu:**
  > *"Một con game sinh tồn hay phải có cao trào qua từng phút. Ở tập 4, cứ mỗi 1 phút game sẽ đếm ngược 5 giây kiểu Đột Kích Zombie Mode, Boss lao từ trên trời xuống như thả bom tạo Vùng Bay hất tung cả quái lẫn người chơi — và đỉnh nhất là bản đồ 3D sẽ tự biến hình theo từng con Boss: từ Thảo Nguyên sang Bão Tố, Băng Lôi, Dung Nham và Nhật Thực mà không tốn thêm 1 draw call nào!"*

#### B. Timeline phân đoạn
1. **`0:35 – 3:15` | Độ khó tăng dần + Quái Tinh Anh + Đếm ngược Đột Kích**
   - 3 mức độ khó (`Thường / Khó / Ác Mộng`), có đường cong làm nóng mượt trong `2 phút 30` đầu (không bị chết oan ngay phút 1).
   - Quái Tinh Anh (Elite) ánh vàng biết bắn cầu năng lượng chống AFK.
   - Đếm ngược `5 → 1` kèm giọng đọc Web Speech API bất đồng bộ (tách khỏi luồng render để không khựng FPS) + tiếng tích tắc radar.
2. **`3:15 – 6:45` | Hiệu ứng Boss Thả Bom Đáp Đất & Vùng Bay (`bossAi.ts`)**
   - Khi Boss sắp rơi: vẽ **Vùng Bay / Vùng Nổ 2 lớp** trên mặt đất + tiếng còi bom rơi + bóng tối lớn dần.
   - Chạm đất: nhún người squash-and-stretch, nổ 3 tầng sóng xung kích, hất tung toàn bộ quái (`airY`/`airVy`) và thổi bay người chơi nếu không kịp né hoặc bấm `Space` (Dash miễn thương!).
   - Thanh máu riêng ngay trên đầu từng Boss + thanh máu tổng ở HUD.
3. **`6:45 – 9:45` | 6 Bậc Boss độc chiêu + Màn Đặc Biệt Hồi Sinh 5 Boss Huyền Thoại**
   - Mỗi Boss có bộ kỹ năng & vòng báo màu riêng: Dậm Địa Chấn (choáng — nhấn `Space` để giải choáng!), Dịch chuyển sau lưng, Quạt đạn gió, Mưa sét, Mưa thiên thạch.
   - Phút `06:00`: **Siêu Boss Ω** (3 pha Nhật Thực, bật khiên + gọi hộ vệ).
   - Phút `07:30`: **Màn Huyền Thoại `M★`** hồi sinh cùng lúc 5 Boss (I → V+) tạo vòng ngũ giác quanh bạn!
   - Hạ Boss rớt súng theo bảng **tỉ lệ % độ hiếm thật** (không phải lúc nào cũng rớt đồ mạnh nhất).
4. **`9:45 – 12:30` | 7 Địa Hình Biến Hình 3D Thật + Đi Trên Mặt Nước Có Dấu Chân (0 Draw Call Tăng Thêm — `biomes.ts`, `world.ts`)**
   - Không chỉ đổi màu nền: mỗi khi chuyển Boss, **toàn bộ khối 3D trên sân tự trồi lên biến hình thật** (Cây Thông → Đá Biển & **Biển Nông Bão Tố** đi trên nước tạo gợn sóng dấu chân trái/phải + tiếng té nước → Cột Băng 3 Đỉnh → **Tháp Núi Lửa Sa Thạch** nổi bật trên nền dung nham → Kim Tự Tháp Hoàng Kim → Tinh Thể Thạch Anh Hư Không) chỉ bằng cách hoán đổi `geometry` & `CanvasTexture` trên chính `InstancedMesh` có sẵn (**0 draw call tăng thêm!**).
   - Đồng bộ toàn bộ **đạn Boss & Quái Tinh Anh về 1 màu Đỏ-Hồng Neon (`#ff006e`) + lõi trắng + cánh đen**, vòng cảnh báo có tâm chữ `×` và vật phẩm hồi máu thành dấu `+` xanh ngọc để đọc giao tranh cực rõ.
   - Cân bằng 6 **Chỉ số Đặc biệt Thính** (`AIRDROP_PERKS`) và giãn nhịp nghỉ `1.35s` chống quái bao vây oan ngay khi vừa chọn thẻ nâng cấp.

#### C. Prompt Vibe Code mẫu
```text
Xây dựng hệ thống Boss, Độ khó và 7 Bản đồ biến hình:
1. Thêm 3 mức độ khó (Thường / Khó / Ác Mộng) tăng dần mượt từ 00:00 đến 02:30 + Quái Tinh Anh (Elite) bắn đạn.
2. Trước mỗi màn Boss có đếm ngược 5..1 kèm âm thanh radar & giọng đọc kiểu Đột Kích (chạy async không gây khựng frame).
3. Tạo src/game/bossAi.ts cho 6 bậc Boss (I -> V+ và Siêu Boss Ω ở 06:00) + Màn đặc biệt 07:30 hồi sinh 5 Boss cùng lúc:
   - Boss lao từ trên trời xuống kiểu thả bom: hiện Vùng Bay 2 lớp trên đất, chạm đất nổ 3 tầng sóng hất tung quái & thổi bay người chơi (Dash Space để né & giải choáng).
   - Mỗi Boss có bộ chiêu riêng (dịch chuyển, choáng, mưa sét, thiên thạch), thanh máu trên đầu và rớt súng theo tỉ lệ %.
4. Tạo src/game/biomes.ts đổi mượt 7 bản đồ (Thảo Nguyên -> Bão Tố -> Băng Lôi -> Dung Nham -> Hoàng Kim -> Nhật Thực -> Thần Thoại) theo từng Boss bằng cách lerp màu ánh sáng/cây/đá/đất/Minimap với 0 draw call tăng thêm (giữ nguyên texture cỏ xanh gốc cho Thảo Nguyên).
```

---

### 🦀 TẬP 5: Tối Ưu Từ 30 FPS Lên 120 FPS Bằng Rust + WebAssembly (`sim.wasm`)

- **Tiêu đề YouTube gợi ý:**
  1. *Tối Ưu Game Web 3D Từ Giật 30 FPS Lên 120 FPS Bằng Rust + WebAssembly!*
  2. *Đưa Vật Lý 250 Quái Xuống Rust WASM: Chỉ Tốn 0.5ms Mỗi Frame!*
- **Ý tưởng Thumbnail:** Biểu đồ/thanh FPS so sánh lớn **`30 FPS ❌ → 120 FPS ⚡`** kèm logo cua Rust 🦀 và dòng số thật **`0.51 ms/frame`**. Chữ: **`RUST 120 FPS`**.
- **Thời lượng mục tiêu:** `9 – 12 phút`.

#### A. Hook giữ chân (0:00 – 0:30)
- **Cảnh quay:** Split-screen Before (lag giật 30 FPS khi lên cấp cao đông quái) vs After (mượt căng 120 FPS, thanh HUD hiện `120 FPS · 🦀 0.5ms · 19d · 11.8k tris`).
- **Lời thoại mẫu:**
  > *"Làm game chạy được thì dễ, nhưng để lên phút thứ 5 với 250 con quái, 100 viên đạn và 360 hạt nổ mà vẫn khóa mượt 120 FPS trên cả laptop văn phòng mới là thử thách thật sự. Tập 5 này mình sẽ mổ xẻ từng nguyên nhân gây tụt FPS và viết hẳn một nhân vật lý bằng Rust biên dịch sang WebAssembly chỉ nặng 32 KB!"*

#### B. Timeline phân đoạn
1. **`0:30 – 2:30` | Bắt bệnh 5 thủ phạm gây tụt 60 → 30 FPS trên Web**
   - **Forced Layout Reflow** (`offsetWidth`) khi nhặt ngọc XP liên tục → đổi sang CSS animation đảo 2 class (`show-a` / `show-b`) không chạm layout.
   - **Upload thừa GPU buffer**: `InstancedMesh` upload cả 540 slot dù chỉ có 40 quái → dùng `addUpdateRange()` chỉ gửi đúng số lượng đang sống (cắt 60–85% băng thông PCIe!).
   - **Fragment Shader ALU thừa**: bỏ `flatShading: true` trên các mesh đã bake sẵn flat normals (`toNonIndexed()` + `computeVertexNormals()`), giảm ~45% tải shader!
   - **Overdraw bóng mờ & Vignette**: giới hạn số bóng tối đa, ẩn hoàn toàn vignette bằng `visibility: hidden` khi máu đầy.
   - **Tắt `Matrix4.compose()`**: tự viết hàm `writeYRotScale` ghi thẳng 16 số vào `Float32Array` nhanh gấp 5 lần!
2. **`2:30 – 6:30` | Đưa Spatial Grid, 250 Quái & 360 Hạt xuống Rust/WebAssembly**
   - Tạo crate `rust-sim/src/lib.rs` (kiến trúc **SoA — Structure of Arrays** cho bộ nhớ tuyến tính thân thiện CPU cache).
   - Viết 2 hàm export `step_enemies` (chia lưới không gian, đẩy tách đàn quái O(N), né vật cản, bám đuổi người chơi) và `step_particles` (cập nhật 360 hạt rơi/nổ).
   - Compile sang `wasm32-unknown-unknown` với `opt-level = "z"`, `lto = true` → file `public/sim.wasm` chỉ **32.9 KB**!
   - Tạo `src/game/wasmSim.ts` đọc trực tiếp bộ nhớ WASM qua `Float32Array` view (**zero-copy**, không tạo rác Garbage Collector).
3. **`6:30 – 9:00` | Chế độ `⚡ 120 FPS (Turbo)` & Tự nhận diện màn 120Hz/144Hz**
   - Tự đo tần số quét màn hình thực tế (`60 / 90 / 120 / 144 / 165 / 240 Hz`) cho Dynamic DPR.
   - Đảm bảo mọi chuyển động xoay nhân vật đều **độc lập FPS (`1 - Math.exp(-rate * dt)`)**.
   - Thêm mức đồ họa thứ 4: **`⚡ 120 FPS (Turbo)`** (tắt MSAA, tinh giản cỏ, chỉ giữ bóng Hero + Boss).
4. **`9:00 – 10:30` | Benchmark thực tế & Kết quả**
   - Cho chạy Stress Test 250 quái trực tiếp trên màn hình: so sánh CPU JS vs Rust WASM (**`0.23 ms`** cho 250 quái, **`0.51 ms`** tổng CPU mỗi frame — dư sức cho ngân sách `8.33 ms` của màn hình 120Hz!).

#### C. Prompt Vibe Code mẫu
```text
Tối ưu hiệu năng game lên chuẩn 120 FPS bằng Rust + WebAssembly và tối ưu WebGL:
1. Tạo crate Rust `rust-sim/src/lib.rs` biên dịch ra `public/sim.wasm` (target wasm32-unknown-unknown, opt-level="z", lto=true):
   - Dùng bố cục mảng phẳng SoA (Float32Array) không cấp phát heap trong frame.
   - Xuất hàm `step_enemies` (Spatial Grid O(N), tách đàn quái, va chạm vật cản, đuổi theo Hero) và `step_particles` (cập nhật 360 hạt VFX).
2. Tạo `src/game/wasmSim.ts` giao tiếp zero-copy với bộ nhớ WASM, tự fallback về JS nếu trình duyệt không hỗ trợ.
3. Tối ưu GPU trong `engine.ts`:
   - Dùng `addUpdateRange` để upload từng phần cho mọi InstancedMesh.
   - Viết hàm ghi thẳng ma trận 4x4 (bỏ Matrix4.compose) + frustum-cull quái/ngọc/hạt ngoài màn hình.
   - Bỏ `flatShading: true` thừa trên mesh đã bake flat normal, giới hạn số bóng mờ, và disconnect node Web Audio khi phát xong.
4. Thêm mức đồ họa thứ 4 `⚡ 120 FPS (Turbo)`, tự nhận diện tần số quét 60–240Hz và hiện CPU `🦀 X.Xms` ngay trên thanh FPS.
```

---

### 🚀 TẬP 6: Hoàn Thiện UI Chuẩn Game Indie (Icon SVG, Settings, Mobile, Auto-Update) & Deploy Tên Miền Riêng

- **Tiêu đề YouTube gợi ý:**
  1. *Biến Game Web Thành Sản Phẩm Thật: Bộ Icon Tự Thiết Kế, Bản Mobile & Deploy Domain Riêng!*
  2. *Hoàn Thiện Game 3D Indie: Kho Súng 3D, Auto-Update Không Mất Trận & Online Realtime*
- **Ý tưởng Thumbnail:** Màn hình ghép Menu game sắc nét + điện thoại đang chơi dọc mượt mà + nhãn **`LIVE`**. Chữ: **`SHIP GAME THẬT`**.
- **Thời lượng mục tiêu:** `10 – 13 phút`.

#### A. Hook giữ chân (0:00 – 0:30)
- **Cảnh quay:** Mở game trên cả PC lẫn điện thoại, bấm vào Kho súng 3D xoay nét căng, mở Cài đặt đổi độ khó ngay trong trận, bấm nút Cập nhật phiên bản mới tải 0→100% và vào lại đúng giây đang đánh dở!
- **Lời thoại mẫu:**
  > *"Rất nhiều bạn code xong gameplay rồi bỏ đó vì giao diện nhìn toàn emoji mặc định, mở trên điện thoại thì vỡ layout, cập nhật bản mới thì người chơi mất sạch tiến trình. Tập cuối này mình sẽ đánh bóng toàn bộ giao diện chuẩn game indie và đưa lên tên miền riêng miễn phí cho cả thế giới vào chơi!"*

#### B. Timeline phân đoạn
1. **`0:30 – 3:00` | Thiết kế Bộ 39 Icon Tactical SVG Riêng (`icons.ts`) & Tooltip UI Game (`tooltip.ts`)**
   - Giải thích vì sao bỏ emoji hệ điều hành (mỗi máy Windows/Mac/Android hiện một kiểu xấu & lệch màu).
   - Tạo 1 file `icons.ts` chứa 39 icon vector SVG duotone (4 dáng súng AR/SMG/Shotgun/LMG, 5 phụ kiện, HUD, Cài đặt) — chỉ tốn **~1.6 KB gzip**, **0 HTTP request**, sắc nét ở mọi màn hình!
   - Thay 100% tooltip native của trình duyệt bằng Custom Game Tooltip tự căn mép màn hình.
2. **`3:00 – 5:30` | Kho Súng & Boss 3D Tự Chụp, Hướng Dẫn 4 Bước & Cài Đặt Trong Trận**
   - `armoryPreview.ts`: dùng chính `WebGLRenderer` đang chạy để chụp ảnh PNG trong suốt của 6 súng, 6 Boss và các vật phẩm (không cần vẽ ảnh thủ công!).
   - `guideModal.ts`: Hướng dẫn 4 bước trực quan.
   - `settingsModal.ts`: Mở từ nút **Tạm dừng** — đổi trực tiếp Độ khó, Đồ họa (`120 FPS / Siêu nhẹ / Cân bằng / Đẹp`), Âm thanh, Giọng đếm ngược, Thanh FPS và Rung màn hình mà không mất trận.
   - `changelogModal.ts`: Nhật ký cập nhật 2 cột chuyên nghiệp.
3. **`5:30 – 7:45` | Tối ưu Mobile chuẩn PUBG Mobile & Tự động cập nhật giữ nguyên ván chơi**
   - Responsive `@media (max-width: 720px)`: đưa Minimap gọn lên góc phải, đẩy Joystick ảo & nút DASH lên trên thanh Loadout, hỗ trợ `env(safe-area-inset-*)` cho điện thoại tai thỏ.
   - `updateService.ts` + `session.ts`: định kỳ kiểm tra `/version.json`, khi có bản mới hiện popup → bấm cập nhật sẽ hiện màn hình tải `0% → 100%` không chớp về Menu (`boot-updating` placeholder), lưu trọn vẹn ván chơi vào `localStorage` (kể cả khi đang mở thẻ Lên cấp!), tải trước file JS/CSS mới và reload vào lại tức thì!
   - Tinh chỉnh thanh cuộn tối siêu mảnh `6px` (`color-scheme: dark`, bo tròn, phát sáng vàng khi hover) đồng bộ giao diện game cho Changelogs, Kho súng, Hướng dẫn và Cài đặt.
4. **`7:45 – 10:30` | Bộ đếm Truy cập & Online Realtime + Deploy Vercel + Tên miền riêng**
   - Viết 2 Vercel Serverless API siêu nhẹ: `api/visits.js` (tổng lượt truy cập) và `api/online.js` (số người đang online realtime với chấm xanh nhấp nháy).
   - Đẩy code lên GitHub + tạo script `npm run deploy` tự tăng version, ghi `public/version.json`, build và deploy lên Vercel.
   - Hướng dẫn trỏ Subdomain (`meadow.tenmiencuaban.online`) bằng bản ghi `CNAME` trong 2 phút + thẻ Open Graph (`og-thumb.png`) để chia sẻ link lên Facebook/Zalo/Discord hiện ảnh bìa đẹp.

#### C. Prompt Vibe Code mẫu
```text
Đánh bóng UI chuẩn game indie và chuẩn bị phát hành production:
1. Tạo `src/ui/components/icons.ts` gồm 39 icon SVG duotone phong cách chiến thuật (4 hình dáng súng AR/SMG/Shotgun/LMG, 5 phụ kiện, HUD, Menu, Settings) thay toàn bộ emoji hệ điều hành; tạo `tooltip.ts` thay tooltip mặc định trình duyệt.
2. Tạo `armoryPreview.ts` chụp ảnh 3D thật cho Kho súng & Boss; tạo các modal: Kho súng/Boss (`armoryModal.ts`), Hướng dẫn 4 bước (`guideModal.ts`), Changelogs 2 cột (`changelogModal.ts`) và Cài đặt ngay trong Tạm dừng (`settingsModal.ts`).
3. Tối ưu giao diện Mobile (`<= 720px`): HUD 2 cột thoáng giữa màn hình, Minimap góc phải, Joystick & DASH đặt trên Loadout bar, hỗ trợ safe-area.
4. Tạo `session.ts` + `updateService.ts` tự kiểm tra `/version.json`, hiện màn hình download 0->100%, tự lưu ván chơi và khôi phục ngay sau khi tải lại.
5. Tạo `api/visits.js` và `api/online.js` trên Vercel, thêm thẻ Open Graph (`og:image`) và script `scripts/release.mjs` tự tăng patch version + deploy Vercel.
```

---

## 4. Quy trình Quay & Dựng Video Vibe Coding Nhanh & Đẹp (Workflow thực chiến)

Đừng quay liền một mạch 1 tiếng rồi mới ngồi cắt — sẽ rất mệt và video bị loãng. Hãy làm theo quy trình **4 bước quay-dựng tối ưu**:

1. **Bước 1 — Chuẩn bị nhánh Git theo từng tập (Checkpoint)**
   - Trước khi quay, tạo sẵn 6 nhánh hoặc 6 commit mốc (`ep1-meadow-map` → `ep6-polish-deploy`) đã chạy ngon không lỗi.
   - Khi quay cảnh gõ prompt & AI sửa code: quay màn hình IDE ở độ phân giải `1920×1080` (zoom font chữ `16–18px` để người xem trên điện thoại đọc được!).
2. **Bước 2 — Cắt thẳng thời gian chờ AI (Time-lapse 6× – 8×)**
   - Đoạn AI đang suy nghĩ/generate code: tua nhanh `6×–8×` (chỉ giữ 2–3 giây cho cảm giác sống động) rồi cắt thẳng sang khoảnh khắc **chạy `npm run dev` và kết quả hiện ra trên màn hình**.
   - Nếu gặp bug thật trong lúc quay (như lỗi icon trùng, lỗi lag 30 FPS): **ĐỪNG CẮT HẾT!** Giữ lại 15 giây chỉ ra bug + cách prompt AI sửa — khán giả cực kỳ thích xem quá trình debug thực tế vì nó chứng minh bạn làm thật!
3. **Bước 3 — Quay B-Roll Gameplay & Before/After (Cực tăng Retention)**
   - Mỗi tập quay riêng 3–4 đoạn B-roll `60 FPS` (tắt chuột thừa, phóng to vùng chi tiết: mặt cỏ, đàn quái nháy trắng, máy bay C-130, Boss đáp đất hất tung, thanh FPS Rust WASM) để chèn đè lên lúc giải thích lý thuyết.
4. **Bước 4 — Thu âm Voice-over sau khi cắt thô**
   - Cắt dựng khung hình xong rồi mới đọc lời thoại theo nhịp màn hình: câu ngắn, tự nhiên, tránh đọc thuộc lòng code từng dòng — hãy giải thích **TẠI SAO làm cách đó** (VD: *"Vì sao dùng CanvasTexture thay ảnh PNG?"*, *"Vì sao đổi Slime sang đỏ có sừng?"*).

---

## 5. Checklist Tối Ưu YouTube Cho Từng Tập

- [ ] **30 giây đầu**: Luôn show **kết quả đẹp nhất của tập đó ngay giây thứ 0–5**, tuyệt đối không chào hỏi dài dòng hay intro logo quá 2 giây.
- [ ] **Chapters (Mốc thời gian)** trong phần mô tả video khớp chính xác timeline để YouTube lập chỉ mục tìm kiếm Google.
- [ ] **Ghim bình luận đầu tiên**: Link chơi thử trực tiếp (`https://game.tanloc.online`) + Repo mã nguồn công khai (`https://github.com/tanloc10203/meadow-survivor-3d`) + bộ Prompt của tập đó + link Playlist các tập còn lại.
- [ ] **Tận dụng Shorts (15–35 giây) kéo view về video dài**: Cắt riêng từ mỗi tập 1 clip dọc:
  - *Short 1:* "Cách dựng map cỏ 3D không cần Blender chỉ bằng 50 dòng code"
  - *Short 2:* "Khi bạn thả 5 con Boss cùng lúc vào game web 3D..."
  - *Short 3:* "Đưa Rust + WebAssembly vào game trình duyệt: 30 FPS → 120 FPS!"
- [ ] **Kiểm tra Thumbnail ở kích thước nhỏ (di động)**: Chữ tối đa 2–3 từ, không đặt chi tiết quan trọng ở góc dưới phải (bị đồng hồ thời lượng YouTube che).
