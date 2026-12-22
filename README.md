# 🌿 Meadowfall — Sinh Tồn 3D Siêu Nhẹ

![Meadowfall](public/og-thumb.png)

> **Chơi ngay:** https://game.tanloc.online  
> **Phiên bản hiện tại:** `v1.0.53` · **Công nghệ:** TypeScript + Rust/WebAssembly (`sim.wasm`) + Vite 8 + Three.js 0.187 (Zero-asset procedural WebGL, Web Audio & Meadowfall Tactical SVG Icons)

**Meadowfall** là game bắn quái sinh tồn 3D low-poly trên trình duyệt, kết hợp nhịp độ **Vampire Survivors** với cơ chế **lút súng, phụ kiện & săn Thùng Thính kiểu PUBG** — được tối ưu GPU triệt để để chạy mượt **60 FPS** chỉ với **~19–30 draw calls**.

---

## ✨ Tính năng nổi bật

### 🔫 Kho súng 3D & Cơ chế PUBG
- **6 khẩu súng low-poly 3D thực chiến** (xoay nổi bật trên mặt đất & cầm trực tiếp trên tay nhân vật kèm độ giật và tia lửa nòng): `M416`, `AKM`, `Vector`, `UMP45`, `S12K`, `DP-28`.
- **5 bậc độ hiếm**: Thường, Hiếm, Sử Thi, Huyền Thoại, **Thần Thoại**.
- **5 phụ kiện cộng dồn**: Nòng giảm giật, Băng đạn, Scope, Đạn xuyên giáp, Giáp chống đạn — **đổi súng giữ nguyên toàn bộ phụ kiện & bậc Cường hóa (`+N`)**.
- **Cường hóa trùng súng (`+N`)**: Lút/mở Thính trúng khẩu đang cầm sẽ cộng `+1` (`+8% DMG`, `+3% tốc bắn`, cộng dồn không giới hạn).
- **Máy bay thả Thùng Thính (C-130)**: Bay qua bản đồ kèm tiếng động cơ giảm dần theo khoảng cách, thả thính có khói & chỉ hướng trên minimap.
- **Tự dọn vật phẩm**: Vật phẩm rơi trên đất sau **60 giây** không nhặt sẽ tự biến mất (nhấp nháy cảnh báo ở 8 giây cuối).

### ⚔️ 4 Vũ khí tự động & 10 Nâng cấp lên cấp
- **Vũ khí**: Kỹ Năng Xạ Thủ (súng chính), Tinh Thể Xoay (`2 → 8` viên), Sét Thảo Nguyên (`1 → 5` tia), Sóng Xung Kích.
- **Chỉ số**: Sức Mạnh Cổ Ngữ (`+DMG`), Nhịp Gió (`-CDR` & giảm hồi chiêu Dash), Giày Lông Vũ (`+tốc chạy`), Sinh Lực Rừng (`+Max HP` & hồi máu), Nam Châm Ngọc (`+tầm hút` & `+XP`), và **Huyết Ấn Hút Máu (`🩸 0.6% → 3%`, có trần hồi/giây)**.
- Hiệu ứng lên cấp cột sáng vàng & thanh `Level + HP + XP` trên đầu nhân vật phong cách MOBA.

### ☠️ 6 Bậc Boss (Bộ chiêu thức riêng) & Màn Đặc Biệt
Mỗi Boss có vòng báo màu riêng, tăng mạnh máu & sát thương về sau (tự scale theo cấp độ & bậc cường hóa súng `+N` của bạn):

| Bậc | Tên Boss | Xuất hiện | Bộ kỹ năng độc quyền |
| :-: | :--- | :-: | :--- |
| **I** | **Vệ Thần Đá** | `01:00` | Dậm Địa Chấn (choáng 0.65s), Lao Đâm Húc (1.45× dame) |
| **II** | **Vệ Thần Bão Tố** | `02:00` | Quạt 6 cầu gió tốc độ cao, Tốc Biến Gió + nổ 8 cầu gió 360° |
| **III** | **Vệ Thần Lôi Thần** | `03:00` | Mưa Sét Phạt (3 vòng sét, choáng 0.7s), Dịch Chuyển Sét sau lưng (choáng 0.75s) |
| **IV** | **Vệ Thần Dung Nham** | `04:00` | Mưa Thiên Thạch (4 vòng cam), Bộc Phá Nham Thạch + 12 cầu lửa 360° |
| **V+** | **Thái Cổ Chiến Thần** | `05:00+` | Ám Sát Dịch Chuyển sau lưng (choáng 0.85s), Liên Hoàn Đâm Húc xả 12 cầu xoắn, Mưa Phán Quyết |
| **Ω** | **Hủy Diệt Thái Cổ** *(Siêu Boss)* | `06:00` *(+3p)* | 3 pha **Nhật Thực Đỏ**, Thiên Thạch (Pha 3 có choáng), mưa đạn xoắn ốc, khiên + gọi hộ vệ (66%/33% HP), **Dịch Chuyển Hư Không** — chắc chắn rớt súng & 2 phụ kiện Thần Thoại |

