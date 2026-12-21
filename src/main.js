import './style.css';
import { GameEngine } from './game/engine.js';
import { UPGRADES } from './game/config.js';
import { ATTACHMENT_IDS, ATTACHMENTS, BOSS_TIERS, GUN_IDS, GUNS, RARITIES } from './game/lootConfig.js';
import { CHANGELOG } from './game/changelog.js';

const $ = (id) => document.getElementById(id);

const canvas = $('game-canvas');
const lowHpVignette = $('low-hp-vignette');
const damageFlash = $('damage-flash');
const xpTrack = $('xp-track');
const xpFill = $('xp-fill');
const hud = $('hud');
const hpBarEl = document.querySelector('.hp-bar');
const hpFill = $('hp-fill');
const hpText = $('hp-text');
const dashKeyEl = $('dash-key');
const lowHpAlert = $('low-hp-alert');
const dashFill = $('dash-fill');
const weaponRow = $('weapon-row');
const stageBadge = $('stage-badge');
const levelBadge = $('level-badge');
const timerVal = $('timer-val');
const killsVal = $('kills-val');
const airdropPill = $('airdrop-pill');
const airdropIcon = $('airdrop-icon');
const airdropText = $('airdrop-text');
const airdropArrow = $('airdrop-arrow');
const bossWrap = $('boss-wrap');
const bossName = $('boss-name');
const bossFill = $('boss-fill');
const perfPill = $('perf-pill');
const banner = $('banner');
const stageCountdown = $('stage-countdown');
const scLabel = $('sc-label');
const scNum = $('sc-num');
const floatLayer = $('float-layer');
const dashAlert = $('dash-alert');
const stunAlert = $('stun-alert');

const pickupPrompt = $('pickup-prompt');
const pickupIcon = $('pickup-icon');
const pickupName = $('pickup-name');
const pickupSub = $('pickup-sub');
const loadoutBar = $('loadout-bar');
const minimapWrap = $('minimap-wrap');
const minimapCanvas = $('minimap');
const minimapCtx = minimapCanvas.getContext('2d', { alpha: true });
const mapOverlay = $('map-overlay');
const bigMapCanvas = $('big-map');
const bigMapCtx = bigMapCanvas.getContext('2d', { alpha: true });
const versionTag = $('version-tag');
const visitsTag = $('visits-tag');
const visitsCornerVal = $('visits-corner-val');
const menuVisits = $('menu-visits');
const menuVisitsVal = $('menu-visits-val');
const updateToast = $('update-toast');
const utVer = $('ut-ver');
const btnUpdateNow = $('btn-update-now');
const btnUpdateLater = $('btn-update-later');
const menuEyebrow = $('menu-eyebrow');
const pauseVersion = $('pause-version');
const gunSlot = $('gun-slot');
const gunIcon = $('gun-icon');
const gunName = $('gun-name');
const gunTier = $('gun-tier');
const gearSlots = $('gear-slots');

const overlayMenu = $('overlay-menu');
const overlayGuide = $('overlay-guide');
const overlayChangelog = $('overlay-changelog');
const overlayArmory = $('overlay-armory');
const overlayLevelup = $('overlay-levelup');
const overlayPause = $('overlay-pause');
const overlayGameover = $('overlay-gameover');

const menuRecord = $('menu-record');
const levelupEyebrow = $('levelup-eyebrow');
const levelupTitle = $('levelup-title');
const upgradeCards = $('upgrade-cards');
const goRecord = $('go-record');
const goTime = $('go-time');
const goKills = $('go-kills');
const goLevel = $('go-level');
const goBest = $('go-best');

const btnContinue = $('btn-continue');
const btnPlay = $('btn-play');
const btnGuide = $('btn-guide');
const btnGuidePause = $('btn-guide-pause');
const btnGuideClose = $('btn-guide-close');
const btnGuidePrev = $('btn-guide-prev');
const btnGuideNext = $('btn-guide-next');
const guideStepsEl = $('guide-steps');
const guideBodyEl = $('guide-body');
const guideCounterEl = $('guide-counter');
const btnArmory = $('btn-armory');
const btnArmoryClose = $('btn-armory-close');
const btnChangelog = $('btn-changelog');
const btnChangelogClose = $('btn-changelog-close');
const changelogSidebar = $('changelog-sidebar');
const changelogDetail = $('changelog-detail');
const armoryGunsEl = $('armory-guns');
const armoryBossesEl = $('armory-bosses');
const gunRackEl = $('gun-rack');
const gunStageEl = $('gun-stage');
const bossRackEl = $('boss-rack');
const bossStageEl = $('boss-stage');
const btnResume = $('btn-resume');
const btnRestartPause = $('btn-restart-pause');
const btnRestart = $('btn-restart');
const btnPerf = $('btn-perf');
const btnMute = $('btn-mute');
const btnPause = $('btn-pause');

const touchControls = $('touch-controls');
const joyZone = $('joy-zone');
const joyKnob = $('joy-knob');
const touchDash = $('touch-dash');

const WEAPON_ICONS = {};
for (const u of UPGRADES) {
  if (u.tag === 'Vũ khí') WEAPON_ICONS[u.id] = u.icon;
}

