import { ATTACHMENT_IDS, ATTACHMENTS, GUN_EVOLUTIONS, GUNS, RARITIES } from '../game/lootConfig';
import { WEAPON_BOLT_COUNTS, WEAPON_ORB_COUNTS } from '../game/combatMath';
import type { GameEngine } from '../game/engine';
import type {
  BannerPos,
  CountdownPayload,
  EngineCallbacks,
  FloatPayload,
  GameOverSummary,
  GameState,
  HudSnapshot,
  MinimapPos,
  MinimapSize,
  ModalMeta,
  PerfSnapshot,
  QualityId,
  UpgradeChoice,
} from '../types/game';
import { $, formatTime } from './components/dom';
import { createFloatPool } from './components/floatPool';
import { getGameIconName, iconHtml } from './components/icons';

export interface HudController {
  callbacks: EngineCallbacks;
  isMapOpen: () => boolean;
  setMapOpen: (open: boolean) => void;
  selectCard: (idx: number) => void;
  getSelectedCard: () => number;
  syncQualityButtons: (activeId: QualityId) => void;
  updateMuteIcon: (muted: boolean) => void;
  isPerfVisible: () => boolean;
  setPerfVisible: (visible: boolean) => void;
  togglePerf: () => void;
  applyHudLayout: (pos: MinimapPos, size: MinimapSize, bannerPos: BannerPos) => void;
}