- **👑 Màn đặc biệt `M★` — Hồi Sinh 5 Boss Huyền Thoại (`07:30`, lặp lại mỗi 6 phút)**: Đếm ngược `5 → 1`, triệu hồi cùng lúc cả **5 Boss (I → V+)** trong vòng ngũ giác quanh bạn với thanh máu tổng hợp ánh vàng. Hạ sạch thưởng **2 súng & 3 phụ kiện Thần Thoại**, 3 Medkit và 2.500 XP!
- **Cơ chế Choáng (`💫`)**: Có **2.2 giây miễn nhiễm** chống choáng liên tục; nhấn **`Space` (Dash)** khi đang choáng sẽ **giải choáng ngay lập tức**.

### 🧭 Trải nghiệm & Tiện ích
- **Đếm ngược qua màn `5 → 1`** kèm âm thanh tăng cao độ (trống trận riêng cho Siêu Boss / Màn Huyền Thoại) và huy hiệu màn (`M1..MΩ..M★`).
- **Minimap trung tâm** phía trên & bản đồ chiến thuật phóng to (`M`).
- **Kho súng & Bảng Boss 3D**: Render trực tiếp ảnh mô hình 3D thật cho 6 khẩu súng & 6 bậc Boss kèm % rớt đồ và thẻ kỹ năng.
- **Hướng dẫn chơi 4 bước** minh họa bằng ảnh 3D thật.
- **Tự phát hiện phiên bản mới & Lưu ván chơi**: Tự lưu vào `localStorage` (kể cả lúc đang mở bảng chọn Lên cấp / Thùng Thính) và tự khôi phục ngay sau khi bấm **Cập nhật & chơi tiếp**.
- **Changelogs 2 cột** gọn gàng, bấm trực tiếp nút hoặc nhãn version góc trái dưới.
- **Hỗ trợ Mobile / Cảm ứng**: Joystick ảo + nút Dash.

---

## 🎮 Điều khiển

| Phím | Chức năng |
| :--- | :--- |
| `W A S D` / `↑ ↓ ← →` | Di chuyển |
| `Space` / `Shift` | Dash (lướt né đạn & **giải choáng**) |
| `F` / `E` | Nhặt / đổi súng trên đất |
| `M` | Mở / đóng bản đồ lớn |
| `← →` / `A D` + `Enter` / `Space` / `1 2 3` | Chọn nhanh thẻ Lên cấp hoặc Thùng Thính |
| `P` / `Esc` | Tạm dừng |

---

## ⚡ Tối ưu GPU & Hiệu năng

- **Zero-asset**: Toàn bộ texture cỏ, UI thanh máu, mô hình súng/quái và hiệu ứng âm thanh đều được sinh bằng Canvas2D, `BufferGeometry` gộp và **Web Audio API** (không cần tải file ảnh/nhạc nặng).
- **`InstancedMesh` pooling**: Quái vật, đạn, ngọc XP, trái tim, hạt nổ, tia sét, vật phẩm 3D, đạn Boss và vòng báo chiêu (tô màu theo từng Boss qua `instanceColor`) đều dùng pool cấp phát sẵn, **zero-GC trong vòng lặp game**.
- **Không shadow map, không post-processing, không `backdrop-filter: blur()` toàn màn hình**.
- **2D Spatial Hash** tăng tốc va chạm và tìm mục tiêu gần nhất.
- **Dynamic DPR** có warmup 2.8s & áp dụng trước `renderer.render()`, kèm pre-compile shader ở frame khởi động để loại bỏ hiện tượng chớp nháy.
- **3 mức đồ họa**: Siêu nhẹ / Cân bằng / Đẹp.

---

## 📁 Cấu trúc thư mục