function formatTime(sec) {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

let showPerf = true;
let bannerTimer = 0;

// Pre-allocated DOM pool of 12 floating popup labels (zero allocation on pickup!)
const FLOAT_POOL = Array.from({ length: 12 }, () => {
  const el = document.createElement('span');
  el.className = 'float-pop';
  floatLayer.appendChild(el);
  return el;
});
let floatCursor = 1; // Slot 0 is reserved for batched XP counter
let xpAccum = 0;
let xpLastAt = 0;

function spawnFloat({ xp, text, color = '#fde047', big = false }) {
  const now = performance.now();
  if (typeof xp === 'number' && xp > 0) {
    // Batch rapid XP pickups within 480ms into one crisp rising "+N XP" label
    xpAccum = now - xpLastAt < 480 ? xpAccum + xp : xp;
    xpLastAt = now;
    const el = FLOAT_POOL[0];
    el.textContent = `+${xpAccum} XP`;
    el.style.color = '#67e8f9';
    el.style.setProperty('--fx', '58px');
    el.style.setProperty('--fy', '-18px');
    el.className = 'float-pop';
    void el.offsetWidth;
    el.className = 'float-pop show';
    return;
  }
  const slot = floatCursor;
  floatCursor = floatCursor + 1 >= FLOAT_POOL.length ? 1 : floatCursor + 1;
  const el = FLOAT_POOL[slot];
  const jitterX = Math.round(((slot % 5) - 2) * 28 + (Math.random() - 0.5) * 14);
  const jitterY = -28 - (slot % 3) * 18;
  el.textContent = text;
  el.style.color = color;
  el.style.setProperty('--fx', `${jitterX}px`);
  el.style.setProperty('--fy', `${jitterY}px`);
  el.className = big ? 'float-pop big' : 'float-pop';
  void el.offsetWidth;
  el.className = big ? 'float-pop big show' : 'float-pop show';
}
let lastWeaponKey = '';
let lastLoadoutKey = '';
let minimapTick = -1;
let mapOpen = false;
let armoryOpen = false;
let armoryRendered = false;
let changelogOpen = false;
let changelogRendered = false;
let guideOpen = false;
let guideStep = 0;
let selectedCardIdx = 0;
let activeCardCount = 0;

const RAW_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
const APP_VERSION = `v${RAW_VERSION}`;
versionTag.textContent = APP_VERSION;
menuEyebrow.textContent = `THREE.JS · INSTANCED 3D · ${APP_VERSION}`;
pauseVersion.textContent = `Meadowfall ${APP_VERSION}`;

// Public Website Visit Counter (deduplicated per browser session via sessionStorage)
async function initVisitCounter() {
  const showVisits = (n) => {
    const val = Math.max(0, Math.floor(Number(n) || 0));
    if (val <= 0) return;
    const formatted = val.toLocaleString('vi-VN');
    if (visitsCornerVal) visitsCornerVal.textContent = formatted;
    if (menuVisitsVal) menuVisitsVal.textContent = formatted;
    if (visitsTag) visitsTag.classList.remove('hidden');
    if (menuVisits) menuVisits.classList.remove('hidden');
  };

  const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocal) {
    try {
      const r = await fetch('https://abacus.jasoncameron.dev/get/meadowfall-tanloc-online/visits', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        showVisits(d?.value);
      }
    } catch {
      // Ignore offline/local failures
    }
    return;
  }

  const key = 'meadowfall_visit_counted_v1';
  const already = Boolean(sessionStorage.getItem(key));
  try {
    const r = await fetch('/api/visits', {
      method: already ? 'GET' : 'POST',
      cache: 'no-store',
    });
    if (r.ok) {
      const d = await r.json();
      if (!already) sessionStorage.setItem(key, '1');
      showVisits(d?.visits);
    }
  } catch {
    // Non-blocking: game works fine if counter endpoint is unreachable
  }
}
initVisitCounter();

function setMapOpen(open) {
  mapOpen = open;
  mapOverlay.classList.toggle('hidden', !open);
  if (open && engine) {
    engine.drawMinimap(bigMapCtx, bigMapCanvas.width);
  }
}

const QUALITY_ORDER = ['low', 'medium', 'high'];
const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
if (isTouchDevice) {
  dashAlert.textContent = '💨 Bị bao vây! Bấm nút DASH để chạy nhanh';
}

function setSelectedCard(idx) {
  if (activeCardCount <= 0) return;
  selectedCardIdx = ((idx % activeCardCount) + activeCardCount) % activeCardCount;
  const cards = upgradeCards.querySelectorAll('.upgrade-card');
  cards.forEach((el, i) => el.classList.toggle('selected', i === selectedCardIdx));
}

function syncQualityButtons(activeId) {
  document.querySelectorAll('[data-quality]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.quality === activeId);
  });
}

function updateMuteIcon(muted) {
  btnMute.textContent = muted ? '🔇' : '🔊';
  btnMute.classList.toggle('off', muted);
}

let engine = null;

