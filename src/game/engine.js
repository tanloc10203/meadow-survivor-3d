import * as THREE from 'three';
import {
  ARENA_RADIUS,
  ENEMY_KIND,
  ENEMY_STATS,
  LIMITS,
  PALETTE,
  QUALITY_PRESETS,
  SESSION_KEY,
  STORAGE_KEY,
  UPGRADES,
} from './config.js';
import {
  createBlobShadowTexture,
  createGrassTexture,
  createRingTexture,
  createSanctuaryDiscTexture,
} from './textures.js';
import { buildWorld } from './world.js';
import { buildPlayerMesh, createRenderPools } from './pools.js';
import { SpatialHash } from './spatialHash.js';
import { SoundEngine } from './audio.js';
import {
  ATTACHMENT_IDS,
  ATTACHMENTS,
  BOSS_TIERS,
  GUN_IDS,
  GUNS,
  RARITIES,
  rollRarity,
  rollWeightedIndex,
  rollWeightedKey,
} from './lootConfig.js';

const KIND_LIMITS = [LIMITS.slime, LIMITS.bat, LIMITS.golem, LIMITS.boss];
const REGULAR_BOSS_COUNT = 5;
const SUPER_BOSS_IDX = 5;

function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { bestTime: 0, bestKills: 0, quality: 'medium', muted: false };
    const parsed = JSON.parse(raw);
    return {
      bestTime: Number(parsed.bestTime) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      quality: QUALITY_PRESETS[parsed.quality] ? parsed.quality : 'medium',
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { bestTime: 0, bestKills: 0, quality: 'medium', muted: false };
  }
}