```text
meadow-survivor-3d/
├── .github/workflows/deploy.yml   # CI/CD tự động deploy
├── api/
│   └── visits.js                  # Vercel Serverless API đếm lượt truy cập (/api/visits)
├── public/og-thumb.png            # Ảnh Open Graph (1200×630)
├── scripts/release.mjs            # Script tăng patch version, build & deploy Vercel
├── src/
│   ├── main.ts                    # Composition root siêu gọn kết nối Engine & UI
│   ├── style.css                  # Giao diện HUD, modal & animations
│   ├── vite-env.d.ts              # Khai báo global Vite & debug handle
│   ├── types/
│   │   └── game.ts                # Toàn bộ TypeScript interfaces dùng chung
│   ├── game/                      # Tầng Logic & 3D Engine thuần (không đụng DOM)
│   │   ├── config.ts              # Giới hạn pool, preset đồ họa, chỉ số quái & 10 nâng cấp
│   │   ├── lootConfig.ts          # 8 khẩu súng, 5 phụ kiện, 5 độ hiếm & 6 bậc Boss
│   │   ├── combatMath.ts          # Công thức sát thương, DPS, XP lên cấp
│   │   ├── bossAi.ts              # Bộ chiêu thức 6 Boss, 3 pha Siêu Boss & Nhật Thực
│   │   ├── minimap.ts             # Vẽ bản đồ radar 2D & bản đồ chiến thuật phóng to
│   │   ├── session.ts             # Lưu & khôi phục phiên chơi (kể cả thẻ đang chọn)
│   │   ├── storage.ts             # Wrapper localStorage an toàn
│   │   ├── armoryPreview.ts       # Studio WebGL offscreen render ảnh 3D cho Kho súng & Hướng dẫn
│   │   ├── engine.ts              # Vòng lặp game chính, di chuyển, vũ khí & sync GPU
│   │   ├── pools.ts               # InstancedMesh pools, mô hình 3D & thanh máu trên đầu
│   │   ├── world.ts               # Đấu trường thảo nguyên, vật cản & ánh sáng
│   │   ├── audio.ts               # Bộ tổng hợp âm thanh Web Audio API
│   │   ├── spatialHash.ts         # Phân vùng không gian 2D O(1)
│   │   ├── textures.ts            # Sinh texture procedural (cỏ, vòng sóng, bóng)
│   │   └── changelog.ts           # Dữ liệu lịch sử cập nhật
│   └── ui/                        # Tầng Giao diện & Component dùng chung
│       ├── components/
│       │   ├── dom.ts             # Modal controller, Rack list 2 cột, Stat bar, Card dùng chung
│       │   └── floatPool.ts       # Pool 12 nhãn bay "+XP / +HP / -DMG" zero-GC
│       ├── hud.ts                 # Bộ điều khiển HUD trong trận & bảng chọn nâng cấp
│       ├── armoryModal.ts         # Modal Kho súng & Hồ sơ Boss 3D
│       ├── changelogModal.ts      # Modal Nhật ký cập nhật 2 cột
│       ├── guideModal.ts          # Modal Hướng dẫn chơi 4 bước minh họa 3D
│       ├── updateService.ts       # Tự kiểm tra /version.json & tải lại giữ phiên chơi
│       ├── visitCounter.ts        # Hiển thị tổng lượt truy cập website
│       └── touchInput.ts          # Joystick ảo & nút Dash cho thiết bị cảm ứng
├── index.html
├── package.json
├── tsconfig.json
├── vercel.json                    # Header no-store cho /version.json & /api/*
└── vite.config.js                 # Plugin tự xuất dist/version.json khi build
```

---

## 🎬 Kịch Bản Series Video Hướng Dẫn Vibe Code (6 Tập)

Toàn bộ báo cáo kiến trúc, phân chia **6 tập video YouTube**, timeline chi tiết, lời thoại mẫu, prompt từng bước và checklist sản xuất được lưu tại:
- 📄 **[docs/VIDEO_SERIES_SCRIPT.md](docs/VIDEO_SERIES_SCRIPT.md)**

---

## 🛠️ Chạy local & Deploy

```bash
# Cài dependencies
npm install

# Chạy môi trường dev (mặc định http://localhost:5173)
npm run dev

# Build production
npm run build

# Xem trước bản build tại port 5173
npx vite preview --port 5173

# Tự tăng patch version (x.y.z+1), build & deploy lên Vercel production
npm run deploy
```