engine = new GameEngine(canvas, {
  onStateChange(state) {
    const inRun = state === 'playing' || state === 'paused' || state === 'levelup';
    hud.classList.toggle('hidden', !inRun);
    xpTrack.classList.toggle('hidden', !inRun);
    loadoutBar.classList.toggle('hidden', !inRun);
    minimapWrap.classList.toggle('hidden', !inRun);
    if (state !== 'playing') {
      pickupPrompt.classList.add('hidden');
      dashAlert.classList.add('hidden');
      if (stunAlert) stunAlert.classList.add('hidden');
      lowHpVignette.className = '';
      hpBarEl.classList.remove('low');
      lowHpAlert.classList.add('hidden');
      if (stageCountdown) stageCountdown.classList.add('hidden');
      if (mapOpen) setMapOpen(false);
    }
    touchControls.classList.toggle('hidden', !(isTouchDevice && state === 'playing'));

    overlayMenu.classList.toggle('hidden', state !== 'menu');
    if (state !== 'menu' && armoryOpen) setArmoryOpen(false);
    if (state !== 'menu' && changelogOpen) setChangelogOpen(false);
    if (state !== 'menu' && state !== 'paused' && guideOpen) setGuideOpen(false);
    overlayLevelup.classList.toggle('hidden', state !== 'levelup');
    overlayPause.classList.toggle('hidden', state !== 'paused');
    overlayGameover.classList.toggle('hidden', state !== 'gameover');
  },

  onHud(data) {
    const hpRatio = Math.max(0, Math.min(1, data.hp / Math.max(1, data.maxHp)));
    hpFill.style.transform = `scaleX(${hpRatio.toFixed(3)})`;
    hpText.textContent = `${data.hp} / ${data.maxHp}`;

    // Low-HP alarm state (<= 30% warn, <= 15% critical)
    const isPlaying = engine && engine.state === 'playing';
    const isCrit = isPlaying && hpRatio > 0 && hpRatio <= 0.15;
    const isWarn = isPlaying && hpRatio > 0.15 && hpRatio <= 0.3;
    lowHpVignette.className = isCrit ? 'critical' : isWarn ? 'warn' : '';
    hpBarEl.classList.toggle('low', isCrit || isWarn);
    lowHpAlert.classList.toggle('hidden', !(isCrit || isWarn));

    const dashR = Math.max(0, Math.min(1, data.dashRatio));
    dashFill.style.transform = `scaleX(${dashR.toFixed(3)})`;
    if (dashKeyEl) {
      dashKeyEl.textContent =
        data.dashCd > 0.05
          ? `· ${data.dashCd.toFixed(1)}s`
          : `· ${data.dashMaxCd.toFixed(1)}s [Space]`;
    }
    dashAlert.classList.toggle('hidden', !(data.surrounded && !data.stunned && engine && engine.state === 'playing'));
    if (stunAlert) stunAlert.classList.toggle('hidden', !(data.stunned && engine && engine.state === 'playing'));

    const xpPct = Math.max(0, Math.min(100, (data.xp / Math.max(1, data.xpToNext)) * 100));
    xpFill.style.width = `${xpPct.toFixed(1)}%`;

    if (stageBadge && data.stage) {
      stageBadge.textContent = `M${data.stage}`;
      stageBadge.classList.toggle('super', data.stage === 'Ω');
      stageBadge.classList.toggle('legend', data.stage === '★');
    }
    levelBadge.textContent = `Lv.${data.level}`;
    timerVal.textContent = formatTime(data.elapsed);
    killsVal.textContent = String(data.kills);

    if (data.airdrop) {
      airdropPill.classList.remove('hidden');
      if (data.airdrop.status === 'plane') {
        airdropIcon.textContent = '✈️';
        airdropText.textContent = `Máy bay · ${data.airdrop.dist}m`;
      } else if (data.airdrop.status === 'falling') {
        airdropIcon.textContent = '🪂';
        airdropText.textContent = `Đang rơi · ${data.airdrop.dist}m`;
      } else {
        airdropIcon.textContent = '📦';
        airdropText.textContent = `Thính · ${data.airdrop.dist}m`;
      }
      airdropArrow.style.transform = `rotate(${data.airdrop.angle.toFixed(2)}rad)`;
    } else {
      airdropPill.classList.add('hidden');
    }

    // Update throttled PUBG minimap (~7 Hz, plus centered big map if open)
    if (engine && engine.state !== 'menu') {
      minimapTick = (minimapTick + 1) & 1;
      if (minimapTick === 0) {
        engine.drawMinimap(minimapCtx, minimapCanvas.width);
        if (mapOpen) engine.drawMinimap(bigMapCtx, bigMapCanvas.width);
      }
    }

    if (data.nearbyGun && engine && engine.state === 'playing') {
      pickupPrompt.classList.remove('hidden');
      pickupPrompt.style.setProperty('--pickup-color', data.nearbyGun.rarityCss);
      pickupIcon.textContent = data.nearbyGun.icon;
      pickupName.textContent = `${data.nearbyGun.name} (${data.nearbyGun.rarityName})`;
      pickupSub.textContent = `Đổi súng · ${data.nearbyGun.desc}`;
    } else {
      pickupPrompt.classList.add('hidden');
    }

    // Update PUBG loadout bar with LIVE cumulative totals (loot + level-up + passive scaling)
    const g = data.gun;
    const gr = data.gear;
    const s = data.summary;
    const lKey = `${g.id}:${g.tier}:${g.plus || 0}|${gr.muzzle},${gr.mag},${gr.scope},${gr.ap},${gr.vest}|${s.gunDmg},${s.dmgBonusPct},${s.rateBonusPct},${s.extraPellets},${s.critPct},${s.pierce},${s.armorPct}`;
    if (lKey !== lastLoadoutKey) {
      lastLoadoutKey = lKey;
      const gunDef = GUNS[g.id] || GUNS.m416;
      const gunRar = RARITIES[g.tier] || RARITIES[0];
      const totalPellets = Math.min(10, gunDef.pellets + s.extraPellets);
      const plusTag = g.plus > 0 ? ` +${g.plus}` : '';
      gunSlot.style.setProperty('--slot-color', gunRar.css);
      gunIcon.textContent = gunDef.icon;
      gunName.textContent = `${gunDef.name}${plusTag} · ${s.gunDmg}`;
      gunTier.textContent =
        totalPellets > 1
          ? `${gunRar.name} · ${totalPellets} tia`
          : `${gunRar.name} · ${gunRar.badge}`;

      const slotValues = {
        muzzle: {
          val: s.dmgBonusPct > 0 ? `+${s.dmgBonusPct}%` : 'Sát thương',
          active: s.dmgBonusPct > 0 || gr.muzzle >= 0,
          tip: `Tổng sát thương cộng thêm: +${s.dmgBonusPct}% (nòng + nâng cấp + cấp độ)`,
        },
        mag: {
          val: s.rateBonusPct > 0 ? `+${s.rateBonusPct}%` : 'Tốc bắn',
          active: s.rateBonusPct > 0 || gr.mag >= 0,
          tip: `Tổng tốc độ bắn: +${s.rateBonusPct}%${s.extraPellets > 0 ? ` · +${s.extraPellets} tia` : ''}${s.cdrPct > 0 ? ` · Giảm hồi chiêu -${s.cdrPct}%` : ''}`,
        },
        scope: {
          val: `${s.critPct}%`,
          active: s.critPct > 5 || gr.scope >= 0,
          tip: `Tỉ lệ chí mạng hiện tại: ${s.critPct}%`,
        },
        ap: {
          val: s.pierce > 0 ? `+${s.pierce}` : 'Xuyên',
          active: s.pierce > 0 || gr.ap >= 0,
          tip: `Số quái bắn xuyên tối đa: ${s.pierce}`,
        },
        vest: {
          val: s.armorPct > 0 ? `-${s.armorPct}%` : 'Giáp',
          active: s.armorPct > 0 || gr.vest >= 0,
          tip: s.armorPct > 0 ? `Giảm ${s.armorPct}% sát thương nhận vào` : 'Áo giáp (chưa nhặt)',
        },
      };

      gearSlots.innerHTML = '';
      for (const id of ATTACHMENT_IDS) {
        const tier = gr[id];
        const def = ATTACHMENTS[id];
        const sv = slotValues[id];
        const slot = document.createElement('div');
        slot.className = 'gear-slot' + (sv.active ? ' equipped' : '');
        // Use loot rarity color if an attachment is equipped; otherwise warm gold when boosted by level-ups
        const accentColor = tier >= 0 ? RARITIES[tier].css : sv.active ? '#f59e0b' : '#cbd5e1';
        slot.style.setProperty('--slot-color', accentColor);
        slot.innerHTML = `<span class="gs-top">${def.icon}${tier >= 0 ? `<em>${tier >= 4 ? 'THẦN' : tier === 3 ? 'MAX' : `L${tier + 1}`}</em>` : ''}</span><small>${sv.val}</small>`;
        slot.title = sv.tip;
        gearSlots.appendChild(slot);
      }
    }

    if (data.boss) {
      bossWrap.classList.remove('hidden');
      bossWrap.classList.toggle('super', Boolean(data.boss.isSuper));
      bossWrap.classList.toggle('legend', Boolean(data.boss.isLegend));
      bossName.textContent = data.boss.name;
      bossWrap.style.borderColor = data.boss.isLegend ? '#fbbf24' : data.boss.css || 'rgba(244, 63, 94, 0.65)';
      bossFill.style.background = data.boss.css || 'linear-gradient(90deg, #e11d48, #fb7185)';
      bossFill.style.transform = `scaleX(${Math.max(0, data.boss.hp / data.boss.maxHp).toFixed(3)})`;
    } else {
      bossWrap.classList.add('hidden');
      bossWrap.classList.remove('super', 'legend');
    }

    // Only rebuild weapon chips when levels or lifesteal actually change
    const wKey = `${data.weapons.bow}-${data.weapons.orbit}-${data.weapons.lightning}-${data.weapons.nova}-${s.lifestealPct || 0}`;
    if (wKey !== lastWeaponKey) {
      lastWeaponKey = wKey;
      const orbCounts = [2, 3, 4, 5, 6, 8];
      const boltCounts = [1, 2, 2, 3, 3, 5];
      weaponRow.innerHTML = '';
      for (const [id, lv] of Object.entries(data.weapons)) {
        if (lv <= 0) continue;
        const chip = document.createElement('span');
        chip.className = 'weapon-chip';
        if (id === 'orbit') chip.textContent = `💠 ${orbCounts[Math.min(lv - 1, 5)]} viên`;
        else if (id === 'lightning') chip.textContent = `⚡ ${boltCounts[Math.min(lv - 1, 5)]} tia`;
        else if (id === 'bow') chip.textContent = `🔫 Lv.${lv}`;
        else if (id === 'nova') chip.textContent = `☀️ Lv.${lv}`;
        else chip.textContent = `${WEAPON_ICONS[id] || '✨'} ${lv}`;
        weaponRow.appendChild(chip);
      }
      if (s.lifestealPct > 0) {
        const lsChip = document.createElement('span');
        lsChip.className = 'weapon-chip ls';
        lsChip.textContent = `🩸 ${s.lifestealPct}%`;
        lsChip.title = `Hút máu ${s.lifestealPct}% theo sát thương thực gây ra`;
        weaponRow.appendChild(lsChip);
      }
    }

    if (data.bestTime > 0 || data.bestKills > 0) {
      menuRecord.classList.remove('hidden');
      menuRecord.textContent = `🏆 Kỷ lục: ${formatTime(data.bestTime)} · ${data.bestKills} tiêu diệt`;
    }
  },

  onPerf(p) {
    if (!showPerf) return;
    const trisK = p.tris >= 1000 ? `${(p.tris / 1000).toFixed(1)}k` : String(p.tris);
    perfPill.textContent = `${p.fps} FPS · ${p.calls} draws · ${trisK} tris · ${p.enemies} quái · ${p.dpr}×`;
    syncQualityButtons(p.quality);
  },

  onLevelUp(choices, meta) {
    if (meta && meta.mode === 'crate') {
      levelupEyebrow.textContent = meta.eyebrow;
      levelupEyebrow.className = 'eyebrow gold';
      levelupTitle.textContent = meta.title;
    } else {
      levelupEyebrow.textContent = 'LÊN CẤP!';
      levelupEyebrow.className = 'eyebrow accent';
      levelupTitle.textContent = `Cấp ${engine.level} — Chọn 1 nâng cấp`;
    }
    upgradeCards.innerHTML = '';
    activeCardCount = choices.length;
    selectedCardIdx = 0;

    choices.forEach((c, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'upgrade-card' + (idx === 0 ? ' selected' : '');
      btn.style.setProperty('--card-accent', c.accent || '#f59e0b');
      const lvLabel =
        c.levelText ||
        (c.id === 'heal_fallback'
          ? 'Tức thì'
          : c.currentLevel === 0
            ? 'MỚI · Lv.1'
            : `Lv.${c.currentLevel} → Lv.${c.nextLevel}`);
      btn.innerHTML = `
        <div class="card-top">
          <span class="card-icon">${c.icon}</span>
          <span class="card-tag">${c.tag}</span>
        </div>
        <div class="card-title">${c.name}</div>
        <div class="card-level">${lvLabel}</div>
        <div class="card-desc">${c.desc}</div>
        <span class="card-key">${idx + 1}</span>
      `;
      btn.addEventListener('mouseenter', () => setSelectedCard(idx));
      btn.addEventListener('click', () => engine.chooseUpgrade(idx));
      upgradeCards.appendChild(btn);
    });
  },

  onGameOver(summary) {
    goTime.textContent = formatTime(summary.time);
    goKills.textContent = String(summary.kills);
    goLevel.textContent = String(summary.level);
    goRecord.classList.toggle('hidden', !summary.isRecord);
    goBest.textContent = `Kỷ lục cao nhất: ${formatTime(summary.bestTime)} · ${summary.bestKills} tiêu diệt`;
  },

  onBanner(text) {
    banner.textContent = text;
    banner.classList.remove('hidden');
    clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(() => banner.classList.add('hidden'), 2600);
  },

  onCountdown(info) {
    if (!stageCountdown) return;
    if (!info || (engine && engine.state !== 'playing')) {
      stageCountdown.classList.add('hidden');
      return;
    }
    stageCountdown.classList.toggle('super', Boolean(info.isSuper));
    stageCountdown.style.setProperty('--sc-color', info.color || '#f59e0b');
    scLabel.textContent = info.label;
    scNum.textContent = String(info.sec);
    stageCountdown.classList.remove('hidden');
    // Restart pop animation on every second tick
    scNum.style.animation = 'none';
    void scNum.offsetWidth;
    scNum.style.animation = '';
  },

  onFloat(payload) {
    spawnFloat(payload);
  },

  onDamage() {
    damageFlash.classList.add('active');
    requestAnimationFrame(() => {
      requestAnimationFrame(() => damageFlash.classList.remove('active'));
    });
  },
});