function writeSave(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export class GameEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.save = loadSave();
    this.preset = QUALITY_PRESETS[this.save.quality] || QUALITY_PRESETS.medium;
    this.sound = new SoundEngine(this.save.muted);

    // Three.js Renderer tuned for maximum GPU throughput
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
      depth: true,
      alpha: false,
    });
    this.renderer.shadowMap.enabled = false;
    this.renderer.sortObjects = false; // Explicit renderOrder avoids per-frame JS sorting
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.scene = new THREE.Scene();
    // Near=2.5 (5x better depth-buffer precision vs 0.5 -> zero ground Z-fighting), far=128 matches fog
    this.camera = new THREE.PerspectiveCamera(44, 1, 2.5, 128);

    this.textures = {
      grass: createGrassTexture(),
      shadow: createBlobShadowTexture(),
      ring: createRingTexture(),
      sanctuary: createSanctuaryDiscTexture(),
    };

    this.world = buildWorld(this.scene, this.textures);
    this.playerMesh = buildPlayerMesh();
    this.pools = createRenderPools(this.scene, this.textures, this.playerMesh.userData.gunModels);
    this.scene.add(this.playerMesh);

    this.spatial = new SpatialHash(ARENA_RADIUS + 18, 3.6, LIMITS.totalEnemies);

    // Reusable scratch objects (strict zero-GC in game loop)
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._flashColor = new THREE.Color(0xffffff);
    this._baseColors = ENEMY_STATS.map((s) => new THREE.Color(s.color));
    this._bossColors = BOSS_TIERS.map((b) => new THREE.Color(b.color));
    this._skyDay = new THREE.Color(PALETTE.sky);
    this._fogDay = new THREE.Color(PALETTE.fog);
    this._skyEclipse = new THREE.Color(0x2b0a1f);
    this._fogEclipse = new THREE.Color(0x47122d);
    this._gemColors = [
      new THREE.Color(PALETTE.gemSmall),
      new THREE.Color(PALETTE.gemMed),
      new THREE.Color(PALETTE.gemLarge),
    ];
    this._rarityColors = RARITIES.map((r) => new THREE.Color(r.hex));
    this._medkitColor = new THREE.Color(0xf43f5e);
    this._queryBuf = new Int32Array(LIMITS.totalEnemies);
    this._pickedIds = new Int32Array(8);
    this._kindCounters = new Int32Array(4);
    this._kindAlive = new Int32Array(4);

    // Pre-allocated entity pools
    this.enemies = Array.from({ length: LIMITS.totalEnemies }, () => ({
      uid: 0,
      kind: 0,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      hp: 0,
      maxHp: 0,
      radius: 0.5,
      speed: 3,
      damage: 10,
      xp: 10,
      mass: 1,
      shadowScale: 1,
      hitFlash: 0,
      kbTimer: 0,
      bossTier: 0,
      bossScale: 1,
      isLegend: false,
      superPhase: 1,
      orbTimer: 2.2,
      meteorTimer: 3.0,
      armorTimer: 0,
      spiralAngle: 0,
      skillA: 2.6,
      skillB: 5.0,
      skillFlip: 0,
      tpTimer: 0,
      tpX: 0,
      tpZ: 0,
      tpColor: 0xff0055,
      tpStun: 0,
      tpDmg: 0,
      tpRadius: 3.4,
      tpBolt: false,
      tpOrbs: 0,
      chargeWindup: 0,
      chargeTimer: 0,
      chargeDx: 0,
      chargeDz: 0,
      chargeOrbs: 0,
      phase: 0,
      orbCd: 0,
      yaw: 0,
    }));
    this.enemyCount = 0;
    this.nextUid = 1;

    this.bullets = Array.from({ length: LIMITS.bullets }, () => ({
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      life: 0,
      damage: 0,
      pierce: 0,
      knockback: 4,
      isCrit: false,
      colorHex: 0xffb703,
      sx: 1,
      sy: 1,
      sz: 1,
      hit0: 0,
      hit1: 0,
      hit2: 0,
      hit3: 0,
      yaw: 0,
    }));
    this.bulletCount = 0;

    this.gems = Array.from({ length: LIMITS.gems }, () => ({
      x: 0,
      z: 0,
      value: 0,
      magnet: false,
      phase: 0,
    }));
    this.gemCount = 0;

    this.hearts = Array.from({ length: LIMITS.hearts }, () => ({
      x: 0,
      z: 0,
      amount: 0,
      phase: 0,
    }));
    this.heartCount = 0;

    this.particles = Array.from({ length: LIMITS.particles }, () => ({
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      size: 1,
      colorHex: 0xffffff,
    }));
    this.particleCount = 0;

    this.bolts = Array.from({ length: LIMITS.bolts }, () => ({
      x: 0,
      z: 0,
      life: 0,
      maxLife: 0.2,
    }));
    this.boltCount = 0;

    this.novas = Array.from({ length: LIMITS.novas }, () => ({
      active: false,
      x: 0,
      z: 0,
      life: 0,
      maxLife: 0.42,
      maxRadius: 6,
    }));

    this.enemyOrbs = Array.from({ length: LIMITS.enemyOrbs }, () => ({
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      life: 0,
      damage: 20,
      color: 0xff2a6d,
      stun: 0,
    }));
    this.enemyOrbCount = 0;

    this.meteors = Array.from({ length: LIMITS.meteors }, () => ({
      x: 0,
      z: 0,
      timer: 0,
      maxTimer: 1.15,
      radius: 2.6,
      damage: 45,
      color: 0xff0055,
      stun: 0,
      kb: 0,
      bolt: false,
      slam: false,
      orbs: 0,
      orbDmg: 0,
      hint: false,
    }));
    this.meteorCount = 0;

    this.loot = Array.from({ length: LIMITS.loot }, () => ({
      kind: 'att', // 'gun' | 'att' | 'medkit'
      itemId: 'muzzle',
      tier: 0,
      x: 0,
      z: 0,
      phase: 0,
      dropCd: 0,
      life: 60,
    }));
    this.lootCount = 0;
    this.nearbyGunIdx = -1;
    this.lootRespawnTimer = 8;

    this.airdrops = Array.from({ length: 2 }, () => ({
      active: false,
      x: 0,
      z: 0,
      y: 0,
      landed: false,
      phase: 0,
    }));
    this.plane = {
      active: false,
      x: 0,
      z: 0,
      y: 13.8,
      startX: 0,
      startZ: 0,
      endX: 0,
      endZ: 0,
      dirX: 1,
      dirZ: 0,
      yaw: 0,
      dropX: 0,
      dropZ: 0,
      dropped: false,
      trailTimer: 0,
      distTraveled: 0,
      dropDist: 0,
      totalDist: 210,
    };
    this.nextAirdropTime = 20;
    this.enemyOrbCount = 0;
    this.meteorCount = 0;
    this.eclipseFactor = 0;
    this.scene.background.copy(this._skyDay);
    this.scene.fog.color.copy(this._fogDay);
    this.world.hemi.intensity = 1.25;
    this.world.sun.intensity = 1.35;

    // Player & run state
    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'levelup' | 'gameover'
    this.menuAngle = 0;
    this.elapsed = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 85;
    this.levelUpCd = 0;
    this.levelUpFxTimer = 0;
    this.pendingModalTimer = 0;
    this.spawnTimer = 0;
    this.nextBossTime = 60;
    this.bossCountSpawned = 0;
    this.nextSuperBossTime = 360;
    this.superBossWarned = false;
    this.superBossCountSpawned = 0;
    this.superBossKills = 0;
    this.nextLegendTime = 450;
    this.legendCountSpawned = 0;
    this.legendAlive = 0;
    this.legendTotal = 0;
    this.eclipseFactor = 0;
    this._lastCountdownSec = 0;
    this.orbitAngle = 0;
    this.surroundedTimer = 0;
    this.pendingChoices = [];
    this.pendingModalMeta = null;

    this.camPos = new THREE.Vector3(0, 22, 18.5);
    this.camShake = 0;

    // Input state
    this.keys = Object.create(null);
    this.touchX = 0;
    this.touchY = 0;

    // Performance tracking & dynamic DPR (with warmup + pre-render resize so canvas never flashes)
    this.currentDpr = Math.min(window.devicePixelRatio || 1, this.preset.maxDpr);
    this.pendingDpr = null;
    this.warmupTimer = 2.8;
    this.perfFrames = 0;
    this.perfAccum = 0;
    this.fps = 60;
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.hudAccum = 0;
    this.lastTime = 0;
    this.rafId = 0;
    this.lastDrawCalls = 0;
    this.lastTriangles = 0;

    this._resetPlayer();
    this.setQuality(this.preset.id, false);
    this.renderer.setPixelRatio(this.currentDpr);
    this.pendingDpr = null;
    this.resize();
    this.camera.position.set(0, 14.2, 22.4);
    this.camera.lookAt(0, 0.8, -0.4);
    this._syncInstances(0);
    this._syncPlayerShadowOnly();

    // Pre-compile all shaders & render 1 warm frame before fading canvas in (eliminates startup flash)
    this.renderer.compile(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.lastDrawCalls = this.renderer.info.render.calls;
    this.lastTriangles = this.renderer.info.render.triangles;
    this.canvas.style.opacity = '1';
    this.cb.onPerf?.(this._buildPerfSnapshot());

    this._onResize = () => this.resize();
    this._onKeyDown = (e) => this._handleKey(e, true);
    this._onKeyUp = (e) => this._handleKey(e, false);
    this._onBlur = () => {
      this.keys = Object.create(null);
      this.touchX = 0;
      this.touchY = 0;
    };
    this._onVisibility = () => {
      this.keys = Object.create(null);
      if (document.hidden && (this.state === 'playing' || this.state === 'paused' || this.state === 'levelup')) {
        this.saveSession(false);
        if (this.state === 'playing') this.pause();
      }
      this.lastTime = performance.now();
    };

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVisibility);

    this._emitHud(true);
    this.lastTime = performance.now();
    this._loop(this.lastTime);
  }

  _resetPlayer() {
    this.player = {
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      yaw: 0,
      facingX: 0,
      facingZ: 1,
      radius: 0.56,
      hp: 100,
      maxHp: 100,
      iFrames: 0,
      stunTimer: 0,
      stunImmunity: 0,
      walkPhase: 0,
      dashTime: 0,
      dashCd: 0,
      dashMaxCd: 2.3,
      dashDirX: 0,
      dashDirZ: 1,
      boostTimer: 0,
      lsBudget: 25,
      lsAccum: 0,
      lsFloatCd: 0,
      aimYaw: 0,
      aimHoldTimer: 0,
      gunRecoil: 0,
      muzzleTimer: 0,
      gun: { id: 'm416', tier: 0, plus: 0 },
      gunPlus: Object.create(null),
      gear: { muzzle: -1, mag: -1, scope: -1, ap: -1, vest: -1 },
      weapons: {
        bow: 1,
        orbit: 0,
        lightning: 0,
        nova: 0,
      },
      timers: {
        bow: 0.25,
        lightning: 1.0,
        nova: 1.5,
      },
      upgradeLevels: Object.create(null),
      stats: {
        moveSpeed: 7.4,
        damageMult: 1.0,
        cooldownMult: 1.0,
        pickupRadius: 3.4,
        xpMult: 1.0,
        regen: 0.25,
        lifesteal: 0,
      },
    };
    this.player.upgradeLevels.bow = 1;
    this.playerMesh.position.set(0, 0, 0);
    this.playerMesh.rotation.set(0, 0, 0);
    this.playerMesh.scale.set(1, 1, 1);
  }

  startGame() {
    this.sound.unlock();
    this.sound.click();
    this.clearSession();

    this.enemyCount = 0;
    this._kindAlive.fill(0);
    this.bulletCount = 0;
    this.gemCount = 0;
    this.heartCount = 0;
    this.particleCount = 0;
    this.boltCount = 0;
    this.lootCount = 0;
    this.nearbyGunIdx = -1;
    this.lootRespawnTimer = 10;
    this.nextAirdropTime = 20;
    this.enemyOrbCount = 0;
    this.meteorCount = 0;
    this.eclipseFactor = 0;
    this.scene.background.copy(this._skyDay);
    this.scene.fog.color.copy(this._fogDay);
    this.world.hemi.intensity = 1.25;
    this.world.sun.intensity = 1.35;
    this.plane.active = false;
    this.sound.stopPlaneLoop();
    this.pools.planeMesh.visible = false;
    this.pools.planeShadow.visible = false;
    for (let i = 0; i < LIMITS.novas; i++) {
      this.novas[i].active = false;
      this.pools.novas[i].visible = false;
    }
    for (let i = 0; i < this.airdrops.length; i++) {
      this.airdrops[i].active = false;
      this.pools.airdrops[i].root.visible = false;
    }

    this.elapsed = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 85;
    this.levelUpCd = 0;
    this.levelUpFxTimer = 0;
    this.pendingModalTimer = 0;
    if (this.pools.levelUpFx) this.pools.levelUpFx.group.visible = false;
    this.spawnTimer = 0.2;
    this.nextBossTime = 60;
    this.bossCountSpawned = 0;
    this.nextSuperBossTime = 360;
    this.superBossWarned = false;
    this.superBossCountSpawned = 0;
    this.superBossKills = 0;
    this.nextLegendTime = 450;
    this.legendCountSpawned = 0;
    this.legendAlive = 0;
    this.legendTotal = 0;
    this.eclipseFactor = 0;
    this._lastCountdownSec = 0;
    this.cb.onCountdown?.(null);
    this.orbitAngle = 0;
    this.surroundedTimer = 0;
    this.camShake = 0;
    this.pendingChoices = [];
    this.pendingModalMeta = null;

    this._resetPlayer();
    this.camPos.set(0, 22, 18.5);
    this.state = 'playing';

    // Spawn an immediate welcoming ring of slimes so action starts right away
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      this._spawnEnemy(ENEMY_KIND.SLIME, Math.cos(a) * 16.5, Math.sin(a) * 16.5);
    }

    // Scatter starter PUBG loot right around the sanctuary & ruins
    const nearDrops = [
      { kind: 'att', itemId: 'muzzle', tier: 0 },
      { kind: 'att', itemId: 'mag', tier: 0 },
      { kind: 'gun', itemId: 's12k', tier: 1 },
      { kind: 'gun', itemId: 'vector', tier: 0 },
    ];
    for (let i = 0; i < nearDrops.length; i++) {
      const a = (i / nearDrops.length) * Math.PI * 2 + 0.55;
      this._spawnLoot(nearDrops[i].kind, nearDrops[i].itemId, nearDrops[i].tier, Math.cos(a) * 7.8, Math.sin(a) * 7.8);
    }
    for (let i = 0; i < 5; i++) {
      const pt = this._findOpenPoint(16, ARENA_RADIUS - 6, 0, 0);
      this._spawnRandomLoot(pt.x, pt.z, 0, 1);
    }

    this.cb.onStateChange?.('playing');
    this.cb.onBanner?.('🔫 Lút đồ quanh bản đồ để nâng cấp súng!');
    this._emitHud(true);
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.sound.stopPlaneLoop();
    this.keys = Object.create(null);
    this.touchX = 0;
    this.touchY = 0;
    this.cb.onStateChange?.('paused');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.sound.unlock();
    this.sound.click();
    this.state = 'playing';
    this.lastTime = performance.now();
    this.cb.onStateChange?.('playing');
  }

  togglePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  setQuality(id, persist = true) {
    const preset = QUALITY_PRESETS[id] || QUALITY_PRESETS.medium;
    this.preset = preset;
    this.world.setQuality(preset);
    const nextDpr = Math.min(window.devicePixelRatio || 1, preset.maxDpr);
    if (Math.abs(nextDpr - this.currentDpr) > 0.005) {
      this.pendingDpr = nextDpr;
      this.currentDpr = nextDpr;
    }
    this.lowFpsStreak = 0;
    this.highFpsStreak = 0;
    this.warmupTimer = 2.0;
    if (persist) {
      this.save.quality = preset.id;
      writeSave(this.save);
      this.sound.click();
    }
    this.cb.onPerf?.(this._buildPerfSnapshot());
  }

  toggleMute() {
    const next = !this.sound.muted;
    this.sound.setMuted(next);
    if (!next) {
      this.sound.unlock();
      this.sound.click();
    }
    this.save.muted = next;
    writeSave(this.save);
    return next;
  }

  setTouchVector(x, y) {
    this.touchX = x;
    this.touchY = y;
  }

  triggerDash() {
    if (this.state !== 'playing') return;
    const p = this.player;
    if (p.dashCd > 0 || p.dashTime > 0) return;

    let dx = this.touchX;
    let dz = this.touchY;
    if (this.keys.KeyW || this.keys.ArrowUp) dz -= 1;
    if (this.keys.KeyS || this.keys.ArrowDown) dz += 1;
    if (this.keys.KeyA || this.keys.ArrowLeft) dx -= 1;
    if (this.keys.KeyD || this.keys.ArrowRight) dx += 1;

    const len = Math.hypot(dx, dz);
    if (len > 0.05) {
      p.dashDirX = dx / len;
      p.dashDirZ = dz / len;
    } else {
      p.dashDirX = p.facingX;
      p.dashDirZ = p.facingZ;
    }

    if (p.stunTimer > 0) {
      p.stunTimer = 0;
      this.cb.onFloat?.({ text: '💨 Giải choáng!', color: '#38bdf8' });
    }
    p.dashTime = 0.16;
    p.dashMaxCd = Math.max(0.65, 2.2 * p.stats.cooldownMult);
    p.dashCd = p.dashMaxCd;
    p.iFrames = Math.max(p.iFrames, 0.28);
    this.sound.dash();
    this._spawnBurst(p.x, 0.5, p.z, 0xe0f2fe, 10, 4.8);
  }

  chooseUpgrade(index) {
    if (this.state !== 'levelup') return;
    const choice = this.pendingChoices[index];
    if (!choice) return;

    this.sound.click();
    const p = this.player;
    if (choice.id === 'heal_fallback') {
      p.hp = Math.min(p.maxHp, p.hp + 45);
      p.boostTimer = Math.max(p.boostTimer, 4.5);
      this.sound.heal();
      this.cb.onFloat?.({ text: '+45 HP · Boost!', color: '#4ade80', big: true });
    } else if (choice.crateKind === 'gun') {
      this._equipGun(choice.itemId, choice.tier, true);
      this.sound.loot(choice.tier);
    } else if (choice.crateKind === 'att') {
      const att = ATTACHMENTS[choice.itemId];
      if (choice.tier > p.gear[choice.itemId]) {
        p.gear[choice.itemId] = choice.tier;
        this.cb.onFloat?.({ text: `${att.icon} ${att.describe(choice.tier)}`, color: RARITIES[choice.tier].css, big: true });
      } else {
        const bonusXp = Math.round((35 + choice.tier * 20) * p.stats.xpMult);
        this.xp += bonusXp;
        this.cb.onFloat?.({ xp: bonusXp });
      }
      this.sound.loot(choice.tier);
    } else {
      choice.def.apply(p);
      const nextLv = (p.upgradeLevels[choice.id] || 0) + 1;
      p.upgradeLevels[choice.id] = nextLv;
      const orbCounts = [2, 3, 4, 5, 6, 8];
      const boltCounts = [1, 2, 2, 3, 3, 5];
      const shortBonus = {
        bow: `🔫 Xạ Thủ Lv.${nextLv}`,
        orbit: `💠 ${orbCounts[Math.min(nextLv - 1, 5)]} tinh thể xoay!`,
        lightning: `⚡ Sét ${boltCounts[Math.min(nextLv - 1, 5)]} tia!`,
        nova: `☀️ Sóng Xung Kích Lv.${nextLv}`,
        might: '+18% Sát thương',
        haste: '-14% Hồi chiêu',
        speed: '+12% Tốc chạy',
        vitality: '+25 Max HP · +35 HP',
        magnet: '+40% Hút · +10% XP',
        lifesteal: `🩸 Hút máu ${Math.round((p.stats.lifesteal || 0) * 100)}% (+10 HP)`,
      }[choice.id] || `${choice.icon} ${choice.name} Lv.${nextLv}`;
      this.cb.onFloat?.({ text: shortBonus, color: choice.accent || '#fde047', big: true });
    }

    this.pendingChoices = [];
    this.pendingModalMeta = null;
    this.state = 'playing';
    this.lastTime = performance.now();
    this.saveSession(false);
    this.cb.onStateChange?.('playing');
    this._emitHud(true);
  }

  resize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    // Slightly widen FOV on narrow portrait screens so the player can see incoming flanks
    this.camera.fov = w < 640 ? 54 : 44;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _handleKey(e, down) {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (down && !e.repeat) {
      this.sound.unlock();
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.triggerDash();
      } else if (code === 'KeyF' || code === 'KeyE') {
        this.interactLoot();
      } else if (code === 'Escape' || code === 'KeyP') {
        this.togglePause();
      }
    }
    this.keys[code] = down;
  }

  _loop(now) {
    this.rafId = requestAnimationFrame((t) => this._loop(t));
    const rawDt = (now - this.lastTime) * 0.001;
    this.lastTime = now;
    // Clamp dt to prevent huge tunneling jumps after tab switch or lag spike
    const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

    if (this.state === 'playing') {
      this._step(dt);
      this._syncInstances(dt);
      this.hudAccum += dt;
      if (this.hudAccum >= 0.075) {
        this.hudAccum = 0;
        this._emitHud(false);
      }
    } else if (this.state === 'levelup') {
      // Keep the League-of-Legends level-up pillar gracefully animating behind the upgrade modal!
      if (this.levelUpFxTimer > 0) {
        this._updateLevelUpFx(dt);
      }
      if (this.plane.active) {
        this.sound.updatePlaneLoop(Math.hypot(this.plane.x - this.player.x, this.plane.z - this.player.z), true);
      }
    } else if (this.state === 'menu') {
      // Calm, scenic diorama breathing sway (no dizzying 360° orbit!)
      this.menuAngle += dt;
      const t = this.menuAngle;
      this.camera.position.set(
        Math.sin(t * 0.24) * 3.4,
        14.2 + Math.sin(t * 0.34) * 0.42,
        21.3 + Math.cos(t * 0.19) * 1.1
      );
      this.camera.lookAt(Math.sin(t * 0.17) * 0.85, 0.8 + Math.sin(t * 0.28) * 0.08, -0.4);
      // Hero stands facing front-right, gently breathing & glancing around
      this.playerMesh.rotation.y = 0.48 + Math.sin(t * 0.52) * 0.16;
      const ud = this.playerMesh.userData;
      ud.bodyPivot.position.y = Math.sin(now * 0.0038) * 0.04;
      ud.legL.rotation.x = 0;
      ud.legR.rotation.x = 0;
      const blink = (now * 0.001) % 3.2 < 0.1;
      ud.eyesGroup.scale.y = blink ? 0.12 : 1;
      this._syncPlayerShadowOnly();
    }

    // Apply any pending DPR change BEFORE rendering so the freshly cleared backbuffer is immediately drawn
    if (this.pendingDpr !== null) {
      this.renderer.setPixelRatio(this.pendingDpr);
      this.pendingDpr = null;
    }

    this.renderer.render(this.scene, this.camera);
    this.lastDrawCalls = this.renderer.info.render.calls;
    this.lastTriangles = this.renderer.info.render.triangles;

    // Rolling FPS & adaptive resolution (skipped during startup warmup)
    if (this.warmupTimer > 0) {
      this.warmupTimer = Math.max(0, this.warmupTimer - dt);
      this.perfFrames = 0;
      this.perfAccum = 0;
      return;
    }
    this.perfFrames++;
    this.perfAccum += rawDt;
    if (this.perfAccum >= 0.85) {
      this.fps = Math.round(this.perfFrames / this.perfAccum);
      this.perfFrames = 0;
      this.perfAccum = 0;
      this._adaptResolution();
      this.cb.onPerf?.(this._buildPerfSnapshot());
    }
  }

  _adaptResolution() {
    if (!this.preset.dynamicDpr || this.state !== 'playing') return;
    const nativeCap = Math.min(window.devicePixelRatio || 1, this.preset.maxDpr);
    if (this.fps < 45 && this.currentDpr > this.preset.minDpr + 0.01) {
      this.lowFpsStreak++;
      this.highFpsStreak = 0;
      if (this.lowFpsStreak >= 2) {
        this.currentDpr = Math.max(this.preset.minDpr, +(this.currentDpr - 0.1).toFixed(2));
        this.pendingDpr = this.currentDpr;
        this.lowFpsStreak = 0;
      }
    } else if (this.fps >= 58 && this.currentDpr < nativeCap - 0.01) {
      this.highFpsStreak++;
      this.lowFpsStreak = 0;
      if (this.highFpsStreak >= 6) {
        this.currentDpr = Math.min(nativeCap, +(this.currentDpr + 0.05).toFixed(2));
        this.pendingDpr = this.currentDpr;
        this.highFpsStreak = 0;
      }
    } else {
      this.lowFpsStreak = 0;
      this.highFpsStreak = 0;
    }
  }

  _step(dt) {
    this.elapsed += dt;
    const p = this.player;

    // Passive HP regen + PUBG Medkit boost
    let regenRate = p.stats.regen;
    let boostSpeedMult = 1;
    if (p.boostTimer > 0) {
      p.boostTimer = Math.max(0, p.boostTimer - dt);
      regenRate += 2.6;
      boostSpeedMult = 1.18;
    }
    if (p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + regenRate * dt);
    }
    // Replenish lifesteal per-second cap & flush batched floating heal popup
    const lsRate = p.stats.lifesteal || 0;
    if (lsRate > 0) {
      const capPerSec = p.maxHp * (0.045 + lsRate * 0.7);
      p.lsBudget = Math.min(capPerSec * 1.1, p.lsBudget + capPerSec * dt);
      if (p.lsFloatCd > 0) p.lsFloatCd -= dt;
      if (p.lsAccum >= 6 && p.lsFloatCd <= 0) {
        const shown = Math.round(p.lsAccum);
        p.lsAccum -= shown;
        p.lsFloatCd = 0.48;
        this.cb.onFloat?.({ text: `🩸 +${shown}`, color: '#fb7185' });
      }
    }
    // Heartbeat audio cue when HP enters critical threshold (<= 30%)
    const hpRatio = p.hp / Math.max(1, p.maxHp);
    if (hpRatio > 0 && hpRatio <= 0.3) {
      this.sound.heartbeat(hpRatio <= 0.15);
    }
    if (p.iFrames > 0) p.iFrames -= dt;
    if (p.stunTimer > 0) {
      p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (Math.random() < 0.35) {
        this._spawnParticle(
          p.x + (Math.random() - 0.5) * 0.7,
          1.85,
          p.z + (Math.random() - 0.5) * 0.7,
          (Math.random() - 0.5) * 1.1,
          1.1,
          (Math.random() - 0.5) * 1.1,
          0.26,
          0.6,
          0xfde047
        );
      }
    }
    if (p.stunImmunity > 0) p.stunImmunity = Math.max(0, p.stunImmunity - dt);
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt);
    if (p.gunRecoil > 0) p.gunRecoil = Math.max(0, p.gunRecoil - dt * 1.9);
    if (p.muzzleTimer > 0) p.muzzleTimer = Math.max(0, p.muzzleTimer - dt);
    if (p.aimHoldTimer > 0) p.aimHoldTimer = Math.max(0, p.aimHoldTimer - dt);
    if (this.levelUpFxTimer > 0) {
      this._updateLevelUpFx(dt);
    }
    if (this.pendingModalTimer > 0) {
      this.pendingModalTimer = Math.max(0, this.pendingModalTimer - dt);
      if (this.pendingModalTimer === 0 && this.pendingChoices.length > 0 && this.state === 'playing') {
        this.keys = Object.create(null);
        this.state = 'levelup';
        this.pendingModalMeta = null;
        this.cb.onStateChange?.('levelup');
        this.cb.onLevelUp?.(this.pendingChoices);
        this.saveSession(false);
        this._emitHud(true);
        return;
      }
    }
    if (this.levelUpCd > 0) {
      this.levelUpCd = Math.max(0, this.levelUpCd - dt);
      if (this.levelUpCd === 0 && this.xp >= this.xpToNext && this.state === 'playing' && this.pendingModalTimer === 0) {
        this._triggerLevelUp();
        return;
      }
    }

    // 1. Player movement (frozen while stunned; Dash cleanses stun!)
    let moveX = p.stunTimer > 0 ? 0 : this.touchX;
    let moveZ = p.stunTimer > 0 ? 0 : this.touchY;
    if (p.stunTimer <= 0) {
      if (this.keys.KeyW || this.keys.ArrowUp) moveZ -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown) moveZ += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) moveX -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) moveX += 1;
    }
    const moveLen = Math.hypot(moveX, moveZ);
    if (moveLen > 1) {
      moveX /= moveLen;
      moveZ /= moveLen;
    }

    if (p.dashTime > 0) {
      p.dashTime -= dt;
      const dashSpeed = p.stats.moveSpeed * boostSpeedMult * 3.05;
      p.vx = p.dashDirX * dashSpeed;
      p.vz = p.dashDirZ * dashSpeed;
      if (Math.random() < 0.65) {
        this._spawnParticle(p.x, 0.35, p.z, (Math.random() - 0.5) * 1.4, 0.8, (Math.random() - 0.5) * 1.4, 0.24, 0.85, 0xbae6fd);
      }
    } else {
      const targetVx = moveX * p.stats.moveSpeed * boostSpeedMult;
      const targetVz = moveZ * p.stats.moveSpeed * boostSpeedMult;
      const accel = 1 - Math.exp(-16 * dt);
      p.vx += (targetVx - p.vx) * accel;
      p.vz += (targetVz - p.vz) * accel;
    }

    p.x += p.vx * dt;
    p.z += p.vz * dt;
    this._resolveWorldBounds(p, true);

    const speedSq = p.vx * p.vx + p.vz * p.vz;
    if (speedSq > 0.25) {
      const speed = Math.sqrt(speedSq);
      p.facingX = p.vx / speed;
      p.facingZ = p.vz / speed;
      p.yaw = Math.atan2(p.facingX, p.facingZ);
      p.walkPhase += dt * (speed * 1.55);
    }

    // 2. Spawning waves & bosses
    this._updateSpawning(dt);

    // 3. Rebuild spatial hash grid for active enemies
    this.spatial.clear();
    for (let i = 0; i < this.enemyCount; i++) {
      const e = this.enemies[i];
      this.spatial.insert(i, e.x, e.z);
    }

    // 4. Weapons
    this._updateWeapons(dt);

    // 5. Bullets
    this._updateBullets(dt);

    // 6. Enemies AI, soft separation, player contact damage & Super Boss attacks
    this._updateEnemies(dt);
    this._updateSuperBossAttacks(dt);

    // 7. Pickups (XP gems, healing hearts, PUBG loot & airdrops)
    this._updatePickups(dt);
    this._updateLootAndAirdrops(dt);

    // 8. VFX (particles, lightning bolts, nova rings)
    this._updateVfx(dt);

    // 9. Smooth camera follow + screen shake
    const targetCamX = p.x + p.vx * 0.22;
    const targetCamZ = p.z + 18.2 + p.vz * 0.16;
    const camLerp = 1 - Math.exp(-8.5 * dt);
    this.camPos.x += (targetCamX - this.camPos.x) * camLerp;
    this.camPos.z += (targetCamZ - this.camPos.z) * camLerp;

    let shakeX = 0;
    let shakeZ = 0;
    if (this.camShake > 0.001) {
      shakeX = (Math.random() - 0.5) * this.camShake;
      shakeZ = (Math.random() - 0.5) * this.camShake;
      this.camShake *= Math.exp(-14 * dt);
    } else {
      this.camShake = 0;
    }

    this.camera.position.set(this.camPos.x + shakeX, 21.8, this.camPos.z + shakeZ);
    this.camera.lookAt(this.camPos.x + shakeX * 0.4, 0.35, this.camPos.z - 18.2 + shakeZ * 0.4);
  }

  _resolveWorldBounds(entity, slideVel = false) {
    const cols = this.world.colliders;
    const maxR = ARENA_RADIUS - entity.radius - 0.35;

    // 2 solver passes + tangential velocity projection so the player glides cleanly around obstacles
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        const dx = entity.x - c.x;
        const dz = entity.z - c.z;
        const minD = entity.radius + c.r;
        const distSq = dx * dx + dz * dz;
        if (distSq < minD * minD) {
          const dist = Math.sqrt(distSq);
          const nx = dist > 0.0001 ? dx / dist : 1;
          const nz = dist > 0.0001 ? dz / dist : 0;
          const overlap = minD - dist;
          entity.x += nx * overlap;
          entity.z += nz * overlap;
          if (slideVel) {
            const vn = entity.vx * nx + entity.vz * nz;
            if (vn < 0) {
              entity.vx -= vn * nx;
              entity.vz -= vn * nz;
            }
          }
        }
      }

      const dSq = entity.x * entity.x + entity.z * entity.z;
      if (dSq > maxR * maxR) {
        const d = Math.sqrt(dSq);
        const nx = -entity.x / d;
        const nz = -entity.z / d;
        entity.x = (entity.x / d) * maxR;
        entity.z = (entity.z / d) * maxR;
        if (slideVel) {
          const vn = entity.vx * nx + entity.vz * nz;
          if (vn < 0) {
            entity.vx -= vn * nx;
            entity.vz -= vn * nz;
          }
        }
      }
    }
  }

  _findOpenPoint(minDist, maxDist, aroundX = 0, aroundZ = 0) {
    const cols = this.world.colliders;
    const limit = ARENA_RADIUS - 3.5;
    for (let attempt = 0; attempt < 24; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const d = minDist + Math.random() * (maxDist - minDist);
      let x = aroundX + Math.cos(a) * d;
      let z = aroundZ + Math.sin(a) * d;
      const rSq = x * x + z * z;
      if (rSq > limit * limit) {
        const r = Math.sqrt(rSq);
        x = (x / r) * limit;
        z = (z / r) * limit;
      }
      let ok = true;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        const dx = x - c.x;
        const dz = z - c.z;
        const pad = c.r + 1.8;
        if (dx * dx + dz * dz < pad * pad) {
          ok = false;
          break;
        }
      }
      if (ok) return { x, z };
    }
    return { x: aroundX, z: aroundZ };
  }

  _spawnSuperBoss() {
    this.superBossCountSpawned++;
    const a = Math.random() * Math.PI * 2;
    const bx = this.player.x + Math.cos(a) * 24;
    const bz = this.player.z + Math.sin(a) * 24;
    const e = this._spawnEnemy(ENEMY_KIND.BOSS, bx, bz, SUPER_BOSS_IDX);
    if (e) {
      e.superPhase = 1;
      e.orbTimer = 2.0;
      e.meteorTimer = 2.8;
      e.armorTimer = 1.2;
      e.spiralAngle = 0;
    }
    this.sound.superBoss();
    this.camShake = Math.max(this.camShake, 1.35);
    this._spawnNova(bx, bz, 10);
    this.cb.onBanner?.('☠️ SIÊU BOSS · HỦY DIỆT THÁI CỔ GIÁNG LÂM!');
    return e;
  }

  _spawnLegendStage() {
    this.legendCountSpawned++;
    const loopMult = Math.pow(1.5, Math.max(0, this.legendCountSpawned - 1));
    const p = this.player;
    const spawned = [];
    for (let i = 0; i < REGULAR_BOSS_COUNT; i++) {
      const a = (i / REGULAR_BOSS_COUNT) * Math.PI * 2 - Math.PI / 2;
      const bx = p.x + Math.cos(a) * 19.5;
      const bz = p.z + Math.sin(a) * 19.5;
      const e = this._spawnEnemy(ENEMY_KIND.BOSS, bx, bz, i);
      if (e) {
        e.isLegend = true;
        e.maxHp = Math.round(e.maxHp * 1.45 * loopMult);
        e.hp = e.maxHp;
        e.damage = Math.round(e.damage * 1.22 * (1 + (this.legendCountSpawned - 1) * 0.25));
        e.speed *= 1.08;
        // Stagger initial skill timers so all 5 don't fire on the exact same frame
        e.skillA = 2.0 + i * 0.85;
        e.skillB = 4.2 + i * 0.95;
        this._spawnBolt(e.x, e.z);
        this._spawnBurst(e.x, 1.8, e.z, 0xfbbf24, 16, 8.5);
        spawned.push(e);
      }
    }
    this.legendTotal = spawned.length;
    this.legendAlive = spawned.length;
    this._spawnNova(p.x, p.z, 12);
    this.sound.superBoss();
    this.sound.lightning();
    this.camShake = Math.max(this.camShake, 1.5);
    this.cb.onBanner?.('👑 MÀN ĐẶC BIỆT · 5 BOSS HUYỀN THOẠI ĐÃ HỒI SINH!');
    this.cb.onFloat?.({ text: '👑 5 BOSS HUYỀN THOẠI!', color: '#fbbf24', big: true });
    return spawned;
  }

  _updateSpawning(dt) {
    const minutes = this.elapsed / 60;

    // 5-second Stage Countdown before the earliest of: Legendary Stage, Super Boss Ω, or Regular Boss!
    const tLegend = this.nextLegendTime;
    const tSuper = this.nextSuperBossTime;
    const tReg = this.nextBossTime;
    const nextIsLegend = tLegend <= tSuper && tLegend <= tReg;
    const nextIsSuper = !nextIsLegend && tSuper <= tReg;
    const targetTime = nextIsLegend ? tLegend : nextIsSuper ? tSuper : tReg;
    const rem = targetTime - this.elapsed;
    if (rem > 0 && rem <= 5.05) {
      const sec = Math.min(5, Math.ceil(rem));
      if (sec !== this._lastCountdownSec) {
        this._lastCountdownSec = sec;
        let label;
        let color;
        if (nextIsLegend) {
          label = '👑 MÀN ĐẶC BIỆT · HỒI SINH 5 BOSS HUYỀN THOẠI';
          color = '#fbbf24';
        } else if (nextIsSuper) {
          const bt = BOSS_TIERS[SUPER_BOSS_IDX];
          label = `☠️ MÀN Ω · SIÊU BOSS ${bt.name.toUpperCase()}`;
          color = bt.css;
        } else {
          const bt = BOSS_TIERS[Math.min(this.bossCountSpawned, REGULAR_BOSS_COUNT - 1)];
          label = `⚔️ MÀN ${this.bossCountSpawned + 1} · ${bt.name.toUpperCase()}`;
          color = bt.css;
        }
        this.sound.countdown(sec, nextIsSuper || nextIsLegend);
        this.cb.onCountdown?.({ sec, label, isSuper: nextIsSuper || nextIsLegend, color });
      }
    } else if (this._lastCountdownSec !== 0) {
      this._lastCountdownSec = 0;
      this.cb.onCountdown?.(null);
    }

    // Special Legendary Resurrection Stage (first at 07:30, then every 6 minutes!)
    if (this.elapsed >= this.nextLegendTime) {
      this.nextLegendTime += 360;
      if (this.nextBossTime <= this.elapsed + 25) this.nextBossTime = this.elapsed + 75;
      this._lastCountdownSec = 0;
      this.cb.onCountdown?.(null);
      this._spawnLegendStage();
    }

    // Super Boss Ω (first at 06:00, then every 3 minutes!)
    if (this.elapsed >= this.nextSuperBossTime) {
      this.nextSuperBossTime += 180;
      // Push regular boss out by 60s if it overlaps the exact Super Boss window
      if (this.nextBossTime <= this.elapsed + 15) this.nextBossTime = this.elapsed + 60;
      this._lastCountdownSec = 0;
      this.cb.onCountdown?.(null);
      this._spawnSuperBoss();
    }

    // Periodic evolving Boss every 60 seconds (tiers I -> V+)
    if (this.elapsed >= this.nextBossTime) {
      this.nextBossTime += 60;
      this.bossCountSpawned++;
      const bt = BOSS_TIERS[Math.min(this.bossCountSpawned - 1, REGULAR_BOSS_COUNT - 1)];
      const a = Math.random() * Math.PI * 2;
      const bx = this.player.x + Math.cos(a) * 23;
      const bz = this.player.z + Math.sin(a) * 23;
      this._spawnEnemy(ENEMY_KIND.BOSS, bx, bz);
      this.sound.boss();
      this.camShake = Math.max(this.camShake, 0.85);
      this._lastCountdownSec = 0;
      this.cb.onCountdown?.(null);
      this.cb.onBanner?.(`⚠️ MÀN ${this.bossCountSpawned} · ${bt.name} xuất hiện! (Quái mạnh hơn!)`);
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;

    const interval = Math.max(0.18, 1.02 - minutes * 0.2);
    this.spawnTimer = interval;

    const cap = Math.min(this.preset.maxEnemies, LIMITS.totalEnemies - 4);
    if (this.enemyCount >= cap) return;

    const batch = Math.min(cap - this.enemyCount, 1 + Math.floor(minutes * 1.45 + Math.random() * 1.4));
    for (let i = 0; i < batch; i++) {
      const roll = Math.random();
      let kind = ENEMY_KIND.SLIME;
      if (this.elapsed > 50 && roll < Math.min(0.2, 0.06 + (minutes - 0.8) * 0.04)) {
        kind = ENEMY_KIND.GOLEM;
      } else if (this.elapsed > 20 && roll < Math.min(0.46, 0.2 + minutes * 0.08)) {
        kind = ENEMY_KIND.BAT;
      }

      const a = Math.random() * Math.PI * 2;
      const dist = 20.5 + Math.random() * 6.5;
      const x = this.player.x + Math.cos(a) * dist;
      const z = this.player.z + Math.sin(a) * dist;
      this._spawnEnemy(kind, x, z);
    }
  }

  _spawnEnemy(kind, rawX, rawZ, forceBossTier = -1) {
    if (this.enemyCount >= LIMITS.totalEnemies) return null;
    if (this._kindAlive[kind] >= KIND_LIMITS[kind]) return null;

    const base = ENEMY_STATS[kind];
    const minutes = this.elapsed / 60;
    const isBoss = kind === ENEMY_KIND.BOSS;
    const bossIdx = isBoss
      ? forceBossTier >= 0
        ? Math.min(forceBossTier, BOSS_TIERS.length - 1)
        : Math.min(Math.max(0, this.bossCountSpawned - 1), REGULAR_BOSS_COUNT - 1)
      : 0;
    const bt = isBoss ? BOSS_TIERS[bossIdx] : null;
    const isSuper = Boolean(bt && bt.isSuper);
    const extraBossWaves = isBoss
      ? isSuper
        ? Math.max(0, this.superBossCountSpawned - 1)
        : Math.max(0, this.bossCountSpawned - REGULAR_BOSS_COUNT)
      : 0;
    const bossWave = this.bossCountSpawned;
    const lvBonus = Math.max(0, this.level - 1);
    const powerScale = 1 + Math.max(0, this.level - 6) * 0.08 + (this.player?.gun?.plus || 0) * 0.14;
    const hpScale = isBoss
      ? bt.hpMult * Math.pow(1.75, extraBossWaves) * powerScale
      : (1 + minutes * 0.4 + minutes * minutes * 0.07) * (1 + bossWave * 0.22) + lvBonus * 0.06;

    let x = rawX;
    let z = rawZ;
    const effRadius = isBoss ? base.radius * bt.scale : base.radius;
    const maxR = ARENA_RADIUS - effRadius - 1.5;
    const dSq = x * x + z * z;
    if (dSq > maxR * maxR) {
      const d = Math.sqrt(dSq);
      x = (x / d) * maxR;
      z = (z / d) * maxR;
    }

    const e = this.enemies[this.enemyCount++];
    this._kindAlive[kind]++;
    e.uid = this.nextUid++;
    e.kind = kind;
    e.x = x;
    e.z = z;
    e.vx = 0;
    e.vz = 0;
    e.maxHp = Math.round(base.hp * hpScale);
    e.hp = e.maxHp;
    e.radius = effRadius;
    e.speed = isBoss
      ? base.speed * bt.speedMult
      : base.speed * (1 + Math.min(0.36, minutes * 0.035 + bossWave * 0.03));
    e.damage = isBoss
      ? Math.round(base.damage * bt.dmgMult * (1 + extraBossWaves * 0.35))
      : Math.round(base.damage * (1 + minutes * 0.16 + bossWave * 0.14 + lvBonus * 0.025));
    e.xp = isBoss
      ? Math.round(base.xp * (1 + bossIdx * 0.45))
      : Math.round(base.xp * (1 + bossWave * 0.15));
    e.mass = isBoss ? base.mass * (1 + bossIdx * 0.25) : base.mass;
    e.shadowScale = isBoss ? base.shadowScale * bt.scale : base.shadowScale;
    e.bossTier = bossIdx;
    e.bossScale = isBoss ? bt.scale : 1;
    e.isLegend = false;
    e.superPhase = 1;
    e.orbTimer = 2.2;
    e.meteorTimer = 3.0;
    e.armorTimer = 0;
    e.spiralAngle = 0;
    e.skillA = 2.4 + Math.random() * 0.8;
    e.skillB = 4.6 + Math.random() * 0.9;
    e.skillFlip = 0;
    e.tpTimer = 0;
    e.chargeWindup = 0;
    e.chargeTimer = 0;
    e.chargeOrbs = 0;
    e.hitFlash = 0;
    e.kbTimer = 0;
    e.phase = Math.random() * Math.PI * 2;
    e.orbCd = 0;
    e.yaw = Math.atan2(this.player.x - x, this.player.z - z);
    return e;
  }

  _findNearestEnemy(x, z, maxRange) {
    let bestIdx = -1;
    let bestDistSq = maxRange * maxRange;
    const count = this.spatial.query(x, z, maxRange, this._queryBuf);
    for (let i = 0; i < count; i++) {
      const idx = this._queryBuf[i];
      const e = this.enemies[idx];
      const dx = e.x - x;
      const dz = e.z - z;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestIdx = idx;
      }
    }
    return bestIdx;
  }

  _updateWeapons(dt) {
    const p = this.player;
    const dmgMult = p.stats.damageMult;
    const cdMult = p.stats.cooldownMult;

    // 1. Primary PUBG Gun (M416 / Vector / S12K / AWM) + attachments + Xạ Thủ level
    const bowLv = p.weapons.bow;
    if (bowLv > 0) {
      p.timers.bow -= dt;
      if (p.timers.bow <= 0) {
        const gun = GUNS[p.gun.id] || GUNS.m416;
        const rar = RARITIES[p.gun.tier] || RARITIES[0];
        const lvIdx = Math.min(bowLv - 1, 5);

        const lvDmg = [1.0, 1.18, 1.22, 1.28, 1.62, 1.75][lvIdx];
        const lvRate = [1.0, 1.0, 1.18, 1.18, 1.35, 1.4][lvIdx];
        const lvExtra = [0, 1, 1, 2, 2, 3][lvIdx];
        const lvPierce = [0, 0, 0, 1, 1, 2][lvIdx];
        const lvSpeed = [1.0, 1.0, 1.1, 1.12, 1.18, 1.22][lvIdx];

        const muzT = p.gear.muzzle;
        const magT = p.gear.mag;
        const scpT = p.gear.scope;
        const apT = p.gear.ap;

        const muzDmg = muzT >= 0 ? 1 + ATTACHMENTS.muzzle.dmgBonus[muzT] : 1;
        const magRate = magT >= 0 ? 1 + ATTACHMENTS.mag.rateBonus[magT] : 1;
        const magExtra = magT >= 0 ? ATTACHMENTS.mag.extraPellets[magT] : 0;
        const levelCritBonus = Math.min(0.25, Math.floor((this.level - 1) / 2) * 0.01);
        const critChance = gun.critBonus + levelCritBonus + (scpT >= 0 ? ATTACHMENTS.scope.critChance[scpT] : 0);
        const critMult = scpT >= 0 ? ATTACHMENTS.scope.critMult[scpT] : 1.65;
        const range = gun.range + (scpT >= 0 ? ATTACHMENTS.scope.rangeBonus[scpT] : 0);
        const apPierce = apT >= 0 ? ATTACHMENTS.ap.pierceBonus[apT] : 0;
        const apSpeed = apT >= 0 ? 1 + ATTACHMENTS.ap.speedBonus[apT] : 1;

        const plusMultDmg = 1 + (p.gun.plus || 0) * 0.12;
        const plusMultRate = 1 + (p.gun.plus || 0) * 0.05;
        const totalRate = rar.rateMult * lvRate * magRate * plusMultRate;
        p.timers.bow = Math.max(0.065, (gun.cooldown * cdMult) / totalRate);

        let aimAngle = p.yaw;
        const nearest = this._findNearestEnemy(p.x, p.z, range);
        if (nearest !== -1) {
          const t = this.enemies[nearest];
          aimAngle = Math.atan2(t.x - p.x, t.z - p.z);
        }

        const n = Math.min(10, gun.pellets + lvExtra + magExtra);
        const spread = n === 1 ? 0 : gun.spread;
        const baseDmg = gun.damage * rar.dmgMult * lvDmg * muzDmg * plusMultDmg * dmgMult;
        const speed = gun.speed * lvSpeed * apSpeed;
        const pierce = gun.pierce + lvPierce + apPierce;
        const life = Math.max(0.5, range / speed);

        for (let i = 0; i < n; i++) {
          const offset = (i - (n - 1) * 0.5) * spread + (Math.random() - 0.5) * 0.02;
          const isCrit = Math.random() < critChance;
          this._spawnBullet(
            p.x,
            p.z,
            aimAngle + offset,
            speed,
            isCrit ? baseDmg * critMult : baseDmg,
            pierce,
            gun.knockback,
            isCrit,
            isCrit ? 0xfef08a : gun.bulletColor,
            gun.bulletScale,
            life
          );
        }
        p.aimYaw = aimAngle;
        p.aimHoldTimer = 0.32;
        p.gunRecoil = gun.id === 'awm' ? 0.28 : gun.id === 's12k' ? 0.24 : gun.id === 'vector' ? 0.09 : 0.14;
        p.muzzleTimer = 0.045;
        this.sound.shoot();
      }
    }

    // 2. Orbiting Crystals (scales 2 -> 3 -> 4 -> 5 -> 6 -> 8 shards, hits bosses reliably, spawns sparks)
    const orbLv = p.weapons.orbit;
    if (orbLv > 0) {
      const counts = [2, 3, 4, 5, 6, 8];
      const radii = [2.65, 2.85, 3.25, 3.55, 3.85, 4.25];
      const rotSpeeds = [3.0, 3.5, 3.8, 4.1, 4.5, 5.0];
      const dmgs = [16, 19, 25, 28, 36, 42];
      const knockbacks = [12.5, 13.8, 15.0, 17.5, 18.8, 21.0];
      const idx = Math.min(orbLv - 1, 5);

      this.orbitAngle += (rotSpeeds[idx] / Math.sqrt(cdMult)) * dt;
      const n = counts[idx];
      const r = radii[idx];
      const orbDmg = dmgs[idx] * dmgMult;
      const kb = knockbacks[idx];
      const orbHitR = 0.62 + idx * 0.06;

      for (let i = 0; i < n; i++) {
        const a = this.orbitAngle + (i * Math.PI * 2) / n;
        const ox = p.x + Math.cos(a) * r;
        const oz = p.z + Math.sin(a) * r;
        // Wide query radius (3.4) ensures large Golems and evolved Bosses never slip past orbit detection
        const hits = this.spatial.query(ox, oz, 3.4, this._queryBuf);
        let killedAny = false;
        for (let h = 0; h < hits; h++) {
          const eIdx = this._queryBuf[h];
          if (eIdx >= this.enemyCount) continue;
          const e = this.enemies[eIdx];
          if (e.orbCd > 0) continue;
          const dx = e.x - ox;
          const dz = e.z - oz;
          const minD = e.radius + orbHitR;
          if (dx * dx + dz * dz <= minD * minD) {
            e.orbCd = 0.28;
            const px = e.x - p.x;
            const pz = e.z - p.z;
            const pd = Math.hypot(px, pz) || 1;
            this._spawnBurst(ox, 0.9, oz, 0x38bdf8, 3, 4.2);
            const killed = this._damageEnemy(eIdx, orbDmg, (px / pd) * kb, (pz / pd) * kb);
            if (killed) {
              killedAny = true;
              break;
            }
          }
        }
        if (killedAny) {
          this.spatial.clear();
          for (let k = 0; k < this.enemyCount; k++) {
            this.spatial.insert(k, this.enemies[k].x, this.enemies[k].z);
          }
        }
      }
    }

    // 3. Meadow Lightning
    const boltLv = p.weapons.lightning;
    if (boltLv > 0) {
      p.timers.lightning -= dt;
      if (p.timers.lightning <= 0 && this.enemyCount > 0) {
        const cds = [2.6, 2.5, 2.0, 1.95, 1.6, 1.5];
        const strikes = [1, 2, 2, 3, 3, 5];
        const dmgs = [38, 46, 48, 60, 64, 72];
        const aoes = [2.8, 2.9, 3.45, 3.55, 4.1, 4.4];
        const idx = Math.min(boltLv - 1, 5);

        const nearby = this.spatial.query(p.x, p.z, 19.5, this._queryBuf);
        if (nearby > 0) {
          p.timers.lightning = cds[idx] * cdMult;
          const strikeCount = Math.min(strikes[idx], nearby);
          // Collect target coordinates before dealing damage (because kills swap-remove enemies)
          const targetsX = [];
          const targetsZ = [];
          let picked = 0;
          for (let s = 0; s < strikeCount; s++) {
            const pick = this._queryBuf[Math.floor(Math.random() * nearby)];
            let dup = false;
            for (let k = 0; k < picked; k++) {
              if (this._pickedIds[k] === pick) {
                dup = true;
                break;
              }
            }
            if (dup && nearby > strikeCount) {
              continue;
            }
            this._pickedIds[picked++] = pick;
            targetsX.push(this.enemies[pick].x);
            targetsZ.push(this.enemies[pick].z);
          }

          const aoe = aoes[idx];
          const aoeSq = aoe * aoe;
          const dmg = dmgs[idx] * dmgMult;
          for (let s = 0; s < targetsX.length; s++) {
            const tx = targetsX[s];
            const tz = targetsZ[s];
            this._spawnBolt(tx, tz);
            this._spawnBurst(tx, 0.6, tz, 0x67e8f9, 8, 6.2);
            // Reverse-scan candidates safely? Simpler: snapshot UIDs or loop backwards on all enemies
            for (let i = this.enemyCount - 1; i >= 0; i--) {
              const e = this.enemies[i];
              const dx = e.x - tx;
              const dz = e.z - tz;
              if (dx * dx + dz * dz <= aoeSq + e.radius * e.radius) {
                const dist = Math.hypot(dx, dz) || 1;
                this._damageEnemy(i, dmg, (dx / dist) * 10.5, (dz / dist) * 10.5);
              }
            }
          }
          this.sound.lightning();
          this.camShake = Math.max(this.camShake, 0.35);
          // Rebuild hash so subsequent bullet checks stay exact after kills
          this.spatial.clear();
          for (let i = 0; i < this.enemyCount; i++) {
            this.spatial.insert(i, this.enemies[i].x, this.enemies[i].z);
          }
        } else {
          p.timers.lightning = 0.25;
        }
      }
    }

    // 4. Shockwave Nova
    const novaLv = p.weapons.nova;
    if (novaLv > 0) {
      p.timers.nova -= dt;
      if (p.timers.nova <= 0) {
        const cds = [4.2, 4.0, 3.1, 3.0, 2.4];
        const radii = [5.4, 6.75, 6.9, 7.6, 9.2];
        const dmgs = [28, 34, 36, 49, 58];
        const kbs = [22, 24.5, 27, 31, 36];
        const idx = Math.min(novaLv - 1, 4);

        p.timers.nova = cds[idx] * cdMult;
        const r = radii[idx];
        const dmg = dmgs[idx] * dmgMult;
        const kb = kbs[idx];
        this._spawnNova(p.x, p.z, r);
        this.sound.nova();
        this.camShake = Math.max(this.camShake, 0.28);

        for (let i = this.enemyCount - 1; i >= 0; i--) {
          const e = this.enemies[i];
          const dx = e.x - p.x;
          const dz = e.z - p.z;
          const limit = r + e.radius;
          const dSq = dx * dx + dz * dz;
          if (dSq <= limit * limit) {
            const d = Math.sqrt(dSq) || 1;
            this._damageEnemy(i, dmg, (dx / d) * kb, (dz / d) * kb);
          }
        }
        this.spatial.clear();
        for (let i = 0; i < this.enemyCount; i++) {
          this.spatial.insert(i, this.enemies[i].x, this.enemies[i].z);
        }
      }
    }
  }

  _spawnBullet(x, z, angle, speed, damage, pierce, knockback, isCrit, colorHex, scale, life) {
    if (this.bulletCount >= LIMITS.bullets) return;
    const b = this.bullets[this.bulletCount++];
    const sx = Math.sin(angle);
    const sz = Math.cos(angle);
    b.x = x + sx * 0.65;
    b.z = z + sz * 0.65;
    b.vx = sx * speed;
    b.vz = sz * speed;
    b.life = life;
    b.damage = damage;
    b.pierce = pierce;
    b.knockback = knockback;
    b.isCrit = isCrit;
    b.colorHex = colorHex;
    const mult = isCrit ? 1.25 : 1;
    b.sx = scale[0] * mult;
    b.sy = scale[1] * mult;
    b.sz = scale[2] * mult;
    b.hit0 = 0;
    b.hit1 = 0;
    b.hit2 = 0;
    b.hit3 = 0;
    b.yaw = angle;
  }

  _updateBullets(dt) {
    const cols = this.world.colliders;
    for (let i = this.bulletCount - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.life -= dt;

      let remove = b.life <= 0 || b.x * b.x + b.z * b.z > (ARENA_RADIUS + 2) * (ARENA_RADIUS + 2);

      // Stop against solid ruins/rocks/trees
      if (!remove) {
        for (let cIdx = 0; cIdx < cols.length; cIdx++) {
          const c = cols[cIdx];
          const dx = b.x - c.x;
          const dz = b.z - c.z;
          const r = c.r + 0.16;
          if (dx * dx + dz * dz < r * r) {
            this._spawnBurst(b.x, 0.85, b.z, 0xfef08a, 3, 3.2);
            remove = true;
            break;
          }
        }
      }

      // Check enemy hit via spatial hash
      if (!remove) {
        const hits = this.spatial.query(b.x, b.z, 2.0, this._queryBuf);
        for (let h = 0; h < hits; h++) {
          const eIdx = this._queryBuf[h];
          if (eIdx >= this.enemyCount) continue;
          const e = this.enemies[eIdx];
          if (e.uid === b.hit0 || e.uid === b.hit1 || e.uid === b.hit2 || e.uid === b.hit3) continue;
          const dx = e.x - b.x;
          const dz = e.z - b.z;
          const minD = e.radius + 0.34;
          if (dx * dx + dz * dz <= minD * minD) {
            const spd = Math.hypot(b.vx, b.vz) || 1;
            const hitUid = e.uid;
            if (b.isCrit) {
              this._spawnBurst(e.x, 1.0, e.z, 0xfde047, 5, 6.0);
              this.sound.crit();
            }
            const killed = this._damageEnemy(
              eIdx,
              b.damage,
              (b.vx / spd) * b.knockback,
              (b.vz / spd) * b.knockback
            );
            if (killed) {
              // Keep spatial hash accurate after swap-remove
              this.spatial.clear();
              for (let k = 0; k < this.enemyCount; k++) {
                this.spatial.insert(k, this.enemies[k].x, this.enemies[k].z);
              }
            }
            if (b.pierce > 0) {
              b.pierce--;
              if (b.hit0 === 0) b.hit0 = hitUid;
              else if (b.hit1 === 0) b.hit1 = hitUid;
              else if (b.hit2 === 0) b.hit2 = hitUid;
              else b.hit3 = hitUid;
              b.damage *= 0.88;
            } else {
              remove = true;
              break;
            }
          }
        }
      }

      if (remove) {
        this._removeBullet(i);
      }
    }
  }

  _removeBullet(idx) {
    const last = --this.bulletCount;
    if (idx !== last) {
      const tmp = this.bullets[idx];
      this.bullets[idx] = this.bullets[last];
      this.bullets[last] = tmp;
    }
  }

  _damageEnemy(idx, amount, kbX, kbZ) {
    const e = this.enemies[idx];
    const finalDmg = e.armorTimer > 0 ? amount * 0.3 : amount;
    const dealt = Math.min(Math.max(0, e.hp), finalDmg);
    e.hp -= finalDmg;
    // Lifesteal heals based on actual damage dealt (soft-capped per second for boss fairness)
    const p = this.player;
    const ls = p.stats.lifesteal || 0;
    if (ls > 0 && dealt > 0 && p.hp > 0 && p.hp < p.maxHp && p.lsBudget > 0) {
      const heal = Math.min(dealt * ls, p.lsBudget, p.maxHp - p.hp);
      p.hp += heal;
      p.lsBudget -= heal;
      p.lsAccum += heal;
      if (Math.random() < 0.25) {
        this._spawnParticle(p.x + (Math.random() - 0.5) * 0.6, 1.0, p.z + (Math.random() - 0.5) * 0.6, 0, 1.4, 0, 0.2, 0.55, 0xf43f5e);
      }
    }
    e.hitFlash = 0.095;
    const invMass = 1 / e.mass;
    const kbLen = Math.hypot(kbX, kbZ);
    if (kbLen > 0.5) {
      e.vx = kbX * invMass + e.vx * 0.3;
      e.vz = kbZ * invMass + e.vz * 0.3;
      // Short pushback stun so knockback actually shoves enemies instead of canceling against walk speed
      const stun = e.kind === ENEMY_KIND.BOSS ? 0.06 : Math.min(0.28, 0.09 + kbLen * invMass * 0.012);
      e.kbTimer = Math.max(e.kbTimer, stun);
    }

    if (e.hp > 0) {
      this.sound.hit();
      return false;
    }

    // Killed!
    this.kills++;
    const baseColor = ENEMY_STATS[e.kind].color;
    const isBoss = e.kind === ENEMY_KIND.BOSS;
    this._spawnBurst(e.x, isBoss ? 1.5 : 0.65, e.z, baseColor, isBoss ? 22 : 6, isBoss ? 9.5 : 5.2);
    this._spawnGem(e.x, e.z, e.xp);

    if (isBoss) {
      const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
      if (bt.isSuper) {
        this.superBossKills++;
        // Clear lingering enemy hazards for a clean victory moment
        this.enemyOrbCount = 0;
        this.meteorCount = 0;
        this._spawnLoot('medkit', 'medkit', 0, e.x - 1.8, e.z);
        this._spawnLoot('medkit', 'medkit', 0, e.x + 1.8, e.z);
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          this._spawnGem(e.x + Math.cos(a) * 2.4, e.z + Math.sin(a) * 2.4, 140);
        }
        // 2 guaranteed Mythic (tier 4) attachments + 1 guaranteed Mythic gun!
        const attA = ATTACHMENT_IDS[Math.floor(Math.random() * ATTACHMENT_IDS.length)];
        const attB = ATTACHMENT_IDS[Math.floor(Math.random() * ATTACHMENT_IDS.length)];
        this._spawnLoot('att', attA, 4, e.x - 2.6, e.z + 1.8);
        this._spawnLoot('att', attB, 4, e.x + 2.6, e.z + 1.8);
        const gunId = rollWeightedKey(bt.gunWeights);
        this._spawnLoot('gun', gunId, 4, e.x, e.z - 2.6);
        this.sound.levelUp();
        this.camShake = 1.4;
        this.cb.onBanner?.(`🏆 HUYỀN THOẠI! ĐÃ HẠ SIÊU BOSS! Rớt ${GUNS[gunId].name} (Thần Thoại)!`);
        this.cb.onFloat?.({ text: '🏆 HẠ SIÊU BOSS Ω!', color: '#fde047', big: true });
      } else if (e.isLegend) {
        this.legendAlive = Math.max(0, this.legendAlive - 1);
        this._spawnHeart(e.x + 0.9, e.z, 65);
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2;
          this._spawnGem(e.x + Math.cos(a) * 1.6, e.z + Math.sin(a) * 1.6, 65);
        }
        const att = ATTACHMENT_IDS[Math.floor(Math.random() * ATTACHMENT_IDS.length)];
        this._spawnLoot('att', att, Math.min(4, Math.max(2, rollWeightedIndex(bt.rarityWeights))), e.x, e.z + 1.1);
        this.camShake = Math.max(this.camShake, 1.0);
        if (this.legendAlive <= 0) {
          // Conquered all 5 resurrected legendary bosses!
          this.enemyOrbCount = 0;
          this.meteorCount = 0;
          const p = this.player;
          for (let m = 0; m < 3; m++) {
            const a = (m / 3) * Math.PI * 2;
            this._spawnLoot('medkit', 'medkit', 0, p.x + Math.cos(a) * 3.0, p.z + Math.sin(a) * 3.0);
          }
          for (let g = 0; g < 2; g++) {
            const gId = rollWeightedKey(BOSS_TIERS[SUPER_BOSS_IDX].gunWeights);
            this._spawnLoot('gun', gId, 4, e.x + (g === 0 ? -2.4 : 2.4), e.z - 2.2);
          }
          for (let k = 0; k < 3; k++) {
            const aId = ATTACHMENT_IDS[Math.floor(Math.random() * ATTACHMENT_IDS.length)];
            this._spawnLoot('att', aId, 4, e.x + (k - 1) * 2.2, e.z + 2.2);
          }
          for (let k = 0; k < 10; k++) {
            const a = (k / 10) * Math.PI * 2;
            this._spawnGem(e.x + Math.cos(a) * 3.0, e.z + Math.sin(a) * 3.0, 250);
          }
          this.sound.levelUp();
          this.sound.crateOpen();
          this.camShake = 1.6;
          this.cb.onBanner?.('🏆 CHINH PHỤC MÀN HUYỀN THOẠI! Rớt 2 súng & 3 phụ kiện THẦN THOẠI!');
          this.cb.onFloat?.({ text: '🏆 HẠ 5 BOSS HUYỀN THOẠI!', color: '#fbbf24', big: true });
        } else {
          this.cb.onBanner?.(`⚔️ Đã hạ ${bt.name} (Huyền Thoại)! Còn ${this.legendAlive}/${this.legendTotal} Boss!`);
          this.cb.onFloat?.({ text: `Còn ${this.legendAlive}/5 Boss!`, color: '#fbbf24', big: true });
        }
      } else {
        this._spawnHeart(e.x + 0.9, e.z, 45);
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI * 2;
          this._spawnGem(e.x + Math.cos(a) * 1.4, e.z + Math.sin(a) * 1.4, 30 + e.bossTier * 14);
        }
        // Drop 1 quality attachment rolled via the Boss tier's rarity table (keeps arena clean)
        const attA = ATTACHMENT_IDS[Math.floor(Math.random() * ATTACHMENT_IDS.length)];
        this._spawnLoot('att', attA, rollWeightedIndex(bt.rarityWeights), e.x - 1.5, e.z + 1.0);

        // Probabilistic gun drop based on Boss tier (NOT guaranteed 100%!)
        if (Math.random() < bt.gunDropChance) {
          const gunId = rollWeightedKey(bt.gunWeights);
          const gunTier = rollWeightedIndex(bt.rarityWeights);
          this._spawnLoot('gun', gunId, gunTier, e.x, e.z - 1.9);
          const gDef = GUNS[gunId];
          const rar = RARITIES[gunTier];
          this.cb.onBanner?.(`🏆 QUA MÀN ${e.bossTier + 1}! Rớt ${gDef.icon} ${gDef.name} (${rar.name})!`);
        } else {
          this.cb.onBanner?.(`🏆 QUA MÀN ${e.bossTier + 1}! Rớt phụ kiện (không rớt súng lần này)`);
        }
        this.camShake = Math.max(this.camShake, 0.95);
      }
    } else if (e.kind === ENEMY_KIND.GOLEM && this.lootCount < 18 && Math.random() < 0.07) {
      const golemWeights = this.elapsed >= 120 ? [35, 38, 19, 7, 1] : [52, 34, 12, 2, 0];
      const tier = rollWeightedIndex(golemWeights);
      if (Math.random() < 0.25) {
        const gunId = rollWeightedKey(BOSS_TIERS[Math.min(Math.floor(this.elapsed / 90), 2)].gunWeights);
        this._spawnLoot('gun', gunId, tier, e.x, e.z);
      } else {
        const attId = ATTACHMENT_IDS[Math.floor(Math.random() * ATTACHMENT_IDS.length)];
        // Only drop attachment on the ground if it's actually an upgrade (otherwise skip clutter!)
        if (tier > this.player.gear[attId]) {
          this._spawnLoot('att', attId, tier, e.x, e.z);
        }
      }
    } else if (Math.random() < 0.014 && this.heartCount < LIMITS.hearts) {
      this._spawnHeart(e.x, e.z, 22);
    }

    this.sound.kill();
    this._kindAlive[e.kind]--;
    const last = --this.enemyCount;
    if (idx !== last) {
      const tmp = this.enemies[idx];
      this.enemies[idx] = this.enemies[last];
      this.enemies[last] = tmp;
    }
    return true;
  }

  _updateEnemies(dt) {
    const p = this.player;
    const damp = Math.exp(-5.0 * dt);
    let closeEnemies = 0;

    for (let i = 0; i < this.enemyCount; i++) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.kbTimer > 0) e.kbTimer = Math.max(0, e.kbTimer - dt);
      if (e.orbCd > 0) e.orbCd -= dt;
      e.phase += dt * (e.kind === ENEMY_KIND.BAT ? 13.5 : e.kind === ENEMY_KIND.SLIME ? 7.2 : 4.4);

      const toPx = p.x - e.x;
      const toPz = p.z - e.z;
      const distP = Math.hypot(toPx, toPz) || 1;
      const dirX = toPx / distP;
      const dirZ = toPz / distP;

      // Soft separation against close neighbors using spatial hash
      let sepX = 0;
      let sepZ = 0;
      const neighbors = this.spatial.query(e.x, e.z, e.radius * 2.1, this._queryBuf);
      for (let n = 0; n < neighbors; n++) {
        const j = this._queryBuf[n];
        if (j === i) continue;
        const o = this.enemies[j];
        const dx = e.x - o.x;
        const dz = e.z - o.z;
        const minD = e.radius + o.radius;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = (minD - d) / minD;
          sepX += (dx / d) * push * 3.8;
          sepZ += (dz / d) * push * 3.8;
        }
      }

      e.vx *= damp;
      e.vz *= damp;
      if (e.kind === ENEMY_KIND.BOSS && (e.tpTimer > 0 || e.chargeWindup > 0)) {
        // Telegraphed windup: stand firm and lock eyes on the player
        e.yaw = Math.atan2(dirX, dirZ);
      } else if (e.kind === ENEMY_KIND.BOSS && e.chargeTimer > 0) {
        // High-speed lunge along locked direction
        const lungeSpd = e.speed * 3.85;
        e.x += e.chargeDx * lungeSpd * dt;
        e.z += e.chargeDz * lungeSpd * dt;
        e.yaw = Math.atan2(e.chargeDx, e.chargeDz);
        if (Math.random() < 0.75) {
          const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
          this._spawnParticle(e.x, 0.45, e.z, (Math.random() - 0.5) * 1.8, 1.2, (Math.random() - 0.5) * 1.8, 0.3, 1.15, bt.color);
        }
      } else {
        const walkFactor = e.kbTimer > 0 ? 0.1 : 1.0;
        e.x += (dirX * e.speed * walkFactor + sepX + e.vx) * dt;
        e.z += (dirZ * e.speed * walkFactor + sepZ + e.vz) * dt;
        e.yaw = Math.atan2(dirX, dirZ);
      }

      // Push enemies out of arena border & static props (bats fly over rocks/trees smoothly)
      if (e.kind !== ENEMY_KIND.BAT) {
        this._resolveWorldBounds(e);
      } else {
        const maxR = ARENA_RADIUS - e.radius;
        const dSq = e.x * e.x + e.z * e.z;
        if (dSq > maxR * maxR) {
          const d = Math.sqrt(dSq);
          e.x = (e.x / d) * maxR;
          e.z = (e.z / d) * maxR;
        }
      }

      // Count enemies crowding the player to trigger the contextual Dash escape hint
      if (distP < 5.2) closeEnemies++;

      // Player contact damage (reduced by PUBG Vest; charging Boss hits harder & stuns!)
      const hitDist = e.radius + p.radius - 0.08;
      if (distP < hitDist && p.iFrames <= 0) {
        const isChargingBoss = e.kind === ENEMY_KIND.BOSS && e.chargeTimer > 0;
        const dmg = isChargingBoss ? Math.round(e.damage * 1.45) : e.damage;
        const kb = isChargingBoss ? 14 : 8.5;
        this._hurtPlayer(dmg, -dirX * kb, -dirZ * kb, isChargingBoss);
        if (isChargingBoss && this.state === 'playing') this._stunPlayer(0.5);
        if (this.state !== 'playing') return;
      }
    }

    if (closeEnemies >= 5 && p.dashCd <= 0 && p.dashTime <= 0) {
      this.surroundedTimer = 1.0;
    } else if (this.surroundedTimer > 0) {
      const fade = p.dashTime > 0 || closeEnemies <= 2 ? 3.5 : 1.0;
      this.surroundedTimer = Math.max(0, this.surroundedTimer - dt * fade);
    }
  }

  _hurtPlayer(rawDamage, kbX = 0, kbZ = 0, showFloat = false) {
    const p = this.player;
    if (p.iFrames > 0 || this.state !== 'playing') return;
    const vestT = p.gear.vest;
    const dmgScale = vestT >= 0 ? 1 - ATTACHMENTS.vest.reduction[vestT] : 1;
    const finalDmg = Math.max(1, Math.round(rawDamage * dmgScale));
    p.hp -= finalDmg;
    p.iFrames = 0.55;
    p.vx += kbX;
    p.vz += kbZ;
    this.camShake = Math.max(this.camShake, 0.7);
    this.sound.hurt();
    this.cb.onDamage?.();
    if (showFloat || finalDmg >= 28) {
      this.cb.onFloat?.({ text: `-${finalDmg}`, color: '#fb7185', big: finalDmg >= 45 });
    }
    if (p.hp <= 0) {
      p.hp = 0;
      this._triggerGameOver();
    }
  }

  _stunPlayer(duration) {
    const p = this.player;
    if (duration <= 0 || p.stunImmunity > 0 || p.dashTime > 0 || this.state !== 'playing') return;
    p.stunTimer = Math.max(p.stunTimer, duration);
    p.stunImmunity = duration + 2.2; // Anti-chain-stun protection
    p.vx *= 0.25;
    p.vz *= 0.25;
    this.sound.stun();
    this.camShake = Math.max(this.camShake, 0.55);
    this._spawnBurst(p.x, 1.5, p.z, 0xfde047, 10, 4.6);
    this.cb.onFloat?.({ text: '💫 CHOÁNG!', color: '#fde047', big: true });
  }

  _spawnEnemyOrb(x, z, vx, vz, damage, color = 0xff2a6d, life = 4.2, stun = 0) {
    if (this.enemyOrbCount >= LIMITS.enemyOrbs) return;
    const o = this.enemyOrbs[this.enemyOrbCount++];
    o.x = x;
    o.z = z;
    o.vx = vx;
    o.vz = vz;
    o.life = life;
    o.damage = damage;
    o.color = color;
    o.stun = stun;
  }

  _spawnTelegraph(rawX, rawZ, radius, maxTimer, damage, color, opts = {}) {
    if (this.meteorCount >= LIMITS.meteors) return;
    let x = rawX;
    let z = rawZ;
    const maxR = ARENA_RADIUS - Math.min(radius, 3.0);
    const dSq = x * x + z * z;
    if (dSq > maxR * maxR) {
      const d = Math.sqrt(dSq);
      x = (x / d) * maxR;
      z = (z / d) * maxR;
    }
    const mt = this.meteors[this.meteorCount++];
    mt.x = x;
    mt.z = z;
    mt.radius = radius;
    mt.maxTimer = maxTimer;
    mt.timer = maxTimer;
    mt.damage = damage;
    mt.color = color;
    mt.stun = opts.stun || 0;
    mt.kb = opts.kb || 0;
    mt.bolt = Boolean(opts.bolt);
    mt.slam = Boolean(opts.slam);
    mt.orbs = opts.orbs || 0;
    mt.orbDmg = opts.orbDmg || Math.round(damage * 0.55);
    mt.hint = Boolean(opts.hint);
  }

  _startBossTeleport(e, bt, dist, windup, radius, dmg, stun, opts = {}) {
    const p = this.player;
    const baseAngle = opts.behind ? Math.atan2(-p.facingZ, -p.facingX) : Math.random() * Math.PI * 2;
    const a = baseAngle + (Math.random() - 0.5) * 0.9;
    let tx = p.x + Math.cos(a) * dist;
    let tz = p.z + Math.sin(a) * dist;
    const maxR = ARENA_RADIUS - e.radius - 1.5;
    const dSq = tx * tx + tz * tz;
    if (dSq > maxR * maxR) {
      const d = Math.sqrt(dSq);
      tx = (tx / d) * maxR;
      tz = (tz / d) * maxR;
    }
    e.tpTimer = windup;
    e.tpX = tx;
    e.tpZ = tz;
    e.tpColor = bt.color;
    e.tpRadius = radius;
    e.tpDmg = dmg;
    e.tpStun = stun;
    e.tpBolt = Boolean(opts.bolt);
    e.tpOrbs = opts.orbs || 0;
    e.hitFlash = 0.2;
    this._spawnBurst(e.x, 1.4, e.z, bt.color, 12, 6.5);
    // Telegraph exact destination circle so player has fair reaction time
    this._spawnTelegraph(tx, tz, radius, windup, 0, bt.color, { hint: true });
    this.sound.charge();
  }

  _startBossCharge(e, bt, windup, duration, orbsAfter = 0) {
    const p = this.player;
    const dx = p.x - e.x;
    const dz = p.z - e.z;
    const len = Math.hypot(dx, dz) || 1;
    e.chargeDx = dx / len;
    e.chargeDz = dz / len;
    e.chargeWindup = windup;
    e.chargeTimer = 0;
    e._chargeDur = duration;
    e.chargeOrbs = orbsAfter;
    e.hitFlash = 0.18;
    // Two quick hint dots along the lunge path
    this._spawnTelegraph(e.x + e.chargeDx * 4.5, e.z + e.chargeDz * 4.5, 1.35, windup, 0, bt.color, { hint: true });
    this._spawnTelegraph(e.x + e.chargeDx * 9.0, e.z + e.chargeDz * 9.0, 1.35, windup, 0, bt.color, { hint: true });
    this._spawnBurst(e.x, 1.1, e.z, bt.color, 8, 5.0);
    this.sound.charge();
  }

  _fireRadialOrbs(x, z, count, speed, damage, color, startAngle = 0, radius = 2.0) {
    for (let k = 0; k < count; k++) {
      const a = startAngle + (k / count) * Math.PI * 2;
      this._spawnEnemyOrb(x + Math.cos(a) * radius, z + Math.sin(a) * radius, Math.cos(a) * speed, Math.sin(a) * speed, damage, color);
    }
    this.sound.bossShoot();
  }

  _updateSuperBossAttacks(dt) {
    const p = this.player;
    let hasSuper = false;

    if (this._kindAlive[ENEMY_KIND.BOSS] > 0) {
      for (let i = 0; i < this.enemyCount; i++) {
        const e = this.enemies[i];
        if (e.kind !== ENEMY_KIND.BOSS) continue;
        const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
        if (e.armorTimer > 0) e.armorTimer = Math.max(0, e.armorTimer - dt);

        // Advance active Teleport windup -> blink arrival!
        if (e.tpTimer > 0) {
          e.tpTimer -= dt;
          if (e.tpTimer <= 0) {
            this._spawnBurst(e.x, 1.4, e.z, e.tpColor, 10, 5.5);
            e.x = e.tpX;
            e.z = e.tpZ;
            this._resolveWorldBounds(e);
            this.sound.teleport();
            this.camShake = Math.max(this.camShake, 0.85);
            this._spawnNova(e.x, e.z, e.tpRadius * 1.45);
            this._spawnBurst(e.x, 1.5, e.z, e.tpColor, 18, 9.0);
            if (e.tpBolt) this._spawnBolt(e.x, e.z);
            const dx = p.x - e.x;
            const dz = p.z - e.z;
            if (dx * dx + dz * dz <= e.tpRadius * e.tpRadius) {
              const d = Math.hypot(dx, dz) || 1;
              this._hurtPlayer(e.tpDmg, (dx / d) * 11, (dz / d) * 11, true);
              if (e.tpStun > 0 && this.state === 'playing') this._stunPlayer(e.tpStun);
            }
            if (e.tpOrbs > 0) {
              e.spiralAngle += 0.4;
              this._fireRadialOrbs(e.x, e.z, e.tpOrbs, 8.8, Math.round(e.damage * 0.62), e.tpColor, e.spiralAngle, e.radius + 0.6);
            }
          }
          if (bt.isSuper) hasSuper = true;
          continue;
        }

        // Advance active Charge windup -> lunge
        if (e.chargeWindup > 0) {
          e.chargeWindup -= dt;
          if (e.chargeWindup <= 0) {
            e.chargeTimer = e._chargeDur || 0.48;
            this.sound.dash();
          }
          if (bt.isSuper) hasSuper = true;
          continue;
        }
        if (e.chargeTimer > 0) {
          e.chargeTimer -= dt;
          if (e.chargeTimer <= 0 && e.chargeOrbs > 0) {
            e.spiralAngle += 0.35;
            this._fireRadialOrbs(e.x, e.z, e.chargeOrbs, 9.2, Math.round(e.damage * 0.58), bt.color, e.spiralAngle, e.radius + 0.6);
            e.chargeOrbs = 0;
          }
          if (bt.isSuper) hasSuper = true;
          continue;
        }

        const distP = Math.hypot(p.x - e.x, p.z - e.z);

        // Super Boss Ω (3 phases + Void Teleport + Meteor Slam + Spiral Orbs)
        if (bt.isSuper) {
          hasSuper = true;
          const hpRatio = e.hp / Math.max(1, e.maxHp);
          if ((hpRatio <= 0.66 && e.superPhase === 1) || (hpRatio <= 0.33 && e.superPhase === 2)) {
            e.superPhase++;
            e.armorTimer = 1.6;
            e.speed *= 1.15;
            this.sound.superBoss();
            this.camShake = 1.25;
            this._spawnNova(e.x, e.z, 9.8);
            this._spawnBurst(e.x, 2.2, e.z, 0xff0055, 22, 10.5);
            for (let s = 0; s < 5; s++) {
              const a = (s / 5) * Math.PI * 2;
              this._spawnEnemy(ENEMY_KIND.BAT, e.x + Math.cos(a) * 5.5, e.z + Math.sin(a) * 5.5);
            }
            this._spawnEnemy(ENEMY_KIND.GOLEM, e.x + 5, e.z);
            this._spawnEnemy(ENEMY_KIND.GOLEM, e.x - 5, e.z);
            const tag = e.superPhase === 3 ? 'CUỒNG NỘ · PHA 3/3' : 'PHA 2/3';
            this.cb.onBanner?.(`🔥 SIÊU BOSS BỘC PHÁT — ${tag}!`);
          }

          // Meteor Slam
          e.meteorTimer -= dt;
          if (e.meteorTimer <= 0) {
            e.meteorTimer = e.superPhase === 3 ? 2.4 : e.superPhase === 2 ? 3.0 : 3.6;
            const count = 3 + e.superPhase;
            const mDmg = Math.round(e.damage * (0.85 + e.superPhase * 0.14));
            for (let m = 0; m < count; m++) {
              const a = Math.random() * Math.PI * 2;
              const dist = m === 0 ? 0.5 : 3.0 + Math.random() * 7.5;
              this._spawnTelegraph(
                p.x + Math.cos(a) * dist,
                p.z + Math.sin(a) * dist,
                2.7,
                e.superPhase === 3 ? 0.98 : 1.15,
                mDmg,
                0xff0055,
                { stun: e.superPhase === 3 ? 0.55 : 0, kb: 9 }
              );
            }
          }

          // Spiral Radial Orbs
          e.orbTimer -= dt;
          if (e.orbTimer <= 0) {
            e.orbTimer = e.superPhase === 3 ? 2.6 : e.superPhase === 2 ? 3.4 : 4.2;
            const count = 8 + e.superPhase * 3;
            const spd = 8.8 + e.superPhase * 1.1;
            e.spiralAngle += 0.38;
            this._fireRadialOrbs(e.x, e.z, count, spd, Math.round(e.damage * (0.45 + e.superPhase * 0.08)), 0xff2a6d, e.spiralAngle, 2.5);
          }

          // Void Teleport in Phase 2 & 3!
          if (e.superPhase >= 2) {
            e.skillB -= dt;
            if (e.skillB <= 0) {
              e.skillB = e.superPhase === 3 ? 5.2 : 6.6;
              this._startBossTeleport(e, bt, 5.2, 0.82, 4.2, Math.round(e.damage * 1.25), 0.9, { behind: true, bolt: true });
            }
          }
          continue;
        }

        // Distinct Regular Boss Skill Kits (Tiers I -> V+)
        e.skillA -= dt;
        e.skillB -= dt;

        if (e.bossTier === 0) {
          // I · Vệ Thần Đá: Dậm Địa Chấn (choáng) + Lao Đâm Húc
          if (e.skillA <= 0 && distP < 12) {
            e.skillA = 4.6;
            this._spawnTelegraph(e.x, e.z, 4.4, 0.95, Math.round(e.damage * 1.35), bt.color, { stun: 0.65, kb: 12, slam: true });
            this.sound.charge();
          } else if (e.skillB <= 0 && distP > 5.0 && distP < 22) {
            e.skillB = 6.0;
            this._startBossCharge(e, bt, 0.62, 0.48);
          }
        } else if (e.bossTier === 1) {
          // II · Vệ Thần Bão Tố: Quạt Đạn Lốc + Tốc Biến Gió
          if (e.skillA <= 0) {
            e.skillA = 3.1;
            const aim = Math.atan2(p.z - e.z, p.x - e.x);
            const count = 6;
            const spread = 0.95;
            for (let k = 0; k < count; k++) {
              const a = aim - spread * 0.5 + (k / (count - 1)) * spread;
              this._spawnEnemyOrb(
                e.x + Math.cos(a) * 1.8,
                e.z + Math.sin(a) * 1.8,
                Math.cos(a) * 11.4,
                Math.sin(a) * 11.4,
                Math.round(e.damage * 0.72),
                0xa78bfa
              );
            }
            this.sound.bossShoot();
          } else if (e.skillB <= 0) {
            e.skillB = 5.8;
            this._startBossTeleport(e, bt, 6.2, 0.78, 3.3, Math.round(e.damage * 1.1), 0.45, { orbs: 8 });
          }
        } else if (e.bossTier === 2) {
          // III · Vệ Thần Lôi Thần: Mưa Sét Phạt (choáng) + Dịch Chuyển Sét (sau lưng, choáng)
          if (e.skillA <= 0) {
            e.skillA = 4.0;
            for (let m = 0; m < 3; m++) {
              const a = Math.random() * Math.PI * 2;
              const dist = m === 0 ? 0.6 : 2.8 + Math.random() * 5.0;
              this._spawnTelegraph(
                p.x + Math.cos(a) * dist,
                p.z + Math.sin(a) * dist,
                2.5,
                0.98 + m * 0.14,
                Math.round(e.damage * 1.25),
                0x38bdf8,
                { stun: 0.7, bolt: true }
              );
            }
          } else if (e.skillB <= 0) {
            e.skillB = 5.6;
            this._startBossTeleport(e, bt, 5.0, 0.78, 3.6, Math.round(e.damage * 1.35), 0.75, { behind: true, bolt: true });
          }
        } else if (e.bossTier === 3) {
          // IV · Vệ Thần Dung Nham: Mưa Thiên Thạch + Bộc Phá Nham Thạch (nổ + 12 cầu lửa)
          if (e.skillA <= 0) {
            e.skillA = 3.6;
            for (let m = 0; m < 4; m++) {
              const a = Math.random() * Math.PI * 2;
              const dist = m === 0 ? 0.6 : 3.0 + Math.random() * 6.5;
              this._spawnTelegraph(
                p.x + Math.cos(a) * dist,
                p.z + Math.sin(a) * dist,
                2.8,
                1.08,
                Math.round(e.damage * 1.3),
                0xf97316,
                { kb: 8 }
              );
            }
          } else if (e.skillB <= 0) {
            e.skillB = 5.4;
            this._spawnTelegraph(e.x, e.z, 5.4, 1.0, Math.round(e.damage * 1.4), 0xea580c, {
              stun: 0.6,
              kb: 13,
              slam: true,
              orbs: 12,
              orbDmg: Math.round(e.damage * 0.62),
            });
            this.sound.charge();
          }
        } else {
          // V+ · Thái Cổ Chiến Thần: luân phiên Mưa Phán Quyết / Liên Hoàn Đâm & Xoắn + Ám Sát Dịch Chuyển
          if (e.skillA <= 0) {
            e.skillA = 3.4;
            e.skillFlip = 1 - e.skillFlip;
            if (e.skillFlip === 1) {
              for (let m = 0; m < 4; m++) {
                const a = Math.random() * Math.PI * 2;
                const dist = m === 0 ? 0.5 : 2.8 + Math.random() * 6.0;
                this._spawnTelegraph(
                  p.x + Math.cos(a) * dist,
                  p.z + Math.sin(a) * dist,
                  2.65,
                  0.96,
                  Math.round(e.damage * 1.3),
                  0xfbbf24,
                  { stun: 0.55, bolt: true }
                );
              }
            } else {
              this._startBossCharge(e, bt, 0.54, 0.48, 12);
            }
          } else if (e.skillB <= 0) {
            e.skillB = 5.2;
            this._startBossTeleport(e, bt, 4.8, 0.74, 3.9, Math.round(e.damage * 1.4), 0.85, { behind: true, bolt: true, orbs: 8 });
          }
        }
      }
    }

    // Update falling meteor / slam / lightning / teleport telegraphs
    for (let i = this.meteorCount - 1; i >= 0; i--) {
      const mt = this.meteors[i];
      mt.timer -= dt;
      if (mt.timer <= 0) {
        if (!mt.hint) {
          this._spawnBurst(mt.x, 0.9, mt.z, mt.color, mt.slam ? 18 : 11, mt.slam ? 9.5 : 7.5);
          if (mt.bolt) {
            this._spawnBolt(mt.x, mt.z);
            this.sound.lightning();
          } else if (mt.slam) {
            this._spawnNova(mt.x, mt.z, mt.radius * 1.35);
            this.sound.slam();
          } else {
            this.sound.meteor();
          }
          this.camShake = Math.max(this.camShake, mt.slam ? 0.75 : 0.48);
          const dx = p.x - mt.x;
          const dz = p.z - mt.z;
          if (dx * dx + dz * dz <= mt.radius * mt.radius) {
            const d = Math.hypot(dx, dz) || 1;
            const kx = mt.kb ? (dx / d) * mt.kb : 0;
            const kz = mt.kb ? (dz / d) * mt.kb : 0;
            this._hurtPlayer(mt.damage, kx, kz, true);
            if (mt.stun > 0 && this.state === 'playing') this._stunPlayer(mt.stun);
          }
          if (mt.orbs > 0) {
            this._fireRadialOrbs(mt.x, mt.z, mt.orbs, 9.0, mt.orbDmg, mt.color, Math.random() * 0.5, 1.4);
          }
        }
        const last = --this.meteorCount;
        if (i !== last) {
          const tmp = this.meteors[i];
          this.meteors[i] = this.meteors[last];
          this.meteors[last] = tmp;
        }
      }
    }

    // Update enemy orbs
    const maxR = ARENA_RADIUS + 2;
    for (let i = this.enemyOrbCount - 1; i >= 0; i--) {
      const o = this.enemyOrbs[i];
      o.x += o.vx * dt;
      o.z += o.vz * dt;
      o.life -= dt;
      let remove = o.life <= 0 || o.x * o.x + o.z * o.z > maxR * maxR;
      if (!remove) {
        const dx = p.x - o.x;
        const dz = p.z - o.z;
        const hitR = p.radius + 0.36;
        if (dx * dx + dz * dz <= hitR * hitR) {
          this._hurtPlayer(o.damage, o.vx * 0.45, o.vz * 0.45, true);
          if (o.stun > 0 && this.state === 'playing') this._stunPlayer(o.stun);
          this._spawnBurst(o.x, 0.8, o.z, o.color, 5, 4.5);
          remove = true;
        }
      }
      if (remove) {
        const last = --this.enemyOrbCount;
        if (i !== last) {
          const tmp = this.enemyOrbs[i];
          this.enemyOrbs[i] = this.enemyOrbs[last];
          this.enemyOrbs[last] = tmp;
        }
      }
    }

    // Smooth Crimson Eclipse sky & lighting transition while Super Boss is alive
    const targetEclipse = hasSuper ? 1 : 0;
    if (Math.abs(targetEclipse - this.eclipseFactor) > 0.002) {
      this.eclipseFactor += (targetEclipse - this.eclipseFactor) * Math.min(1, dt * 1.8);
      this.scene.background.copy(this._skyDay).lerp(this._skyEclipse, this.eclipseFactor);
      this.scene.fog.color.copy(this._fogDay).lerp(this._fogEclipse, this.eclipseFactor);
      this.world.hemi.intensity = 1.25 - this.eclipseFactor * 0.42;
      this.world.sun.intensity = 1.35 - this.eclipseFactor * 0.25;
    }
  }

  _spawnGem(x, z, value) {
    // Cap pool by recycling the oldest slot instead of infinitely stacking into gems[0]
    // (prevents giant 50,000+ XP bomb gems that spam level-up modals!)
    const g = this.gemCount >= LIMITS.gems ? this.gems[0] : this.gems[this.gemCount++];
    g.x = x;
    g.z = z;
    g.value = value;
    g.magnet = false;
    g.phase = Math.random() * Math.PI * 2;
  }

  _spawnHeart(x, z, amount) {
    if (this.heartCount >= LIMITS.hearts) return;
    const h = this.hearts[this.heartCount++];
    h.x = x;
    h.z = z;
    h.amount = amount;
    h.phase = Math.random() * Math.PI * 2;
  }

  _updatePickups(dt) {
    const p = this.player;
    const pickR = p.stats.pickupRadius;
    const pickRSq = pickR * pickR;

    for (let i = this.gemCount - 1; i >= 0; i--) {
      const g = this.gems[i];
      g.phase += dt * 4.2;
      const dx = p.x - g.x;
      const dz = p.z - g.z;
      const dSq = dx * dx + dz * dz;
      if (!g.magnet && dSq <= pickRSq) {
        g.magnet = true;
      }
      if (g.magnet) {
        const d = Math.sqrt(dSq) || 0.001;
        const pull = 16.5;
        g.x += (dx / d) * pull * dt;
        g.z += (dz / d) * pull * dt;
        if (d < 0.72) {
          const gained = Math.max(1, Math.round(g.value * p.stats.xpMult));
          this.xp += gained;
          this.sound.gem();
          this.cb.onFloat?.({ xp: gained });
          const last = --this.gemCount;
          if (i !== last) {
            const tmp = this.gems[i];
            this.gems[i] = this.gems[last];
            this.gems[last] = tmp;
          }
          if (this.xp >= this.xpToNext && this.state === 'playing' && this.levelUpCd <= 0) {
            this._triggerLevelUp();
          }
        }
      }
    }

    for (let i = this.heartCount - 1; i >= 0; i--) {
      const h = this.hearts[i];
      h.phase += dt * 3.8;
      const dx = p.x - h.x;
      const dz = p.z - h.z;
      if (dx * dx + dz * dz < 1.35 * 1.35) {
        const before = p.hp;
        p.hp = Math.min(p.maxHp, p.hp + h.amount);
        const healed = Math.max(1, Math.round(p.hp - before)) || h.amount;
        this.sound.heal();
        this.cb.onFloat?.({ text: `+${healed} HP`, color: '#4ade80' });
        this._spawnBurst(h.x, 0.6, h.z, 0xfb7185, 8, 4.5);
        const last = --this.heartCount;
        if (i !== last) {
          const tmp = this.hearts[i];
          this.hearts[i] = this.hearts[last];
          this.hearts[last] = tmp;
        }
      }
    }
  }

  _spawnLoot(kind, itemId, tier, rawX, rawZ, dropCd = 0) {
    // Clamp inside arena and push cleanly out of static rocks/trees/pillars so loot is never hidden
    let x = rawX;
    let z = rawZ;
    const cols = this.world.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      const dx = x - c.x;
      const dz = z - c.z;
      const minD = c.r + 1.05;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        const d = Math.sqrt(dSq);
        const nx = d > 0.001 ? dx / d : 1;
        const nz = d > 0.001 ? dz / d : 0;
        x = c.x + nx * minD;
        z = c.z + nz * minD;
      }
    }
    const maxR = ARENA_RADIUS - 2.0;
    const dSq = x * x + z * z;
    if (dSq > maxR * maxR) {
      const d = Math.sqrt(dSq);
      x = (x / d) * maxR;
      z = (z / d) * maxR;
    }

    let it;
    if (this.lootCount >= LIMITS.loot) {
      // Smart eviction: replace the lowest-value item farthest from the player (never overwrite nearby or rare loot!)
      let victimIdx = -1;
      let worstScore = Infinity;
      const px = this.player.x;
      const pz = this.player.z;
      for (let i = 0; i < this.lootCount; i++) {
        const cand = this.loot[i];
        const dist = Math.hypot(cand.x - px, cand.z - pz);
        if (dist < 24) continue; // Keep everything visible near the player intact
        const value = cand.kind === 'medkit' ? 2.5 : cand.tier + (cand.kind === 'gun' ? 0.8 : 0);
        const score = value * 50 - dist;
        if (score < worstScore) {
          worstScore = score;
          victimIdx = i;
        }
      }
      if (victimIdx === -1) return; // All 72 items are right next to the player; keep them
      const victim = this.loot[victimIdx];
      const newValue = kind === 'medkit' ? 2.5 : tier + (kind === 'gun' ? 0.8 : 0);
      const victimValue = victim.kind === 'medkit' ? 2.5 : victim.tier + (victim.kind === 'gun' ? 0.8 : 0);
      if (newValue < victimValue && tier < 2) return; // Don't drop a weak green item over an Epic/Legendary far away
      it = victim;
    } else {
      it = this.loot[this.lootCount++];
    }

    it.kind = kind;
    it.itemId = itemId;
    it.tier = tier;
    it.x = x;
    it.z = z;
    it.phase = Math.random() * Math.PI * 2;
    it.dropCd = dropCd;
    it.life = 60;
  }

  _spawnRandomLoot(x, z, minTier = 0, maxTier = 3, forceKind = null) {
    const r = Math.random();
    const kind = forceKind || (r < 0.14 ? 'medkit' : r < 0.42 ? 'gun' : 'att');
    const tier = kind === 'medkit' ? 0 : rollRarity(minTier, maxTier);
    if (kind === 'gun') {
      const lowPool = ['m416', 'akm', 'vector', 'ump45', 's12k'];
      const pool = tier <= 1 ? lowPool : GUN_IDS;
      const id = pool[Math.floor(Math.random() * pool.length)];
      this._spawnLoot('gun', id, tier, x, z);
    } else if (kind === 'att') {
      const id = ATTACHMENT_IDS[Math.floor(Math.random() * ATTACHMENT_IDS.length)];
      this._spawnLoot('att', id, tier, x, z);
    } else {
      this._spawnLoot('medkit', 'medkit', 0, x, z);
    }
  }

  _removeLoot(idx) {
    const last = --this.lootCount;
    if (idx !== last) {
      const tmp = this.loot[idx];
      this.loot[idx] = this.loot[last];
      this.loot[last] = tmp;
    }
  }

  _equipGun(gunId, tier, dropOld = true) {
    const p = this.player;
    const prevId = p.gun.id;
    const prevTier = p.gun.tier;
    const g = GUNS[gunId];

    // Same gun -> Overcharge / Infuse (+1)! Keeps the higher rarity and permanently boosts DMG +12% & Rate +5%
    if (prevId === gunId) {
      const upgradedRarity = tier > prevTier;
      if (upgradedRarity) p.gun.tier = tier;
      p.gun.plus = (p.gunPlus[gunId] || 0) + 1;
      p.gunPlus[gunId] = p.gun.plus;
      const rar = RARITIES[p.gun.tier];
      const msg = upgradedRarity
        ? `${g.icon} ${g.name} lên ${rar.name} & +${p.gun.plus}! (+12% DMG, +5% Tốc bắn)`
        : `${g.icon} Cường hóa ${g.name} +${p.gun.plus}! (+12% DMG, +5% Tốc bắn)`;
      this.cb.onBanner?.(msg);
      this.cb.onFloat?.({
        text: upgradedRarity ? `${g.icon} ${g.name} (${rar.name}) +${p.gun.plus}!` : `⚡ ${g.name} +${p.gun.plus} (+12% DMG)`,
        color: rar.css,
        big: true,
      });
      this._spawnBurst(p.x, 1.0, p.z, rar.hex, 16, 6.8);
      return;
    }

    // Keep all 5 attachments (p.gear), all level-up upgrades, AND transfer Cường hóa (+N) to the new gun!
    const keptPlus = Math.max(p.gun.plus || 0, p.gunPlus[gunId] || 0);
    p.gun.id = gunId;
    p.gun.tier = tier;
    p.gun.plus = keptPlus;
    p.gunPlus[gunId] = keptPlus;
    p.timers.bow = 0.08;
    if (dropOld) {
      this._spawnLoot('gun', prevId, prevTier, p.x, p.z, 0.75);
    }
    const rar = RARITIES[tier];
    const hasExtras =
      keptPlus > 0 || p.gear.muzzle >= 0 || p.gear.mag >= 0 || p.gear.scope >= 0 || p.gear.ap >= 0 || p.gear.vest >= 0;
    const plusText = keptPlus > 0 ? ` +${keptPlus}` : '';
    const keepNote = hasExtras ? ' (giữ nguyên linh kiện!)' : '';
    this.cb.onBanner?.(`${g.icon} Đã trang bị ${g.name}${plusText} (${rar.name})${keepNote}`);
    this.cb.onFloat?.({ text: `${g.icon} ${g.name}${plusText} (${rar.name})`, color: rar.css, big: true });
    this._spawnBurst(p.x, 1.0, p.z, rar.hex, 12, 5.8);
  }

  interactLoot() {
    if (this.state !== 'playing') return;
    if (this.nearbyGunIdx < 0 || this.nearbyGunIdx >= this.lootCount) return;
    const it = this.loot[this.nearbyGunIdx];
    if (it.kind !== 'gun') return;
    const gunId = it.itemId;
    const tier = it.tier;
    this._removeLoot(this.nearbyGunIdx);
    this.nearbyGunIdx = -1;
    this._equipGun(gunId, tier, true);
    this.sound.loot(tier);
    this._emitHud(true);
  }

  _spawnAirdrop() {
    // Launch a C-130 cargo plane flyover that releases the crate right over an open spot
    if (this.plane.active) return;
    const hasFreeSlot = this.airdrops.some((ad) => !ad.active);
    if (!hasFreeSlot) return;

    const pt = this._findOpenPoint(18, 42, this.player.x, this.player.z);
    const angle = Math.random() * Math.PI * 2;
    const dirX = Math.cos(angle);
    const dirZ = Math.sin(angle);
    const halfSpan = ARENA_RADIUS + 42;

    const pl = this.plane;
    pl.active = true;
    pl.dropX = pt.x;
    pl.dropZ = pt.z;
    pl.dirX = dirX;
    pl.dirZ = dirZ;
    pl.yaw = Math.atan2(dirX, dirZ);
    pl.startX = pt.x - dirX * halfSpan;
    pl.startZ = pt.z - dirZ * halfSpan;
    pl.endX = pt.x + dirX * halfSpan;
    pl.endZ = pt.z + dirZ * halfSpan;
    pl.x = pl.startX;
    pl.z = pl.startZ;
    pl.y = 13.8;
    pl.dropped = false;
    pl.trailTimer = 0;
    pl.distTraveled = 0;
    pl.dropDist = halfSpan;
    pl.totalDist = halfSpan * 2;

    this.sound.startPlaneLoop();
    this.sound.updatePlaneLoop(Math.hypot(pl.x - this.player.x, pl.z - this.player.z));
    this.cb.onBanner?.('✈️ Máy bay đang bay qua thả Thùng Thính!');
  }

  _releaseCrateAt(x, z) {
    for (let i = 0; i < this.airdrops.length; i++) {
      const ad = this.airdrops[i];
      if (!ad.active) {
        ad.active = true;
        ad.x = x;
        ad.z = z;
        ad.y = 12.6;
        ad.landed = false;
        ad.phase = 0;
        this.sound.airdrop();
        this.cb.onBanner?.('🪂 Thùng Thính đã thả! Xem bản đồ để chạy tới lút!');
        return;
      }
    }
  }

  _openAirdrop(ad) {
    ad.active = false;
    this.sound.crateOpen();
    this.camShake = Math.max(this.camShake, 0.55);
    this._spawnBurst(ad.x, 1.2, ad.z, 0xf59e0b, 20, 8.5);
    this._spawnBurst(ad.x, 1.2, ad.z, 0xef4444, 14, 7.0);
    // Drop a bonus medkit right on the ground
    this._spawnLoot('medkit', 'medkit', 0, ad.x + 1.4, ad.z);

    // Build 3 guaranteed Epic/Legendary crate choices navigated with ← → / A D / Enter / 1 2 3
    const choices = [];
    const used = new Set();

    // Slot 1: Gun rolled from probabilistic airdrop table (scales slightly with time)
    const crateWeights = this.elapsed >= 180 ? [0, 14, 34, 40, 12] : [0, 26, 42, 28, 4];
    const crateGunWeights = { m416: 11, akm: 14, vector: 10, ump45: 11, s12k: 12, dp28: 16, kar98k: 13, awm: 13 };
    const gunId = rollWeightedKey(crateGunWeights);
    const gunTier = rollWeightedIndex(crateWeights);
    const gun = GUNS[gunId];
    const gunRar = RARITIES[gunTier];
    const sameGun = this.player.gun.id === gunId;
    const gunLevelText = sameGun
      ? gunTier > this.player.gun.tier
        ? `NÂNG ${gunRar.name.toUpperCase()} + CƯỜNG HÓA +${(this.player.gun.plus || 0) + 1}!`
        : `CƯỜNG HÓA +${(this.player.gun.plus || 0) + 1}! (+12% DMG · +5% Tốc)`
      : `${gunRar.badge} · Sát thương ×${gunRar.dmgMult}`;
    choices.push({
      id: `crate_gun_${gunId}`,
      crateKind: 'gun',
      itemId: gunId,
      tier: gunTier,
      name: gun.name,
      tag: sameGun ? 'Cường hóa' : gunRar.name,
      icon: gun.icon,
      accent: gunRar.css,
      levelText: gunLevelText,
      desc: sameGun ? 'Đã có khẩu này! Cộng dồn +12% sát thương & +5% tốc độ bắn vĩnh viễn.' : gun.desc,
    });

    // Slots 2 & 3: distinct attachments rolled from probabilistic airdrop table
    const attPool = [...ATTACHMENT_IDS];
    for (let i = attPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = attPool[i];
      attPool[i] = attPool[j];
      attPool[j] = tmp;
    }
    for (const attId of attPool) {
      if (choices.length >= 3) break;
      if (used.has(attId)) continue;
      used.add(attId);
      const tier = rollWeightedIndex(crateWeights);
      const att = ATTACHMENTS[attId];
      const rar = RARITIES[tier];
      const cur = this.player.gear[attId];
      const curText = cur >= 0 ? `Đang có Lv.${cur + 1}` : 'Chưa lắp';
      choices.push({
        id: `crate_att_${attId}`,
        crateKind: 'att',
        itemId: attId,
        tier,
        name: att.labels[tier],
        tag: rar.name,
        icon: att.icon,
        accent: rar.css,
        levelText: `${curText} → ${rar.badge}`,
        desc: att.describe(tier),
      });
    }

    this.pendingChoices = choices;
    this.pendingModalMeta = {
      mode: 'crate',
      eyebrow: '🪂 MỞ THÙNG THÍNH!',
      title: 'Chọn 1 trang bị hiếm',
    };
    this.keys = Object.create(null);
    this.state = 'levelup';
    this.cb.onStateChange?.('levelup');
    this.cb.onLevelUp?.(this.pendingChoices, this.pendingModalMeta);
    this.saveSession(false);
    this._emitHud(true);
  }

  _updateLootAndAirdrops(dt) {
    const p = this.player;

    // Periodic airdrop every 42s (first at 26s)
    if (this.elapsed >= this.nextAirdropTime) {
      this.nextAirdropTime += 42;
      this._spawnAirdrop();
    }

    // Periodic ambient loot refill (sparse so the meadow stays clean & readable)
    this.lootRespawnTimer -= dt;
    if (this.lootRespawnTimer <= 0) {
      this.lootRespawnTimer = 18;
      if (this.lootCount < 8) {
        const maxT = Math.min(3, 1 + Math.floor(this.elapsed / 70));
        const minT = this.elapsed > 90 ? 1 : 0;
        const pt = this._findOpenPoint(18, 44, p.x, p.z);
        this._spawnRandomLoot(pt.x, pt.z, minT, maxT);
      }
    }

    // Update cargo plane flyover
    const pl = this.plane;
    if (pl.active) {
      const planeSpeed = 34;
      pl.distTraveled += planeSpeed * dt;
      pl.x = pl.startX + pl.dirX * pl.distTraveled;
      pl.z = pl.startZ + pl.dirZ * pl.distTraveled;

      // Subtle white wingtip contrails
      pl.trailTimer -= dt;
      if (pl.trailTimer <= 0 && this.particleCount < LIMITS.particles - 4) {
        pl.trailTimer = 0.06;
        const rx = -pl.dirZ * 4.8;
        const rz = pl.dirX * 4.8;
        this._spawnParticle(pl.x + rx, pl.y + 0.4, pl.z + rz, 0, 0.2, 0, 0.55, 1.3, 0xf8fafc);
        this._spawnParticle(pl.x - rx, pl.y + 0.4, pl.z - rz, 0, 0.2, 0, 0.55, 1.3, 0xf8fafc);
      }

      // Keep continuous engine sound playing for the entire flyover, scaling with distance
      const planeDist = Math.hypot(pl.x - p.x, pl.z - p.z);
      this.sound.updatePlaneLoop(planeDist, false);

      if (!pl.dropped && pl.distTraveled >= pl.dropDist) {
        pl.dropped = true;
        this._releaseCrateAt(pl.dropX, pl.dropZ);
      }
      if (pl.distTraveled >= pl.totalDist) {
        pl.active = false;
        this.sound.stopPlaneLoop();
      }
    }

    // Update airdrops
    for (let i = 0; i < this.airdrops.length; i++) {
      const ad = this.airdrops[i];
      if (!ad.active) continue;
      ad.phase += dt * 3.5;
      if (!ad.landed) {
        ad.y -= 3.6 * dt;
        if (ad.y <= 0) {
          ad.y = 0;
          ad.landed = true;
          this._spawnBurst(ad.x, 0.5, ad.z, 0xfef3c7, 12, 6.2);
          this.cb.onBanner?.('📦 Thùng Thính đã tiếp đất! Lại gần để mở!');
        }
      } else {
        const dx = p.x - ad.x;
        const dz = p.z - ad.z;
        if (dx * dx + dz * dz <= 2.45 * 2.45 && this.state === 'playing' && this.pendingModalTimer <= 0) {
          this._openAirdrop(ad);
          return;
        }
      }
    }

    // Update ground loot pickups
    let closestGun = -1;
    let closestGunDistSq = 2.35 * 2.35;

    for (let i = this.lootCount - 1; i >= 0; i--) {
      const it = this.loot[i];
      it.phase += dt * 3.4;
      it.life -= dt;
      if (it.life <= 0) {
        this._removeLoot(i);
        if (closestGun === this.lootCount) closestGun = i;
        continue;
      }
      if (it.dropCd > 0) {
        it.dropCd -= dt;
        continue;
      }
      const dx = p.x - it.x;
      const dz = p.z - it.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 2.35 * 2.35) continue;

      if (it.kind === 'medkit') {
        // Only auto-pick Medkit when actually hurt (< 92% HP) so full-HP players don't accidentally consume it!
        if (dSq <= 1.65 * 1.65 && p.hp < p.maxHp * 0.92) {
          const heal = Math.round(p.maxHp * 0.5);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          p.boostTimer = 5.5;
          this.sound.heal();
          this._spawnBurst(it.x, 0.6, it.z, 0xfb7185, 10, 5.0);
          this.cb.onBanner?.(`🩹 Dùng Medkit: +${heal} HP & tăng tốc!`);
          this.cb.onFloat?.({ text: `+${heal} HP · Boost!`, color: '#4ade80', big: true });
          this._removeLoot(i);
          if (closestGun === this.lootCount) closestGun = i;
        }
      } else if (it.kind === 'att') {
        if (dSq <= 1.75 * 1.75) {
          const att = ATTACHMENTS[it.itemId];
          const cur = p.gear[it.itemId];
          if (it.tier > cur) {
            p.gear[it.itemId] = it.tier;
            this.sound.loot(it.tier);
            this._spawnBurst(it.x, 0.7, it.z, RARITIES[it.tier].hex, 12, 5.5);
            this.cb.onBanner?.(`${att.icon} Nhặt ${att.labels[it.tier]} · ${att.describe(it.tier)}`);
            this.cb.onFloat?.({ text: `${att.icon} ${att.describe(it.tier)}`, color: RARITIES[it.tier].css, big: true });
            this._removeLoot(i);
            if (closestGun === this.lootCount) closestGun = i;
          } else if (dSq <= 1.05 * 1.05) {
            // Auto-salvage redundant lower/equal attachment into XP with clear banner feedback
            const bonusXp = Math.round((16 + it.tier * 14) * p.stats.xpMult);
            this.xp += bonusXp;
            this.sound.gem();
            this._spawnBurst(it.x, 0.5, it.z, 0x34d399, 6, 4.0);
            this.cb.onBanner?.(`♻️ Phân giải ${att.labels[it.tier]} → +${bonusXp} XP`);
            this.cb.onFloat?.({ text: `+${bonusXp} XP`, color: '#34d399' });
            this._removeLoot(i);
            if (closestGun === this.lootCount) closestGun = i;
            if (this.xp >= this.xpToNext && this.state === 'playing' && this.levelUpCd <= 0) {
              this._triggerLevelUp();
            }
          }
        }
      } else if (it.kind === 'gun') {
        if (it.itemId === p.gun.id && dSq <= 1.75 * 1.75) {
          // Same gun on ground -> Overcharge (+1) & upgrade rarity if higher!
          const gId = it.itemId;
          const gT = it.tier;
          this._removeLoot(i);
          if (closestGun === this.lootCount) closestGun = i;
          this._equipGun(gId, gT, false);
          this.sound.loot(Math.max(gT, p.gun.tier));
        } else if (it.itemId !== p.gun.id && dSq < closestGunDistSq) {
          closestGunDistSq = dSq;
          closestGun = i;
        }
      }
    }

    this.nearbyGunIdx = closestGun;
  }

  _calcXpToNext(lv) {
    return Math.round(85 + (lv - 1) * 80 + Math.pow(lv - 1, 1.82) * 20);
  }

  _updateLevelUpFx(dt) {
    const fx = this.pools.levelUpFx;
    if (!fx) return;
    this.levelUpFxTimer = Math.max(0, this.levelUpFxTimer - dt);
    if (this.levelUpFxTimer <= 0) {
      fx.group.visible = false;
      return;
    }
    const dur = 1.25;
    const t = 1 - this.levelUpFxTimer / dur; // 0 -> 1
    const fade = Math.pow(1 - t, 1.35);
    const p = this.player;

    fx.group.visible = true;
    fx.group.position.set(p.x, 0.06, p.z);

    // Outer radiant golden beam narrows slightly and fades softly
    const outerW = 0.85 + Math.sin(t * Math.PI) * 0.45 - t * 0.25;
    fx.outer.scale.set(Math.max(0.25, outerW), 1, Math.max(0.25, outerW));
    fx.outer.rotation.y += dt * 3.5;
    fx.outer.material.opacity = fade * 0.62;

    // Inner brilliant white-gold core punches hard at the start then thins out
    const innerW = Math.max(0.08, 1.15 * (1 - t * 0.78));
    fx.inner.scale.set(innerW, 1, innerW);
    fx.inner.material.opacity = fade * 0.92;

    // Two ascending halo rings rushing skyward around the champion
    const rA = 0.7 + t * 2.1;
    fx.ringA.position.y = 0.15 + t * 6.5;
    fx.ringA.scale.set(rA, rA, 1);
    fx.ringA.material.opacity = fade * 0.9;

    const tB = Math.max(0, (t - 0.16) / 0.84);
    const rB = 0.55 + tB * 2.6;
    fx.ringB.position.y = 0.15 + tB * 4.2;
    fx.ringB.scale.set(rB, rB, 1);
    fx.ringB.material.opacity = t > 0.16 ? Math.pow(1 - tB, 1.2) * 0.75 : 0;
  }

  _triggerLevelUp() {
    this.xp = Math.max(0, this.xp - this.xpToNext);
    this.level++;
    this.xpToNext = this._calcXpToNext(this.level);
    this.levelUpCd = 1.6; // Prevent back-to-back modal spam

    // Passive RPG per-level growth (+4% dmg, +8 max HP & heal, +0.08 speed)
    const p = this.player;
    p.stats.damageMult += 0.04;
    p.maxHp += 8;
    p.hp = Math.min(p.maxHp, p.hp + 8);
    p.stats.moveSpeed += 0.08;
    p.iFrames = Math.max(p.iFrames, 0.85); // Brief shield while celebrating

    // Launch League-of-Legends-style golden pillar + fanfare + upward sparks
    this.levelUpFxTimer = 1.25;
    this._updateLevelUpFx(0.001);
    this.sound.levelUp();
    this.camShake = Math.max(this.camShake, 0.42);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 0.4 + Math.random() * 0.8;
      this._spawnParticle(
        p.x + Math.cos(a) * r,
        0.25 + Math.random() * 0.8,
        p.z + Math.sin(a) * r,
        Math.cos(a) * (1.2 + Math.random() * 1.8),
        6.5 + Math.random() * 6.5,
        Math.sin(a) * (1.2 + Math.random() * 1.8),
        0.55 + Math.random() * 0.35,
        1.0 + Math.random() * 0.55,
        i % 3 === 0 ? 0x67e8f9 : 0xfde047
      );
    }
    this._spawnNova(p.x, p.z, 4.4);
    this.cb.onBanner?.(`✨ LEVEL UP! Cấp ${this.level} (+4% DMG, +8 HP)`);
    this.cb.onFloat?.({ text: `LEVEL ${this.level}! +4% DMG · +8 HP`, color: '#fde047', big: true });

    const available = [];
    for (let i = 0; i < UPGRADES.length; i++) {
      const u = UPGRADES[i];
      const cur = p.upgradeLevels[u.id] || 0;
      if (cur < u.maxLevel) {
        available.push({
          id: u.id,
          name: u.name,
          tag: u.tag,
          icon: u.icon,
          accent: u.accent,
          currentLevel: cur,
          nextLevel: cur + 1,
          maxLevel: u.maxLevel,
          desc: u.describe(cur + 1),
          def: u,
        });
      }
    }

    // All upgrades maxed -> auto-apply endless bonus & heal WITHOUT pausing the game!
    if (available.length === 0) {
      let bonusLevels = 1;
      while (this.xp >= this.xpToNext) {
        this.xp -= this.xpToNext;
        this.level++;
        this.xpToNext = this._calcXpToNext(this.level);
        bonusLevels++;
      }
      p.hp = Math.min(p.maxHp, p.hp + 35 * bonusLevels);
      p.boostTimer = Math.max(p.boostTimer, 4.0);
      p.stats.damageMult += 0.04 * (bonusLevels - 1);
      this.cb.onBanner?.(`⭐ LEVEL UP ${this.level}! Hồi máu & +${4 * bonusLevels}% sát thương!`);
      this._emitHud(true);
      return;
    }

    // Shuffle and pick up to 3; wait 0.45s so the player sees the golden pillar shoot up first!
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = available[i];
      available[i] = available[j];
      available[j] = tmp;
    }

    this.pendingChoices = available.slice(0, 3);
    this.pendingModalTimer = 0.45;
    this._emitHud(true);
  }

  _triggerGameOver() {
    this.state = 'gameover';
    this.clearSession();
    this.sound.stopPlaneLoop();
    this.pendingModalTimer = 0;
    this.levelUpFxTimer = 0;
    this._lastCountdownSec = 0;
    this.cb.onCountdown?.(null);
    this.pools.hpBarGroup.visible = false;
    for (let i = 0; i < this.pools.bossBars.length; i++) this.pools.bossBars[i].mesh.visible = false;
    if (this.pools.levelUpFx) this.pools.levelUpFx.group.visible = false;
    this.sound.gameOver();
    let isRecord = false;
    if (this.elapsed > this.save.bestTime) {
      this.save.bestTime = Math.floor(this.elapsed);
      isRecord = true;
    }
    if (this.kills > this.save.bestKills) {
      this.save.bestKills = this.kills;
      isRecord = true;
    }
    writeSave(this.save);
    this.cb.onStateChange?.('gameover');
    this.cb.onGameOver?.({
      time: this.elapsed,
      kills: this.kills,
      level: this.level,
      bestTime: this.save.bestTime,
      bestKills: this.save.bestKills,
      isRecord,
    });
    this._emitHud(true);
  }

  _spawnBurst(x, y, z, colorHex, rawCount, speed) {
    const count = Math.max(1, Math.round(rawCount * this.preset.particleScale));
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.65);
      this._spawnParticle(
        x,
        y,
        z,
        Math.cos(a) * spd,
        2.0 + Math.random() * 3.8,
        Math.sin(a) * spd,
        0.24 + Math.random() * 0.2,
        0.7 + Math.random() * 0.65,
        colorHex
      );
    }
  }

  _spawnParticle(x, y, z, vx, vy, vz, life, size, colorHex) {
    if (this.particleCount >= LIMITS.particles) return;
    const pt = this.particles[this.particleCount++];
    pt.x = x;
    pt.y = y;
    pt.z = z;
    pt.vx = vx;
    pt.vy = vy;
    pt.vz = vz;
    pt.life = life;
    pt.maxLife = life;
    pt.size = size;
    pt.colorHex = colorHex;
  }

  _spawnBolt(x, z) {
    if (this.boltCount >= LIMITS.bolts) return;
    const b = this.bolts[this.boltCount++];
    b.x = x;
    b.z = z;
    b.life = 0.22;
    b.maxLife = 0.22;
  }

  _spawnNova(x, z, maxRadius) {
    for (let i = 0; i < LIMITS.novas; i++) {
      const n = this.novas[i];
      if (!n.active) {
        n.active = true;
        n.x = x;
        n.z = z;
        n.life = 0.38;
        n.maxLife = 0.38;
        n.maxRadius = maxRadius;
        return;
      }
    }
  }

  _updateVfx(dt) {
    for (let i = this.particleCount - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        const last = --this.particleCount;
        if (i !== last) {
          const tmp = this.particles[i];
          this.particles[i] = this.particles[last];
          this.particles[last] = tmp;
        }
        continue;
      }
      pt.vy -= 14.5 * dt;
      pt.x += pt.vx * dt;
      pt.y = Math.max(0.08, pt.y + pt.vy * dt);
      pt.z += pt.vz * dt;
    }

    for (let i = this.boltCount - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      if (b.life <= 0) {
        const last = --this.boltCount;
        if (i !== last) {
          const tmp = this.bolts[i];
          this.bolts[i] = this.bolts[last];
          this.bolts[last] = tmp;
        }
      }
    }

    for (let i = 0; i < LIMITS.novas; i++) {
      const n = this.novas[i];
      const mesh = this.pools.novas[i];
      if (!n.active) continue;
      n.life -= dt;
      if (n.life <= 0) {
        n.active = false;
        mesh.visible = false;
        continue;
      }
      const t = 1 - n.life / n.maxLife;
      const eased = 1 - (1 - t) * (1 - t);
      const r = Math.max(0.4, n.maxRadius * eased);
      mesh.visible = true;
      mesh.position.set(n.x, 0.08, n.z);
      mesh.scale.set(r, r, 1);
      mesh.material.opacity = (1 - t) * 0.92;
    }
  }

  _syncPlayerShadowOnly() {
    const d = this._dummy;
    d.position.set(0, 0.09, 0);
    d.rotation.set(0, 0, 0);
    d.scale.set(1.35, 1, 1.35);
    d.updateMatrix();
    this.pools.shadows.setMatrixAt(0, d.matrix);
    this.pools.shadows.count = 1;
    this.pools.shadows.instanceMatrix.needsUpdate = true;
  }

  _syncInstances() {
    const d = this._dummy;
    const p = this.player;

    // 1. Articulated player mesh (legs swing, arms hold swappable 3D gun, head tracks target, blink & recoil)
    const ud = this.playerMesh.userData;
    const speed = Math.hypot(p.vx, p.vz);
    const runAmt = Math.min(1, speed / 5.5);
    const swing = Math.sin(p.walkPhase) * 0.78 * runAmt;
    const bob = Math.abs(Math.sin(p.walkPhase)) * 0.13 * runAmt;
    const idleBreath = Math.sin(this.elapsed * 3.8) * 0.03 * (1 - runAmt);

    this.playerMesh.position.set(p.x, bob, p.z);
    // Legs face movement direction; upper body smoothly turns to aim at shot target while strafing!
    this.playerMesh.rotation.y = p.yaw;
    this.playerMesh.rotation.x = p.dashTime > 0 ? 0.32 : runAmt * 0.08;
    const stretch = p.dashTime > 0 ? 1.16 : 1.0;
    this.playerMesh.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));

    ud.legL.rotation.x = swing;
    ud.legR.rotation.x = -swing;

    let upperYaw = 0;
    if (p.aimHoldTimer > 0) {
      let diff = p.aimYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      upperYaw = diff * 0.85;
    }
    ud.bodyPivot.rotation.y += (upperYaw - ud.bodyPivot.rotation.y) * 0.35;
    ud.bodyPivot.position.y = idleBreath;

    // Slight upward tilt on head + dizzy wobble when stunned!
    ud.headPivot.rotation.x = -0.18 + Math.sin(p.walkPhase * 2) * 0.03 * runAmt;
    ud.headPivot.rotation.z = p.stunTimer > 0 ? Math.sin(this.elapsed * 28) * 0.32 : 0;
    const isBlinking = ((this.elapsed + 1.8) % 3.4) < 0.09;
    ud.eyesGroup.scale.y = isBlinking ? 0.12 : 1;

    // Arms & gun sway + recoil kick
    const gunSway = Math.cos(p.walkPhase) * 0.05 * runAmt;
    ud.armR.rotation.x = -1.32 + gunSway - p.gunRecoil * 1.1;
    ud.armL.rotation.x = -1.12 - gunSway * 0.7 - p.gunRecoil * 0.8;
    ud.gunPivot.position.z = 0.36 - p.gunRecoil;
    ud.gunPivot.rotation.x = -p.gunRecoil * 0.65;

    // Swap 3D gun geometry, scope & vest visuals only when loadout actually changes
    if (ud.currentGunId !== p.gun.id) {
      ud.currentGunId = p.gun.id;
      const gId = ud.gunModels.geos[p.gun.id] ? p.gun.id : 'm416';
      ud.gunMesh.geometry = ud.gunModels.geos[gId];
      ud.muzzleFlash.position.z = ud.gunModels.muzzleZ[gId];
      ud.scopeMesh.visible = p.gear.scope >= 0 && gId !== 'awm' && gId !== 'kar98k' && gId !== 'dp28';
    }
    if (ud.currentScopeTier !== p.gear.scope) {
      ud.currentScopeTier = p.gear.scope;
      ud.scopeMesh.visible = p.gear.scope >= 0 && p.gun.id !== 'awm' && p.gun.id !== 'kar98k' && p.gun.id !== 'dp28';
      if (p.gear.scope >= 0) ud.scopeMat.color.setHex(RARITIES[p.gear.scope].hex);
    }
    if (ud.currentVestTier !== p.gear.vest) {
      ud.currentVestTier = p.gear.vest;
      ud.vestMesh.visible = p.gear.vest >= 0;
      if (p.gear.vest >= 0) ud.vestMat.color.setHex(RARITIES[p.gear.vest].hex);
    }

    // Muzzle flash on shot
    ud.muzzleFlash.visible = p.muzzleTimer > 0;
    if (p.muzzleTimer > 0) {
      const fs = 0.75 + Math.random() * 0.65;
      ud.muzzleFlash.scale.set(fs, fs, fs);
      ud.muzzleFlash.rotation.z = Math.random() * Math.PI;
    }

    // Hurt invulnerability blink
    const hurtBlink = p.iFrames > 0 && Math.floor(p.iFrames * 22) % 2 === 0;
    ud.sharedMat.color.setHex(hurtBlink ? 0xff9999 : 0xffffff);

    // 1b. League-of-Legends-style overhead bar (Level crest + segmented HP + XP bar)
    const showHpBar = this.state !== 'menu' && this.state !== 'gameover';
    this.pools.hpBarGroup.visible = showHpBar;
    if (showHpBar) {
      const hpRatio = Math.max(0.001, Math.min(1, p.hp / Math.max(1, p.maxHp)));
      const xpRatio = this.xp / Math.max(1, this.xpToNext);
      const critPulse = hpRatio <= 0.3 ? 1 + Math.sin(this.elapsed * 14) * 0.08 : 1;
      const luPop = this.levelUpFxTimer > 0.9 ? 1 + (this.levelUpFxTimer - 0.9) * 0.7 : 1;
      const sc = critPulse * luPop;
      this.pools.hpBarGroup.position.set(p.x, bob + 2.38, p.z);
      this.pools.hpBarGroup.quaternion.copy(this.camera.quaternion);
      this.pools.hpBarGroup.scale.set(sc, sc, 1);
      this.pools.updateOverheadBar(this.level, p.hp, p.maxHp, xpRatio);
    }

    // 2. Dynamic shadows + Enemies (grouped into 4 InstancedMeshes)
    let shadowCount = 0;
    const shadowMesh = this.pools.shadows;
    d.position.set(p.x, 0.09, p.z);
    d.rotation.set(0, 0, 0);
    d.scale.set(1.35, 1, 1.35);
    d.updateMatrix();
    shadowMesh.setMatrixAt(shadowCount++, d.matrix);

    this._kindCounters.fill(0);
    for (let i = 0; i < this.enemyCount; i++) {
      const e = this.enemies[i];
      const slot = this._kindCounters[e.kind]++;
      const mesh = this.pools.enemies[e.kind];

      let y = 0;
      let sx = 1;
      let sy = 1;
      let sz = 1;
      if (e.kind === ENEMY_KIND.SLIME) {
        const s = Math.sin(e.phase);
        y = Math.max(0, s) * 0.28;
        sy = 0.88 + s * 0.16;
        sx = sz = 1.08 - s * 0.09;
      } else if (e.kind === ENEMY_KIND.BAT) {
        y = 1.25 + Math.sin(e.phase * 0.6) * 0.22;
        sy = 0.8 + Math.sin(e.phase) * 0.35;
      } else if (e.kind === ENEMY_KIND.GOLEM) {
        y = Math.abs(Math.sin(e.phase)) * 0.12;
      } else {
        sx = sy = sz = e.bossScale;
        y = Math.abs(Math.sin(e.phase)) * 0.18 * e.bossScale;
        if (e.tpTimer > 0) {
          sx *= 0.62;
          sz *= 0.62;
          sy *= 1.38;
        } else if (e.chargeWindup > 0) {
          sx *= 1.22;
          sz *= 1.22;
          sy *= 0.76;
        }
      }

      const kbHop = e.kbTimer > 0 && e.kind !== ENEMY_KIND.BOSS ? e.kbTimer * 1.15 : 0;
      d.position.set(e.x, y + kbHop, e.z);
      d.rotation.set(0, e.yaw, e.kind === ENEMY_KIND.GOLEM ? Math.sin(e.phase) * 0.06 : 0);
      d.scale.set(sx, sy, sz);
      d.updateMatrix();
      mesh.setMatrixAt(slot, d.matrix);
      const baseCol = e.kind === ENEMY_KIND.BOSS ? this._bossColors[e.bossTier] : this._baseColors[e.kind];
      const windupFlash = e.kind === ENEMY_KIND.BOSS && (e.tpTimer > 0 || e.chargeWindup > 0) && Math.floor(this.elapsed * 18) % 2 === 0;
      mesh.setColorAt(slot, e.hitFlash > 0 || windupFlash ? this._flashColor : baseCol);

      if (shadowCount < LIMITS.dynamicShadows && Math.abs(e.x - p.x) < 34 && Math.abs(e.z - p.z) < 28) {
        const ss = e.shadowScale * (1 - y * 0.08);
        d.position.set(e.x, 0.09, e.z);
        d.rotation.set(0, 0, 0);
        d.scale.set(ss, 1, ss);
        d.updateMatrix();
        shadowMesh.setMatrixAt(shadowCount++, d.matrix);
      }
    }

    for (let k = 0; k < 4; k++) {
      const m = this.pools.enemies[k];
      m.count = this._kindCounters[k];
      if (m.count > 0) {
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
      }
    }
    shadowMesh.count = shadowCount;
    shadowMesh.instanceMatrix.needsUpdate = true;

    // 3. Bullets (per-instance gun color & tracer scale)
    const bMesh = this.pools.bullets;
    for (let i = 0; i < this.bulletCount; i++) {
      const b = this.bullets[i];
      d.position.set(b.x, 0.88, b.z);
      d.rotation.set(0, b.yaw, 0);
      d.scale.set(b.sx, b.sy, b.sz);
      d.updateMatrix();
      bMesh.setMatrixAt(i, d.matrix);
      this._color.setHex(b.colorHex);
      bMesh.setColorAt(i, this._color);
    }
    bMesh.count = this.bulletCount;
    if (bMesh.count > 0) {
      bMesh.instanceMatrix.needsUpdate = true;
      if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
    }

    // 4. Orbiting Crystals + subtle ground ring
    const oMesh = this.pools.orbs;
    const oRing = this.pools.orbitRing;
    const orbLv = p.weapons.orbit;
    if (orbLv > 0) {
      const counts = [2, 3, 4, 5, 6, 8];
      const radii = [2.65, 2.85, 3.25, 3.55, 3.85, 4.25];
      const idx = Math.min(orbLv - 1, 5);
      const n = counts[idx];
      const r = radii[idx];
      const sc = 0.96 + idx * 0.12;
      for (let i = 0; i < n; i++) {
        const a = this.orbitAngle + (i * Math.PI * 2) / n;
        d.position.set(p.x + Math.cos(a) * r, 0.98 + Math.sin(this.elapsed * 5 + i) * 0.16, p.z + Math.sin(a) * r);
        d.rotation.set(this.elapsed * 4.5, a, this.elapsed * 3.5);
        d.scale.set(sc, sc, sc);
        d.updateMatrix();
        oMesh.setMatrixAt(i, d.matrix);
      }
      oMesh.count = n;
      oMesh.instanceMatrix.needsUpdate = true;
      oRing.visible = true;
      oRing.position.set(p.x, 0.08, p.z);
      oRing.scale.set(r, r, 1);
    } else {
      oMesh.count = 0;
      oRing.visible = false;
    }

    // 5. XP Gems (luminous spinning energy crystals with halo ring)
    const gMesh = this.pools.gems;
    for (let i = 0; i < this.gemCount; i++) {
      const g = this.gems[i];
      const tier = g.value >= 35 ? 2 : g.value >= 18 ? 1 : 0;
      const baseSc = tier === 2 ? 1.34 : tier === 1 ? 1.12 : 0.94;
      const sc = baseSc * (1 + Math.sin(g.phase * 1.7) * 0.07);
      d.position.set(g.x, 0.68 + Math.sin(g.phase) * 0.16, g.z);
      d.rotation.set(0, g.phase * 2.1, 0);
      d.scale.set(sc, sc, sc);
      d.updateMatrix();
      gMesh.setMatrixAt(i, d.matrix);
      gMesh.setColorAt(i, this._gemColors[tier]);
    }
    gMesh.count = this.gemCount;
    if (gMesh.count > 0) {
      gMesh.instanceMatrix.needsUpdate = true;
      if (gMesh.instanceColor) gMesh.instanceColor.needsUpdate = true;
    }

    // 6. Healing Hearts
    const hMesh = this.pools.hearts;
    for (let i = 0; i < this.heartCount; i++) {
      const h = this.hearts[i];
      const pulse = 1 + Math.sin(h.phase * 1.4) * 0.14;
      d.position.set(h.x, 0.58 + Math.sin(h.phase) * 0.14, h.z);
      d.rotation.set(0, h.phase, 0);
      d.scale.set(pulse, pulse, pulse);
      d.updateMatrix();
      hMesh.setMatrixAt(i, d.matrix);
    }
    hMesh.count = this.heartCount;
    if (hMesh.count > 0) hMesh.instanceMatrix.needsUpdate = true;

    // 7. Particles
    const ptMesh = this.pools.particles;
    for (let i = 0; i < this.particleCount; i++) {
      const pt = this.particles[i];
      const s = pt.size * Math.max(0.05, pt.life / pt.maxLife);
      d.position.set(pt.x, pt.y, pt.z);
      d.rotation.set(pt.life * 8, pt.life * 6, 0);
      d.scale.set(s, s, s);
      d.updateMatrix();
      ptMesh.setMatrixAt(i, d.matrix);
      this._color.setHex(pt.colorHex);
      ptMesh.setColorAt(i, this._color);
    }
    ptMesh.count = this.particleCount;
    if (ptMesh.count > 0) {
      ptMesh.instanceMatrix.needsUpdate = true;
      if (ptMesh.instanceColor) ptMesh.instanceColor.needsUpdate = true;
    }

    // 8. Lightning Bolts
    const lMesh = this.pools.bolts;
    for (let i = 0; i < this.boltCount; i++) {
      const b = this.bolts[i];
      const t = b.life / b.maxLife;
      const w = 0.35 + t * 1.25;
      d.position.set(b.x, 0, b.z);
      d.rotation.set(0, t * 5, 0);
      d.scale.set(w, 1, w);
      d.updateMatrix();
      lMesh.setMatrixAt(i, d.matrix);
    }
    lMesh.count = this.boltCount;
    if (lMesh.count > 0) lMesh.instanceMatrix.needsUpdate = true;

    // 9. Ground Loot: Real 3D spinning guns & distinct attachments + rarity ground rings & beams
    const lg = this.pools.lootGuns;
    const gunCounts = Object.create(null);
    for (const id of GUN_IDS) gunCounts[id] = 0;
    const mkMesh = this.pools.lootMedkits;
    const vsMesh = this.pools.lootVests;
    const scMesh = this.pools.lootScopes;
    const atMesh = this.pools.lootAtts;
    const rgMesh = this.pools.lootRings;
    const bmMesh = this.pools.lootBeams;
    let mkC = 0;
    let vsC = 0;
    let scC = 0;
    let atC = 0;
    let rgC = 0;
    let bmC = 0;

    for (let i = 0; i < this.lootCount; i++) {
      const it = this.loot[i];
      // Blink rapidly in the final 8 seconds before expiring (60s despawn timer)
      if (it.life < 8 && Math.floor(it.life * (it.life < 3 ? 14 : 7)) % 2 === 0) continue;
      const col = it.kind === 'medkit' ? this._medkitColor : this._rarityColors[it.tier];
      const isGun = it.kind === 'gun';
      const hoverY = (isGun ? 0.85 : 0.62) + Math.sin(it.phase) * 0.14;

      if (isGun) {
        const gId = lg[it.itemId] ? it.itemId : 'm416';
        const c = gunCounts[gId];
        if (c < 24) {
          d.position.set(it.x, hoverY, it.z);
          // Tilted hero showcase spin so the weapon silhouette reads instantly!
          d.rotation.set(0.32, it.phase * 1.15, 0.42);
          const sc =
            gId === 'awm' ? 1.55 : gId === 'kar98k' ? 1.7 : gId === 'dp28' ? 1.75 : gId === 'vector' ? 2.15 : 1.9;
          d.scale.set(sc, sc, sc);
          d.updateMatrix();
          lg[gId].setMatrixAt(c, d.matrix);
          gunCounts[gId] = c + 1;
        }
      } else if (it.kind === 'medkit') {
        if (mkC < 28) {
          d.position.set(it.x, hoverY, it.z);
          d.rotation.set(0.18, it.phase * 0.9, 0);
          d.scale.set(1.05, 1.05, 1.05);
          d.updateMatrix();
          mkMesh.setMatrixAt(mkC++, d.matrix);
        }
      } else if (it.itemId === 'vest') {
        if (vsC < 28) {
          d.position.set(it.x, hoverY + 0.06, it.z);
          d.rotation.set(0, it.phase * 1.0, 0);
          d.scale.set(1.15, 1.15, 1.15);
          d.updateMatrix();
          vsMesh.setMatrixAt(vsC, d.matrix);
          vsMesh.setColorAt(vsC++, col);
        }
      } else if (it.itemId === 'scope') {
        if (scC < 28) {
          d.position.set(it.x, hoverY, it.z);
          d.rotation.set(0.28, it.phase * 1.2, 0.18);
          d.scale.set(1.25, 1.25, 1.25);
          d.updateMatrix();
          scMesh.setMatrixAt(scC, d.matrix);
          scMesh.setColorAt(scC++, col);
        }
      } else if (atC < 56) {
        d.position.set(it.x, hoverY, it.z);
        d.rotation.set(0.2, it.phase * 1.15, 0.28);
        d.scale.set(1.15, 1.15, 1.15);
        d.updateMatrix();
        atMesh.setMatrixAt(atC, d.matrix);
        atMesh.setColorAt(atC++, col);
      }

      // Skip far off-screen ground rings & vertical beams to cut transparent overdraw
      if (Math.abs(it.x - p.x) < 44 && Math.abs(it.z - p.z) < 36) {
        const ringPulse = (isGun ? 1.28 : 0.95) + Math.sin(it.phase * 2.0) * 0.08;
        d.position.set(it.x, 0.08, it.z);
        d.rotation.set(0, 0, 0);
        d.scale.set(ringPulse, 1, ringPulse);
        d.updateMatrix();
        rgMesh.setMatrixAt(rgC, d.matrix);
        rgMesh.setColorAt(rgC++, col);

        // Only show tall vertical light beams on Medkits, Rare+ guns, or Epic+ attachments (reduces visual noise!)
        const showBeam = it.kind === 'medkit' || (isGun && it.tier >= 1) || it.tier >= 2;
        if (showBeam) {
          const beamH = (isGun ? 0.95 : 0.6) + it.tier * 0.2;
          d.position.set(it.x, 0.08, it.z);
          d.rotation.set(0, it.phase * 0.3, 0);
          d.scale.set(isGun ? 0.95 : 0.68, beamH, isGun ? 0.95 : 0.68);
          d.updateMatrix();
          bmMesh.setMatrixAt(bmC, d.matrix);
          bmMesh.setColorAt(bmC++, col);
        }
      }
    }

    for (const id of GUN_IDS) {
      lg[id].count = gunCounts[id];
      if (gunCounts[id] > 0) lg[id].instanceMatrix.needsUpdate = true;
    }
    mkMesh.count = mkC;
    if (mkC > 0) mkMesh.instanceMatrix.needsUpdate = true;
    vsMesh.count = vsC;
    if (vsC > 0) {
      vsMesh.instanceMatrix.needsUpdate = true;
      vsMesh.instanceColor.needsUpdate = true;
    }
    scMesh.count = scC;
    if (scC > 0) {
      scMesh.instanceMatrix.needsUpdate = true;
      scMesh.instanceColor.needsUpdate = true;
    }
    atMesh.count = atC;
    if (atC > 0) {
      atMesh.instanceMatrix.needsUpdate = true;
      atMesh.instanceColor.needsUpdate = true;
    }
    rgMesh.count = rgC;
    if (rgC > 0) {
      rgMesh.instanceMatrix.needsUpdate = true;
      rgMesh.instanceColor.needsUpdate = true;
    }
    bmMesh.count = bmC;
    if (bmC > 0) {
      bmMesh.instanceMatrix.needsUpdate = true;
      bmMesh.instanceColor.needsUpdate = true;
    }

    // 10. PUBG Airdrop Supply Crates
    for (let i = 0; i < this.airdrops.length; i++) {
      const ad = this.airdrops[i];
      const visual = this.pools.airdrops[i];
      visual.root.visible = ad.active;
      if (!ad.active) continue;
      visual.root.position.set(ad.x, 0, ad.z);
      visual.crate.position.y = ad.y;
      visual.crate.rotation.z = ad.landed ? 0 : Math.sin(ad.phase * 0.9) * 0.14;
      visual.chute.visible = !ad.landed;
      visual.smoke.visible = ad.landed;
      const pulse = 1 + Math.sin(ad.phase * 2.2) * 0.14;
      visual.ring.scale.set(pulse, pulse, 1);
    }

    // 11. Cargo Plane + Ground Shadow
    const pl = this.plane;
    if (this.pools.planeMesh) {
      this.pools.planeMesh.visible = pl.active;
      this.pools.planeShadow.visible = pl.active;
      if (pl.active) {
        this.pools.planeMesh.position.set(pl.x, pl.y, pl.z);
        this.pools.planeMesh.rotation.set(0, pl.yaw, Math.sin(this.elapsed * 2.4) * 0.05);
        this.pools.planeShadow.position.set(pl.x + 2.5, 0.11, pl.z + 2.0);
      }
    }

    // 12. Boss enemy orbs & ground telegraph rings (per-instance tinted!)
    const eoMesh = this.pools.enemyOrbs;
    for (let i = 0; i < this.enemyOrbCount; i++) {
      const o = this.enemyOrbs[i];
      const pulse = 0.92 + Math.sin(this.elapsed * 16 + i) * 0.14;
      d.position.set(o.x, 0.9, o.z);
      d.rotation.set(this.elapsed * 6, this.elapsed * 5, 0);
      d.scale.set(pulse, pulse, pulse);
      d.updateMatrix();
      eoMesh.setMatrixAt(i, d.matrix);
      this._color.setHex(o.color || 0xff2a6d);
      eoMesh.setColorAt(i, this._color);
    }
    eoMesh.count = this.enemyOrbCount;
    if (eoMesh.count > 0) {
      eoMesh.instanceMatrix.needsUpdate = true;
      if (eoMesh.instanceColor) eoMesh.instanceColor.needsUpdate = true;
    }

    const moMesh = this.pools.meteorOuters;
    const miMesh = this.pools.meteorInners;
    for (let i = 0; i < this.meteorCount; i++) {
      const mt = this.meteors[i];
      const progress = Math.max(0.05, 1 - mt.timer / Math.max(0.01, mt.maxTimer));
      this._color.setHex(mt.color || 0xff0055);
      d.position.set(mt.x, 0.11, mt.z);
      d.rotation.set(0, 0, 0);
      d.scale.set(mt.radius, 1, mt.radius);
      d.updateMatrix();
      moMesh.setMatrixAt(i, d.matrix);
      moMesh.setColorAt(i, this._color);

      const ir = mt.radius * progress;
      d.position.set(mt.x, 0.1, mt.z);
      d.scale.set(ir, 1, ir);
      d.updateMatrix();
      miMesh.setMatrixAt(i, d.matrix);
      miMesh.setColorAt(i, this._color);
    }
    moMesh.count = this.meteorCount;
    miMesh.count = this.meteorCount;
    if (this.meteorCount > 0) {
      moMesh.instanceMatrix.needsUpdate = true;
      miMesh.instanceMatrix.needsUpdate = true;
      if (moMesh.instanceColor) moMesh.instanceColor.needsUpdate = true;
      if (miMesh.instanceColor) miMesh.instanceColor.needsUpdate = true;
    }

    // 13. Per-Boss overhead HP bars
    const bossBars = this.pools.bossBars;
    let bbIdx = 0;
    if (showHpBar && this._kindAlive[ENEMY_KIND.BOSS] > 0) {
      for (let i = 0; i < this.enemyCount && bbIdx < bossBars.length; i++) {
        const e = this.enemies[i];
        if (e.kind !== ENEMY_KIND.BOSS) continue;
        const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
        const bar = bossBars[bbIdx++];
        const label = bt.isSuper
          ? `☠️ Ω · PHA ${e.superPhase}/3`
          : e.isLegend
            ? `👑 ${bt.roman} · ${bt.name.replace('Vệ Thần ', '')}`
            : `BẬC ${bt.roman} · ${bt.name.replace('Vệ Thần ', '')}`;
        bar.update(label, e.hp, e.maxHp, bt.css, e.isLegend, Boolean(bt.isSuper), e.armorTimer > 0);
        const barY = 3.15 * e.bossScale + 0.55;
        const barSc = Math.min(1.55, 0.96 + (e.bossScale - 1) * 0.42);
        bar.mesh.position.set(e.x, barY, e.z);
        bar.mesh.quaternion.copy(this.camera.quaternion);
        bar.mesh.scale.set(barSc, barSc, 1);
        bar.mesh.visible = true;
      }
    }
    for (let i = bbIdx; i < bossBars.length; i++) {
      bossBars[i].mesh.visible = false;
    }
  }

  _buildPerfSnapshot() {
    return {
      fps: this.fps,
      calls: this.lastDrawCalls,
      tris: this.lastTriangles,
      enemies: this.enemyCount,
      dpr: this.currentDpr,
      quality: this.preset.id,
    };
  }

  _computeCombatSummary() {
    const p = this.player;
    const gun = GUNS[p.gun.id] || GUNS.m416;
    const rar = RARITIES[p.gun.tier] || RARITIES[0];
    const lvIdx = Math.min(Math.max(0, p.weapons.bow - 1), 5);
    const lvDmg = [1.0, 1.18, 1.22, 1.28, 1.62, 1.75][lvIdx];
    const lvRate = [1.0, 1.0, 1.18, 1.18, 1.35, 1.4][lvIdx];
    const lvExtra = [0, 1, 1, 2, 2, 3][lvIdx];
    const lvPierce = [0, 0, 0, 1, 1, 2][lvIdx];

    const muzDmg = p.gear.muzzle >= 0 ? 1 + ATTACHMENTS.muzzle.dmgBonus[p.gear.muzzle] : 1;
    const magRate = p.gear.mag >= 0 ? 1 + ATTACHMENTS.mag.rateBonus[p.gear.mag] : 1;
    const magExtra = p.gear.mag >= 0 ? ATTACHMENTS.mag.extraPellets[p.gear.mag] : 0;
    const scpCrit = p.gear.scope >= 0 ? ATTACHMENTS.scope.critChance[p.gear.scope] : 0;
    const apPierce = p.gear.ap >= 0 ? ATTACHMENTS.ap.pierceBonus[p.gear.ap] : 0;
    const vestRed = p.gear.vest >= 0 ? ATTACHMENTS.vest.reduction[p.gear.vest] : 0;
    const levelCrit = Math.min(0.25, Math.floor((this.level - 1) / 2) * 0.01);

    const plusDmg = 1 + (p.gun.plus || 0) * 0.12;
    const plusRate = 1 + (p.gun.plus || 0) * 0.05;
    const gunDmg = Math.round(gun.damage * rar.dmgMult * lvDmg * muzDmg * plusDmg * p.stats.damageMult);
    const dmgBonusPct = Math.round((lvDmg * muzDmg * plusDmg * p.stats.damageMult - 1) * 100);
    const rateBonusPct = Math.round(((rar.rateMult * lvRate * magRate * plusRate) / p.stats.cooldownMult - 1) * 100);
    const extraPellets = lvExtra + magExtra;
    const critPct = Math.round(Math.min(1, gun.critBonus + levelCrit + scpCrit) * 100);
    const pierce = gun.pierce + lvPierce + apPierce;
    const armorPct = Math.round(vestRed * 100);
    const cdrPct = Math.round((1 - p.stats.cooldownMult) * 100);
    const lifestealPct = Math.round((p.stats.lifesteal || 0) * 100);
    return { gunDmg, dmgBonusPct, rateBonusPct, extraPellets, critPct, pierce, armorPct, cdrPct, lifestealPct };
  }

  _emitHud(force) {
    if (!force && this.state !== 'playing') return;
    const p = this.player;
    // Prioritize Super Boss Ω, then combined Legendary Resurrection 5-Boss bar, then regular Boss
    let boss = null;
    if (this._kindAlive[ENEMY_KIND.BOSS] > 0) {
      let legHp = 0;
      let legMax = 0;
      let legCount = 0;
      for (let i = 0; i < this.enemyCount; i++) {
        const e = this.enemies[i];
        if (e.kind !== ENEMY_KIND.BOSS) continue;
        const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
        if (bt.isSuper) {
          boss = {
            hp: e.hp,
            maxHp: e.maxHp,
            name: `☠️ SIÊU BOSS · ${bt.name} [PHA ${e.superPhase}/3]`,
            css: bt.css,
            isSuper: true,
            isLegend: false,
          };
          break;
        }
        if (e.isLegend) {
          legHp += Math.max(0, e.hp);
          legMax += Math.max(1, e.maxHp);
          legCount++;
        } else if (!boss) {
          boss = { hp: e.hp, maxHp: e.maxHp, name: `BẬC ${bt.roman} · ${bt.name}`, css: bt.css, isSuper: false, isLegend: false };
        }
      }
      if ((!boss || !boss.isSuper) && legCount > 0) {
        boss = {
          hp: legHp,
          maxHp: legMax,
          name: `👑 HỒI SINH HUYỀN THOẠI · CÒN ${legCount}/${Math.max(5, this.legendTotal || 5)} BOSS`,
          css: 'linear-gradient(90deg, #f59e0b, #fbbf24, #ef4444)',
          isSuper: false,
          isLegend: true,
        };
      }
    }
    // Nearby swappable gun
    let nearbyGun = null;
    if (this.nearbyGunIdx >= 0 && this.nearbyGunIdx < this.lootCount) {
      const it = this.loot[this.nearbyGunIdx];
      if (it.kind === 'gun') {
        const g = GUNS[it.itemId];
        const rar = RARITIES[it.tier];
        nearbyGun = {
          name: g.name,
          label: g.label,
          icon: g.icon,
          rarityName: rar.name,
          rarityCss: rar.css,
          desc: g.desc,
        };
      }
    }

    // Nearest active airdrop (or incoming cargo plane drop point) compass info
    let airdrop = null;
    let bestAdDist = Infinity;
    for (let i = 0; i < this.airdrops.length; i++) {
      const ad = this.airdrops[i];
      if (!ad.active) continue;
      const dx = ad.x - p.x;
      const dz = ad.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < bestAdDist) {
        bestAdDist = dist;
        airdrop = { dist: Math.round(dist), angle: Math.atan2(dz, dx), status: ad.landed ? 'landed' : 'falling' };
      }
    }
    if (!airdrop && this.plane.active && !this.plane.dropped) {
      const dx = this.plane.dropX - p.x;
      const dz = this.plane.dropZ - p.z;
      airdrop = { dist: Math.round(Math.hypot(dx, dz)), angle: Math.atan2(dz, dx), status: 'plane' };
    }

    this.cb.onHud?.({
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      stage: boss && boss.isSuper ? 'Ω' : boss && boss.isLegend ? '★' : String(this.bossCountSpawned + 1),
      elapsed: this.elapsed,
      kills: this.kills,
      dashRatio: p.dashMaxCd > 0 ? 1 - p.dashCd / p.dashMaxCd : 1,
      dashCd: p.dashCd,
      dashMaxCd: Math.max(0.65, 2.2 * p.stats.cooldownMult),
      summary: this._computeCombatSummary(),
      surrounded: this.surroundedTimer > 0 && p.dashCd <= 0,
      stunned: p.stunTimer > 0,
      boostTimer: p.boostTimer,
      gun: p.gun,
      gear: p.gear,
      nearbyGun,
      airdrop,
      weapons: p.weapons,
      boss,
      bestTime: this.save.bestTime,
      bestKills: this.save.bestKills,
    });
  }

  /**
   * Draws a crisp, zero-allocation PUBG-style full-arena minimap onto a 2D canvas.
   * Scales markers automatically for both the corner minimap (~152px) and centered full map (~440px).
   */
  drawMinimap(ctx, size) {
    const half = size * 0.5;
    const isLarge = size >= 300;
    const k = size / 152;
    const pad = Math.round(7 * k);
    const scale = (half - pad) / ARENA_RADIUS;
    const toX = (wx) => half + wx * scale;
    const toY = (wz) => half + wz * scale;

    ctx.clearRect(0, 0, size, size);

    // Circular meadow backdrop
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2 * k, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = isLarge ? 'rgba(15, 32, 24, 0.92)' : 'rgba(20, 42, 30, 0.86)';
    ctx.fillRect(0, 0, size, size);

    // Playable safe-zone grass disc
    ctx.fillStyle = 'rgba(72, 134, 62, 0.65)';
    ctx.beginPath();
    ctx.arc(half, half, ARENA_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();

    // Tactical grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(half, 0);
    ctx.lineTo(half, size);
    ctx.moveTo(0, half);
    ctx.lineTo(size, half);
    if (isLarge) {
      const q = size * 0.25;
      ctx.moveTo(q, 0);
      ctx.lineTo(q, size);
      ctx.moveTo(size - q, 0);
      ctx.lineTo(size - q, size);
      ctx.moveTo(0, q);
      ctx.lineTo(size, q);
      ctx.moveTo(0, size - q);
      ctx.lineTo(size, size - q);
    }
    ctx.stroke();

    // Central sanctuary landmark ring
    ctx.fillStyle = 'rgba(218, 211, 184, 0.48)';
    ctx.beginPath();
    ctx.arc(half, half, 9 * scale, 0, Math.PI * 2);
    ctx.fill();

    // On expanded center map, show subtle static cover dots (pillars/trees/rocks)
    if (isLarge) {
      ctx.fillStyle = 'rgba(30, 58, 36, 0.55)';
      const cols = this.world.colliders;
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        ctx.beginPath();
        ctx.arc(toX(c.x), toY(c.z), Math.max(2, c.r * scale), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Cyan safe-zone arena border
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(2, 2 * k * 0.7);
    ctx.beginPath();
    ctx.arc(half, half, ARENA_RADIUS * scale, 0, Math.PI * 2);
    ctx.stroke();

    // Plane dashed flight path & predicted drop X
    const pl = this.plane;
    if (pl.active) {
      ctx.save();
      ctx.setLineDash([5 * k, 5 * k]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(1.5, 1.4 * k * 0.75);
      ctx.beginPath();
      ctx.moveTo(toX(pl.startX), toY(pl.startZ));
      ctx.lineTo(toX(pl.endX), toY(pl.endZ));
      ctx.stroke();
      ctx.restore();

      if (!pl.dropped) {
        const dx = toX(pl.dropX);
        const dy = toY(pl.dropZ);
        const xr = 3.8 * k * 0.85;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = Math.max(2, 1.8 * k * 0.75);
        ctx.beginPath();
        ctx.moveTo(dx - xr, dy - xr);
        ctx.lineTo(dx + xr, dy + xr);
        ctx.moveTo(dx + xr, dy - xr);
        ctx.lineTo(dx - xr, dy + xr);
        ctx.stroke();
      }
    }

    // Ground loot dots (highlight Medkits brightly when HP <= 40%!)
    const lowHp = this.player.hp / Math.max(1, this.player.maxHp) <= 0.4;
    const lootDot = isLarge ? 6 : 3;
    const lootHalf = lootDot * 0.5;
    for (let i = 0; i < this.lootCount; i++) {
      const it = this.loot[i];
      if (!isLarge && it.kind === 'att' && it.tier === 0) continue;
      if (it.kind === 'medkit') {
        if (!isLarge && !lowHp) continue;
        const mx = toX(it.x);
        const my = toY(it.z);
        if (lowHp) {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#ef4444';
          ctx.lineWidth = isLarge ? 2 : 1.5;
          const r = isLarge ? 5 : 3.4;
          ctx.beginPath();
          ctx.arc(mx, my, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = '#fb7185';
          ctx.fillRect(mx - lootHalf, my - lootHalf, lootDot, lootDot);
        }
        continue;
      }
      ctx.fillStyle = RARITIES[it.tier].css;
      ctx.fillRect(toX(it.x) - lootHalf, toY(it.z) - lootHalf, lootDot, lootDot);
    }

    // Enemies
    const step = this.enemyCount > 220 && !isLarge ? 2 : 1;
    const eDot = isLarge ? 3.6 : 2;
    const eHalf = eDot * 0.5;
    ctx.fillStyle = 'rgba(248, 113, 113, 0.74)';
    for (let i = 0; i < this.enemyCount; i += step) {
      const e = this.enemies[i];
      if (e.kind === ENEMY_KIND.BOSS) continue;
      ctx.fillRect(toX(e.x) - eHalf, toY(e.z) - eHalf, eDot, eDot);
    }
    // Always draw bosses prominently
    if (this._kindAlive[ENEMY_KIND.BOSS] > 0) {
      const br = isLarge ? 8 : 4.2;
      for (let i = 0; i < this.enemyCount; i++) {
        const e = this.enemies[i];
        if (e.kind !== ENEMY_KIND.BOSS) continue;
        const bx = toX(e.x);
        const by = toY(e.z);
        ctx.fillStyle = '#e11d48';
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = isLarge ? 2.5 : 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Airdrops (bright pulsing red/gold PUBG crate markers)
    const p = this.player;
    const pulse = (Math.sin(this.elapsed * 6) + 1) * 0.5;
    const adHalf = isLarge ? 7 : 4;
    for (let i = 0; i < this.airdrops.length; i++) {
      const ad = this.airdrops[i];
      if (!ad.active) continue;
      const ax = toX(ad.x);
      const ay = toY(ad.z);
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.4 + pulse * 0.6})`;
      ctx.lineWidth = isLarge ? 2.8 : 2;
      ctx.beginPath();
      ctx.arc(ax, ay, (isLarge ? 11 : 5.5) + pulse * (isLarge ? 8 : 4), 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = isLarge ? 2.5 : 1.8;
      ctx.fillRect(ax - adHalf, ay - adHalf, adHalf * 2, adHalf * 2);
      ctx.strokeRect(ax - adHalf, ay - adHalf, adHalf * 2, adHalf * 2);

      if (isLarge) {
        const dist = Math.round(Math.hypot(ad.x - p.x, ad.z - p.z));
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(`THÍNH ${dist}m`, ax, ay - 14);
      }
    }

    // Flying Cargo Plane icon
    if (pl.active) {
      const ps = isLarge ? 1.85 : 1;
      ctx.save();
      ctx.translate(toX(pl.x), toY(pl.z));
      ctx.rotate(Math.atan2(pl.dirZ, pl.dirX));
      ctx.scale(ps, ps);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.lineTo(-2, -2);
      ctx.lineTo(-1, -6.5);
      ctx.lineTo(-3, -6.5);
      ctx.lineTo(-4.2, -1.5);
      ctx.lineTo(-6.5, -2.5);
      ctx.lineTo(-6.5, 2.5);
      ctx.lineTo(-4.2, 1.5);
      ctx.lineTo(-3, 6.5);
      ctx.lineTo(-1, 6.5);
      ctx.lineTo(-2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Player directional arrow
    const as = isLarge ? 1.7 : 1;
    ctx.save();
    ctx.translate(toX(p.x), toY(p.z));
    ctx.rotate(Math.atan2(p.facingZ, p.facingX));
    ctx.scale(as, as);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-4.5, -4);
    ctx.lineTo(-2.5, 0);
    ctx.lineTo(-4.5, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Outer tactical compass bezel
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.lineWidth = isLarge ? 3 : 2;
    ctx.beginPath();
    ctx.arc(half, half, half - 2 * k, 0, Math.PI * 2);
    ctx.stroke();
  }

  /**
   * Saves the active run snapshot to localStorage so reloading for a new app version
   * (or reopening the tab) seamlessly resumes right where the player left off.
   */
  saveSession(autoResume = false) {
    if (this._updatingReload && !autoResume) return false;
    if (autoResume) this._updatingReload = true;
    if (this.state !== 'playing' && this.state !== 'paused' && this.state !== 'levelup') return false;
    try {
      const p = this.player;
      const lootSnap = [];
      for (let i = 0; i < this.lootCount; i++) {
        const it = this.loot[i];
        lootSnap.push([it.kind, it.itemId, it.tier, Math.round(it.x * 10) / 10, Math.round(it.z * 10) / 10]);
      }
      const adSnap = [];
      for (let i = 0; i < this.airdrops.length; i++) {
        const ad = this.airdrops[i];
        if (!ad.active) continue;
        adSnap.push({
          x: Math.round(ad.x * 10) / 10,
          z: Math.round(ad.z * 10) / 10,
          y: Math.round(ad.y * 10) / 10,
          landed: ad.landed,
        });
      }
      // Save bosses + up to 60 nearest regular enemies
      const enemySnap = [];
      for (let i = 0; i < this.enemyCount && enemySnap.length < 64; i++) {
        const e = this.enemies[i];
        if (e.kind === ENEMY_KIND.BOSS || enemySnap.length < 48) {
          enemySnap.push([
            e.kind,
            Math.round(e.x * 10) / 10,
            Math.round(e.z * 10) / 10,
            Math.round(e.hp),
            Math.round(e.maxHp),
            e.bossTier,
          ]);
        }
      }
      const payload = {
        v: 1,
        savedAt: Date.now(),
        autoResume,
        elapsed: Math.round(this.elapsed * 10) / 10,
        kills: this.kills,
        level: this.level,
        xp: Math.round(this.xp),
        xpToNext: this.xpToNext,
        nextBossTime: this.nextBossTime,
        bossCountSpawned: this.bossCountSpawned,
        nextSuperBossTime: this.nextSuperBossTime,
        superBossCountSpawned: this.superBossCountSpawned,
        nextLegendTime: this.nextLegendTime,
        legendCountSpawned: this.legendCountSpawned,
        nextAirdropTime: this.nextAirdropTime,
        player: {
          x: Math.round(p.x * 10) / 10,
          z: Math.round(p.z * 10) / 10,
          yaw: Math.round(p.yaw * 100) / 100,
          hp: Math.round(p.hp),
          maxHp: Math.round(p.maxHp),
          boostTimer: Math.round(p.boostTimer * 10) / 10,
          gun: { id: p.gun.id, tier: p.gun.tier, plus: p.gun.plus || 0 },
          gunPlus: { ...p.gunPlus },
          gear: { ...p.gear },
          weapons: { ...p.weapons },
          upgradeLevels: { ...p.upgradeLevels },
          stats: { ...p.stats },
          dashMaxCd: p.dashMaxCd,
        },
        loot: lootSnap,
        airdrops: adSnap,
        enemies: enemySnap,
        // Preserve active Level-Up or Airdrop Crate modal choices across update/reload!
        pendingModal:
          (this.state === 'levelup' || this.pendingModalTimer > 0) && this.pendingChoices.length > 0
            ? {
                meta: this.pendingModalMeta,
                choices: this.pendingChoices.map(({ def: _def, ...rest }) => rest),
              }
            : null,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  getSavedSessionMeta() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || data.v !== 1 || !data.player) return null;
      if (Date.now() - (data.savedAt || 0) > 24 * 60 * 60 * 1000) {
        this.clearSession();
        return null;
      }
      return data;
    } catch {
      return null;
    }
  }

  clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  restoreSession(data, bannerText = '▶️ Đã khôi phục ván chơi trước!') {
    if (!data || !data.player) return false;
    this.sound.unlock();

    this.enemyCount = 0;
    this._kindAlive.fill(0);
    this.bulletCount = 0;
    this.gemCount = 0;
    this.heartCount = 0;
    this.particleCount = 0;
    this.boltCount = 0;
    this.lootCount = 0;
    this.nearbyGunIdx = -1;
    this.enemyOrbCount = 0;
    this.meteorCount = 0;
    this.eclipseFactor = 0;
    this._lastCountdownSec = 0;
    this.cb.onCountdown?.(null);
    this.scene.background.copy(this._skyDay);
    this.scene.fog.color.copy(this._fogDay);
    this.world.hemi.intensity = 1.25;
    this.world.sun.intensity = 1.35;
    this.pendingChoices = [];
    this.pendingModalMeta = null;
    this.pendingModalTimer = 0;
    this.levelUpFxTimer = 0;
    this.levelUpCd = 0.8;
    this.plane.active = false;
    this.sound.stopPlaneLoop();
    for (let i = 0; i < LIMITS.novas; i++) {
      this.novas[i].active = false;
      this.pools.novas[i].visible = false;
    }
    for (let i = 0; i < this.airdrops.length; i++) {
      this.airdrops[i].active = false;
      this.pools.airdrops[i].root.visible = false;
    }
    if (this.pools.levelUpFx) this.pools.levelUpFx.group.visible = false;

    this.elapsed = Number(data.elapsed) || 0;
    this.kills = Number(data.kills) || 0;
    this.level = Math.max(1, Number(data.level) || 1);
    this.xp = Math.max(0, Number(data.xp) || 0);
    this.xpToNext = Math.max(85, Number(data.xpToNext) || this._calcXpToNext(this.level));
    this.nextBossTime = Number(data.nextBossTime) || Math.ceil((this.elapsed + 1) / 60) * 60;
    this.bossCountSpawned = Number(data.bossCountSpawned) || 0;
    this.nextSuperBossTime = Number(data.nextSuperBossTime) || 360;
    this.superBossCountSpawned = Number(data.superBossCountSpawned) || 0;
    this.nextLegendTime = Number(data.nextLegendTime) || 450;
    this.legendCountSpawned = Number(data.legendCountSpawned) || 0;
    this.legendAlive = 0;
    this.legendTotal = 0;
    this.nextAirdropTime = Number(data.nextAirdropTime) || this.elapsed + 20;

    this._resetPlayer();
    const sp = data.player;
    const p = this.player;
    p.x = Number(sp.x) || 0;
    p.z = Number(sp.z) || 0;
    p.yaw = Number(sp.yaw) || 0;
    p.facingX = Math.sin(p.yaw);
    p.facingZ = Math.cos(p.yaw);
    p.maxHp = Math.max(50, Number(sp.maxHp) || 100);
    p.hp = Math.max(1, Math.min(p.maxHp, Number(sp.hp) || p.maxHp));
    p.boostTimer = Math.max(0, Number(sp.boostTimer) || 0);
    p.iFrames = 2.0; // Brief spawn shield so player never gets hit immediately on reload
    if (sp.gun && GUNS[sp.gun.id]) {
      p.gun = { id: sp.gun.id, tier: Math.min(RARITIES.length - 1, Math.max(0, sp.gun.tier || 0)), plus: sp.gun.plus || 0 };
    }
    if (sp.gunPlus) p.gunPlus = Object.assign(Object.create(null), sp.gunPlus);
    if (sp.gear) Object.assign(p.gear, sp.gear);
    if (sp.weapons) Object.assign(p.weapons, sp.weapons);
    if (sp.upgradeLevels) p.upgradeLevels = Object.assign(Object.create(null), sp.upgradeLevels);
    if (sp.stats) Object.assign(p.stats, sp.stats);
    p.stats.lifesteal = Math.max(0, Math.min(0.05, Number(p.stats.lifesteal) || 0));
    p.dashMaxCd = Math.max(0.65, Number(sp.dashMaxCd) || 2.2 * p.stats.cooldownMult);

    if (Array.isArray(data.loot)) {
      for (const row of data.loot) {
        if (!Array.isArray(row) || row.length < 5) continue;
        this._spawnLoot(row[0], row[1], Math.min(RARITIES.length - 1, row[2] || 0), row[3], row[4]);
      }
    }
    if (Array.isArray(data.airdrops)) {
      for (let i = 0; i < data.airdrops.length && i < this.airdrops.length; i++) {
        const ad = data.airdrops[i];
        this.airdrops[i].active = true;
        this.airdrops[i].x = ad.x;
        this.airdrops[i].z = ad.z;
        this.airdrops[i].y = ad.y;
        this.airdrops[i].landed = Boolean(ad.landed);
      }
    }
    if (Array.isArray(data.enemies)) {
      const savedBossCount = this.bossCountSpawned;
      for (const row of data.enemies) {
        if (!Array.isArray(row) || row.length < 6) continue;
        const [kind, rawX, rawZ, hp, maxHp, bossTier] = row;
        // Keep restored enemies at least 8.5 units away from player for a fair resume
        let ex = rawX;
        let ez = rawZ;
        const dx = ex - p.x;
        const dz = ez - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 8.5) {
          const a = d > 0.01 ? Math.atan2(dz, dx) : Math.random() * Math.PI * 2;
          ex = p.x + Math.cos(a) * 9.0;
          ez = p.z + Math.sin(a) * 9.0;
        }
        if (kind === ENEMY_KIND.BOSS) {
          const e = this._spawnEnemy(kind, ex, ez, bossTier);
          if (e) {
            e.maxHp = Math.max(1, maxHp);
            e.hp = Math.max(1, Math.min(e.maxHp, hp));
            if (bossTier === SUPER_BOSS_IDX) {
              const r = e.hp / e.maxHp;
              e.superPhase = r <= 0.33 ? 3 : r <= 0.66 ? 2 : 1;
            }
          }
          continue;
        }
        const e = this._spawnEnemy(kind, ex, ez);
        if (e) {
          e.maxHp = Math.max(1, maxHp);
          e.hp = Math.max(1, Math.min(e.maxHp, hp));
        }
      }
      this.bossCountSpawned = savedBossCount;
    }

    // Clear autoResume flag so subsequent manual refreshes land on Menu with "Tiếp tục" button
    this.camPos.set(p.x, 21.8, p.z + 18.2);
    this.lastTime = performance.now();

    // Restore pending Level-Up or Airdrop Crate picker if the player reloaded mid-selection!
    if (data.pendingModal && Array.isArray(data.pendingModal.choices) && data.pendingModal.choices.length > 0) {
      const restored = data.pendingModal.choices
        .map((c) => {
          if (c.crateKind || c.id === 'heal_fallback') return c;
          const def = UPGRADES.find((u) => u.id === c.id);
          return def ? { ...c, def } : null;
        })
        .filter(Boolean);
      if (restored.length > 0) {
        this.pendingChoices = restored;
        this.pendingModalMeta = data.pendingModal.meta || null;
        this.state = 'levelup';
        this.saveSession(false);
        this._syncInstances();
        this.cb.onStateChange?.('levelup');
        this.cb.onLevelUp?.(this.pendingChoices, this.pendingModalMeta);
        this.cb.onBanner?.(bannerText);
        this._emitHud(true);
        return true;
      }
    }

    this.state = 'playing';
    this.saveSession(false);
    this._syncInstances();
    this.cb.onStateChange?.('playing');
    this.cb.onBanner?.(bannerText);
    this._emitHud(true);
    return true;
  }

  /**
   * Renders crisp, transparent-background 3D thumbnails of all 8 guns and 5 Boss tiers
   * once lazily (cached in memory) by reusing the existing WebGLRenderer via a temporary
   * WebGLRenderTarget — zero extra WebGL context, zero external image assets, zero flicker.
   */
  getArmoryPreviews() {
    if (this._armoryPreviews) return this._armoryPreviews;

    const r = this.renderer;
    const prevTarget = r.getRenderTarget();
    const prevClearColor = new THREE.Color();
    r.getClearColor(prevClearColor);
    const prevClearAlpha = r.getClearAlpha();
    const prevAutoClear = r.autoClear;
    r.autoClear = true;

    const srgbLut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) {
      srgbLut[i] = Math.min(255, Math.round(Math.pow(i / 255, 1 / 2.2) * 255));
    }

    const pScene = new THREE.Scene();
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x334155, 1.55);
    const key = new THREE.DirectionalLight(0xfff7ed, 1.85);
    key.position.set(4, 6, 5);
    const rim = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rim.position.set(-4, 2, -3);
    pScene.add(hemi, key, rim);

    const capture = (mesh, w, h, distMult = 1.95, rotX = 0.22, rotY = -0.78, rotZ = 0.1) => {
      const rt = new THREE.WebGLRenderTarget(w, h, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
      });
      const box = new THREE.Box3().setFromObject(mesh);
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z, 0.5);

      const pivot = new THREE.Group();
      mesh.position.copy(center).negate();
      pivot.add(mesh);
      pivot.rotation.set(rotX, rotY, rotZ);
      pScene.add(pivot);

      const cam = new THREE.PerspectiveCamera(32, w / h, 0.1, 40);
      cam.position.set(0, maxDim * 0.14, maxDim * distMult);
      cam.lookAt(0, 0, 0);

      r.setRenderTarget(rt);
      r.setClearColor(0x000000, 0);
      r.clear();
      r.render(pScene, cam);

      const pixels = new Uint8Array(w * h * 4);
      r.readRenderTargetPixels(rt, 0, 0, w, h, pixels);
      pScene.remove(pivot);
      rt.dispose();

      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      const img = ctx.createImageData(w, h);
      const dst = img.data;
      // Flip vertically & convert linear -> sRGB
      for (let y = 0; y < h; y++) {
        const srcRow = (h - 1 - y) * w * 4;
        const dstRow = y * w * 4;
        for (let x = 0; x < w * 4; x += 4) {
          dst[dstRow + x] = srgbLut[pixels[srcRow + x]];
          dst[dstRow + x + 1] = srgbLut[pixels[srcRow + x + 1]];
          dst[dstRow + x + 2] = srgbLut[pixels[srcRow + x + 2]];
          dst[dstRow + x + 3] = pixels[srcRow + x + 3];
        }
      }
      ctx.putImageData(img, 0, 0);
      return c.toDataURL('image/png');
    };

    const gunMat = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true });
    const guns = {};
    for (const id of GUN_IDS) {
      const geo = this.playerMesh.userData.gunModels.geos[id];
      const m = new THREE.Mesh(geo, gunMat);
      guns[id] = capture(m, 340, 180, 1.12, 0.14, Math.PI * 0.42, 0.12);
    }
    gunMat.dispose();

    const bossGeo = this.pools.enemies[ENEMY_KIND.BOSS].geometry;
    const bosses = BOSS_TIERS.map((bt) => {
      const bm = new THREE.MeshLambertMaterial({ color: bt.color, vertexColors: true, flatShading: true });
      const m = new THREE.Mesh(bossGeo, bm);
      const url = capture(m, 260, 260, 2.05, 0.14, 0.42, 0);
      bm.dispose();
      return url;
    });

    // Guide previews: hero, enemies, pickups, airdrop crate & cargo plane (all real 3D renders!)
    const capVColor = (geo, tintHex, w, h, dist, rx, ry, rz = 0) => {
      const m = new THREE.MeshLambertMaterial({ color: tintHex, vertexColors: true, flatShading: true });
      const url = capture(new THREE.Mesh(geo, m), w, h, dist, rx, ry, rz);
      m.dispose();
      return url;
    };

    const tmpHero = buildPlayerMesh();
    tmpHero.userData.muzzleFlash.visible = false;
    tmpHero.userData.headPivot.rotation.x = -0.1;
    const heroUrl = capture(tmpHero, 240, 260, 2.25, 0.16, 0.38, 0);
    tmpHero.userData.dispose();

    const gemMat = new THREE.MeshLambertMaterial({ color: 0x22d3ee, emissive: 0x0e7490, flatShading: true });
    const gemUrl = capture(new THREE.Mesh(this.pools.gems.geometry, gemMat), 180, 180, 2.15, 0.25, 0.45, 0.1);
    gemMat.dispose();

    // Red-and-blue PUBG Airdrop crate preview (reusing crate geometries)
    const adGroup = new THREE.Group();
    const adRed = new THREE.MeshLambertMaterial({ color: 0xdc2626, flatShading: true });
    const adBlue = new THREE.MeshLambertMaterial({ color: 0x1d4ed8, flatShading: true });
    const adChute = new THREE.MeshLambertMaterial({ color: 0xf8fafc, flatShading: true, side: THREE.DoubleSide });
    const adBoxG = new THREE.BoxGeometry(1.7, 1.35, 1.7);
    adBoxG.translate(0, 0.68, 0);
    const adLidG = new THREE.BoxGeometry(1.82, 0.32, 1.82);
    adLidG.translate(0, 1.36, 0);
    const adChuteG = new THREE.SphereGeometry(2.0, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.5);
    adChuteG.translate(0, 3.0, 0);
    adGroup.add(new THREE.Mesh(adBoxG, adRed), new THREE.Mesh(adLidG, adBlue), new THREE.Mesh(adChuteG, adChute));
    const airdropUrl = capture(adGroup, 220, 240, 2.25, 0.18, 0.55, 0.08);
    adBoxG.dispose();
    adLidG.dispose();
    adChuteG.dispose();
    adRed.dispose();
    adBlue.dispose();
    adChute.dispose();

    const guide = {
      hero: heroUrl,
      gem: gemUrl,
      medkit: capVColor(this.pools.lootMedkits.geometry, 0xffffff, 180, 180, 2.05, 0.36, 0.52, 0),
      vest: capVColor(this.pools.lootVests.geometry, 0xa855f7, 180, 180, 2.15, 0.2, 0.42, 0),
      scope: capVColor(this.pools.lootScopes.geometry, 0xf59e0b, 180, 180, 1.9, 0.26, 0.72, 0.1),
      att: capVColor(this.pools.lootAtts.geometry, 0x3b82f6, 180, 180, 2.15, 0.24, 0.55, 0.18),
      slime: capVColor(this.pools.enemies[ENEMY_KIND.SLIME].geometry, ENEMY_STATS[0].color, 180, 180, 2.0, 0.24, 0.38, 0),
      bat: capVColor(this.pools.enemies[ENEMY_KIND.BAT].geometry, ENEMY_STATS[1].color, 180, 180, 2.0, 0.26, 0.42, 0.08),
      golem: capVColor(this.pools.enemies[ENEMY_KIND.GOLEM].geometry, ENEMY_STATS[2].color, 180, 180, 2.1, 0.18, 0.4, 0),
      airdrop: airdropUrl,
      plane: capVColor(this.pools.planeMesh.geometry, 0xffffff, 260, 160, 1.55, 0.36, 0.65, -0.14),
    };

    r.setRenderTarget(prevTarget);
    r.setClearColor(prevClearColor, prevClearAlpha);
    r.autoClear = prevAutoClear;

    this._armoryPreviews = { guns, bosses, guide };
    return this._armoryPreviews;
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.sound.stopPlaneLoop();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('visibilitychange', this._onVisibility);
    this.world.dispose();
    this.pools.dispose();
    this.playerMesh.userData.dispose?.();
    this.textures.grass.dispose();
    this.textures.shadow.dispose();
    this.textures.ring.dispose();
    this.textures.sanctuary.dispose();
    this.renderer.dispose();
  }
}
