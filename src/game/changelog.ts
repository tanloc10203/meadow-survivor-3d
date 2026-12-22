import type { ChangelogEntry } from '../types/game';

/**
 * Concise, scannable Patch Notes (newest first).
 * Types: 'new' | 'balance' | 'fix'
 */
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '1.0.55',
    date: '22/12/2026',
    title: 'Ném Lựu Đạn siêu mượt bằng Click chuột thẳng vào đàn quái + vòng báo vùng nổ',
    latest: true,
    items: [
      { type: 'fix', text: 'Ném Lựu đạn không còn vướng tay WASD: chỉ cần Click chuột (trái hoặc phải) thẳng vào vị trí muốn ném trên sân đấu (vẫn hỗ trợ phím Q/G tự ngắm), hiện rõ vòng cam báo vùng nổ + tia lửa bay vòng cung và nổ ngay sau 0.52s khi chạm đất!' },
    ],
  },
  {
    version: '1.0.54',
    date: '22/12/2026',
    title: 'Chọn 3 Đặc Vụ (Đột Kích · Sát Thủ · Kỹ Sư) & Bảng Xếp Hạng Top 10 Online',
    items: [
      { type: 'fix', text: 'Sửa ngay lỗi đơ game khi chọn Tinh Thể Xoay ở v1.0.53 (orbMat dùng MeshBasicMaterial không có emissive).' },
      { type: 'new', text: 'Chọn 1 trong 3 Đặc Vụ ngay trên Menu: 🪖 Lính Đột Kích (M416 +6% DMG), 🥷 Sát Thủ Bóng Đêm (UMP45, +14% tốc chạy, +12% Crit, -16% hồi chiêu Dash), 🛠️ Kỹ Sư Hỏa Lực (DP-28, 130 HP, Giáp Lv.1 & Drone Hộ Tống ngay từ Lv.1!).' },
      { type: 'new', text: 'Bảng Xếp Hạng Top 10 Online (/api/leaderboard dùng Redis): bấm nút Top 10 trên Menu để xem bảng vàng và nhập tên ghi danh ngay khi kết thúc ván chơi!' },
    ],
  },
  {
    version: '1.0.53',
    date: '22/12/2026',
    title: 'Tiến Hóa Vũ Khí (7 Dạng Tiến Hóa Độc Quyền chuẩn Vampire Survivors)',
    items: [
      { type: 'new', text: '6 Dạng Tiến Hóa Súng (tự kích hoạt khi ghép Súng với Phụ kiện Vàng/Thần tương ứng): M416 Hỏa Thần, AKM Phá Giáp, Plasma Minigun (Vector), UMP45 Sát Thủ, Long Hỏa Pháo (S12K) và Pháo Đài Đĩa Bay (DP-28) — đổi hẳn màu đạn, kích cỡ đạn & tăng mạnh chỉ số!' },
      { type: 'new', text: 'Tiến Hóa Tinh Thể Xoay Lv.6 + Hút Máu → 🩸 Vòng Huyết Kiếm (+40% DMG, bán kính rộng hơn, tinh thể chuyển đỏ hồng phát sáng).' },
    ],
  },
  {
    version: '1.0.52',
    date: '22/12/2026',
    title: 'Sự kiện Bản đồ Ngẫu nhiên: Đài Tế Cổ Đại & Vòng Bo Điện Xanh PUBG',
    items: [
      { type: 'new', text: 'Đài Tế Cổ Đại (xuất hiện từ 00:50, lặp mỗi 75s, hiển thị sao vàng-xanh trên Minimap): đứng trong vòng sáng 3.5s để nhận 1 trong 3 Phước Lành cực mạnh — 8s Bất Tử & Tăng tốc, Hút sạch toàn bộ XP + 100% Nộ, hoặc Mưa Pháo Kích quét quái!' },
      { type: 'new', text: 'Vòng Bo Điện Xanh PUBG: trước Siêu Boss Ω (05:30), vòng điện xanh thu hẹp dần vào trung tâm trong 24 giây (hiện cả trong 3D lẫn trên Minimap), tăng kịch tính sinh tồn.' },
    ],
  },
  {
    version: '1.0.51',
    date: '22/12/2026',
    title: 'Drone Hộ Tống 3D & Lựu Đạn Chiến Thuật [Q] (PUBG Vibe)',
    items: [
      { type: 'new', text: 'Drone Hộ Tống 3D (tự mở khóa từ Cấp 5): bay lượn quanh vai nhân vật, tự động khóa tia Plasma bắn hỗ trợ mục tiêu gần nhất và gom hút ngọc XP trong tầm 4.8m!' },
      { type: 'new', text: 'Kỹ năng ném Lựu Đạn Chiến Thuật [Q] (kèm nút bấm trên PC & Mobile): ném lựu đạn nảy nhịp rồi phát nổ hất tung cả đàn quái trong bán kính 6.4m với sát thương diện rộng lớn.' },
    ],
  },
  {
    version: '1.0.50',
    date: '22/12/2026',
    title: 'Hệ thống Combo Kill & Chế độ Bùng Nổ OVERDRIVE [E]',
    items: [
      { type: 'new', text: 'Chuỗi Combo Kill (×15 Spree → ×30 Dominating → ×50 Rampage → ×80 Unstoppable → ×100+ Godlike) kèm âm thanh tăng tông & huy hiệu Combo góc trên trái.' },
      { type: 'new', text: 'Thanh Nộ OVERDRIVE [E]: hạ quái & Boss để tích đầy 100%, bấm phím E (hoặc chạm nút ⚡ NỘ trên điện thoại) để bật 6.5 giây Cuồng Bạo — ×1.75 tốc bắn, +35% sát thương, đạn lửa vàng, sóng đẩy lùi đàn quái và camera zoom cận kịch tính!' },
    ],
  },
  {
    version: '1.0.49',
    date: '22/12/2026',
    title: 'Thời Tiết Động & Thiên Nhiên Sống theo từng Bản Đồ (Bướm, Mưa Sấm, Tuyết, Tàn Lửa, Cát Bay)',
    items: [
      { type: 'new', text: 'Thêm hệ thống Thời tiết & Thiên nhiên động riêng cho cả 7 bản đồ (chỉ tốn đúng +1 draw call nhờ InstancedMesh): bướm & bồ công anh bay trên Thảo Nguyên, mưa chéo kèm chớp trời trên Biển Nông Bão Tố, tuyết rơi Băng Lôi, tàn lửa bay ngược Dung Nham, cát cuốn Sa Mạc và mảnh vỡ hư không trên Nhật Thực.' },
      { type: 'fix', text: 'Tự động co giãn mật độ thời tiết theo mức đồ họa (120 FPS / Siêu nhẹ / Cân bằng / Đẹp) để giữ vững FPS mượt mà.' },
    ],
  },
  {
    version: '1.0.48',
    date: '22/12/2026',
    title: 'Cân bằng Boss chuẩn Survivor-like, Thẻ Vượt Giới Hạn + Trang Bị khi lên cấp cao, Đa Boss cuối trận & làm rõ bản đồ Lửa',
    items: [
      { type: 'balance', text: 'Tăng máu Boss (1400 → 2200 nền & nhân bậc I→Ω) và cân đều DPS giữa 6 khẩu súng để Boss không còn bị bắn gục quá nhanh, mỗi trận đấu Boss kéo dài kịch tính 20–50 giây chuẩn Vampire Survivors / Brotato.' },
      { type: 'new', text: 'Không bao giờ hết thẻ ở cấp cao: khi nâng cấp cốt lõi đã gần/đã tối đa, bảng Lên cấp tự động bổ sung đủ 3 lựa chọn gồm Nâng bậc Phụ kiện chưa max, Cường hóa Súng đang cầm (+1) và 5 thẻ Đột Phá Vượt Giới Hạn cộng dồn vô hạn.' },
      { type: 'new', text: 'Đa Boss leo thang & Animation Boss sống động: từ Màn 5 xuất hiện Song Boss (2 Boss), từ Màn 8+ xuất hiện Tam Boss (3 Boss) thả bom nối tiếp; Boss dưới 38% máu kích hoạt Cuồng Nộ (aura lửa + tốc đánh nhanh + rung chấn), nghiêng người lao húc, bay tụ lực dịch chuyển và nổ 2 vòng sóng khi bị hạ.' },
      { type: 'fix', text: 'Làm lại bề mặt bản đồ Lửa / Dung Nham (tông đá tro núi lửa dịu mắt, giảm đường nứt vàng chói gây rối) để nhìn cực rõ nhân vật, quái đỏ, ngọc XP và đạn Boss.' },
    ],
  },
  {
    version: '1.0.47',
    date: '21/12/2026',
    title: 'Tăng sức mạnh toàn bộ 6 khẩu súng, tăng tỉ lệ rớt súng hiếm & giảm máu lính quá trâu',
    items: [
      { type: 'balance', text: 'Tăng ~25–30% sát thương & tốc bắn cơ bản cho cả 6 khẩu súng (M416: 16→21, AKM: 25→33, Vector: 10→14, UMP45: 15→20, S12K: 13→17×5, DP-28: 20→26×2) để bắn lính cực sướng tay ngay từ đầu trận.' },
      { type: 'balance', text: 'Sửa công thức máu lính thường (bỏ nhân chồng bậc Boss khiến máu phình 9.7× ở phút 4 → mượt ~3.8×), hạ sát thương lính & Quái Tinh Anh và cân bằng lại 3 mức độ khó (Thường 0.85×, Khó 1.18×, Ác Mộng 1.65×).' },
      { type: 'balance', text: 'Tăng tỉ lệ rớt súng Hiếm / Sử Thi / Huyền Thoại trên bản đồ & từ Boss Bậc I–II (72% / 80%), sau phút 1 đồ rơi tối thiểu bậc Hiếm và sau 2:30 tối thiểu Sử Thi.' },
    ],
  },
  {
    version: '1.0.46',
    date: '21/12/2026',
    title: 'Tối giản bảng Menu chính (bỏ mô tả, 3 thẻ lặp & dãy phím thừa)',
    items: [
      { type: 'fix', text: 'Loại bỏ dòng mô tả dài, 3 thẻ lặp (Kỷ lục / Online / Truy cập — đã có sẵn ở góc dưới trái) và dãy phím tắt thừa ở cuối Menu chính (đã có nút Hướng dẫn), giúp màn hình bắt đầu gọn gàng và tập trung hơn.' },
    ],
  },
  {
    version: '1.0.45',
    date: '21/12/2026',
    title: 'HUD chuẩn Liên Minh Huyền Thoại (Minimap góc dưới phải), tùy chỉnh vị trí trong Cài đặt & tối ưu màn nhỏ',
    items: [
      { type: 'new', text: 'Đưa Minimap về góc Dưới Phải chuẩn LMHT mặc định và thêm tùy chọn Vị trí Minimap (Dưới phải / Trên phải / Trên trái / Trên giữa / Ẩn), Cỡ Minimap (Nhỏ / Vừa / Lớn) và Vị trí Thông báo ngay trong Cài đặt (kèm nút ⚙ mở nhanh trên HUD).' },
      { type: 'fix', text: 'Xóa sạch tình trạng chữ/thông báo & Minimap đè lên nhân vật giữa màn hình: gộp đồng hồ + chỉ hướng Thính cùng 1 hàng trên đỉnh, đưa cảnh báo Máu thấp về góc trái dưới thanh HP, đẩy thông báo sự kiện về góc phải và đẩy cảnh báo Choáng/Dash/Đếm ngược ra ngoài vùng trung tâm.' },
      { type: 'fix', text: 'Tối ưu bố cục màn hình nhỏ/laptop (chiều cao ≤ 760px): thu gọn HUD, thanh Boss và hộp chọn thẻ Lên cấp / Mở Thính thoáng đẹp, không còn bị chật hay đè lên thanh trang bị.' },
    ],
  },
  {
    version: '1.0.44',
    date: '21/12/2026',
    title: 'Thiết kế lại thanh cuộn tối siêu mảnh đồng bộ giao diện game',
    items: [
      { type: 'fix', text: 'Thay thanh cuộn trắng mặc định của Windows bằng thanh cuộn tối bán trong suốt siêu mảnh (6px, bo tròn, phát sáng vàng hổ phách khi di chuột, bỏ hẳn 2 nút mũi tên thô) trên toàn bộ cửa sổ Changelogs, Kho súng, Hướng dẫn và Cài đặt.' },
    ],
  },
  {
    version: '1.0.43',
    date: '21/12/2026',
    title: 'Cân bằng (Nerf) chỉ số & tỉ lệ mở Thùng Thính để giữ độ kịch tính về cuối trận',
    items: [
      { type: 'balance', text: 'Giảm ~50% sức mạnh 6 chỉ số Đặc biệt Thính: Đạn Diệt Thần (+30% → +15% DMG Boss), Xung Kích Chí Mạng (+45%/+8% → +20%/+4%), Lõi Quá Tải (bỏ cộng +1 tia vô hạn, đổi thành +12% tốc bắn & +8% DMG), Đạn Xuyên Phá (+2/+20% → +1/+10%), Huyết Thanh Titan (+55 Max HP hồi đầy → +25 Max HP hồi +40 HP & +0.5/s), Lõi Thời Gian (-15%/+14% → -8%/+7%).' },
      { type: 'balance', text: 'Giảm Cường hóa trùng súng (+12%/+5% → +8% DMG & +3% tốc bắn), hạ tỉ lệ rơi Huyền Thoại/Thần Thoại sớm từ Thính (44% → 24% trước 03:00; 68% → 44% từ 03:00+) và giãn chu kỳ thả Thính thành 00:30 rồi mỗi 50 giây.' },
    ],
  },
  {
    version: '1.0.42',
    date: '21/12/2026',
    title: 'Làm sáng & nổi bật Tháp Núi Lửa, Cột & Đá trên bản đồ Dung Nham và Nhật Thực',
    items: [
      { type: 'fix', text: 'Tăng độ tương phản và thêm ánh sáng nóng nhẹ (propEmissive) cho toàn bộ Nón Núi Lửa, Cột Obelisk và Đá trên bản đồ Dung Nham & Nhật Thực — nhìn rõ đường đi và chướng ngại vật ngay lập tức, không còn bị chìm màu nâu tối vào nền đất.' },
    ],
  },
  {
    version: '1.0.41',
    date: '21/12/2026',
    title: 'Thống nhất 1 màu duy nhất cho toàn bộ đạn Boss & Quái Tinh Anh (hết rối nhiều màu)',
    items: [
      { type: 'fix', text: 'Đồng bộ toàn bộ đạn của mọi bậc Boss & Quái Tinh Anh về duy nhất 1 tông màu Hồng Đỏ Neon (#ff006e) + lõi trắng + cánh đen sắc nét (bỏ nhấp nháy đổi màu theo từng Boss), nổi bật trên cả 6 loại địa hình và nhìn phát nhận ra ngay!' },
    ],
  },
  {
    version: '1.0.40',
    date: '21/12/2026',
    title: 'Chống Quái Sinh Dồn & Bao Vây Oan Khi Chọn Nâng Cấp / Mở Thính',
    items: [
      { type: 'fix', text: 'Tạm ngưng sinh quái mới trong 0.45s hiệu ứng cột sáng Lên cấp và giữ nhịp nghỉ 1.35s sau khi vừa bấm chọn thẻ (đồng thời đẩy lùi Đợt Tập Kích nếu sắp nổ ngay lúc đó).' },
      { type: 'balance', text: 'Bổ sung sóng đẩy nhẹ quái áp sát trong 5.5m + 0.7s miễn thương ngay khi đóng bảng chọn thẻ Lên cấp / Hòm Thính để bạn luôn kịp bấm phím di chuyển mượt mà.' },
    ],
  },
  {
    version: '1.0.39',
    date: '21/12/2026',
    title: 'Màn Đi Trên Mặt Nước Có Dấu Chân Lan Sóng, Tách Bạch Đạn Địch & Loading Cập Nhật Mượt',
    items: [
      { type: 'new', text: 'Nâng cấp Màn 2 (02:00) thành 🌊 Biển Nông Bão Tố (đi trên mặt nước thật sự): mặt nước xanh ngọc phản chiếu ánh sáng trôi chảy liên tục, chân nhân vật lội nhẹ dưới nước, mỗi bước chân trái/phải đè xuống tạo vòng sóng đồng tâm lan tỏa + bắn giọt bọt nước & tiếng lội nước êm dịu (Dash & Boss đáp đất tạo sóng lớn!).' },
      { type: 'new', text: 'Tách bạch 100% đòn đánh của Boss & Quái Tinh Anh khỏi vật phẩm thu thập: đổi đạn địch thành Mũi Lao Gai Đỏ-Đen chĩa thẳng theo hướng bay + nhấp nháy cảnh báo, thêm tâm chữ × nguy hiểm trong vòng báo nổ Boss, và đổi vật phẩm hồi máu rơi thành Chữ Thập Xanh Ngọc (+) sáng nổi bật.' },
      { type: 'new', text: 'Tối ưu hoàn toàn trải nghiệm sau khi bấm Cập nhật phiên bản mới: giữ nguyên màn hình Placeholder Loading liền mạch qua lúc reload (triệt tiêu 100% hiện tượng chớp lại màn hình Menu bắt đầu), đợi khung hình trận đấu vẽ xong mới kéo 100% và fade-out mượt vào đúng trận đang chơi!' },
      { type: 'fix', text: 'Kiểm toán & đồng bộ toàn bộ 10 thẻ Lên cấp + 6 Súng, 5 Phụ kiện, 6 Chỉ số Đặc biệt Hòm Thính (đảm bảo mọi nâng cấp & thẻ Thính hoạt động 100%).' },
    ],
  },
  {
    version: '1.0.38',
    date: '21/12/2026',
    title: 'Đổi Hẳn Địa Hình 3D Mới Theo Từng Màn Boss (Núi Lửa, Băng Tuyết, Kim Tự Tháp, Hư Không)',
    items: [
      { type: 'new', text: 'Mỗi màn Boss không chỉ đổi màu mà biến đổi hoàn toàn bề mặt địa hình + kiến trúc 3D (0 draw call tăng thêm) kèm hiệu ứng vật thể mới trồi lên từ mặt đất: Thảo Nguyên Cỏ & Rừng Thông → Đá Phiến Bão Tố & Bia Obelisk → Sân Băng Tuyết & Cụm Băng Khổng Lồ → Đá Bazan Nứt Nham Thạch & Nón Núi Lửa → Sa Mạc Cát & Kim Tự Tháp Hoàng Kim → Sàn Cổ Ngữ & Tinh Thể Hư Không!' },
    ],
  },
  {
    version: '1.0.37',
    date: '21/12/2026',
    title: 'Cân bằng lại Máu Boss cuối & Thêm 6 Chỉ Số Đặc Biệt Độc Quyền Hòm Thính',
    items: [
      { type: 'balance', text: 'Giảm mạnh máu quá đà của các Boss màn sau để súng bắn hạ được sướng tay hơn: Boss II (×3.4 → ×2.5), Boss III (×7.5 → ×4.5), Boss IV (×16 → ×7.8), Boss V+ (×32 → ×13.5), Siêu Boss Ω (×110 → ×32, khiên pha giảm 50% thay vì 70%) và giảm hệ số phình máu theo cấp độ & Màn 5 Boss Huyền Thoại.' },
      { type: 'new', text: 'Tăng mạnh tỉ lệ Hòm Thính ra đồ Huyền Thoại / Thần Thoại (tới 68% sau phút 03:00) và đảm bảo mỗi Hòm Thính luôn có 1–2 thẻ Chỉ Số Đặc Biệt cộng dồn vĩnh viễn.' },
      { type: 'new', text: 'Bổ sung 6 Chỉ Số Đặc Biệt mới độc quyền Hòm Thính: Đạn Diệt Thần (+30% DMG lên Boss & Tinh Anh), Xung Kích Chí Mạng (+45% DMG Crit & +8% Crit), Lõi Quá Tải (+1 tia đạn & +18% tốc bắn), Đạn Xuyên Phá (+2 xuyên & +20% DMG), Huyết Thanh Titan (+55 Max HP, hồi đầy 100% máu & +1.2 hồi/s), Lõi Thời Gian (-15% hồi chiêu & +14% tốc chạy).' },
    ],
  },
  {
    version: '1.0.36',
    date: '21/12/2026',
    title: 'Tối ưu thị giác Nhân vật, 3 loại Quái & Vật phẩm — tách bạch 100%, không còn rối mắt ở màn cao',
    items: [
      { type: 'new', text: 'Nâng cấp Nhân vật: thêm Vòng Định Vị Chiến Thuật + mũi tên hướng di chuyển dưới chân (tự đổi màu Cyan → Băng sáng khi Dash → Đỏ khi máu nguy hiểm → Vàng khi bị choáng) cùng cầu vai trắng-xanh nổi bật giữa đàn quái đông.' },
      { type: 'new', text: 'Thiết kế lại toàn bộ 3 loại lính tách hẳn khỏi cỏ, đá và đồ rơi (0 draw call tăng thêm): Slime Gai (đỏ san hô + 2 sừng vàng + mắt trắng sắc nét), Dơi Ma (thân tím đậm + sải cánh đỏ thẫm rộng + mắt vàng chói), Golem Hắc Diện (đá đen + cầu vai giáp cam cháy + khe mắt đỏ rực).' },
      { type: 'balance', text: 'Tách hẳn ngôn ngữ hình học của Vật phẩm rơi: chuyển bệ vật phẩm sang Khung Hình Thoi Xoay sắc nét, nâng cấp Phụ kiện thành Hộp Tiếp Tế có sọc trắng-vàng nổi bật, làm gọn Ngọc XP & giảm nhiễu cột sáng khi chơi lâu.' },
    ],
  },
  {
    version: '1.0.35',
    date: '21/12/2026',
    title: 'Sửa & Đồng bộ chỉ số Giảm Hồi Chiêu Dash (Space) theo Nhịp Gió, Cấp độ & Băng đạn',
    items: [
      { type: 'fix', text: 'Chuẩn hóa công thức giảm hồi chiêu Dash (Space) qua computeDashCooldown(): sửa sai lệch 2.3s/2.2s, đồng bộ khi khôi phục ván lưu và chuyển Nhịp Gió sang cộng dồn thẳng -14%/cấp (tối đa -70% ở Lv.5) thay vì giảm dần theo cấp số nhân.' },
      { type: 'new', text: 'Cộng thêm giảm hồi chiêu Dash khi Lên cấp (-1.5%/cấp, tối đa -18%) và khi nhặt Băng đạn nhanh (-3% → -15%, sàn thấp nhất 0.55s) giúp lướt né Boss mượt mà hơn hẳn.' },
      { type: 'new', text: 'Hiển thị trực tiếp % giảm hồi chiêu ngay trên thanh Dash (VD: Dash · 1.2s (-45%) [Space] + tooltip chi tiết) và thêm chip Nhịp Gió (-XX%) bên dưới thanh Dash.' },
    ],
  },
  {
    version: '1.0.33',
    date: '21/12/2026',
    title: 'Bộ Icon Tactical SVG Thiết Kế Riêng cho Meadowfall (39 icon vector sắc nét 100%)',
    items: [
      { type: 'new', text: 'Thiết kế riêng bộ 39 icon SVG duotone phong cách chiến thuật (Meadowfall Tactical Icon Pack) thay thế toàn bộ emoji hệ điều hành trên Menu, HUD, Thanh trang bị PUBG, Thẻ nâng cấp, Thùng Thính, Tạm dừng & Cài đặt.' },
      { type: 'new', text: 'Bổ sung 4 hình dáng súng riêng biệt (Súng trường AR, SMG, Shotgun S12K, Trung liên đĩa DP-28) và 5 biểu tượng phụ kiện chuyên dụng (Nòng, Băng đạn, Ống ngắm, Đạn xuyên, Áo giáp) hiển thị sắc nét mọi độ phân giải trên cả PC & Mobile.' },
      { type: 'new', text: 'Nâng cấp biểu tượng trên thẻ Lên cấp & Mở Thính vào khung huy hiệu tối viền phát sáng theo màu hiếm, 0 HTTP request thêm và giữ nguyên 60–120 FPS.' },
    ],
  },
  {
    version: '1.0.32',
    date: '21/12/2026',
    title: 'Thêm mục Cài đặt (Settings) trong Tạm dừng — chỉnh Đồ họa, Độ khó & Âm thanh ngay trong trận',
    items: [
      { type: 'new', text: 'Làm gọn hộp Tạm dừng và bổ sung mục ⚙️ Cài đặt chuyên biệt: đổi trực tiếp Độ khó (Thường / Khó / Ác Mộng 💀), Đồ họa (⚡ 120 FPS / Siêu nhẹ / Cân bằng / Đẹp), bật/tắt Âm thanh SFX, Giọng đếm ngược Đột Kích, thanh FPS/GPU và Rung màn hình.' },
      { type: 'new', text: 'Thêm nút 🏠 Menu trong Tạm dừng để quay về màn hình chính (tự động lưu ván chơi hiện tại để Tiếp tục bất cứ lúc nào).' },
    ],
  },
  {
    version: '1.0.31',
    date: '21/12/2026',
    title: 'Hỗ trợ 120Hz / 144Hz (⚡ Chế độ 120 FPS Turbo) & Mở rộng Rust/WASM cho hạt VFX',
    items: [
      { type: 'new', text: 'Thêm mức đồ họa ⚡ 120 FPS (Turbo) tại Menu & Tạm dừng: tắt MSAA phần cứng, tinh giản cỏ & bỏ bóng mờ quái nhỏ (chỉ giữ bóng người chơi + Boss) giúp GPU dễ dàng đạt 120–144 FPS trên màn hình tần số quét cao.' },
      { type: 'new', text: 'Tự động nhận diện tần số quét màn hình (60 / 90 / 120 / 144 / 165 / 240 Hz) cho Dynamic DPR và chuyển toàn bộ góc xoay thân nhân vật sang độc lập tốc độ khung hình (dt).' },
      { type: 'new', text: 'Đưa thêm vòng lặp 360 hạt hiệu ứng (step_particles) xuống nhân Rust/WebAssembly (sim.wasm) để giảm thêm thời gian CPU dưới 1ms/khung hình.' },
    ],
  },
  {
    version: '1.0.30',
    date: '21/12/2026',
    title: 'Tăng tốc vật lý bằng Rust + WebAssembly (🦀 WASM) & Cắt 65% tam giác quái',
    items: [
      { type: 'new', text: 'Tích hợp nhân mô phỏng vật lý biên dịch từ Rust sang WebAssembly (/sim.wasm ~17 KB): chạy Spatial Grid, đẩy tách đàn quái O(N) và va chạm vật cản trực tiếp trên bộ nhớ WASM không rác GC (hiển thị 🦀 + thời gian CPU ms ngay trên thanh FPS).' },
      { type: 'fix', text: 'Giảm 65% số tam giác của Slime (80 → 20 tam giác/con, tiết kiệm hơn 12.000 tam giác lúc đông quái) và viết thẳng ma trận 4×4 cho toàn bộ đàn quái.' },
      { type: 'fix', text: 'Ngắt kết nối (disconnect) toàn bộ node Web Audio sau khi phát xong chống nặng dần khi chơi lâu, đồng thời cache style thanh máu Boss trong HUD.' },
    ],
  },
  {
    version: '1.0.29',
    date: '21/12/2026',
    title: 'Khôi phục màu Thảo Nguyên xanh gốc & Tối ưu sâu GPU Shader / Fill-Rate',
    items: [
      { type: 'fix', text: 'Khôi phục nguyên bản 100% màu cỏ xanh nắng Thảo Nguyên gốc cho Màn 1, đồng thời giữ trọn vẹn các bản đồ Bão Tố / Băng Lôi / Dung Nham / Hoàng Kim / Nhật Thực sống động khi qua Boss.' },
      { type: 'fix', text: 'Giảm ~45% tải fragment shader GPU (bỏ tính toán flatShading dFdx/dFdy thừa trên các mesh đã bake flat normal), viết trực tiếp ma trận 4×4 cho đạn/ngọc/hạt/bóng, giới hạn bóng mờ đè nhau (-75% overdraw) và khóa mức Cân bằng về DPR 1.0× siêu mượt.' },
    ],
  },
  {
    version: '1.0.28',
    date: '21/12/2026',
    title: '7 Bản Đồ Biến Đổi Theo Từng Boss (Thảo Nguyên → Dung Nham → Nhật Thực) & Cân Bằng Tốc Độ Quái',
    items: [
      { type: 'new', text: 'Mỗi Boss xuất hiện sẽ biến đổi mượt toàn bộ bản đồ 3D (trời, sương mù, mặt đất, rừng thông, đá tảng, vòng bo & cả Minimap — 0 draw call tăng thêm): 🌿 Thảo Nguyên (Boss I) → 🌪️ Thung Lũng Bão Tố (Boss II) → ⚡ Cao Nguyên Băng Lôi (Boss III) → 🌋 Vùng Đất Dung Nham phát sáng (Boss IV) → 🏛️ Thánh Địa Hoàng Kim (Boss V+) → 🌑 Nhật Thực Hư Không (Siêu Boss Ω) → 👑 Đấu Trường Thần Thoại (5 Boss).' },
      { type: 'balance', text: 'Giảm tốc độ chạy của lính về mức hợp lý hơn (Slime 2.65, Dơi Tím 4.35, Golem 1.95, Boss 2.65), tăng dần mượt theo Độ khó & từng Màn Boss (+5%/màn) và khóa trần ≤ 88% tốc chạy người chơi để luôn có thể thả diều.' },
    ],
  },
  {
    version: '1.0.27',
    date: '21/12/2026',
    title: 'Khóa mượt 60 FPS — Triệt tiêu tụt nhịp 60 → 30 FPS trên PC & Mobile',
    items: [
      { type: 'fix', text: 'Tối ưu upload GPU buffer từng phần (addUpdateRange) cho toàn bộ InstancedMesh — giảm 60–85% băng thông PCIe mỗi khung hình.' },
      { type: 'fix', text: 'Cache sẵn nền Minimap tĩnh (bỏ ctx.clip() & vẽ lại nền mỗi 200ms) và bỏ animation box-shadow gây repaint CPU khi đánh Boss.' },
      { type: 'fix', text: 'Tách giọng đếm ngược (SpeechSynthesis) ra khỏi khung hình render để không bao giờ khựng VSync, tắt MSAA trên điện thoại để tăng gấp đôi fill-rate và giảm rung DPR.' },
      { type: 'fix', text: 'Đưa màn hình Download cập nhật lên lớp trên cùng (z-index 9500) nổi rõ tuyệt đối.' },
    ],
  },
  {
    version: '1.0.26',
    date: '21/12/2026',
    title: 'Độ khó tăng dần từ thấp đến cao & Hiệu ứng tải bản cập nhật tức thì',
    items: [
      { type: 'balance', text: 'Làm mượt đường cong độ khó trên chế độ Khó & Ác Mộng: phút đầu nhẹ nhàng dễ farm (tăng dần mượt từ 00:00 đến 100% ở phút 02:30), dời Đợt Tập Kích đầu sang 00:55 và Quái Tinh Anh sang 01:05.' },
      { type: 'new', text: 'Thêm màn hình hiệu ứng Download bản cập nhật (0% → 100%) khi bấm cập nhật: tự tải trước sẵn toàn bộ tệp JS/CSS mới vào cache và dọn cache cũ để tải lại là vào thẳng phiên bản mới tức thì!' },
      { type: 'fix', text: 'Chuyển nốt nhãn phiên bản sang Tooltip UI game (triệt tiêu 100% tooltip mặc định của trình duyệt).' },
    ],
  },
  {
    version: '1.0.25',
    date: '21/12/2026',
    title: 'Tối ưu toàn diện giao diện Mobile (chuẩn bố cục dọc không chồng chéo)',
    items: [
      { type: 'new', text: 'Thiết kế lại HUD di động gọn thoáng kiểu PUBG Mobile: thanh Máu/Dash/Vũ khí gọn bên trái, nút chức năng & Minimap thu gọn ở góc trên phải — mở rộng tối đa tầm nhìn chính giữa sân đấu.' },
      { type: 'fix', text: 'Ẩn nhãn version/online/truy cập khi đang vào trận trên điện thoại (hiển thị căn giữa đẹp tại Menu), không còn đè lên biểu tượng vũ khí.' },
      { type: 'fix', text: 'Chỉnh lại vị trí Banner thông báo không che Minimap, mặc định thu gọn thanh FPS trên màn hình nhỏ (bấm nút FPS để bật dạng rút gọn).' },
      { type: 'fix', text: 'Gọn lại thanh trang bị dưới đáy (không bị gãy chữ M416), nâng Joystick ảo & nút DASH lên trên thanh trang bị kèm hỗ trợ safe-area tai thỏ.' },
    ],
  },
  {
    version: '1.0.24',
    date: '21/12/2026',
    title: 'Tối ưu FPS cấp cao, Boss thả bom có Vùng Bay, Realtime Online & Tooltip UI Game',
    items: [
      { type: 'fix', text: 'Triệt tiêu giật lag ở cấp cao: bỏ forced reflow khi nhặt ngọc XP, gom xử lý hạ quái 1 lần/frame (bỏ rebuild SpatialHash giữa frame), đánh chỉ mục SpatialHash cho toàn bộ vật cản (nhanh gấp 50×), frustum-cull quái/ngọc/hạt ngoài màn hình và giới hạn upload CanvasTexture + giọng Web Audio.' },
      { type: 'new', text: 'Nâng cấp Boss đáp đất kiểu Thả Bom từ trên cao: hiện rõ Vùng Bay / Vùng Nổ 2 lớp màu đỏ-vàng trên mặt đất, tiếng còi bom rơi, nổ 3 tầng sóng xung kích hất tung quái lên không trung & thổi bay người chơi nếu không kịp né hoặc Dash (Space)!' },
      { type: 'balance', text: 'Cân bằng lại Huyết Ấn Hút Máu (0.6% → 3%, trần tối đa 11 HP/giây và tạm ngưng 0.48s sau khi dính đòn) để súng cấp cao không còn cảm giác bất tử; chiêu Boss & đáp đất xuyên iFrames quái thường và tạo lực đẩy văng rõ rệt.' },
      { type: 'new', text: 'Thêm bộ đếm Realtime người đang online (/api/online) với chấm xanh nhấp nháy tại Menu & góc dưới trái.' },
      { type: 'new', text: 'Thay toàn bộ tooltip mặc định của trình duyệt bằng Tooltip UI phong cách game tối giản, tự căn chỉnh mép màn hình.' },
    ],
  },
  {
    version: '1.0.23',
    date: '21/12/2026',
    title: 'Gỡ súng bắn tỉa (Kar98k & AWM) — tập trung kho súng trường & xả đạn cơ động',
    items: [
      { type: 'balance', text: 'Gỡ 2 khẩu bắn tỉa bắn chậm (Kar98k, AWM) khỏi kho súng, Boss drop và Thùng Thính — giữ lại 6 khẩu thực chiến nhất: M416, AKM, Vector, UMP45, S12K và DP-28.' },
      { type: 'balance', text: 'Cân bằng lại tỉ lệ rớt súng của cả 6 bậc Boss & Thùng Thính (tăng mạnh tỉ lệ rơi DP-28, AKM và S12K ở các màn Boss cuối).' },
      { type: 'fix', text: 'Tự động chuyển đổi an toàn các ván lưu cũ đang cầm Kar98k/AWM sang AKM mà vẫn giữ nguyên độ hiếm & bậc Cường hóa +N.' },
    ],
  },
  {
    version: '1.0.22',
    date: '21/12/2026',
    title: 'Tăng độ khó (3 chế độ + Quái Tinh Anh), Boss nhảy từ trời đáp đất & Giọng đếm kiểu Đột Kích',
    items: [
      { type: 'new', text: 'Thêm 3 mức độ khó ngay tại Menu: Thường (1×), Khó (1.35× — mặc định mới) và Ác Mộng 💀 (1.85×, +25% XP), kết hợp Đợt Tập Kích bao vây mỗi 45 giây.' },
      { type: 'new', text: 'Quái Tinh Anh (Elite) ánh vàng rực: to hơn, trâu ×3, nhanh hơn và tự bắn cầu năng lượng về phía người chơi (không thể đứng yên AFK).' },
      { type: 'new', text: 'Hiệu ứng Boss lao từ trên trời đáp đất cực sống động: vòng báo đáp, bóng lớn dần, tiếng rít không khí kiểu máy bay, tiếp đất nhún người, nổ 2 vòng sóng xung kích + 360° gió bụi thổi dạt quái & người chơi (5 Boss Huyền Thoại đáp nối tiếp nhau!).' },
      { type: 'new', text: 'Ghép giọng đọc đếm ngược "Five, Four, Three, Two, One!" & "Boss incoming!" kèm tiếng tích tắc radar phong cách Đột Kích Zombie Mode.' },
      { type: 'fix', text: 'Sửa lỗi 504 ở /api/visits bằng cơ chế tự thử lại + cache dự phòng để không còn báo lỗi đỏ trong Console.' },
    ],
  },
  {
    version: '1.0.21',
    date: '21/12/2026',
    title: 'Chuyển toàn bộ sang TypeScript & Kiến trúc Clean Code',
    items: [
      { type: 'new', text: 'Chuyển đổi 100% mã nguồn sang TypeScript kèm hệ thống kiểu dùng chung (src/types/game.ts) và kiểm tra kiểu tsc --noEmit (0 lỗi).' },
      { type: 'fix', text: 'Tách biệt hoàn toàn tầng Logic Game (engine, bossAi, combatMath, minimap, session, storage, armoryPreview) khỏi tầng Giao diện UI (hud, armoryModal, changelogModal, guideModal, updateService, visitCounter, touchInput).' },
      { type: 'new', text: 'Tách các component UI dùng chung (createModalController, renderRackList, statBarHtml, guideItemCardHtml, createFloatPool) giúp code gọn, dễ bảo trì và mở rộng — giữ nguyên 19 draw calls · 60 FPS.' },
    ],
  },
  {
    version: '1.0.20',
    date: '21/12/2026',
    title: 'Tách biệt Ngọc XP khỏi hoa cỏ & tinh gọn giao diện HUD',
    items: [
      { type: 'new', text: 'Thiết kế lại Ngọc XP thành tinh thể phát sáng kèm vòng năng lượng xoay (Xanh neon / Vàng rực / Tím neon) — nổi bật tức thì, không còn lẫn với hoa trang trí trên cỏ.' },
      { type: 'fix', text: 'Chuyển hoa trang trí trên thảm cỏ sang cánh hoa phẳng sát đất với tông màu dịu nhẹ (bỏ màu xanh/tím gây nhầm lẫn và giảm số lượng cho thoáng sân).' },
      { type: 'balance', text: 'Tinh gọn UI trong trận: thu gọn thanh HP/Dash góc trái, bo góc HUD sắc nét hơn để mở rộng tầm nhìn chiến đấu.' },
    ],
  },
  {
    version: '1.0.19',
    date: '21/12/2026',
    title: 'Font game mới (Chakra Petch + Be Vietnam Pro) & Đếm lượt truy cập',
    items: [
      { type: 'new', text: 'Nâng cấp cặp font game hỗ trợ tiếng Việt chuẩn đẹp: Chakra Petch (tiêu đề, HUD, đồng hồ, đếm ngược, tên Boss) kết hợp Be Vietnam Pro (mô tả gọn sắc nét).' },
      { type: 'new', text: 'Thêm bộ đếm tổng lượt truy cập website công khai (/api/visits) hiển thị ngay tại Menu chính và cạnh nhãn version góc dưới trái (chống đếm trùng khi F5 cùng phiên).' },
    ],
  },
  {
    version: '1.0.18',
    date: '21/12/2026',
    title: 'Cân bằng Hút Máu & giảm rối mắt vật phẩm rơi',
    items: [
      { type: 'balance', text: 'Giảm phần trăm Huyết Ấn Hút Máu về mức cân bằng: 1% → 2% → 3% → 4% → 5% (tối đa 5%, giảm trần hồi máu/giây) để đấu Boss vẫn gay cấn.' },
      { type: 'balance', text: 'Giảm mạnh tỉ lệ rơi vật phẩm từ quái Golem (28% → 7%), bỏ rơi phụ kiện rác yếu hơn đồ đang mặc, giảm giới hạn vật phẩm trên sân (72 → 28) và chỉ hiện cột sáng cao cho đồ Hiếm/Sử Thi trở lên & Medkit giúp mặt sân thoáng mắt.' },
    ],
  },
  {
    version: '1.0.17',
    date: '18/12/2026',
    title: 'Thanh máu trên đầu cho từng con Boss',
    items: [
      { type: 'new', text: 'Mỗi Boss (kể cả cả 5 Boss trong Màn Huyền Thoại M★) đều hiển thị thanh máu riêng ngay trên đầu kèm tên bậc, số HP (VD: 12.4k/28.9k), viền vàng khi Huyền Thoại và viền xanh khi đang bật khiên.' },
    ],
  },
  {
    version: '1.0.16',
    date: '18/12/2026',
    title: 'Thêm chỉ số Hút Máu (Huyết Ấn)',
    items: [
      { type: 'new', text: 'Thêm thẻ nâng cấp "Huyết Ấn Hút Máu" (🩸, 5 cấp: 4% → 7% → 10% → 13% → 16%) hồi máu theo sát thương thực gây lên quái & Boss, có hiển thị chip 🩸 trên HUD và số hồi máu bay lên.' },
    ],
  },
  {
    version: '1.0.15',
    date: '18/12/2026',
    title: 'Bộ chiêu thức riêng cho 6 Boss & Màn Hồi Sinh Huyền Thoại',
    items: [
      { type: 'new', text: 'Mỗi Boss bậc I → Ω có bộ chiêu thức & vòng báo màu riêng: Dậm Địa Chấn (choáng), Lao Đâm Húc, Quạt Đạn Lốc, Tốc Biến / Dịch Chuyển Sét sau lưng, Mưa Sét, Bộc Phá Nham Thạch & Ám Sát Dịch Chuyển.' },
      { type: 'new', text: 'Cơ chế Choáng (💫) có chống choáng liên tục (2.2s miễn nhiễm) — bấm Space (Dash) khi đang bị choáng để giải choáng tức thì!' },
      { type: 'new', text: 'Màn đặc biệt 07:30 (+6 phút) — HỒI SINH 5 BOSS HUYỀN THOẠI (M★): cả 5 Boss (I → V+) xuất hiện cùng lúc trong vòng ngũ giác, thanh máu tổng hợp, hạ sạch thưởng 2 súng & 3 phụ kiện Thần Thoại!' },
      { type: 'balance', text: 'Tăng mạnh độ trâu & sát thương Boss (máu gốc 620 → 1.400, Boss cuối & Siêu Boss Ω ×32–×110, cộng thêm theo cấp độ & bậc cường hóa súng +N của bạn).' },
      { type: 'new', text: 'Hồ sơ Boss trong Kho súng hiển thị đầy đủ thẻ kỹ năng độc quyền của từng Boss.' },
    ],
  },
  {
    version: '1.0.14',
    date: '18/12/2026',
    title: 'Sửa mất âm thanh & nâng cấp tiếng đếm ngược',
    items: [
      { type: 'fix', text: 'Sửa lỗi mất âm thanh sau khi tự tải lại cập nhật hoặc chuyển tab (tự mở khóa AudioContext ngay khi chạm màn hình / bấm phím bất kỳ, bỏ lỗi kẹt nút loa khi nhấn Space/Enter).' },
      { type: 'new', text: 'Nâng cấp âm thanh đếm ngược 5 → 1 to, rõ và dồn dập hơn (kèm trống trận riêng cho Siêu Boss Ω).' },
    ],
  },
  {
    version: '1.0.13',
    date: '18/12/2026',
    title: 'Siêu Boss Ω, Đếm ngược qua màn & Camera chờ êm dịu',
    items: [
      { type: 'new', text: 'Siêu Boss Bậc Ω "Hủy Diệt Thái Cổ" (xuất hiện phút 06:00, lặp lại mỗi 3 phút): 3 giai đoạn, Nhật Thực Đỏ, Thiên Thạch báo trước, mưa đạn cầu & khiên hộ vệ — rớt 100% đồ Thần Thoại!' },
      { type: 'new', text: 'Đếm ngược 5, 4, 3, 2, 1 kèm âm thanh & nhãn màn (M1, M2, ..., MΩ) trước mỗi Boss, cùng thông báo Qua Màn khi hạ gục.' },
      { type: 'balance', text: 'Vật phẩm rơi trên đất sau 60 giây không nhặt sẽ tự biến mất (nhấp nháy cảnh báo trong 8 giây cuối).' },
      { type: 'fix', text: 'Bỏ xoay tròn 360° ở màn hình chờ — đổi sang góc camera đung đưa nhẹ nhàng theo nhịp thở, hết chóng mặt.' },
    ],
  },
  {
    version: '1.0.12',
    date: '18/12/2026',
    title: 'Cân bằng quái thường theo màn Boss',
    items: [
      { type: 'balance', text: 'Qua mỗi màn Boss & khi lên cấp cao, quái thường tăng nhẹ máu (+22%/màn Boss), sát thương (+14%/màn Boss) và XP thưởng (+15%).' },
    ],
  },
  {
    version: '1.0.11',
    date: '18/12/2026',
    title: 'Hướng dẫn chơi minh họa 3D',
    items: [
      { type: 'new', text: 'Thêm mục "Hướng dẫn" 4 bước ngay tại menu chính & menu tạm dừng.' },
      { type: 'new', text: 'Minh họa từng vật phẩm, máy bay thả thính, quái vật & Boss bằng ảnh render 3D thật.' },
    ],
  },
  {
    version: '1.0.10',
    date: '18/12/2026',
    title: 'Giữ linh kiện khi đổi súng & lưu bảng chọn',
    items: [
      { type: 'fix', text: 'Đổi súng giữ nguyên toàn bộ 5 phụ kiện, nâng cấp và cả bậc Cường hóa (+N).' },
      { type: 'fix', text: 'Bấm cập nhật lúc đang mở bảng Lên cấp hoặc Thùng Thính sẽ khôi phục đúng 3 thẻ để chọn tiếp.' },
    ],
  },
  {
    version: '1.0.9',
    date: '18/12/2026',
    title: 'Làm mới UI Kho súng & Bảng Boss 3D',
    items: [
      { type: 'new', text: 'Render trực tiếp ảnh mô hình 3D thật cho cả 8 khẩu súng & 5 bậc Boss.' },
      { type: 'new', text: 'Giao diện 2 cột chọn-xem chi tiết kèm nút chuyển độ hiếm để xem thử DMG/DPS.' },
      { type: 'new', text: 'Hồ sơ Boss hiện đầy đủ % từng độ hiếm & % rớt từng khẩu súng cụ thể.' },
    ],
  },
  {
    version: '1.0.8',
    date: '18/12/2026',
    title: 'Làm đẹp giao diện & sửa nút Chơi ngay',
    items: [
      { type: 'fix', text: 'Sửa lỗi CSS làm nút "Chơi ngay" bị dẹt & mất con trỏ chuột.' },
      { type: 'new', text: 'Thiết kế lại bảng Nhật ký cập nhật 2 cột gọn gàng, dễ đọc hơn.' },
    ],
  },
  {
    version: '1.0.7',
    date: '18/12/2026',
    title: 'Tự cập nhật & Lưu ván chơi',
    items: [
      { type: 'new', text: 'Popup báo bản mới: tải lại là tự lưu & chơi tiếp đúng ván cũ.' },
      { type: 'new', text: 'Tự lưu tiến trình khi đóng tab, thêm nút "Tiếp tục" ở menu chính.' },
      { type: 'new', text: 'Thêm bảng Nhật ký cập nhật (bấm nút hoặc nhãn version góc trái).' },
    ],
  },
  {
    version: '1.0.6',
    date: '18/12/2026',
    title: 'Kho 8 súng · Boss tiến hóa',
    items: [
      { type: 'new', text: 'Thêm 4 súng 3D: AKM, UMP45, DP-28 (băng đĩa) và Kar98k.' },
      { type: 'new', text: '5 bậc Boss tiến hóa mỗi phút & độ hiếm mới: Thần Thoại (đỏ).' },
      { type: 'new', text: 'Mục "Kho súng & Tỉ lệ" tại menu chính xem chỉ số & % rớt đồ.' },
      { type: 'new', text: 'Nhặt trùng súng sẽ Cường hóa +1 (+12% DMG, +5% tốc bắn).' },
      { type: 'balance', text: 'Tinh Thể Xoay tăng đều 2 → 8 viên, hiện số viên & trúng Boss chuẩn.' },
    ],
  },
  {
    version: '1.0.5',
    date: '18/12/2026',
    title: 'Chữ bay +Chỉ số & Âm thanh máy bay',
    items: [
      { type: 'new', text: 'Chữ bay +XP (tự gộp), +HP và +chỉ số khi nhặt đồ hoặc chọn thẻ.' },
      { type: 'new', text: 'Âm thanh máy bay thả thính chạy liên tục theo khoảng cách.' },
      { type: 'fix', text: 'Sửa lỗi vật phẩm tự biến mất (tăng 72 ô, không tự ăn Medkit khi đầy máu).' },
    ],
  },
  {
    version: '1.0.4',
    date: '18/12/2026',
    title: 'Lên cấp kiểu Liên Minh & Đẩy lùi',
    items: [
      { type: 'new', text: 'Thanh Level + Máu chia vạch + XP gộp 1 draw call trên đầu.' },
      { type: 'new', text: 'Trụ sáng vàng lên cấp, vòng hào quang bay lên & âm thanh fanfare.' },
      { type: 'balance', text: 'Lên cấp tự cộng +4% DMG, +8 HP; thanh đồ hiển thị tổng % cộng dồn.' },
      { type: 'fix', text: 'Sửa lực đẩy lùi rõ rệt hơn & Nhịp Gió giảm hồi chiêu -14%/cấp.' },
    ],
  },
  {
    version: '1.0.2',
    date: '18/12/2026',
    title: 'Nhân vật 3D · Bản đồ giữa · Báo động máu',
    items: [
      { type: 'new', text: 'Nhân vật có mặt, mắt chớp, tay cầm súng thật & ba lô PUBG.' },
      { type: 'new', text: 'Vũ khí & phụ kiện hiển thị mô hình 3D thật trên mặt đất.' },
      { type: 'new', text: 'Đưa minimap ra chính giữa (bấm M phóng to), thêm máy bay C-130.' },
      { type: 'new', text: 'Cảnh báo máu thấp: viền đỏ, nhịp tim & làm nổi Medkit trên map.' },
      { type: 'fix', text: 'Sửa chớp màn hình lúc mới vào & tối ưu GPU sâu hơn.' },
    ],
  },
  {
    version: '1.0.0',
    date: '18/12/2026',
    title: 'Ra mắt Meadowfall',
    items: [
      { type: 'new', text: 'Game bắn quái sinh tồn 3D low-poly bằng Three.js, siêu nhẹ mượt.' },
    ],
  },
];