// Sync initial control states
syncQualityButtons(engine.preset.id);
updateMuteIcon(engine.sound.muted);

// Armory & Boss Dossier Modal renderer (2-column showcase with real 3D WebGL thumbnails!)
let selectedGunId = 'm416';
let previewRarity = 0;
let selectedBossIdx = 0;

function statBarHtml(label, valText, pct, color) {
  return `
    <div class="st-item">
      <div class="st-row"><span>${label}</span><strong>${valText}</strong></div>
      <div class="st-track"><i style="width:${Math.max(4, Math.min(100, pct))}%;background:${color}"></i></div>
    </div>
  `;
}

function renderGunStage() {
  const previews = engine.getArmoryPreviews();
  const g = GUNS[selectedGunId] || GUNS.m416;
  const rar = RARITIES[previewRarity] || RARITIES[0];
  const dmg = Math.round(g.damage * rar.dmgMult);
  const rps = (1 / g.cooldown) * rar.rateMult;
  const dps = Math.round(dmg * g.pellets * rps);
  const dmgLabel = g.pellets > 1 ? `${dmg} × ${g.pellets}` : `${dmg}`;

  gunRackEl.querySelectorAll('.rack-item').forEach((el) => {
    const active = el.dataset.gunId === selectedGunId;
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
      ${statBarHtml('Sát thương gốc', `${dmg * g.pellets}`, ((dmg * g.pellets) / (68 * 2.75)) * 100, '#f59e0b')}
      ${statBarHtml('Tốc độ bắn', `${rps.toFixed(1)} viên/s`, (rps / 8.8) * 100, '#38bdf8')}
      ${statBarHtml('Xuyên mục tiêu', `+${g.pierce} quái`, (g.pierce / 5) * 100, '#a855f7')}
      ${statBarHtml('Lực đẩy lùi', `${g.knockback}`, (g.knockback / 22) * 100, '#22c55e')}
      ${statBarHtml('Chí mạng gốc', `${Math.round(g.critBonus * 100)}%`, (g.critBonus / 0.3) * 100, '#f43f5e')}
      ${statBarHtml('Tầm bắn', `${g.range}m`, (g.range / 34) * 100, '#cbd5e1')}
    </div>
  `;

  gunStageEl.querySelectorAll('.r-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      engine.sound.click();
      previewRarity = Number(btn.dataset.r);
      renderGunStage();
    });
  });
}

function renderBossStage() {
  const previews = engine.getArmoryPreviews();
  const bt = BOSS_TIERS[selectedBossIdx] || BOSS_TIERS[0];

  bossRackEl.querySelectorAll('.rack-item').forEach((el, i) => {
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

  const gunChips = Object.entries(bt.gunWeights)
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
        <span class="stage-kicker">${bt.isSuper ? '☠️ SIÊU BOSS BẬC Ω · XUẤT HIỆN 06:00 (+3 PHÚT)' : `BOSS BẬC ${bt.roman} · XUẤT HIỆN ${bt.spawnAt}`}</span>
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
    <div class="legend-note">👑 <strong>Màn đặc biệt 07:30 (+6 phút):</strong> Hồi sinh cả <strong>5 Boss Huyền Thoại (I → V+)</strong> cùng lúc! Hạ sạch thưởng 2 súng &amp; 3 phụ kiện Thần Thoại.</div>
    <div>
      <div class="odds-section-title">Tỉ lệ độ hiếm đồ rớt (khi rớt)</div>
      <div class="odds-bars">${rarityBars}</div>
    </div>
    <div>
      <div class="odds-section-title">Tỉ lệ từng khẩu súng (trong lần rớt súng)</div>
      <div class="gun-odds-chips">${gunChips}</div>
    </div>
  `;
}

function renderArmory() {
  if (armoryRendered) return;
  armoryRendered = true;
  const previews = engine.getArmoryPreviews();

  gunRackEl.innerHTML = GUN_IDS.map((id) => {
    const g = GUNS[id];
    return `
      <button class="rack-item${id === selectedGunId ? ' active' : ''}" type="button" data-gun-id="${id}">
        <img class="rack-thumb" src="${previews.guns[id]}" alt="${g.name}" />
        <div class="rack-meta">
          <strong>${g.name}</strong>
          <span>${g.label}</span>
        </div>
      </button>
    `;
  }).join('');

  gunRackEl.querySelectorAll('.rack-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      engine.sound.click();
      selectedGunId = btn.dataset.gunId;
      renderGunStage();
    });
  });

  bossRackEl.innerHTML = BOSS_TIERS.map(
    (bt, i) => `
      <button class="rack-item${i === selectedBossIdx ? ' active' : ''}" type="button" data-boss-idx="${i}" style="--ri-accent:${bt.css}">
        <img class="rack-thumb boss" src="${previews.bosses[i]}" alt="${bt.name}" />
        <div class="rack-meta">
          <strong>Bậc ${bt.roman} · ${bt.name}</strong>
          <span>${bt.spawnAt} · Rớt ${Math.round(bt.gunDropChance * 100)}%</span>
        </div>
      </button>
    `
  ).join('');

  bossRackEl.querySelectorAll('.rack-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      engine.sound.click();
      selectedBossIdx = Number(btn.dataset.bossIdx);
      renderBossStage();
    });
  });

  renderGunStage();
  renderBossStage();
}

