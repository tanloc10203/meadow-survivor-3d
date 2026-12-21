import { RARITIES } from '../game/lootConfig';
import type { GameEngine } from '../game/engine';
import { $, createModalController, guideItemCardHtml } from './components/dom';
import { iconHtml } from './components/icons';

const GUIDE_TAB_NAMES = ['01 · Cơ bản', '02 · Vật phẩm', '03 · Thính & Bậc', '04 · Quái & Boss'];

/**
 * 4-step 3D-illustrated How-to-Play Guide modal.
 */
export function createGuideModal(engine: GameEngine, onVisibilityChange: (open: boolean) => void) {
  const overlay = $('overlay-guide');
  const closeBtn = $('btn-guide-close');
  const btnPrev = $<HTMLButtonElement>('btn-guide-prev');
  const btnNext = $<HTMLButtonElement>('btn-guide-next');
  const stepsEl = $('guide-steps');
  const bodyEl = $('guide-body');
  const counterEl = $('guide-counter');

  let step = 0;

  const renderStep = () => {
    const pv = engine.getArmoryPreviews();
    const gd = pv.guide;

    stepsEl.innerHTML = GUIDE_TAB_NAMES.map(
      (label, i) => `<button class="g-step-btn${i === step ? ' active' : ''}" type="button" data-gs="${i}">${label}</button>`
    ).join('');
    stepsEl.querySelectorAll<HTMLButtonElement>('.g-step-btn').forEach((b) => {
      b.addEventListener('click', () => {
        engine.sound.click();
        step = Number(b.dataset.gs);
        renderStep();
      });
    });

    if (step === 0) {
      bodyEl.innerHTML = `
        <div class="g-hero" style="--gg:rgba(56,189,248,0.34)">
          <div>
            <span class="stage-kicker">BƯỚC 1 · LÀM QUEN</span>
            <h3>Chào mừng đến với Meadowfall</h3>
            <p>Né đàn quái thảo nguyên, thu thập ngọc XP, lút súng &amp; phụ kiện kiểu PUBG và săn Thùng Thính để sống sót càng lâu càng tốt. <strong>Nhân vật sẽ tự động ngắm và bắn quái gần nhất!</strong></p>
          </div>
          <img class="g-hero-img" src="${gd.hero}" alt="Nhân vật Meadowfall" />
        </div>
        <div class="g-keys-grid">
          <div class="g-key-card"><div class="g-key-caps"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd><kbd>↑↓←→</kbd></div><strong>Di chuyển</strong><span>Chạy quanh đấu trường (trên điện thoại dùng joystick ảo).</span></div>
          <div class="g-key-card"><div class="g-key-caps"><kbd>Space</kbd><kbd>Shift</kbd></div><strong>Dash &amp; Giải choáng</strong><span>Tăng tốc ngắn + miễn thương, và giải choáng ngay khi dính chiêu Boss!</span></div>
          <div class="g-key-card"><div class="g-key-caps"><kbd>F</kbd><kbd>E</kbd></div><strong>Đổi súng</strong><span>Đứng gần súng khác loại trên đất rồi bấm để đổi ngay.</span></div>
          <div class="g-key-card"><div class="g-key-caps"><kbd>M</kbd><kbd>Tab</kbd></div><strong>Bản đồ lớn</strong><span>Phóng to minimap ra giữa màn hình để canh Thính &amp; Boss.</span></div>
          <div class="g-key-card"><div class="g-key-caps"><kbd>←</kbd><kbd>→</kbd><kbd>Space</kbd><kbd>1-3</kbd></div><strong>Chọn thẻ nâng cấp</strong><span>Dùng phím hoặc chuột khi Lên cấp / Mở Thùng Thính.</span></div>
          <div class="g-key-card"><div class="g-key-caps"><kbd>P</kbd><kbd>Esc</kbd></div><strong>Tạm dừng</strong><span>Dừng trận đấu hoặc đổi mức đồ họa (Siêu nhẹ / Cân bằng / Đẹp).</span></div>
        </div>
      `;
    } else if (step === 1) {
      bodyEl.innerHTML = `
        <div class="g-items-grid">
          ${guideItemCardHtml(gd.gem, 'rgba(0,229,255,0.35)', 'Ngọc XP (Có vòng sáng)', 'Rơi từ quái. Nhặt để lên cấp (+4% DMG, +8 HP nền &amp; chọn 1 trong 3 thẻ nâng cấp kể cả Hút Máu).')}
          ${guideItemCardHtml(pv.guns.akm, 'rgba(245,158,11,0.32)', 'Súng 3D (6 khẩu)', 'M416, AKM, Vector, UMP45, S12K, DP-28. Nhặt <strong>trùng khẩu sẽ Cường hóa +1</strong> (+12% DMG, +5% tốc). Đổi súng giữ nguyên toàn bộ linh kiện!')}
          ${guideItemCardHtml(gd.att, 'rgba(59,130,246,0.35)', 'Nòng · Băng đạn · Xuyên', 'Tự động lắp nếu bậc cao hơn (tăng sát thương, tốc bắn, số tia, xuyên mục tiêu). Đồ rơi trên đất biến mất sau 60s không nhặt.')}
          ${guideItemCardHtml(gd.scope, 'rgba(245,158,11,0.35)', 'Ống ngắm (2x – 15x)', 'Tăng tỉ lệ chí mạng (tối đa +72%), sát thương chí mạng (×2.8) và mở rộng tầm bắn của súng.')}
          ${guideItemCardHtml(gd.vest, 'rgba(168,85,247,0.35)', 'Áo giáp (Lv.1 – Thần)', 'Hiển thị trực tiếp trên ngực nhân vật, giảm từ <strong>15% đến 68%</strong> sát thương nhận vào.')}
          ${guideItemCardHtml(gd.medkit, 'rgba(244,63,94,0.35)', 'Medkit (Chữ thập đỏ)', 'Hồi ngay <strong>50% máu</strong> + Boost tăng tốc 5.5s. Chỉ tự nhặt khi máu &lt; 92% để khỏi phí; khi máu ≤ 40% sẽ sáng chấm trắng-đỏ trên map!')}
        </div>
      `;
    } else if (step === 2) {
      const rarCards = RARITIES.map(
        (r) => `<div class="g-rar-card" style="--rc:${r.css}"><strong>${r.name}</strong><span>DMG ×${r.dmgMult}</span><span>Tốc ×${r.rateMult}</span></div>`
      ).join('');
      bodyEl.innerHTML = `
        <div class="g-hero" style="--gg:rgba(239,68,68,0.32)">
          <div>
            <span class="stage-kicker">BƯỚC 3 · SĂN THÍNH</span>
            <h3>Máy bay C-130 &amp; Thùng Thính</h3>
            <p>Cứ mỗi <strong>50 giây</strong> (lần đầu ở 00:30), máy bay vận tải sẽ bay ngang bầu trời kèm tiếng động cơ liên tục và đường bay nét đứt trên minimap. Khi chạm <strong>Thùng Thính đỏ-xanh</strong>, bạn được chọn <strong>1 trong 3 trang bị hiếm</strong>!</p>
          </div>
          <div class="g-hero-dual">
            <img src="${gd.plane}" alt="Máy bay thả thính" />
            <img src="${gd.airdrop}" alt="Thùng Thính" />
          </div>
        </div>
        <div>
          <div class="odds-section-title">5 bậc độ hiếm (càng cao càng mạnh)</div>
          <div class="g-rarity-grid">${rarCards}</div>
        </div>
        <div class="g-tips">
          <div class="g-tip">${iconHtml('compass', 15)} <strong>Mũi tên đỏ trên cùng</strong> luôn chỉ hướng và khoảng cách (m) tới Thùng Thính gần nhất.</div>
          <div class="g-tip">${iconHtml('crown', 15)} <strong>Thần Thoại (đỏ)</strong> xuất hiện từ Boss Bậc II+, Thùng Thính, Siêu Boss Ω và Màn Huyền Thoại.</div>
          <div class="g-tip">${iconHtml('save', 15)} <strong>Tự lưu ván chơi</strong>: đóng tab hoặc bấm cập nhật bản mới đều giữ nguyên toàn bộ đồ &amp; thẻ đang chọn.</div>
        </div>
      `;
    } else {
      bodyEl.innerHTML = `
        <div class="g-items-grid">
          ${guideItemCardHtml(gd.slime, 'rgba(255,90,54,0.38)', 'Slime Gai', 'Thân đỏ san hô có 2 sừng vàng nổi bật trên cỏ. Đi đông và nhún nhảy — nguồn farm XP chính ở những phút đầu.')}
          ${guideItemCardHtml(gd.bat, 'rgba(225,29,72,0.36)', 'Dơi Ma', 'Cánh đỏ thẫm sải rộng, mắt vàng chói — <strong>bay nhanh vượt qua đá và cây</strong>, rất dễ nhận diện từ xa.')}
          ${guideItemCardHtml(gd.golem, 'rgba(249,115,22,0.38)', 'Golem Hắc Diện', 'Giáp đá đen cầu vai cam cháy & mắt đỏ rực. To, chậm và trâu — khi bị hạ có tỉ lệ rớt phụ kiện hoặc súng.')}
          ${guideItemCardHtml(pv.bosses[5], 'rgba(255,0,85,0.42)', '6 Bậc Boss (I → Ω) & Màn Huyền Thoại', 'Mỗi Boss có bộ chiêu thức & vòng báo màu riêng (Dịch chuyển, Choáng, Thiên thạch...). Phút 06:00 xuất hiện Siêu Boss Ω và 07:30 hồi sinh cả 5 Boss Huyền Thoại!')}
        </div>
        <div class="g-tips">
          <div class="g-tip">${iconHtml('boss', 15)} <strong>Boss Thả Bom Đáp Đất:</strong> Khi thấy vòng báo đỏ lớn trên đất, hãy chạy khỏi Vùng Bay hoặc bấm <strong>Space (Dash)</strong> để né nổ &amp; không bị thổi bay!</div>
          <div class="g-tip">${iconHtml('lifesteal', 15)} <strong>Huyết Ấn Hút Máu:</strong> Lên cấp chọn thẻ Hút Máu (0.6% → 3%, có trần hồi/giây) giúp trụ giao tranh nhưng vẫn cần né chiêu Boss.</div>
          <div class="g-tip">${iconHtml('heart', 15)} <strong>Máu báo động:</strong> Khi máu ≤ 30%, viền đỏ nhấp nháy &amp; nghe nhịp tim — nhìn minimap tìm chấm trắng-đỏ (Medkit) ngay!</div>
        </div>
      `;
    }

    bodyEl.scrollTop = 0;
    counterEl.textContent = `Bước ${step + 1} / 4`;
    btnPrev.disabled = step === 0;
    const isLast = step === 3;
    btnNext.textContent = isLast ? (engine.state === 'paused' ? 'Tiếp tục chơi!' : 'Vào chơi ngay!') : 'Tiếp theo →';
  };

  const modal = createModalController({
    overlay,
    closeBtn,
    onSoundClick: () => engine.sound.click(),
    onVisibilityChange,
  });

  const openAt = (startAt = 0) => {
    step = startAt;
    renderStep();
    modal.setOpen(true);
  };

  const prev = () => {
    if (step > 0) {
      engine.sound.click();
      step--;
      renderStep();
    }
  };

  const next = () => {
    if (step < 3) {
      engine.sound.click();
      step++;
      renderStep();
    } else {
      engine.sound.click();
      modal.setOpen(false);
      if (engine.state === 'menu') engine.startGame();
      else if (engine.state === 'paused') engine.resume();
    }
  };

  btnPrev.addEventListener('click', prev);
  btnNext.addEventListener('click', next);

  return {
    isOpen: modal.isOpen,
    setOpen: modal.setOpen,
    openAt,
    prev,
    next,
  };
}