export function createHudController(
  getEngine: () => GameEngine,
  isTouchDevice: boolean,
  onCloseSubModals: (state: GameState) => void
): HudController {
  const lowHpVignette = $('low-hp-vignette');
  const damageFlash = $('damage-flash');
  const xpTrack = $('xp-track');
  const xpFill = $('xp-fill');
  const hud = $('hud');
  const hpBarEl = document.querySelector<HTMLElement>('.hp-bar')!;
  const dashBarEl = document.querySelector<HTMLElement>('.dash-bar')!;
  const hpFill = $('hp-fill');
  const hpText = $('hp-text');
  const dashKeyEl = $('dash-key');
  const lowHpAlert = $('low-hp-alert');
  const dashFill = $('dash-fill');
  const overdriveBar = $('overdrive-bar');
  const overdriveFill = $('overdrive-fill');
  const overdriveText = $('overdrive-text');
  const touchOverdrive = $('touch-overdrive');
  const btnGrenade = $('btn-grenade');
  const grenadeText = $('grenade-text');
  const droneChip = $('drone-chip');
  const touchGrenade = $('touch-grenade');
  const comboBadge = $('combo-badge');
  const comboVal = $('combo-val');
  const comboLabelEl = $('combo-label');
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
  const minimapCanvas = $<HTMLCanvasElement>('minimap');
  const minimapCtx = minimapCanvas.getContext('2d', { alpha: true })!;
  const mapOverlay = $('map-overlay');
  const bigMapCanvas = $<HTMLCanvasElement>('big-map');
  const bigMapCtx = bigMapCanvas.getContext('2d', { alpha: true })!;
  const gunSlot = $('gun-slot');
  const gunIcon = $('gun-icon');
  const gunName = $('gun-name');
  const gunTier = $('gun-tier');
  const gearSlots = $('gear-slots');
  const overlayMenu = $('overlay-menu');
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
  const btnPerf = $('btn-perf');
  const btnMute = $('btn-mute');
  const touchControls = $('touch-controls');

  if (isTouchDevice) {
    dashAlert.innerHTML = `${iconHtml('dash', 15)} Bị bao vây! Bấm nút DASH để chạy nhanh`;
  }

  const spawnFloat = createFloatPool(floatLayer);

  const isCompactMobile = window.innerWidth <= 720;
  let showPerf = !isCompactMobile;
  if (!showPerf) {
    perfPill.classList.add('hidden');
    btnPerf.classList.add('off');
  }
  let bannerTimer = 0;
  let lastWeaponKey = '';
  let lastLoadoutKey = '';
  let lastHpText = '';
  let lastDashText = '';
  let lastStageText = '';
  let lastLevelText = '';
  let lastTimerText = '';
  let lastKillsText = '';
  let lastBossMetaKey = '';
  let lastAirdropStatus = '';
  let lastPickupGunId = '';
  let lastRecordKey = '';
  let scPopFlip = false;
  let minimapTick = -1;
  let mapOpen = false;
  let selectedCardIdx = 0;
  let activeCardCount = 0;

  const setMapOpen = (open: boolean) => {
    mapOpen = open;
    mapOverlay.classList.toggle('hidden', !open);
    const eng = getEngine();
    if (open && eng) {
      eng.drawMinimap(bigMapCtx, bigMapCanvas.width);
    }
  };

  const selectCard = (idx: number) => {
    if (activeCardCount <= 0) return;
    selectedCardIdx = ((idx % activeCardCount) + activeCardCount) % activeCardCount;
    upgradeCards.querySelectorAll('.upgrade-card').forEach((el, i) => {
      el.classList.toggle('selected', i === selectedCardIdx);
    });
  };

  const syncQualityButtons = (activeId: QualityId) => {
    document.querySelectorAll<HTMLElement>('[data-quality]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.quality === activeId);
    });
  };

  const updateMuteIcon = (muted: boolean) => {
    btnMute.innerHTML = iconHtml(muted ? 'sound-off' : 'sound-on', 16);
    btnMute.classList.toggle('off', muted);
  };

  const setPerfVisible = (visible: boolean) => {
    showPerf = visible;
    perfPill.classList.toggle('hidden', !showPerf);
    btnPerf.classList.toggle('off', !showPerf);
  };

  const togglePerf = () => {
    setPerfVisible(!showPerf);
    btnPerf.blur();
  };

  let minimapPos: MinimapPos = 'bottom-right';

  const applyHudLayout = (pos: MinimapPos, size: MinimapSize, bannerPos: BannerPos) => {
    minimapPos = pos;
    document.body.dataset.minimapPos = pos;
    document.body.dataset.minimapSize = size;
    document.body.dataset.bannerPos = bannerPos;
    minimapWrap.dataset.tipPos = pos === 'top-left' ? 'right' : pos === 'top-center' ? 'bottom' : 'left';
    document.querySelectorAll<HTMLElement>('[data-minimap-pos]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.minimapPos === pos);
    });
    document.querySelectorAll<HTMLElement>('[data-minimap-size]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.minimapSize === size);
    });
    document.querySelectorAll<HTMLElement>('[data-banner-pos]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.bannerPos === bannerPos);
    });
    const eng = getEngine();
    const inRun = Boolean(eng && (eng.state === 'playing' || eng.state === 'paused' || eng.state === 'levelup'));
    minimapWrap.classList.toggle('hidden', !inRun || pos === 'off');
  };

  overdriveBar.addEventListener('click', () => {
    const eng = getEngine();
    if (eng) eng.triggerOverdrive();
    overdriveBar.blur();
  });
  touchOverdrive?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const eng = getEngine();
    if (eng) eng.triggerOverdrive();
  });
  btnGrenade?.addEventListener('click', () => {
    const eng = getEngine();
    if (eng) eng.throwGrenade();
    btnGrenade.blur();
  });
  touchGrenade?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const eng = getEngine();
    if (eng) eng.throwGrenade();
  });

  minimapWrap.addEventListener('click', () => {
    const eng = getEngine();
    if (eng && eng.state === 'playing') setMapOpen(!mapOpen);
  });
  mapOverlay.addEventListener('click', () => setMapOpen(false));

  const callbacks: EngineCallbacks = {
    onStateChange(state: GameState) {
      const inRun = state === 'playing' || state === 'paused' || state === 'levelup';
      document.body.classList.toggle('in-run', inRun);
      hud.classList.toggle('hidden', !inRun);
      xpTrack.classList.toggle('hidden', !inRun);
      loadoutBar.classList.toggle('hidden', !inRun);
      minimapWrap.classList.toggle('hidden', !inRun || minimapPos === 'off');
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
      onCloseSubModals(state);
      overlayLevelup.classList.toggle('hidden', state !== 'levelup');
      overlayPause.classList.toggle('hidden', state !== 'paused');
      overlayGameover.classList.toggle('hidden', state !== 'gameover');
    },

    onHud(data: HudSnapshot) {
      const eng = getEngine();
      const hpRatio = Math.max(0, Math.min(1, data.hp / Math.max(1, data.maxHp)));
      hpFill.style.transform = `scaleX(${hpRatio.toFixed(3)})`;
      const hpStr = `${data.hp} / ${data.maxHp}`;
      if (hpStr !== lastHpText) {
        lastHpText = hpStr;
        hpText.textContent = hpStr;
      }

      const isPlaying = Boolean(eng && eng.state === 'playing');
      const isCrit = isPlaying && hpRatio > 0 && hpRatio <= 0.15;
      const isWarn = isPlaying && hpRatio > 0.15 && hpRatio <= 0.3;
      const vigCls = isCrit ? 'critical' : isWarn ? 'warn' : '';
      if (lowHpVignette.className !== vigCls) lowHpVignette.className = vigCls;
      hpBarEl.classList.toggle('low', isCrit || isWarn);
      lowHpAlert.classList.toggle('hidden', !(isCrit || isWarn));

      const dashR = Math.max(0, Math.min(1, data.dashRatio));
      dashFill.style.transform = `scaleX(${dashR.toFixed(3)})`;

      const odR = Math.max(0, Math.min(1, data.overdriveRatio || 0));
      overdriveFill.style.transform = `scaleX(${odR.toFixed(3)})`;
      const odReady = !data.overdriveActive && data.overdriveCharge >= 100;
      overdriveBar.classList.toggle('ready', odReady);
      overdriveBar.classList.toggle('active', Boolean(data.overdriveActive));
      overdriveText.textContent = data.overdriveActive
        ? `OVERDRIVE · ${(odR * 6.5).toFixed(1)}s`
        : odReady
          ? 'OVERDRIVE SẴN SÀNG [E]'
          : `Nộ ${Math.floor(data.overdriveCharge || 0)}%`;
      if (touchOverdrive) {
        touchOverdrive.classList.toggle('hidden', !(isTouchDevice && isPlaying && odReady));
      }
      const grReady = (data.grenadeCd || 0) <= 0.05;
      btnGrenade?.classList.toggle('ready', grReady);
      if (grenadeText) {
        grenadeText.textContent = grReady ? 'Lựu đạn [Click/Q]' : `Lựu đạn · ${data.grenadeCd.toFixed(1)}s`;
      }
      if (touchGrenade) {
        touchGrenade.classList.toggle('hidden', !(isTouchDevice && isPlaying));
        touchGrenade.classList.toggle('cooling', !grReady);
        touchGrenade.textContent = grReady ? '💣' : `${Math.ceil(data.grenadeCd)}s`;
      }
      droneChip?.classList.toggle('hidden', !data.droneActive);
      const showCombo = isPlaying && data.combo >= 5;
      comboBadge.classList.toggle('hidden', !showCombo);
      if (showCombo) {
        comboVal.textContent = `×${data.combo}`;
        comboLabelEl.textContent = data.comboLabel;
        comboBadge.classList.toggle('hot', data.combo >= 30);
      }
      if (dashKeyEl) {
        const compact = window.innerWidth <= 720;
        const cdrTag = data.dashCdrPct > 0 ? ` (-${data.dashCdrPct}%)` : '';
        const dStr =
          data.dashCd > 0.05
            ? `· ${data.dashCd.toFixed(1)}s / ${data.dashMaxCd.toFixed(1)}s`
            : compact
              ? `· ${data.dashMaxCd.toFixed(1)}s${cdrTag}`
              : `· ${data.dashMaxCd.toFixed(1)}s${cdrTag} [Space]`;
        if (dStr !== lastDashText) {
          lastDashText = dStr;
          dashKeyEl.textContent = dStr;
          dashBarEl.dataset.tipTitle = `Lướt Dash [Space] · ${data.dashMaxCd.toFixed(2)}s`;
          dashBarEl.dataset.tip =
            data.dashCdrPct > 0
              ? `Đang giảm -${data.dashCdrPct}% hồi chiêu Dash (gốc 2.2s → ${data.dashMaxCd.toFixed(2)}s) từ Nhịp Gió, Cấp độ & Băng đạn.`
              : 'Hồi chiêu gốc 2.2s. Lên cấp, chọn Nhịp Gió (-14%/cấp) hoặc nhặt Băng đạn nhanh để giảm hồi chiêu Dash!';
          dashBarEl.dataset.tipAccent = '#38bdf8';
          dashBarEl.dataset.tipPos = 'bottom';
        }
      }
      dashAlert.classList.toggle('hidden', !(data.surrounded && !data.stunned && isPlaying));
      if (stunAlert) stunAlert.classList.toggle('hidden', !(data.stunned && isPlaying));

      const xpRatio = Math.max(0, Math.min(1, data.xp / Math.max(1, data.xpToNext)));
      xpFill.style.transform = `scaleX(${xpRatio.toFixed(3)})`;

      if (stageBadge && data.stage) {
        const sStr = `M${data.stage}`;
        if (sStr !== lastStageText) {
          lastStageText = sStr;
          stageBadge.textContent = sStr;
          stageBadge.classList.toggle('super', data.stage === 'Ω');
          stageBadge.classList.toggle('legend', data.stage === '★');
        }
      }
      const lvStr = `Lv.${data.level}`;
      if (lvStr !== lastLevelText) {
        lastLevelText = lvStr;
        levelBadge.textContent = lvStr;
      }
      const tStr = formatTime(data.elapsed);
      if (tStr !== lastTimerText) {
        lastTimerText = tStr;
        timerVal.textContent = tStr;
      }
      const kStr = String(data.kills);
      if (kStr !== lastKillsText) {
        lastKillsText = kStr;
        killsVal.textContent = kStr;
      }

      if (data.airdrop) {
        airdropPill.classList.remove('hidden');
        if (data.airdrop.status !== lastAirdropStatus) {
          lastAirdropStatus = data.airdrop.status;
          const ico = data.airdrop.status === 'plane' ? 'plane' : data.airdrop.status === 'falling' ? 'airdrop' : 'crate';
          airdropIcon.innerHTML = iconHtml(ico, 15);
        }
        if (data.airdrop.status === 'plane') {
          airdropText.textContent = `Máy bay · ${data.airdrop.dist}m`;
        } else if (data.airdrop.status === 'falling') {
          airdropText.textContent = `Đang rơi · ${data.airdrop.dist}m`;
        } else {
          airdropText.textContent = `Thính · ${data.airdrop.dist}m`;
        }
        airdropArrow.style.transform = `rotate(${data.airdrop.angle.toFixed(2)}rad)`;
      } else {
        airdropPill.classList.add('hidden');
      }

      if (eng && eng.state !== 'menu') {
        minimapTick = (minimapTick + 1) & 1;
        if (minimapTick === 0) {
          if (minimapPos !== 'off') eng.drawMinimap(minimapCtx, minimapCanvas.width);
          if (mapOpen) eng.drawMinimap(bigMapCtx, bigMapCanvas.width);
        }
      }

      if (data.nearbyGun && isPlaying) {
        pickupPrompt.classList.remove('hidden');
        pickupPrompt.style.setProperty('--pickup-color', data.nearbyGun.rarityCss);
        if (data.nearbyGun.id !== lastPickupGunId) {
          lastPickupGunId = data.nearbyGun.id;
          pickupIcon.innerHTML = iconHtml(getGameIconName(data.nearbyGun.id), 22);
        }
        pickupName.textContent = `${data.nearbyGun.name} (${data.nearbyGun.rarityName})`;
        pickupSub.textContent = `Đổi súng · ${data.nearbyGun.desc}`;
      } else {
        pickupPrompt.classList.add('hidden');
      }

      // Loadout bar (rebuilt only when stats/gear change)
      const g = data.gun;
      const gr = data.gear;
      const s = data.summary;
      const lKey = `${g.id}:${g.tier}:${g.plus || 0}|${gr.muzzle},${gr.mag},${gr.scope},${gr.ap},${gr.vest}|${s.gunDmg},${s.dmgBonusPct},${s.rateBonusPct},${s.extraPellets},${s.critPct},${s.critDmgPct},${s.pierce},${s.armorPct}`;
      if (lKey !== lastLoadoutKey) {
        lastLoadoutKey = lKey;
        const gunDef = GUNS[g.id] || GUNS.m416;
        const gunRar = RARITIES[g.tier] || RARITIES[0];
        const totalPellets = Math.min(12, gunDef.pellets + s.extraPellets);
        const plusTag = g.plus > 0 ? ` +${g.plus}` : '';
        const evoDef = GUN_EVOLUTIONS[g.id];
        const isEvo = Boolean(evoDef && (gr[evoDef.reqAtt] ?? -1) >= evoDef.reqTier);
        gunSlot.style.setProperty('--slot-color', isEvo ? '#fde047' : gunRar.css);
        gunIcon.innerHTML = iconHtml(getGameIconName(g.id), 24);
        gunName.textContent = `${isEvo ? `🧬 ${evoDef.evoName}` : gunDef.name}${plusTag} · ${s.gunDmg}`;
        gunTier.textContent = isEvo
          ? `TIẾN HÓA · ${totalPellets} tia`
          : totalPellets > 1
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
            tip: `Tỉ lệ chí mạng hiện tại: ${s.critPct}%${s.critDmgPct > 0 ? ` · +${s.critDmgPct}% DMG Chí mạng` : ''}`,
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
          const accentColor = tier >= 0 ? RARITIES[tier].css : sv.active ? '#f59e0b' : '#cbd5e1';
          slot.style.setProperty('--slot-color', accentColor);
          slot.innerHTML = `<span class="gs-top">${iconHtml(getGameIconName(id), 15)}${tier >= 0 ? `<em>${tier >= 4 ? 'THẦN' : tier === 3 ? 'MAX' : `L${tier + 1}`}</em>` : ''}</span><small>${sv.val}</small>`;
          slot.dataset.tipTitle = def.name;
          slot.dataset.tip = sv.tip;
          slot.dataset.tipAccent = accentColor;
          slot.dataset.tipPos = 'top';
          gearSlots.appendChild(slot);
        }
      }

      if (data.boss) {
        const bKey = `${data.boss.name}|${data.boss.css}|${data.boss.isSuper ? 1 : 0}|${data.boss.isLegend ? 1 : 0}`;
        if (bKey !== lastBossMetaKey) {
          lastBossMetaKey = bKey;
          bossWrap.classList.remove('hidden');
          bossWrap.classList.toggle('super', Boolean(data.boss.isSuper));
          bossWrap.classList.toggle('legend', Boolean(data.boss.isLegend));
          bossName.textContent = data.boss.name;
          bossWrap.style.borderColor = data.boss.isLegend ? '#fbbf24' : data.boss.css || 'rgba(244, 63, 94, 0.65)';
          bossFill.style.background = data.boss.css || 'linear-gradient(90deg, #e11d48, #fb7185)';
        }
        bossFill.style.transform = `scaleX(${Math.max(0, data.boss.hp / data.boss.maxHp).toFixed(3)})`;
      } else if (lastBossMetaKey !== '') {
        lastBossMetaKey = '';
        bossWrap.classList.add('hidden');
        bossWrap.classList.remove('super', 'legend');
      }

      const wKey = `${data.weapons.bow}-${data.weapons.orbit}-${data.weapons.lightning}-${data.weapons.nova}-${s.lifestealPct || 0}-${s.cdrPct || 0}-${data.dashCdrPct || 0}-${s.bossDmgPct || 0}`;
      if (wKey !== lastWeaponKey) {
        lastWeaponKey = wKey;
        weaponRow.innerHTML = '';
        for (const [id, lv] of Object.entries(data.weapons)) {
          if (lv <= 0) continue;
          const chip = document.createElement('span');
          chip.className = 'weapon-chip';
          if (id === 'orbit') chip.innerHTML = `${iconHtml('orbit', 13)} ${WEAPON_ORB_COUNTS[Math.min(lv - 1, 5)]} viên`;
          else if (id === 'lightning') chip.innerHTML = `${iconHtml('bolt', 13)} ${WEAPON_BOLT_COUNTS[Math.min(lv - 1, 5)]} tia`;
          else if (id === 'bow') chip.innerHTML = `${iconHtml(getGameIconName(g.id), 14)} Lv.${lv}`;
          else if (id === 'nova') chip.innerHTML = `${iconHtml('nova', 13)} Lv.${lv}`;
          else chip.innerHTML = `${iconHtml(getGameIconName(id), 13)} ${lv}`;
          weaponRow.appendChild(chip);
        }
        if (s.cdrPct > 0) {
          const cdrChip = document.createElement('span');
          cdrChip.className = 'weapon-chip cdr';
          cdrChip.innerHTML = `${iconHtml('haste', 13)} -${s.cdrPct}%`;
          cdrChip.dataset.tipTitle = 'Nhịp Gió · Giảm Hồi Chiêu';
          cdrChip.dataset.tip = `Giảm -${s.cdrPct}% hồi chiêu toàn bộ vũ khí (Dash Space giảm tổng -${data.dashCdrPct}% → ${data.dashMaxCd.toFixed(2)}s).`;
          cdrChip.dataset.tipAccent = '#a855f7';
          cdrChip.dataset.tipPos = 'bottom';
          weaponRow.appendChild(cdrChip);
        }
        if (s.bossDmgPct > 0) {
          const bossChip = document.createElement('span');
          bossChip.className = 'weapon-chip boss-perk';
          bossChip.innerHTML = `${iconHtml('boss', 13)} +${s.bossDmgPct}%`;
          bossChip.dataset.tipTitle = 'Đạn Diệt Thần (Thính)';
          bossChip.dataset.tip = `Gây thêm +${s.bossDmgPct}% sát thương lên mọi Boss & Quái Tinh Anh!`;
          bossChip.dataset.tipAccent = '#fbbf24';
          bossChip.dataset.tipPos = 'bottom';
          weaponRow.appendChild(bossChip);
        }
        if (s.lifestealPct > 0) {
          const lsChip = document.createElement('span');
          lsChip.className = 'weapon-chip ls';
          lsChip.innerHTML = `${iconHtml('lifesteal', 13)} ${s.lifestealPct}%`;
          lsChip.dataset.tipTitle = 'Huyết Ấn Hút Máu';
          lsChip.dataset.tip = `Hút ${s.lifestealPct}% sát thương thực gây ra (tối đa 11 HP/giây, tạm dừng 0.48s sau khi dính đòn).`;
          lsChip.dataset.tipAccent = '#f43f5e';
          lsChip.dataset.tipPos = 'bottom';
          weaponRow.appendChild(lsChip);
        }
      }

      if (menuRecord && (data.bestTime > 0 || data.bestKills > 0)) {
        const recKey = `${Math.floor(data.bestTime)}|${data.bestKills}`;
        if (recKey !== lastRecordKey) {
          lastRecordKey = recKey;
          menuRecord.classList.remove('hidden');
          menuRecord.innerHTML = `${iconHtml('crown', 14)} Kỷ lục: ${formatTime(data.bestTime)} · ${data.bestKills} tiêu diệt`;
        }
      }
    },

    onPerf(p: PerfSnapshot) {
      if (!showPerf) return;
      const engTag = p.wasm ? '🦀' : 'JS';
      if (window.innerWidth <= 720) {
        perfPill.textContent = `${p.fps} FPS · ${engTag} ${p.cpuMs.toFixed(1)}ms · ${p.enemies} quái`;
      } else {
        const trisK = p.tris >= 1000 ? `${(p.tris / 1000).toFixed(1)}k` : String(p.tris);
        perfPill.textContent = `${p.fps} FPS · ${engTag} ${p.cpuMs.toFixed(1)}ms · ${p.calls}d · ${trisK} tris · ${p.enemies} quái`;
      }
      syncQualityButtons(p.quality);
    },

    onLevelUp(choices: UpgradeChoice[], meta?: ModalMeta | null) {
      const eng = getEngine();
      if (meta && (meta as any).mode === 'crate') {
        levelupEyebrow.textContent = (meta as any).eyebrow || 'THÙNG THÍNH!';
        levelupEyebrow.className = 'eyebrow gold';
        levelupTitle.textContent = meta.title || 'Chọn 1 trang bị hiếm';
      } else {
        levelupEyebrow.textContent = 'LÊN CẤP!';
        levelupEyebrow.className = 'eyebrow accent';
        levelupTitle.textContent = `Cấp ${eng.level} — Chọn 1 nâng cấp`;
      }
      upgradeCards.innerHTML = '';
      activeCardCount = choices.length;
      selectedCardIdx = 0;

      choices.forEach((c: any, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isPerk = c.crateKind === 'perk' || c.crateKind === 'limit';
        btn.className = 'upgrade-card' + (idx === 0 ? ' selected' : '') + (isPerk ? ' perk-card' : '');
        btn.style.setProperty('--card-accent', c.accent || '#f59e0b');
        const lvLabel =
          c.levelText ||
          (c.id === 'heal_fallback'
            ? 'Tức thì'
            : c.currentLevel === 0
              ? 'MỚI · Lv.1'
              : `Lv.${c.currentLevel} → Lv.${c.nextLevel}`);
        const cardIcoKey = c.itemId || c.id;
        btn.innerHTML = `
          <div class="card-top">
            <span class="card-icon">${iconHtml(getGameIconName(cardIcoKey), 26, 'card-svg-ico')}</span>
            <span class="card-tag${isPerk ? ' perk' : ''}">${c.tag}</span>
          </div>
          <div class="card-title">${c.name}</div>
          <div class="card-level">${lvLabel}</div>
          <div class="card-desc">${c.desc}</div>
          <span class="card-key">${idx + 1}</span>
        `;
        btn.addEventListener('mouseenter', () => selectCard(idx));
        btn.addEventListener('click', () => eng.chooseUpgrade(idx));
        upgradeCards.appendChild(btn);
      });
    },

    onGameOver(summary: GameOverSummary) {
      goTime.textContent = formatTime(summary.time);
      goKills.textContent = String(summary.kills);
      goLevel.textContent = String(summary.level);
      goRecord.classList.toggle('hidden', !summary.isRecord);
      goBest.textContent = `Kỷ lục cao nhất: ${formatTime(summary.bestTime)} · ${summary.bestKills} tiêu diệt`;
    },

    onBanner(text: string) {
      banner.textContent = text;
      banner.classList.remove('hidden');
      clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => banner.classList.add('hidden'), 2600);
    },

    onCountdown(info: CountdownPayload | null) {
      if (!stageCountdown) return;
      const eng = getEngine();
      if (!info || (eng && eng.state !== 'playing')) {
        stageCountdown.classList.add('hidden');
        return;
      }
      stageCountdown.classList.toggle('super', Boolean(info.isSuper));
      stageCountdown.style.setProperty('--sc-color', info.color || '#f59e0b');
      scLabel.textContent = info.label;
      scNum.textContent = String(info.sec);
      stageCountdown.classList.remove('hidden');
      scPopFlip = !scPopFlip;
      scNum.className = scPopFlip ? 'sc-num pop-a' : 'sc-num pop-b';
    },

    onFloat(payload: FloatPayload) {
      spawnFloat(payload);
    },

    onDamage() {
      damageFlash.classList.add('active');
      requestAnimationFrame(() => {
        requestAnimationFrame(() => damageFlash.classList.remove('active'));
      });
    },
  };

  return {
    callbacks,
    isMapOpen: () => mapOpen,
    setMapOpen,
    selectCard,
    getSelectedCard: () => selectedCardIdx,
    syncQualityButtons,
    updateMuteIcon,
    isPerfVisible: () => showPerf,
    setPerfVisible,
    togglePerf,
    applyHudLayout,
  };
}