const CL_GROUPS = [
  { key: 'new', title: '✨ Tính năng mới' },
  { key: 'balance', title: '⚖️ Cân bằng' },
  { key: 'fix', title: '🛠️ Sửa lỗi & Tối ưu' },
];

function selectChangelogVersion(index) {
  const entry = CHANGELOG[index] || CHANGELOG[0];
  changelogSidebar.querySelectorAll('.cl-ver-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i === index);
  });
  const sections = CL_GROUPS.map((g) => {
    const list = entry.items.filter((it) => it.type === g.key);
    if (list.length === 0) return '';
    return `
      <div class="cl-group">
        <div class="cl-group-title ${g.key}">${g.title}</div>
        <ul class="cl-items">
          ${list.map((it) => `<li>${it.text}</li>`).join('')}
        </ul>
      </div>
    `;
  }).join('');

  changelogDetail.innerHTML = `
    <div class="cl-detail-title">${entry.title}</div>
    <div class="cl-detail-meta">Phiên bản <strong>v${entry.version}</strong> · ${entry.date}</div>
    ${sections}
  `;
  changelogDetail.scrollTop = 0;
}

function renderChangelog() {
  if (changelogRendered) return;
  changelogRendered = true;
  changelogSidebar.innerHTML = CHANGELOG.map(
    (entry, idx) => `
      <button class="cl-ver-btn${idx === 0 ? ' active' : ''}" type="button" data-cl-idx="${idx}">
        <strong>v${entry.version}${entry.latest ? '<span class="cl-new-dot">MỚI</span>' : ''}</strong>
        <span>${entry.date}</span>
      </button>
    `
  ).join('');
  changelogSidebar.querySelectorAll('.cl-ver-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      engine.sound.click();
      selectChangelogVersion(Number(btn.dataset.clIdx));
    });
  });
  selectChangelogVersion(0);
}

const GUIDE_TAB_NAMES = ['01 · Cơ bản', '02 · Vật phẩm', '03 · Thính & Bậc', '04 · Quái & Boss'];

