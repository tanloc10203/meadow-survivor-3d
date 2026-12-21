import { BOSS_TIERS, GUN_IDS, GUNS, RARITIES } from '../game/lootConfig';
import type { GameEngine } from '../game/engine';
import type { GunId } from '../types/game';
import { $, createModalController, renderRackList, statBarHtml } from './components/dom';
import { iconHtml } from './components/icons';

/**
 * 2-column 3D-rendered Armory (6 guns + rarity preview) & Boss Dossier (6 tiers + skills + odds).
 */
export function createArmoryModal(engine: GameEngine, onVisibilityChange: (open: boolean) => void) {
  const overlay = $('overlay-armory');
  const closeBtn = $('btn-armory-close');
  const armoryGunsEl = $('armory-guns');
  const armoryBossesEl = $('armory-bosses');
  const gunRackEl = $('gun-rack');
  const gunStageEl = $('gun-stage');
  const bossRackEl = $('boss-rack');
  const bossStageEl = $('boss-stage');

  let rendered = false;
  let selectedGunId: GunId = 'm416';
  let previewRarity = 0;
  let selectedBossIdx = 0;

  const renderGunStage = () => {
    const previews = engine.getArmoryPreviews();
    const g = GUNS[selectedGunId] || GUNS.m416;
    const rar = RARITIES[previewRarity] || RARITIES[0];
    const dmg = Math.round(g.damage * rar.dmgMult);
    const rps = (1 / g.cooldown) * rar.rateMult;
    const dps = Math.round(dmg * g.pellets * rps);
    const dmgLabel = g.pellets > 1 ? `${dmg} × ${g.pellets}` : `${dmg}`;

    gunRackEl.querySelectorAll<HTMLElement>('.rack-item').forEach((el) => {
      const active = el.dataset.rackKey === selectedGunId;
      el.classList.toggle('active', active);
      if (active) el.style.setProperty('--ri-accent', rar.css);
    });

    const rarityBtns = RARITIES.map(
      (r, i) => `
        <button class="r-btn${i === previewRarity ? ' active' : ''}" type="button" data-r="${i}" style="--rc:${r.css}">
          ${r.name} ×${r.dmgMult}
        </button>
      `
    ).join('');

    gunStageEl.innerHTML = `
      <div class="stage-hero" style="--hero-accent:${rar.css};--hero-glow:${rar.css}44">
        <div>
          <span class="stage-kicker">${g.label} · ${rar.name}</span>
          <div class="stage-title">${g.name}</div>
          <div class="stage-desc">${g.desc}</div>
        </div>
        <div class="stage-img-wrap">
          <img class="stage-img" src="${previews.guns[g.id]}" alt="${g.name}" />
        </div>
      </div>
      <div>
        <div class="odds-section-title">Xem thử chỉ số theo độ hiếm</div>
        <div class="rarity-strip">${rarityBtns}</div>
      </div>
      <div class="kpi-row">
        <div class="kpi-box"><span>Sát thương / phát</span><strong>${dmgLabel}</strong></div>
        <div class="kpi-box accent"><span>DPS ước tính</span><strong>${dps}/s</strong></div>
        <div class="kpi-box"><span>Tốc độ bắn</span><strong>${rps.toFixed(1)}/s</strong></div>
      </div>
      <div class="stat-grid">
        ${statBarHtml('Sát thương gốc', `${dmg * g.pellets}`, ((dmg * g.pellets) / 180) * 100, '#f59e0b')}
        ${statBarHtml('Tốc độ bắn', `${rps.toFixed(1)} viên/s`, (rps / 8.8) * 100, '#38bdf8')}
        ${statBarHtml('Xuyên mục tiêu', `+${g.pierce} quái`, (g.pierce / 2) * 100, '#a855f7')}
        ${statBarHtml('Lực đẩy lùi', `${g.knockback}`, (g.knockback / 16) * 100, '#22c55e')}
        ${statBarHtml('Chí mạng gốc', `${Math.round(g.critBonus * 100)}%`, (g.critBonus / 0.15) * 100, '#f43f5e')}
        ${statBarHtml('Tầm bắn', `${g.range}m`, (g.range / 28) * 100, '#cbd5e1')}
      </div>
    `;

    gunStageEl.querySelectorAll<HTMLButtonElement>('.r-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        engine.sound.click();
        previewRarity = Number(btn.dataset.r);
        renderGunStage();
      });
    });
  };

  const renderBossStage = () => {
    const previews = engine.getArmoryPreviews();
    const bt = BOSS_TIERS[selectedBossIdx] || BOSS_TIERS[0];

    bossRackEl.querySelectorAll<HTMLElement>('.rack-item').forEach((el, i) => {
      el.classList.toggle('active', i === selectedBossIdx);
    });

    const rarityBars = bt.rarityWeights
      .map(
        (w, i) => `
        <div class="ob-row" style="--rc:${RARITIES[i].css}">
          <span class="ob-label">${RARITIES[i].name}</span>
          <div class="st-track"><i style="width:${w}%;background:${RARITIES[i].css}"></i></div>
          <span class="ob-pct">${w}%</span>
        </div>
      `
      )
      .join('');

    const gunChips = (Object.entries(bt.gunWeights) as [GunId, number][])
      .sort((a, b) => b[1] - a[1])
      .map(([id, w]) => `<span class="go-chip">${GUNS[id].name} <strong>${w}%</strong></span>`)
      .join('');

    const skillCards = (bt.skills || [])
      .map(
        (sk) => `
        <div class="bs-card">
          <span class="bs-icon">${sk.icon}</span>
          <div>
            <strong>${sk.name}</strong>
            <small>${sk.desc}</small>
          </div>
        </div>
      `
      )
      .join('');

    bossStageEl.innerHTML = `
      <div class="stage-hero" style="--hero-accent:${bt.css};--hero-glow:${bt.css}55">
        <div>
          <span class="stage-kicker">${
            bt.isSuper
              ? `${iconHtml('boss', 13)} SIÊU BOSS BẬC Ω · XUẤT HIỆN 06:00 (+3 PHÚT)`
              : `BOSS BẬC ${bt.roman} · XUẤT HIỆN ${bt.spawnAt}`
          }</span>
          <div class="stage-title">${bt.name}</div>
          <div class="stage-desc">${bt.desc || ''}</div>
        </div>
        <div class="stage-img-wrap">
          <img class="stage-img boss" src="${previews.bosses[selectedBossIdx]}" alt="${bt.name}" />
        </div>
      </div>
      <div class="kpi-row">
        <div class="kpi-box"><span>Hệ số máu</span><strong>×${bt.hpMult}</strong></div>
        <div class="kpi-box"><span>Hệ số sát thương</span><strong>×${bt.dmgMult}</strong></div>
        <div class="kpi-box accent"><span>Tỉ lệ rớt súng</span><strong>${Math.round(bt.gunDropChance * 100)}%</strong></div>
      </div>
      <div>
        <div class="odds-section-title">Kỹ năng độc quyền (Nhấn Space khi bị choáng để giải!)</div>
        <div class="boss-skills">${skillCards}</div>
      </div>
      <div class="legend-note">${iconHtml('crown', 15)} <strong>Màn đặc biệt 07:30 (+6 phút):</strong> Hồi sinh cả <strong>5 Boss Huyền Thoại (I → V+)</strong> cùng lúc! Hạ sạch thưởng 2 súng &amp; 3 phụ kiện Thần Thoại.</div>
      <div>
        <div class="odds-section-title">Tỉ lệ độ hiếm đồ rớt (khi rớt)</div>
        <div class="odds-bars">${rarityBars}</div>
      </div>
      <div>
        <div class="odds-section-title">Tỉ lệ từng khẩu súng (trong lần rớt súng)</div>
        <div class="gun-odds-chips">${gunChips}</div>
      </div>
    `;
  };

  const renderOnce = () => {
    if (rendered) return;
    rendered = true;
    const previews = engine.getArmoryPreviews();

    renderRackList(
      gunRackEl,
      GUN_IDS.map((id) => ({
        key: id,
        thumb: previews.guns[id],
        title: GUNS[id].name,
        subtitle: GUNS[id].label,
      })),
      selectedGunId,
      (key) => {
        engine.sound.click();
        selectedGunId = key as GunId;
        renderGunStage();
      }
    );

    renderRackList(
      bossRackEl,
      BOSS_TIERS.map((bt, i) => ({
        key: String(i),
        thumb: previews.bosses[i],
        thumbClass: 'boss',
        title: `Bậc ${bt.roman} · ${bt.name}`,
        subtitle: `${bt.spawnAt} · Rớt ${Math.round(bt.gunDropChance * 100)}%`,
        accent: bt.css,
      })),
      String(selectedBossIdx),
      (key) => {
        engine.sound.click();
        selectedBossIdx = Number(key);
        renderBossStage();
      }
    );

    renderGunStage();
    renderBossStage();
  };

  document.querySelectorAll<HTMLButtonElement>('.a-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      engine.sound.click();
      const isGuns = tab.dataset.tab === 'guns';
      document.querySelectorAll('.a-tab').forEach((t) => t.classList.toggle('active', t === tab));
      armoryGunsEl.classList.toggle('hidden', !isGuns);
      armoryBossesEl.classList.toggle('hidden', isGuns);
    });
  });

  return createModalController({
    overlay,
    closeBtn,
    onSoundClick: () => engine.sound.click(),
    onOpen: renderOnce,
    onVisibilityChange,
  });
}