function renderGuideStep() {
  const pv = engine.getArmoryPreviews();
  const gd = pv.guide;

  guideStepsEl.innerHTML = GUIDE_TAB_NAMES.map(
    (label, i) => `<button class="g-step-btn${i === guideStep ? ' active' : ''}" type="button" data-gs="${i}">${label}</button>`
  ).join('');
  guideStepsEl.querySelectorAll('.g-step-btn').forEach((b) => {
    b.addEventListener('click', () => {
      engine.sound.click();
      guideStep = Number(b.dataset.gs);
      renderGuideStep();
    });
  });

  const itemCard = (img, glow, title, desc) => `
    <div class="g-item-card">
      <div class="g-item-thumb" style="--ig:${glow}"><img src="${img}" alt="${title}" /></div>
      <div class="g-item-info"><strong>${title}</strong><span>${desc}</span></div>
    </div>
  `;

  if (guideStep === 0) {
    guideBodyEl.innerHTML = `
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
        <div class="g-key-card"><div class="g-key-caps"><kbd>Space</kbd><kbd>Shift</kbd></div><strong>Dash lướt né</strong><span>Tăng tốc ngắn + miễn thương, cực hữu ích khi bị bao vây.</span></div>
        <div class="g-key-card"><div class="g-key-caps"><kbd>F</kbd><kbd>E</kbd></div><strong>Đổi súng</strong><span>Đứng gần súng khác loại trên đất rồi bấm để đổi ngay.</span></div>
        <div class="g-key-card"><div class="g-key-caps"><kbd>M</kbd><kbd>Tab</kbd></div><strong>Bản đồ lớn</strong><span>Phóng to minimap ra giữa màn hình để canh Thính &amp; Boss.</span></div>
        <div class="g-key-card"><div class="g-key-caps"><kbd>←</kbd><kbd>→</kbd><kbd>Space</kbd><kbd>1-3</kbd></div><strong>Chọn thẻ nâng cấp</strong><span>Dùng phím hoặc chuột khi Lên cấp / Mở Thùng Thính.</span></div>
        <div class="g-key-card"><div class="g-key-caps"><kbd>P</kbd><kbd>Esc</kbd></div><strong>Tạm dừng</strong><span>Dừng trận đấu hoặc đổi mức đồ họa (Siêu nhẹ / Cân bằng / Đẹp).</span></div>
      </div>
    `;
  } else if (guideStep === 1) {
    guideBodyEl.innerHTML = `
      <div class="g-items-grid">
        ${itemCard(gd.gem, 'rgba(34,211,238,0.35)', 'Ngọc XP', 'Rơi từ quái. Nhặt để đầy thanh xanh dưới máu và lên cấp (+4% DMG, +8 HP nền &amp; chọn 1 trong 3 thẻ).')}
        ${itemCard(pv.guns.awm, 'rgba(245,158,11,0.32)', 'Súng 3D (8 khẩu)', 'M416, AKM, Vector, UMP45, S12K, DP-28, Kar98k, AWM. Nhặt <strong>trùng khẩu sẽ Cường hóa +1</strong> (+12% DMG, +5% tốc). Đổi súng giữ nguyên toàn bộ linh kiện!')}
        ${itemCard(gd.att, 'rgba(59,130,246,0.35)', 'Nòng · Băng đạn · Xuyên', 'Tự động lắp nếu bậc cao hơn (tăng sát thương, tốc bắn, số tia, xuyên mục tiêu). Đồ thấp hơn tự phân giải thành XP.')}
        ${itemCard(gd.scope, 'rgba(245,158,11,0.35)', 'Ống ngắm (2x – 15x)', 'Tăng tỉ lệ chí mạng (tối đa +72%), sát thương chí mạng (×2.8) và mở rộng tầm bắn của súng.')}
        ${itemCard(gd.vest, 'rgba(168,85,247,0.35)', 'Áo giáp (Lv.1 – Thần)', 'Hiển thị trực tiếp trên ngực nhân vật, giảm từ <strong>15% đến 68%</strong> sát thương nhận vào.')}
        ${itemCard(gd.medkit, 'rgba(244,63,94,0.35)', 'Medkit (Chữ thập đỏ)', 'Hồi ngay <strong>50% máu</strong> + Boost tăng tốc 5.5s. Chỉ tự nhặt khi máu &lt; 92% để khỏi phí; khi máu ≤ 40% sẽ sáng chấm trắng-đỏ trên map!')}
      </div>
    `;
  } else if (guideStep === 2) {
    const rarCards = RARITIES.map(
      (r) => `<div class="g-rar-card" style="--rc:${r.css}"><strong>${r.name}</strong><span>DMG ×${r.dmgMult}</span><span>Tốc ×${r.rateMult}</span></div>`
    ).join('');
    guideBodyEl.innerHTML = `
      <div class="g-hero" style="--gg:rgba(239,68,68,0.32)">
        <div>
          <span class="stage-kicker">BƯỚC 3 · SĂN THÍNH</span>
          <h3>Máy bay C-130 &amp; Thùng Thính</h3>
          <p>Cứ mỗi <strong>42 giây</strong> (lần đầu ở 00:20), máy bay vận tải sẽ bay ngang bầu trời kèm tiếng động cơ liên tục và đường bay nét đứt trên minimap. Khi chạm <strong>Thùng Thính đỏ-xanh</strong>, bạn được chọn <strong>1 trong 3 trang bị hiếm</strong>!</p>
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
        <div class="g-tip">🧭 <strong>Mũi tên đỏ trên cùng</strong> luôn chỉ hướng và khoảng cách (m) tới Thùng Thính gần nhất.</div>
        <div class="g-tip">🔴 <strong>Thần Thoại (đỏ)</strong> chỉ xuất hiện từ Boss Bậc II+ và Thùng Thính với tỉ lệ hiếm.</div>
        <div class="g-tip">💾 <strong>Tự lưu ván chơi</strong>: đóng tab hoặc bấm cập nhật bản mới đều giữ nguyên toàn bộ đồ &amp; thẻ đang chọn.</div>
      </div>
    `;
  } else {
    guideBodyEl.innerHTML = `
      <div class="g-items-grid">
        ${itemCard(gd.slime, 'rgba(62,209,107,0.32)', 'Slime Xanh', 'Quái cơ bản, đi đông và nhún nhảy. Nguồn farm XP chính ở những phút đầu.')}
        ${itemCard(gd.bat, 'rgba(168,85,247,0.32)', 'Dơi Tím', 'Máu giấy nhưng <strong>bay nhanh vượt qua đá và cây</strong>. Cẩn thận bị đánh úp từ sau.')}
        ${itemCard(gd.golem, 'rgba(148,163,184,0.32)', 'Golem Đá', 'To, chậm và rất trâu. Khi bị hạ có <strong>28% tỉ lệ rớt phụ kiện hoặc súng</strong>.')}
        ${itemCard(pv.bosses[4], 'rgba(245,158,11,0.38)', 'Boss Vệ Thần (Bậc I → V+)', 'Xuất hiện mỗi <strong>60 giây</strong>, càng về sau càng to &amp; mạnh. Rớt 2 phụ kiện + <strong>55%–92% tỉ lệ rớt súng</strong> (xem bảng % trong Kho súng).')}
      </div>
      <div class="g-tips">
        <div class="g-tip">💨 <strong>Mẹo Dash:</strong> Khi có ≥ 5 quái áp sát, game sẽ nhắc bấm <strong>Space</strong> — lướt xuyên vòng vây để né sát thương!</div>
        <div class="g-tip">💠 <strong>Đẩy lùi cực đã:</strong> Nâng <strong>Tinh Thể Xoay</strong> (tối đa 8 viên) + <strong>Sóng Xung Kích</strong> để tạo vùng an toàn quanh người.</div>
        <div class="g-tip">❤️ <strong>Máu báo động:</strong> Khi máu ≤ 30%, viền đỏ nhấp nháy &amp; nghe nhịp tim — nhìn minimap tìm chấm trắng-đỏ (Medkit) ngay!</div>
      </div>
    `;
  }

  guideBodyEl.scrollTop = 0;
  guideCounterEl.textContent = `Bước ${guideStep + 1} / 4`;
  btnGuidePrev.disabled = guideStep === 0;
  const isLast = guideStep === 3;
  btnGuideNext.textContent = isLast ? (engine.state === 'paused' ? 'Tiếp tục chơi!' : 'Vào chơi ngay!') : 'Tiếp theo →';
}

function setGuideOpen(open, startAt = 0) {
  guideOpen = open;
  if (open) {
    guideStep = startAt;
    renderGuideStep();
  }
  overlayGuide.classList.toggle('hidden', !open);
  if (engine && engine.state === 'menu') {
    overlayMenu.classList.toggle('hidden', open || armoryOpen || changelogOpen);
  }
}

function setChangelogOpen(open) {
  changelogOpen = open;
  if (open) renderChangelog();
  overlayChangelog.classList.toggle('hidden', !open);
  if (engine && engine.state === 'menu') {
    overlayMenu.classList.toggle('hidden', open || armoryOpen || guideOpen);
  }
}

function setArmoryOpen(open) {
  armoryOpen = open;
  if (open) renderArmory();
  overlayArmory.classList.toggle('hidden', !open);
  if (engine && engine.state === 'menu') {
    overlayMenu.classList.toggle('hidden', open || changelogOpen || guideOpen);
  }
}

// Button bindings
btnContinue.addEventListener('click', () => {
  const saved = engine.getSavedSessionMeta();
  if (saved) engine.restoreSession(saved);
});
btnPlay.addEventListener('click', () => engine.startGame());

// Save active session before closing/reloading tab (unless reloading via the Update button!)
let isUpdatingReload = false;
const persistOnExit = () => {
  if (isUpdatingReload) return;
  if (engine.state === 'playing' || engine.state === 'paused' || engine.state === 'levelup') {
    engine.saveSession(false);
  }
};
window.addEventListener('beforeunload', persistOnExit);
window.addEventListener('pagehide', persistOnExit);

// Check for saved session on startup: auto-resume right after an update reload, or show Continue button
const initialSaved = engine.getSavedSessionMeta();
if (initialSaved) {
  if (initialSaved.autoResume) {
    engine.restoreSession(
      initialSaved,
      `🚀 Đã cập nhật ${APP_VERSION} — chạm hoặc bấm phím bất kỳ để bật âm thanh!`
    );
  } else {
    btnContinue.classList.remove('hidden');
    btnContinue.textContent = `▶️ Tiếp tục (Lv.${initialSaved.level} · ${formatTime(initialSaved.elapsed)})`;
  }
}

// Live version poller: checks ./version.json (no-store) every 45s & when returning to tab
let latestSeenVersion = RAW_VERSION;
let updateDismissedUntil = 0;

function showUpdatePopup(ver) {
  utVer.textContent = `v${ver}`;
  versionTag.textContent = `${APP_VERSION} ⬆️`;
  versionTag.classList.add('has-update');
  versionTag.title = `Có bản mới v${ver} — bấm để cập nhật`;
  if (Date.now() >= updateDismissedUntil) {
    updateToast.classList.remove('hidden');
  }
}

async function checkForUpdate() {
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.version && data.version !== RAW_VERSION) {
      latestSeenVersion = data.version;
      showUpdatePopup(data.version);
    }
  } catch {
    // Offline / transient network error — ignore silently
  }
}

btnUpdateNow.addEventListener('click', () => {
  isUpdatingReload = true;
  const inRun = engine.state === 'playing' || engine.state === 'paused' || engine.state === 'levelup';
  if (inRun) engine.saveSession(true);
  window.location.reload();
});

btnUpdateLater.addEventListener('click', () => {
  updateToast.classList.add('hidden');
  updateDismissedUntil = Date.now() + 5 * 60 * 1000;
});

versionTag.style.pointerEvents = 'auto';
versionTag.style.cursor = 'pointer';
versionTag.title = 'Xem nhật ký cập nhật';
versionTag.addEventListener('click', () => {
  if (latestSeenVersion !== RAW_VERSION) {
    updateDismissedUntil = 0;
    showUpdatePopup(latestSeenVersion);
  } else {
    engine.sound.unlock();
    engine.sound.click();
    setChangelogOpen(true);
  }
});

btnChangelog.addEventListener('click', () => {
  engine.sound.unlock();
  engine.sound.click();
  setChangelogOpen(true);
});
btnChangelogClose.addEventListener('click', () => {
  engine.sound.click();
  setChangelogOpen(false);
});
overlayChangelog.addEventListener('click', (e) => {
  if (e.target === overlayChangelog) setChangelogOpen(false);
});

// Expose helper for testing update popup easily
window.__showUpdatePopup = showUpdatePopup;

window.setInterval(checkForUpdate, 45000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkForUpdate();
});
btnGuide.addEventListener('click', () => {
  engine.sound.unlock();
  engine.sound.click();
  setGuideOpen(true, 0);
});
btnGuidePause.addEventListener('click', () => {
  engine.sound.click();
  setGuideOpen(true, 0);
});
btnGuideClose.addEventListener('click', () => {
  engine.sound.click();
  setGuideOpen(false);
});
overlayGuide.addEventListener('click', (e) => {
  if (e.target === overlayGuide) setGuideOpen(false);
});
btnGuidePrev.addEventListener('click', () => {
  if (guideStep > 0) {
    engine.sound.click();
    guideStep--;
    renderGuideStep();
  }
});
btnGuideNext.addEventListener('click', () => {
  engine.sound.click();
  if (guideStep < 3) {
    guideStep++;
    renderGuideStep();
  } else {
    setGuideOpen(false);
    if (engine.state === 'menu') engine.startGame();
    else if (engine.state === 'paused') engine.resume();
  }
});

btnArmory.addEventListener('click', () => {
  engine.sound.unlock();
  engine.sound.click();
  setArmoryOpen(true);
});
btnArmoryClose.addEventListener('click', () => {
  engine.sound.click();
  setArmoryOpen(false);
});
overlayArmory.addEventListener('click', (e) => {
  if (e.target === overlayArmory) setArmoryOpen(false);
});
document.querySelectorAll('.a-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    engine.sound.click();
    const isGuns = tab.dataset.tab === 'guns';
    document.querySelectorAll('.a-tab').forEach((t) => t.classList.toggle('active', t === tab));
    armoryGunsEl.classList.toggle('hidden', !isGuns);
    armoryBossesEl.classList.toggle('hidden', isGuns);
  });
});
btnResume.addEventListener('click', () => engine.resume());
btnRestartPause.addEventListener('click', () => engine.startGame());
btnRestart.addEventListener('click', () => engine.startGame());
btnPause.addEventListener('click', () => engine.togglePause());
pickupPrompt.addEventListener('click', () => engine.interactLoot());
minimapWrap.addEventListener('click', () => {
  if (engine.state === 'playing') setMapOpen(!mapOpen);
});
mapOverlay.addEventListener('click', () => setMapOpen(false));

// Full keyboard UX for menus, pause, game over, centered map, level-up & airdrop crate pickers
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const code = e.code;
  const st = engine.state;

  if (st === 'playing') {
    if (code === 'KeyM' || code === 'Tab') {
      e.preventDefault();
      engine.sound.click();
      setMapOpen(!mapOpen);
    }
    return;
  }

  if (st === 'levelup') {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault();
      engine.sound.click();
      setSelectedCard(selectedCardIdx - 1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      engine.sound.click();
      setSelectedCard(selectedCardIdx + 1);
    } else if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      engine.chooseUpgrade(selectedCardIdx);
    } else if (code === 'Digit1') {
      engine.chooseUpgrade(0);
    } else if (code === 'Digit2') {
      engine.chooseUpgrade(1);
    } else if (code === 'Digit3') {
      engine.chooseUpgrade(2);
    }
  } else if (st === 'menu') {
    if (guideOpen) {
      if (code === 'Escape') {
        e.preventDefault();
        setGuideOpen(false);
      } else if (code === 'ArrowLeft' || code === 'KeyA') {
        e.preventDefault();
        if (guideStep > 0) { guideStep--; renderGuideStep(); engine.sound.click(); }
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        e.preventDefault();
        if (guideStep < 3) { guideStep++; renderGuideStep(); engine.sound.click(); }
      }
      return;
    }
    if (changelogOpen) {
      if (code === 'Escape') {
        e.preventDefault();
        setChangelogOpen(false);
      }
      return;
    }
    if (armoryOpen) {
      if (code === 'Escape') {
        e.preventDefault();
        setArmoryOpen(false);
      }
      return;
    }
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      engine.startGame();
    } else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      const dir = code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1;
      const cur = QUALITY_ORDER.indexOf(engine.preset.id);
      const next = QUALITY_ORDER[(cur + dir + QUALITY_ORDER.length) % QUALITY_ORDER.length];
      engine.setQuality(next);
      syncQualityButtons(next);
    }
  } else if (st === 'pause' || st === 'paused') {
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      engine.resume();
    } else if (code === 'KeyR') {
      engine.startGame();
    } else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      const dir = code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1;
      const cur = QUALITY_ORDER.indexOf(engine.preset.id);
      const next = QUALITY_ORDER[(cur + dir + QUALITY_ORDER.length) % QUALITY_ORDER.length];
      engine.setQuality(next);
      syncQualityButtons(next);
    }
  } else if (st === 'gameover') {
    if (code === 'Enter' || code === 'Space' || code === 'KeyR') {
      e.preventDefault();
      engine.startGame();
    }
  }
});

btnMute.addEventListener('click', () => {
  const muted = engine.toggleMute();
  updateMuteIcon(muted);
  btnMute.blur();
  if (!muted && engine.sound.ctx && engine.sound.ctx.state !== 'running') {
    engine.sound.ctx.resume().then(() => engine.sound.click()).catch(() => {});
  }
});

// Always unlock Web Audio on the very first user gesture anywhere (fixes muted audio after auto-reload / tab switch)
const unlockAudioOnGesture = () => {
  engine.sound.unlock(true);
};
window.addEventListener('pointerdown', unlockAudioOnGesture, { capture: true, passive: true });
window.addEventListener('touchstart', unlockAudioOnGesture, { capture: true, passive: true });
window.addEventListener('keydown', unlockAudioOnGesture, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !engine.sound.muted && engine.sound.ctx && engine.sound.ctx.state !== 'running') {
    engine.sound.ctx.resume().catch(() => {});
  }
});

btnPerf.addEventListener('click', () => {
  showPerf = !showPerf;
  perfPill.classList.toggle('hidden', !showPerf);
  btnPerf.classList.toggle('off', !showPerf);
  btnPerf.blur();
});

document.querySelectorAll('[data-quality]').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine.setQuality(btn.dataset.quality);
    syncQualityButtons(btn.dataset.quality);
  });
});

// Virtual touch joystick
let joyPointerId = null;
const JOY_MAX = 38;

function updateJoystick(clientX, clientY) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX) {
    dx = (dx / dist) * JOY_MAX;
    dy = (dy / dist) * JOY_MAX;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  engine.setTouchVector(dx / JOY_MAX, dy / JOY_MAX);
}

joyZone.addEventListener('pointerdown', (e) => {
  joyPointerId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  engine.sound.unlock();
  updateJoystick(e.clientX, e.clientY);
});

joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyPointerId) return;
  updateJoystick(e.clientX, e.clientY);
});

const resetJoystick = (e) => {
  if (e.pointerId !== joyPointerId) return;
  joyPointerId = null;
  joyKnob.style.transform = 'translate(0px, 0px)';
  engine.setTouchVector(0, 0);
};
joyZone.addEventListener('pointerup', resetJoystick);
joyZone.addEventListener('pointercancel', resetJoystick);

touchDash.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  engine.sound.unlock();
  engine.triggerDash();
});

// Expose minimal handle for debugging / automated inspection
window.__meadowfall = engine;

// Clean up previous WebGL loop during Vite HMR so two loops never fight & flicker
if (import.meta.hot) {
  import.meta.hot.dispose(() => engine.dispose());
}
