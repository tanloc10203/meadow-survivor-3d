import * as THREE from 'three';
import {
  AGENT_CLASSES,
  ARENA_RADIUS,
  DIFFICULTIES,
  ENEMY_KIND,
  ENEMY_STATS,
  LIMITS,
  PALETTE,
  QUALITY_PRESETS,
  UPGRADES,
} from './config';
import {
  createBiomeGroundTexture,
  createBlobShadowTexture,
  createGrassTexture,
  createRingTexture,
  createSanctuaryDiscTexture,
} from './textures';
import { buildWorld } from './world';
import { BIOMES, BOSS_TIER_BIOME } from './biomes';
import { buildPlayerMesh, createRenderPools } from './pools';
import { SpatialHash } from './spatialHash';
import { SoundEngine } from './audio';
import {
  AIRDROP_PERKS,
  ATTACHMENT_IDS,
  ATTACHMENTS,
  BOSS_TIERS,
  GUN_IDS,
  GUNS,
  getActiveGunEvolution,
  isOrbitEvolved,
  LIMIT_BREAK_CARDS,
  RARITIES,
  rollRarity,
  rollWeightedIndex,
  rollWeightedKey,
} from './lootConfig';
import { clearSessionRaw, loadSave, writeSave } from './storage';
import { calcXpToNext, computeCombatSummary, computeDashCooldown } from './combatMath';
import { spawnEnemyOrb, spawnTelegraph, updateBossSkills } from './bossAi';
import { drawTacticalMinimap } from './minimap';
import { getSavedSessionMeta, restoreEngineSession, saveEngineSession } from './session';
import { renderArmoryPreviews } from './armoryPreview';
import { loadWasmSim, type WasmSimKernel } from './wasmSim';
import type {
  ArmoryPreviews,
  DifficultyDef,
  DifficultyId,
  EngineCallbacks,
  GameState,
  GunId,
  PlayerState,
  QualityPreset,
  SaveData,
} from '../types/game';

const KIND_LIMITS = [LIMITS.slime, LIMITS.bat, LIMITS.golem, LIMITS.boss];
const REGULAR_BOSS_COUNT = 5;
const SUPER_BOSS_IDX = 5;

/**
 * Partial GPU buffer upload: only transfers the active [0..count) slice of an InstancedMesh
 * instead of stalling the bus with the full pre-allocated pool every frame!
 */
/**
 * Fast direct column-major 4x4 matrix writer (no Euler->Quaternion->Matrix4.compose overhead!).
 * Cuts CPU matrix math ~5x for hundreds of shadows, bullets, gems & particles every frame.
 */
function writeYRotScale(arr: ArrayLike<number> & { [n: number]: number }, idx: number, x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number): void {
  const o = idx * 16;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  arr[o] = c * sx;
  arr[o + 1] = 0;
  arr[o + 2] = -s * sx;
  arr[o + 3] = 0;
  arr[o + 4] = 0;
  arr[o + 5] = sy;
  arr[o + 6] = 0;
  arr[o + 7] = 0;
  arr[o + 8] = s * sz;
  arr[o + 9] = 0;
  arr[o + 10] = c * sz;
  arr[o + 11] = 0;
  arr[o + 12] = x;
  arr[o + 13] = y;
  arr[o + 14] = z;
  arr[o + 15] = 1;
}

function writeScalePos(arr: ArrayLike<number> & { [n: number]: number }, idx: number, x: number, y: number, z: number, sx: number, sy: number, sz: number): void {
  const o = idx * 16;
  arr[o] = sx;
  arr[o + 1] = 0;
  arr[o + 2] = 0;
  arr[o + 3] = 0;
  arr[o + 4] = 0;
  arr[o + 5] = sy;
  arr[o + 6] = 0;
  arr[o + 7] = 0;
  arr[o + 8] = 0;
  arr[o + 9] = 0;
  arr[o + 10] = sz;
  arr[o + 11] = 0;
  arr[o + 12] = x;
  arr[o + 13] = y;
  arr[o + 14] = z;
  arr[o + 15] = 1;
}

function uploadInstanced(mesh: THREE.InstancedMesh, count: number, hasColor = false): void {
  mesh.count = count;
  if (count <= 0) return;
  const mat = mesh.instanceMatrix;
  mat.clearUpdateRanges();
  mat.addUpdateRange(0, count * 16);
  mat.needsUpdate = true;
  if (hasColor && mesh.instanceColor) {
    const col = mesh.instanceColor;
    col.clearUpdateRanges();
    col.addUpdateRange(0, count * 3);
    col.needsUpdate = true;
  }
}

export class GameEngine {
  [key: string]: any;
  canvas: HTMLCanvasElement;
  cb: EngineCallbacks;
  save: SaveData;
  preset: QualityPreset;
  difficulty: DifficultyDef;
  sound: SoundEngine;
  state: GameState;
  player: PlayerState;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.cb = callbacks;
    this.save = loadSave();
    this.preset = QUALITY_PRESETS[this.save.quality] || QUALITY_PRESETS.medium;
    this.difficulty = DIFFICULTIES[this.save.difficulty] || DIFFICULTIES.hard;
    this.sound = new SoundEngine(this.save.muted, this.save.voiceEnabled);
    this.screenShakeEnabled = this.save.screenShake;
    this.subModalOpen = false;

    // Three.js Renderer tuned for 60-144 FPS (disable 4x MSAA on mobile, Low & Turbo 120 FPS modes!)
    const isMobileGpu = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 720;
    const disableMsaa = isMobileGpu || this.preset.id === 'turbo' || this.preset.id === 'low';
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !disableMsaa,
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
      biomeGround: createBiomeGroundTexture(),
      shadow: createBlobShadowTexture(),
      ring: createRingTexture(),
      sanctuary: createSanctuaryDiscTexture(),
    };

    this.world = buildWorld(this.scene, this.textures);
    this.wasmSim = null as WasmSimKernel | null;
    loadWasmSim(this.world.colliders).then((sim) => {
      if (sim) {
        // Migrate any active JS particles cleanly into WASM SoA buffers on activation
        for (let i = 0; i < this.particleCount; i++) {
          const pt = this.particles[i];
          sim.ptx[i] = pt.x;
          sim.pty[i] = pt.y;
          sim.ptz[i] = pt.z;
          sim.ptvx[i] = pt.vx;
          sim.ptvy[i] = pt.vy;
          sim.ptvz[i] = pt.vz;
          sim.ptlife[i] = pt.life;
          sim.ptmax[i] = pt.maxLife;
          sim.ptsize[i] = pt.size;
          sim.ptcol[i] = pt.colorHex;
        }
        this.wasmSim = sim;
      }
    });
    this.playerMesh = buildPlayerMesh();
    this.pools = createRenderPools(this.scene, this.textures, this.playerMesh.userData.gunModels);
    this.scene.add(this.playerMesh);

    this.spatial = new SpatialHash(ARENA_RADIUS + 18, 3.6, LIMITS.totalEnemies);
    const colCap = Math.max(64, this.world.colliders.length + 8);
    this.colliderHash = new SpatialHash(ARENA_RADIUS + 18, 6.0, colCap);
    for (let i = 0; i < this.world.colliders.length; i++) {
      const c = this.world.colliders[i];
      this.colliderHash.insert(i, c.x, c.z);
    }
    this._colliderBuf = new Int32Array(colCap);
    this._gunCounts = Object.create(null);
    this._targetsX = new Float32Array(8);
    this._targetsZ = new Float32Array(8);

    // Reusable scratch objects (strict zero-GC in game loop)
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._flashColor = new THREE.Color(2.4, 2.4, 2.4);
    this._eliteColor = new THREE.Color(0xffd54f);
    // Normal mobs keep pure white instanceColor (0xffffff) so their baked multi-color vertex palettes
    // stay 100% vibrant without muddy tint multiplication; Bosses keep per-tier tinting.
    this._baseColors = ENEMY_STATS.map((s) => new THREE.Color(s.kind === ENEMY_KIND.BOSS ? s.color : 0xffffff));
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
      isElite: false,
      eliteShotCd: 2.5,
      dropY: 0,
      dropVy: 0,
      dropDelay: 0,
      blastRadius: 7.4,
      landSquash: 0,
      airY: 0,
      airVy: 0,
      dead: false,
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
    this.nextAirdropTime = 30;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.overdriveCharge = 0;
    this.overdriveTimer = 0;
    this.overdriveMaxDur = 6.5;
    this.droneAngle = 0;
    this.droneFireCd = 0;
    this.droneX = 0;
    this.droneZ = 0;
    this.droneActive = false;
    this.grenadeCd = 0;
    this.grenadeMaxCd = 7.5;
    this.grenade = {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      startX: 0,
      startZ: 0,
      tx: 0,
      tz: 0,
      t: 0,
      dur: 0.52,
    };
    this._raycaster = new THREE.Raycaster();
    this._ndc = new THREE.Vector2();
    this._groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this._hitPt = new THREE.Vector3();
    this._onCanvasPointer = (ev: PointerEvent) => {
      if (this.state !== 'playing') return;
      if (ev.pointerType === 'touch') return;
      if (ev.button !== 0 && ev.button !== 2) return;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      this._ndc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      this._ndc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      this._raycaster.setFromCamera(this._ndc, this.camera);
      if (this._raycaster.ray.intersectPlane(this._groundPlane, this._hitPt)) {
        this.throwGrenade(this._hitPt.x, this._hitPt.z);
      }
    };
    this._onCanvasContextMenu = (ev: MouseEvent) => {
      if (this.state === 'playing') ev.preventDefault();
    };
    this.canvas.addEventListener('pointerdown', this._onCanvasPointer);
    this.canvas.addEventListener('contextmenu', this._onCanvasContextMenu);
    this.nextShrineTime = 50;
    this.shrine = { active: false, x: 0, z: 0, progress: 0, ttl: 0 };
    this.blueZone = { active: false, radius: ARENA_RADIUS, timer: 0, tick: 0, nextTime: 330 };
    this.announcedEvos = new Set<string>();
    this.enemyOrbCount = 0;
    this.meteorCount = 0;
    this.waterRipples = Array.from({ length: 64 }, () => ({
      x: 0,
      z: 0,
      life: 0,
      maxLife: 0.8,
      startScale: 0.25,
      endScale: 1.6,
    }));
    this.waterRippleCount = 0;
    this.waterStepAccum = 0;
    this.waterFootSide = 1;
    this.waterIdleTimer = 0;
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
    this.nextHordeTime = 35;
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
    this.cpuAccum = 0;
    this.cpuMs = 0;
    this.fps = 60;
    this.targetFps = 60;
    this._lastDt = 1 / 60;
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
    this._syncInstances();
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

    this._boundLoop = (t: number) => this._loop(t);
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
      bossHitCd: 0,
      kbTimer: 0,
      airY: 0,
      airVy: 0,
      stunTimer: 0,
      stunImmunity: 0,
      walkPhase: 0,
      dashTime: 0,
      dashCd: 0,
      dashMaxCd: 2.2,
      dashDirX: 0,
      dashDirZ: 1,
      boostTimer: 0,
      lsBudget: 10,
      lsAccum: 0,
      lsFloatCd: 0,
      lsBlockTimer: 0,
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
        regen: 0.12,
        lifesteal: 0,
        bossDamageMult: 1.0,
        critDmgBonus: 0,
        critChanceBonus: 0,
        extraPellets: 0,
        extraPierce: 0,
        fireRateMult: 1.0,
      },
    };
    const cls = AGENT_CLASSES[this.save?.agentClass] || AGENT_CLASSES.assault;
    this.player.maxHp = cls.maxHp;
    this.player.hp = cls.maxHp;
    this.player.gun.id = cls.startGun;
    this.player.gear.vest = cls.startVest;
    this.player.stats.moveSpeed = Math.round(7.4 * cls.moveSpeedMult * 100) / 100;
    this.player.stats.damageMult = cls.dmgMult;
    this.player.stats.critChanceBonus = cls.critBonus;
    this.player.stats.cooldownMult = cls.cooldownMult;
    const initDash = computeDashCooldown(this.player, 1);
    this.player.dashMaxCd = initDash.dashMaxCd;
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
    this.nextAirdropTime = 30;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.maxCombo = 0;
    this.overdriveCharge = 0;
    this.overdriveTimer = 0;
    this.droneAngle = 0;
    this.droneFireCd = 0;
    const startCls = AGENT_CLASSES[this.save?.agentClass] || AGENT_CLASSES.assault;
    this.droneActive = Boolean(startCls.startDrone);
    this.grenadeCd = 0;
    this.grenade.active = false;
    this.nextShrineTime = 50;
    this.shrine.active = false;
    this.shrine.progress = 0;
    this.blueZone.active = false;
    this.blueZone.radius = ARENA_RADIUS;
    this.blueZone.nextTime = 330;
    this.announcedEvos.clear();
    if (this.pools?.droneMesh) this.pools.droneMesh.visible = false;
    if (this.pools?.grenadeMesh) this.pools.grenadeMesh.visible = false;
    if (this.pools?.grenadeRing) this.pools.grenadeRing.visible = false;
    if (this.pools?.shrineFx) this.pools.shrineFx.group.visible = false;
    if (this.pools?.blueZoneMesh) this.pools.blueZoneMesh.visible = false;
    this.enemyOrbCount = 0;
    this.meteorCount = 0;
    this.waterRippleCount = 0;
    this.waterStepAccum = 0;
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
    this.spawnTimer = 0.35;
    this.nextHordeTime = 55;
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
    this.world.setBiome('meadow', true);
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
    if (this.subModalOpen) return;
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  returnToMenu() {
    if (this.state === 'playing' || this.state === 'paused' || this.state === 'levelup') {
      this.saveSession(false);
    }
    this.sound.stopPlaneLoop();
    this.keys = Object.create(null);
    this.touchX = 0;
    this.touchY = 0;
    this.state = 'menu';
    this.world.setBiome('meadow', true);
    this.cb.onCountdown?.(null);
    this.cb.onStateChange?.('menu');
    this._emitHud(true);
  }

  setVoiceEnabled(enabled: boolean) {
    this.sound.setVoiceEnabled(enabled);
    this.save.voiceEnabled = enabled;
    writeSave(this.save);
  }

  setScreenShake(enabled: boolean) {
    this.screenShakeEnabled = enabled;
    if (!enabled) this.camShake = 0;
    this.save.screenShake = enabled;
    writeSave(this.save);
  }

  setMinimapPos(pos: SaveData['minimapPos']) {
    this.save.minimapPos = pos;
    writeSave(this.save);
  }

  setMinimapSize(size: SaveData['minimapSize']) {
    this.save.minimapSize = size;
    writeSave(this.save);
  }

  setBannerPos(pos: SaveData['bannerPos']) {
    this.save.bannerPos = pos;
    writeSave(this.save);
  }

  setAgentClass(id: SaveData['agentClass']) {
    const cls = AGENT_CLASSES[id] || AGENT_CLASSES.assault;
    this.save.agentClass = cls.id;
    writeSave(this.save);
    if (this.state === 'menu') {
      this._resetPlayer();
      this._syncPlayerVisualGear?.();
    }
    this.sound.click();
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

  setDifficulty(id: DifficultyId, persist = true): void {
    const def = DIFFICULTIES[id] || DIFFICULTIES.hard;
    this.difficulty = def;
    if (persist) {
      this.save.difficulty = def.id;
      writeSave(this.save);
      this.sound.click();
    }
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
    const { dashMaxCd } = computeDashCooldown(p, this.level);
    p.dashMaxCd = dashMaxCd;
    p.dashCd = p.dashMaxCd;
    p.iFrames = Math.max(p.iFrames, 0.28);
    this.sound.dash();
    if (this.world.isWater) {
      this._spawnWaterRipple(p.x, p.z, 0.45, 2.75, 0.72, 10);
      this._spawnWaterRipple(p.x - p.dashDirX * 0.6, p.z - p.dashDirZ * 0.6, 0.28, 1.9, 0.55, 0);
      this.sound.waterStep(true);
    } else {
      this._spawnBurst(p.x, 0.5, p.z, 0xe0f2fe, 10, 4.8);
    }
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
        const dashInfo = computeDashCooldown(p, this.level);
        p.dashMaxCd = dashInfo.dashMaxCd;
        p.dashCd = Math.min(p.dashCd, p.dashMaxCd);
        this.cb.onFloat?.({ text: `${att.icon} ${att.describe(choice.tier)}`, color: RARITIES[choice.tier].css, big: true });
      } else {
        const bonusXp = Math.round((35 + choice.tier * 20) * p.stats.xpMult);
        this.xp += bonusXp;
        this.cb.onFloat?.({ xp: bonusXp });
      }
      this.sound.loot(choice.tier);
    } else if (choice.crateKind === 'perk') {
      const perk = AIRDROP_PERKS.find((pk) => pk.id === choice.itemId);
      if (perk) {
        perk.apply(p);
        const dashInfo = computeDashCooldown(p, this.level);
        p.dashMaxCd = dashInfo.dashMaxCd;
        p.dashCd = Math.min(p.dashCd, p.dashMaxCd);
        this.cb.onFloat?.({ text: perk.floatText, color: perk.accent, big: true });
        this.cb.onBanner?.(`✨ ĐẶC BIỆT THÍNH: ${perk.name} (${perk.floatText})`);
      }
      this.sound.loot(4);
    } else if (choice.crateKind === 'limit') {
      const lb = LIMIT_BREAK_CARDS.find((card) => card.id === choice.itemId);
      if (lb) {
        lb.apply(p);
        const dashInfo = computeDashCooldown(p, this.level);
        p.dashMaxCd = dashInfo.dashMaxCd;
        p.dashCd = Math.min(p.dashCd, p.dashMaxCd);
        this.cb.onFloat?.({ text: lb.floatText, color: lb.accent, big: true });
      }
      this.sound.loot(3);
    } else {
      choice.def.apply(p);
      const nextLv = (p.upgradeLevels[choice.id] || 0) + 1;
      p.upgradeLevels[choice.id] = nextLv;
      const dashInfo = computeDashCooldown(p, this.level);
      p.dashMaxCd = dashInfo.dashMaxCd;
      p.dashCd = Math.min(p.dashCd, p.dashMaxCd);
      const orbCounts = [2, 3, 4, 5, 6, 8];
      const boltCounts = [1, 2, 2, 3, 3, 5];
      const shortBonus = {
        bow: `🔫 Xạ Thủ Lv.${nextLv}`,
        orbit: `💠 ${orbCounts[Math.min(nextLv - 1, 5)]} tinh thể xoay!`,
        lightning: `⚡ Sét ${boltCounts[Math.min(nextLv - 1, 5)]} tia!`,
        nova: `☀️ Sóng Xung Kích Lv.${nextLv}`,
        might: '+18% Sát thương',
        haste: `-14% Hồi chiêu · Dash ${dashInfo.dashMaxCd.toFixed(1)}s`,
        speed: '+12% Tốc chạy',
        vitality: '+25 Max HP · +35 HP',
        magnet: '+40% Hút · +10% XP',
        lifesteal: `🩸 Hút máu ${Math.round((p.stats.lifesteal || 0) * 1000) / 10}% (+8 HP)`,
      }[choice.id] || `${choice.icon} ${choice.name} Lv.${nextLv}`;
      this.cb.onFloat?.({ text: shortBonus, color: choice.accent || '#fde047', big: true });
    }

    // Post-selection breathing room: pause new mob spawns briefly, delay imminent horde ambushes,
    // grant brief recovery iFrames & gently push back mobs crowding within 5.5m so picking a card never feels unfair!
    this.spawnTimer = Math.max(this.spawnTimer, 1.35);
    if (this.nextHordeTime < this.elapsed + 2.8) {
      this.nextHordeTime = this.elapsed + 2.8;
    }
    p.iFrames = Math.max(p.iFrames, 0.7);
    const pushR = 5.5;
    for (let i = 0; i < this.enemyCount; i++) {
      const e = this.enemies[i];
      if (e.dead || e.kind === ENEMY_KIND.BOSS || e.dropY > 0.5) continue;
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < pushR * pushR) {
        const d = Math.sqrt(dSq) || 0.01;
        const f = (1 - d / pushR) * 14 + 5;
        e.vx += (dx / d) * f;
        e.vz += (dz / d) * f;
        e.kbTimer = Math.max(e.kbTimer, 0.24);
      }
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
      } else if (code === 'KeyE') {
        if (this.overdriveCharge >= 100 && this.overdriveTimer <= 0) {
          this.triggerOverdrive();
        } else {
          this.interactLoot();
        }
      } else if (code === 'KeyF') {
        this.interactLoot();
      } else if (code === 'KeyQ' || code === 'KeyG') {
        this.throwGrenade();
      } else if (code === 'Escape' || code === 'KeyP') {
        this.togglePause();
      }
    }
    this.keys[code] = down;
  }

  throwGrenade(targetX?: number, targetZ?: number) {
    if (this.state !== 'playing') return;
    if (this.grenadeCd > 0 || this.grenade.active) return;
    const p = this.player;
    const cd = Math.max(3.2, Math.round(7.5 * Math.max(0.42, p.stats.cooldownMult) * 10) / 10);
    this.grenadeMaxCd = cd;
    this.grenadeCd = cd;

    let tx: number;
    let tz: number;
    if (typeof targetX === 'number' && typeof targetZ === 'number') {
      const dx = targetX - p.x;
      const dz = targetZ - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const clamped = Math.min(15.5, Math.max(2.5, d));
      tx = p.x + (dx / d) * clamped;
      tz = p.z + (dz / d) * clamped;
    } else {
      // Smart auto-aim: lob straight into the nearest enemy cluster within 16m!
      const nearest = this._findNearestEnemy(p.x, p.z, 16.5);
      if (nearest !== -1) {
        const t = this.enemies[nearest];
        tx = t.x;
        tz = t.z;
      } else {
        tx = p.x + p.facingX * 9.5;
        tz = p.z + p.facingZ * 9.5;
      }
    }

    const maxR = ARENA_RADIUS - 1.5;
    const dCenter = Math.hypot(tx, tz);
    if (dCenter > maxR) {
      tx = (tx / dCenter) * maxR;
      tz = (tz / dCenter) * maxR;
    }

    const gr = this.grenade;
    gr.active = true;
    gr.startX = p.x;
    gr.startZ = p.z;
    gr.tx = tx;
    gr.tz = tz;
    gr.x = p.x;
    gr.y = 1.3;
    gr.z = p.z;
    gr.t = 0;
    gr.dur = 0.52;
    this.sound.dash();
    this._emitHud(true);
  }

  _updateDroneAndGrenade(dt: number) {
    const p = this.player;
    // 1. Tactical Companion Drone (auto-unlocks at Level 5!)
    if (!this.droneActive && this.level >= 5) {
      this.droneActive = true;
      this.cb.onBanner?.('🛸 DRONE HỘ TỐNG ĐÃ KÍCH HOẠT! Tự bắn tia Plasma & hút XP quanh bạn!');
      this.cb.onFloat?.({ text: '🛸 DRONE HỘ TỐNG ONLINE!', color: '#38bdf8', big: true });
    }
    const dMesh = this.pools.droneMesh;
    if (this.droneActive) {
      this.droneAngle += dt * 1.95;
      const tx = p.x + Math.cos(this.droneAngle) * 2.15;
      const tz = p.z + Math.sin(this.droneAngle) * 2.15;
      this.droneX += (tx - this.droneX) * Math.min(1, dt * 10);
      this.droneZ += (tz - this.droneZ) * Math.min(1, dt * 10);
      dMesh.visible = true;
      dMesh.position.set(this.droneX, 2.35 + Math.sin(this.elapsed * 5.2) * 0.16, this.droneZ);
      dMesh.rotation.y = -this.droneAngle + Math.PI * 0.5;

      // Auto-fire cyan plasma dart at nearest enemy within 16m
      this.droneFireCd -= dt;
      if (this.droneFireCd <= 0) {
        const targetIdx = this._findNearestEnemy(this.droneX, this.droneZ, 16.5);
        if (targetIdx !== -1) {
          this.droneFireCd = Math.max(0.24, 0.58 * p.stats.cooldownMult);
          const t = this.enemies[targetIdx];
          const ang = Math.atan2(t.x - this.droneX, t.z - this.droneZ);
          dMesh.rotation.y = ang;
          const dmg = Math.round((18 + this.level * 2.8) * p.stats.damageMult);
          this._spawnBullet(
            this.droneX,
            this.droneZ,
            ang,
            32,
            dmg,
            1,
            4.2,
            false,
            0x22d3ee,
            [0.62, 0.62, 1.25],
            0.7
          );
          this.sound.shoot();
        } else {
          this.droneFireCd = 0.15;
        }
      }

      // Gently pull nearby XP gems within 4.8m of Drone toward Hero
      const drR2 = 4.8 * 4.8;
      for (let i = 0; i < this.gemCount; i++) {
        const g = this.gems[i];
        const dx = this.droneX - g.x;
        const dz = this.droneZ - g.z;
        if (dx * dx + dz * dz < drR2) {
          const txP = p.x - g.x;
          const tzP = p.z - g.z;
          const dP = Math.hypot(txP, tzP) || 1;
          g.x += (txP / dP) * 14.5 * dt;
          g.z += (tzP / dP) * 14.5 * dt;
        }
      }
    } else {
      dMesh.visible = false;
    }

    // 2. Tactical Frag Grenade (Click chuột vào điểm cần ném hoặc nhấn [Q] — bay vòng cung & nổ ngay khi chạm đất!)
    if (this.grenadeCd > 0) this.grenadeCd = Math.max(0, this.grenadeCd - dt);
    const gr = this.grenade;
    const gMesh = this.pools.grenadeMesh;
    const gRing = this.pools.grenadeRing;
    if (gr.active) {
      gr.t += dt;
      const u = Math.min(1, gr.t / gr.dur);
      gr.x = gr.startX + (gr.tx - gr.startX) * u;
      gr.z = gr.startZ + (gr.tz - gr.startZ) * u;
      gr.y = 1.3 * (1 - u) + 0.3 * u + Math.sin(u * Math.PI) * 4.4;

      gMesh.visible = true;
      gMesh.position.set(gr.x, gr.y, gr.z);
      gMesh.rotation.x += dt * 14;
      gMesh.rotation.z += dt * 10;

      if (gRing) {
        gRing.visible = true;
        gRing.position.set(gr.tx, 0.09, gr.tz);
        const pulse = 0.86 + u * 0.16;
        gRing.scale.set(pulse, 1, pulse);
      }

      // Fiery spark trail while arcing through the air
      if (Math.random() < dt * 28) {
        this._spawnParticle(gr.x, gr.y, gr.z, (Math.random() - 0.5) * 1.2, 0.8, (Math.random() - 0.5) * 1.2, 0.25, 0.55, 0xfde047);
      }

      if (u >= 1) {
        gr.active = false;
        gMesh.visible = false;
        if (gRing) gRing.visible = false;
        const blastR = 6.4;
        const blastDmg = Math.round((155 + this.level * 20) * p.stats.damageMult);
        this._spawnNova(gr.tx, gr.tz, blastR * 1.15);
        this._spawnBurst(gr.tx, 1.0, gr.tz, 0xf97316, 24, 11.0);
        this._spawnBurst(gr.tx, 1.4, gr.tz, 0xfde047, 14, 8.5);
        this.sound.slam();
        this.camShake = Math.max(this.camShake, 0.9);
        for (let i = 0; i < this.enemyCount; i++) {
          const e = this.enemies[i];
          if (e.dead || e.dropDelay > 0 || e.dropY > 1.5) continue;
          const dx = e.x - gr.tx;
          const dz = e.z - gr.tz;
          const d = Math.hypot(dx, dz);
          if (d <= blastR + e.radius) {
            const nx = d > 0.01 ? dx / d : 1;
            const nz = d > 0.01 ? dz / d : 0;
            this._damageEnemy(i, blastDmg, nx * 16, nz * 16);
            if (!e.dead && e.kind !== ENEMY_KIND.BOSS) {
              e.airVy = Math.max(e.airVy || 0, 7.2);
            }
          }
        }
      }
    } else {
      gMesh.visible = false;
      if (gRing) gRing.visible = false;
    }
  }

  _updateMapEvents(dt: number) {
    const p = this.player;
    const sh = this.shrine;
    const shFx = this.pools.shrineFx;

    // 1. Ancient Shrine Event (every 75s, first at 00:50)
    if (!sh.active && this.elapsed >= this.nextShrineTime) {
      this.nextShrineTime = this.elapsed + 75;
      const pt = this._findOpenPoint(18, 34, p.x, p.z);
      sh.active = true;
      sh.x = pt.x;
      sh.z = pt.z;
      sh.progress = 0;
      sh.ttl = 45;
      shFx.group.position.set(sh.x, 0, sh.z);
      shFx.group.visible = true;
      shFx.fill.scale.set(0.01, 1, 0.01);
      this.sound.airdrop();
      this.cb.onBanner?.('🏛️ ĐÀI TẾ CỔ ĐẠI XUẤT HIỆN! Đứng vào vòng sáng 3.5s để nhận Phước Lành!');
    }

    if (sh.active) {
      sh.ttl -= dt;
      shFx.body.rotation.y += dt * 1.4;
      const dist = Math.hypot(p.x - sh.x, p.z - sh.z);
      if (dist <= 4.15) {
        sh.progress = Math.min(1, sh.progress + dt / 3.5);
        const sc = Math.max(0.05, sh.progress);
        shFx.fill.scale.set(sc, 1, sc);
        if (Math.random() < dt * 12) {
          this._spawnParticle(sh.x + (Math.random() - 0.5) * 3, 0.4, sh.z + (Math.random() - 0.5) * 3, 0, 4.2, 0, 0.45, 0.7, 0xfde047);
        }
        if (sh.progress >= 1) {
          sh.active = false;
          shFx.group.visible = false;
          this.sound.levelUp();
          this.camShake = Math.max(this.camShake, 0.75);
          this._spawnNova(sh.x, sh.z, 9.0);
          this._spawnBurst(sh.x, 1.8, sh.z, 0xfde047, 26, 10.5);
          const roll = Math.floor(Math.random() * 3);
          if (roll === 0) {
            p.iFrames = Math.max(p.iFrames, 8.0);
            p.boostTimer = Math.max(p.boostTimer, 8.0);
            this.cb.onBanner?.('🛡️ PHƯỚC LÀNH ĐÀI TẾ: 8 GIÂY BẤT TỬ & TĂNG TỐC!');
            this.cb.onFloat?.({ text: '🛡️ 8s BẤT TỬ!', color: '#38bdf8', big: true });
          } else if (roll === 1) {
            // Pull every XP gem on the entire arena + fill Overdrive!
            for (let i = 0; i < this.gemCount; i++) this.gems[i].magnetized = true;
            this.overdriveCharge = 100;
            this.cb.onBanner?.('🧲 PHƯỚC LÀNH ĐÀI TẾ: HÚT TOÀN BỘ NGỌC XP & ĐẦY 100% NỘ!');
            this.cb.onFloat?.({ text: '🧲 HÚT SẠCH XP + 100% NỘ!', color: '#fde047', big: true });
          } else {
            // Orbital Artillery Barrage wiping mobs around player
            const strikeDmg = Math.round((260 + this.level * 28) * p.stats.damageMult);
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * Math.PI * 2;
              const sx = p.x + Math.cos(a) * 8.5;
              const sz = p.z + Math.sin(a) * 8.5;
              this._spawnBolt(sx, sz);
              this._spawnNova(sx, sz, 6.0);
            }
            for (let i = 0; i < this.enemyCount; i++) {
              const e = this.enemies[i];
              if (e.dead || e.dropDelay > 0 || e.dropY > 1.5) continue;
              const d = Math.hypot(e.x - p.x, e.z - p.z);
              if (d < 18) this._damageEnemy(i, strikeDmg, 0, 0);
            }
            this.cb.onBanner?.('☄️ PHƯỚC LÀNH ĐÀI TẾ: MƯA PHÁO KÍCH QUÉT SẠCH QUÁI!');
            this.cb.onFloat?.({ text: '☄️ PHÁO KÍCH THÁNH QUANG!', color: '#f97316', big: true });
          }
          this._emitHud(true);
        }
      } else if (sh.ttl <= 0) {
        sh.active = false;
        shFx.group.visible = false;
      }
    }

    // 2. PUBG Temporary Shrinking Blue Zone (24s right before Super Boss Ω at 05:30, then every 3 min!)
    const bz = this.blueZone;
    const bzMesh = this.pools.blueZoneMesh;
    if (!bz.active && this.elapsed >= bz.nextTime) {
      bz.nextTime += 180;
      bz.active = true;
      bz.timer = 24;
      bz.radius = ARENA_RADIUS;
      bz.tick = 0;
      bzMesh.visible = true;
      this.sound.charge();
      this.cb.onBanner?.('⚡ VÒNG BO ĐIỆN XANH THU HẸP! Di chuyển vào vùng trung tâm an toàn!');
    }
    if (bz.active) {
      bz.timer -= dt;
      const t = 1 - Math.max(0, bz.timer) / 24;
      bz.radius = ARENA_RADIUS - t * (ARENA_RADIUS - 26);
      bzMesh.scale.set(bz.radius, 1, bz.radius);
      const distCenter = Math.hypot(p.x, p.z);
      if (distCenter > bz.radius) {
        bz.tick -= dt;
        if (bz.tick <= 0) {
          bz.tick = 0.75;
          this._hurtPlayer(7, 0, 0, false);
          this._spawnBurst(p.x, 1.1, p.z, 0x38bdf8, 8, 5.5);
        }
      }
      if (bz.timer <= 0) {
        bz.active = false;
        bz.radius = ARENA_RADIUS;
        bzMesh.visible = false;
      }
    }
  }

  triggerOverdrive() {
    if (this.state !== 'playing') return;
    if (this.overdriveTimer > 0 || this.overdriveCharge < 100) return;
    const p = this.player;
    this.overdriveCharge = 0;
    this.overdriveTimer = this.overdriveMaxDur;
    p.iFrames = Math.max(p.iFrames, 0.9);
    this.camShake = Math.max(this.camShake, 0.78);
    this.sound.overdrive();
    this._spawnNova(p.x, p.z, 7.6);
    this._spawnBurst(p.x, 1.1, p.z, 0xfde047, 24, 9.8);
    for (let i = 0; i < this.enemyCount; i++) {
      const e = this.enemies[i];
      if (e.dead || e.kind === ENEMY_KIND.BOSS) continue;
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01 && d < 7.2) {
        const push = (7.2 - d) * 1.4;
        e.vx += (dx / d) * push;
        e.vz += (dz / d) * push;
      }
    }
    this.cb.onBanner?.('⚡ OVERDRIVE KÍCH HOẠT! 6.5s Tốc bắn ×1.75 · +35% DMG · Đạn Lửa!');
    this.cb.onFloat?.({ text: '⚡ OVERDRIVE!', color: '#fde047', big: true });
    this._emitHud(true);
  }

  _loop(now) {
    this.rafId = requestAnimationFrame(this._boundLoop);
    const rawDt = (now - this.lastTime) * 0.001;
    this.lastTime = now;
    // Clamp dt to prevent huge tunneling jumps after tab switch or lag spike
    const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
    this._lastDt = dt;

    if (this.state === 'playing') {
      const cpuT0 = performance.now();
      this._step(dt);
      this._syncInstances();
      this.cpuAccum += performance.now() - cpuT0;
      this.hudAccum += dt;
      if (this.hudAccum >= 0.095) {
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
      this.world.updateWeather(dt, 0, 0);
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
      // Auto-detect native display refresh rate (60 / 90 / 120 / 144 / 165 / 240 Hz)
      if (this.fps > this.targetFps + 12) {
        this.targetFps = this.fps >= 200 ? 240 : this.fps >= 150 ? 165 : this.fps >= 132 ? 144 : this.fps >= 105 ? 120 : 90;
      }
      this.cpuMs = this.perfFrames > 0 ? +(this.cpuAccum / this.perfFrames).toFixed(2) : 0;
      this.perfFrames = 0;
      this.perfAccum = 0;
      this.cpuAccum = 0;
      this._adaptResolution();
      this.cb.onPerf?.(this._buildPerfSnapshot());
    }
  }

  _adaptResolution() {
    if (!this.preset.dynamicDpr || this.state !== 'playing') return;
    const nativeCap = Math.min(window.devicePixelRatio || 1, this.preset.maxDpr);
    const lowThresh = Math.round(this.targetFps * 0.82);
    const highThresh = Math.round(this.targetFps * 0.96);
    if (this.fps < lowThresh && this.currentDpr > this.preset.minDpr + 0.01) {
      this.lowFpsStreak++;
      this.highFpsStreak = 0;
      if (this.lowFpsStreak >= 3) {
        this.currentDpr = Math.max(this.preset.minDpr, +(this.currentDpr - 0.1).toFixed(2));
        this.pendingDpr = this.currentDpr;
        this.lowFpsStreak = 0;
      }
    } else if (this.fps >= highThresh && this.currentDpr < nativeCap - 0.01) {
      this.highFpsStreak++;
      this.lowFpsStreak = 0;
      if (this.highFpsStreak >= 10) {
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
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.comboCount = 0;
    }
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
      boostSpeedMult = Math.max(boostSpeedMult, 1.2);
      if (Math.random() < dt * 16) {
        const a = Math.random() * Math.PI * 2;
        this._spawnParticle(
          p.x + Math.cos(a) * 0.95,
          0.35 + Math.random() * 1.1,
          p.z + Math.sin(a) * 0.95,
          (Math.random() - 0.5) * 1.2,
          2.8 + Math.random() * 2.2,
          (Math.random() - 0.5) * 1.2,
          0.38,
          0.65,
          Math.random() > 0.35 ? 0xfde047 : 0xf97316
        );
      }
    }
    if (p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + regenRate * dt);
    }
    // Replenish lifesteal per-second cap (strictly bounded so high-level guns never feel immortal)
    if (p.lsBlockTimer > 0) p.lsBlockTimer = Math.max(0, p.lsBlockTimer - dt);
    const lsRate = p.stats.lifesteal || 0;
    if (lsRate > 0) {
      const capPerSec = Math.min(11, p.maxHp * (0.015 + lsRate * 0.6));
      p.lsBudget = Math.min(capPerSec * 0.9, p.lsBudget + capPerSec * dt);
      if (p.lsFloatCd > 0) p.lsFloatCd -= dt;
      if (p.lsAccum >= 6 && p.lsFloatCd <= 0) {
        const shown = Math.round(p.lsAccum);
        p.lsAccum -= shown;
        p.lsFloatCd = 0.55;
        this.cb.onFloat?.({ text: `🩸 +${shown}`, color: '#fb7185' });
      }
    }
    // Heartbeat audio cue when HP enters critical threshold (<= 30%)
    const hpRatio = p.hp / Math.max(1, p.maxHp);
    if (hpRatio > 0 && hpRatio <= 0.3) {
      this.sound.heartbeat(hpRatio <= 0.15);
    }
    if (p.iFrames > 0) p.iFrames -= dt;
    if (p.bossHitCd > 0) p.bossHitCd = Math.max(0, p.bossHitCd - dt);
    if (p.kbTimer > 0) p.kbTimer = Math.max(0, p.kbTimer - dt);
    if (p.airY > 0 || p.airVy > 0) {
      p.airVy -= 26 * dt;
      p.airY += p.airVy * dt;
      if (p.airY <= 0) {
        p.airY = 0;
        p.airVy = 0;
      }
    }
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
      // Soften control override while blasted/knocked back so bomb waves genuinely hurl the player!
      const accelRate = p.kbTimer > 0 ? 3.2 : 16;
      const accel = 1 - Math.exp(-accelRate * dt);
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
      // Shallow Water Arena: alternating left/right footstep pressure rings + splash droplets!
      if (this.world.isWater && p.airY <= 0.04) {
        this.waterStepAccum += speed * dt;
        const stepStride = p.dashTime > 0 ? 0.52 : 0.92;
        if (this.waterStepAccum >= stepStride) {
          this.waterStepAccum -= stepStride;
          this.waterFootSide = -this.waterFootSide;
          const sideX = -p.facingZ * 0.22 * this.waterFootSide;
          const sideZ = p.facingX * 0.22 * this.waterFootSide;
          const fx = p.x + sideX;
          const fz = p.z + sideZ;
          // Concentric foot-press ripple pair: crisp inner press ring + wide spreading wave
          this._spawnWaterRipple(fx, fz, 0.16, 1.35, 0.72, p.dashTime > 0 ? 4 : 2);
          this._spawnWaterRipple(fx, fz, 0.28, 1.85, 0.92, 0);
          this.sound.waterStep(false);
        }
      }
    } else if (this.world.isWater && p.airY <= 0.04) {
      this.waterIdleTimer -= dt;
      if (this.waterIdleTimer <= 0) {
        this.waterIdleTimer = 1.05;
        this._spawnWaterRipple(p.x, p.z, 0.34, 1.25, 0.95, 0);
      }
    }

    // Update active water ripples (zero-GC swap-pop)
    for (let i = this.waterRippleCount - 1; i >= 0; i--) {
      const r = this.waterRipples[i];
      r.life -= dt;
      if (r.life <= 0) {
        const last = --this.waterRippleCount;
        if (i !== last) {
          const tmp = this.waterRipples[i];
          this.waterRipples[i] = this.waterRipples[last];
          this.waterRipples[last] = tmp;
        }
      }
    }

    // 2. Spawning waves & bosses (paused during the 0.45s level-up celebration pillar so mobs never ambush!)
    if (this.pendingModalTimer <= 0) {
      this._updateSpawning(dt);
    }

    // 3. Rebuild spatial hash grid for active enemies
    this.spatial.clear();
    for (let i = 0; i < this.enemyCount; i++) {
      const e = this.enemies[i];
      this.spatial.insert(i, e.x, e.z);
    }

    // 4. Weapons + Tactical Drone, Frag Grenade & Map Events
    this._updateWeapons(dt);
    this._updateDroneAndGrenade(dt);
    this._updateMapEvents(dt);

    // 5. Bullets
    this._updateBullets(dt);

    // 6. Enemies AI, soft separation, player contact damage & Super Boss attacks
    this._updateEnemies(dt);
    this._updateSuperBossAttacks(dt);
    this._compactDeadEnemies();

    // 7. Pickups (XP gems, healing hearts, PUBG loot & airdrops)
    this._updatePickups(dt);
    this._updateLootAndAirdrops(dt);

    // 8. VFX (particles, lightning bolts, nova rings)
    this._updateVfx(dt);

    // 9. Smooth camera follow + screen shake + subtle Overdrive punch-in zoom!
    const odZoom = this.overdriveTimer > 0 ? 1.5 : 0;
    const targetCamX = p.x + p.vx * 0.22;
    const targetCamZ = p.z + (18.2 - odZoom * 0.85) + p.vz * 0.16;
    const camLerp = 1 - Math.exp(-8.5 * dt);
    this.camPos.x += (targetCamX - this.camPos.x) * camLerp;
    this.camPos.z += (targetCamZ - this.camPos.z) * camLerp;

    let shakeX = 0;
    let shakeZ = 0;
    if (this.screenShakeEnabled && this.camShake > 0.001) {
      shakeX = (Math.random() - 0.5) * this.camShake;
      shakeZ = (Math.random() - 0.5) * this.camShake;
      this.camShake *= Math.exp(-14 * dt);
    } else {
      this.camShake = 0;
    }

    this.camera.position.set(this.camPos.x + shakeX, 21.8 - odZoom, this.camPos.z + shakeZ);
    this.camera.lookAt(this.camPos.x + shakeX * 0.4, 0.35, this.camPos.z - (18.2 - odZoom * 0.85) + shakeZ * 0.4);
  }

  _resolveWorldBounds(entity, slideVel = false) {
    const cols = this.world.colliders;
    const maxR = ARENA_RADIUS - entity.radius - 0.35;
    const passes = slideVel ? 2 : 1;
    const nearCount = this.colliderHash.query(entity.x, entity.z, entity.radius + 3.2, this._colliderBuf);

    // Spatial-indexed collider solver (checks 0-3 nearby props instead of all ~95!)
    for (let iter = 0; iter < passes; iter++) {
      for (let k = 0; k < nearCount; k++) {
        const c = cols[this._colliderBuf[k]];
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

  _initBossSkyDrop(e, bt, dropDelay = 0) {
    if (!e) return;
    const isSuper = Boolean(bt.isSuper);
    const blastR = isSuper ? 10.5 : e.isLegend ? 8.2 : 7.4;
    e.dropDelay = dropDelay;
    e.dropY = 50;
    e.dropVy = -6.0;
    e.blastRadius = blastR;
    e.landSquash = 0;
    // Matches dropY=50 with v0=-6 and g=54 -> t ≈ 1.26s
    const fallTime = 1.26 + dropDelay;
    // Visible Bomb-Drop Blast Zone ("Vùng Bay / Vùng Nổ"): outer danger ring + hot core ring!
    spawnTelegraph(this, e.x, e.z, blastR, fallTime, 0, isSuper ? 0xff0055 : 0xef4444, { hint: true });
    spawnTelegraph(this, e.x, e.z, blastR * 0.54, fallTime, 0, 0xfbbf24, { hint: true });
    if (dropDelay <= 0) this.sound.bossDrop();
  }

  _onBossLand(e, bt) {
    const isSuper = Boolean(bt.isSuper);
    const p = this.player;
    const blastR = e.blastRadius || (isSuper ? 10.5 : 7.4);
    this.sound.bossLand(isSuper);
    if (isSuper) this.sound.superBoss();
    else if (!e.isLegend) this.sound.boss();

    // Triple layered bomb-drop shockwaves (fiery core + blast wave + wide wind-gust wave)
    this._spawnNova(e.x, e.z, blastR * 1.55);
    this._spawnNova(e.x, e.z, blastR * 1.05);
    this._spawnNova(e.x, e.z, blastR * 0.55);
    this._spawnBolt(e.x, e.z);
    if (this.world.isWater) {
      this._spawnWaterRipple(e.x, e.z, 1.0, blastR * 1.3, 1.15, 16);
      this._spawnWaterRipple(e.x, e.z, 0.6, blastR * 0.85, 0.85, 0);
    }

    // 360-degree bomb explosion fireballs + outward roaring wind-gust dust clouds
    const gustCount = isSuper ? 56 : 40;
    const windCols = [0xf8fafc, 0xfef08a, 0xf97316, 0xef4444, bt.color];
    for (let i = 0; i < gustCount; i++) {
      const a = (i / gustCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
      const spd = (isSuper ? 15.5 : 12.0) + Math.random() * 11.5;
      const col = windCols[i % windCols.length];
      this._spawnParticle(
        e.x + Math.cos(a) * (e.radius * 0.55),
        0.25 + Math.random() * 0.6,
        e.z + Math.sin(a) * (e.radius * 0.55),
        Math.cos(a) * spd,
        2.4 + Math.random() * 6.8,
        Math.sin(a) * spd,
        0.55 + Math.random() * 0.42,
        (isSuper ? 1.65 : 1.25) + Math.random() * 0.75,
        col
      );
    }
    // High mushroom plume & crater debris rising upward
    this._spawnBurst(e.x, 1.0, e.z, 0xf97316, isSuper ? 22 : 14, isSuper ? 11.5 : 9.0);

    // Physical "Vùng Bay" (Blast Launch Zone): hurl mobs outward AND high into the air!
    const pushR = blastR * 1.45;
    for (let j = 0; j < this.enemyCount; j++) {
      const o = this.enemies[j];
      if (o.dead || o === e || o.kind === ENEMY_KIND.BOSS) continue;
      const dx = o.x - e.x;
      const dz = o.z - e.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.01 && d < pushR) {
        const ratio = 1 - d / pushR;
        const force = (10 + ratio * 24);
        o.vx += (dx / d) * force;
        o.vz += (dz / d) * force;
        o.airVy = Math.max(o.airVy, 7.5 + ratio * 9.0);
        o.kbTimer = Math.max(o.kbTimer, 0.45);
      }
    }

    // Player caught in the Bomb-Drop Blast Zone ("Vùng Bay") gets blasted & launched! (Dash dodges cleanly!)
    const pdx = p.x - e.x;
    const pdz = p.z - e.z;
    const pd = Math.hypot(pdx, pdz);
    if (pd < pushR && p.dashTime <= 0) {
      const nx = pd > 0.01 ? pdx / pd : 1;
      const nz = pd > 0.01 ? pdz / pd : 0;
      if (pd < blastR) {
        const inCore = pd < blastR * 0.62;
        const dmgRatio = inCore ? 0.95 : 0.6;
        const launchPower = inCore ? (isSuper ? 26 : 22) : isSuper ? 20 : 16;
        this._hurtPlayer(Math.round(e.damage * dmgRatio), nx * launchPower, nz * launchPower, true, {
          bypassIFrames: true,
          kbDur: 0.42,
          launchY: inCore ? 9.2 : 6.4,
          label: inCore ? '💥 TRÚNG BOM BOSS!' : '🌪️ BỊ THỔI BAY!',
        });
        if (inCore && this.state === 'playing') {
          this._stunPlayer(0.55);
        }
      } else {
        // Outer wind shockwave still shoves the player outward with visible force
        const windPush = (1 - (pd - blastR) / Math.max(0.1, pushR - blastR)) * (isSuper ? 18 : 13);
        p.vx += nx * windPush;
        p.vz += nz * windPush;
        p.kbTimer = Math.max(p.kbTimer, 0.22);
        p.airVy = Math.max(p.airVy, 3.8);
      }
    }

    this.camShake = Math.max(this.camShake, isSuper ? 1.85 : e.isLegend ? 1.35 : 1.3);
  }

  _applyStageBiome(biomeId, announce = true) {
    const b = BIOMES[biomeId] || BIOMES.meadow;
    const changed = this.world.biomeId !== b.id;
    this.world.setBiome(b.id, false);
    if (announce && changed) {
      this.cb.onFloat?.({ text: `${b.icon} ${b.name.toUpperCase()}`, color: b.mapBorder, big: true });
    }
  }

  _restoreStageBiome() {
    const idx = Math.min(Math.max(0, this.bossCountSpawned - 1), REGULAR_BOSS_COUNT - 1);
    const targetBiome = this.bossCountSpawned > 0 ? BOSS_TIER_BIOME[idx] : 'meadow';
    this.world.setBiome(targetBiome, false);
  }

  _spawnSuperBoss() {
    this.superBossCountSpawned++;
    this._applyStageBiome('eclipse', true);
    const a = Math.random() * Math.PI * 2;
    const bx = this.player.x + Math.cos(a) * 14.0;
    const bz = this.player.z + Math.sin(a) * 14.0;
    const e = this._spawnEnemy(ENEMY_KIND.BOSS, bx, bz, SUPER_BOSS_IDX);
    if (e) {
      e.superPhase = 1;
      e.orbTimer = 2.0;
      e.meteorTimer = 2.8;
      e.armorTimer = 1.2;
      e.spiralAngle = 0;
      this._initBossSkyDrop(e, BOSS_TIERS[SUPER_BOSS_IDX], 0);
    }
    this.sound.announceBoss(true, false);
    this.cb.onBanner?.('🌑 NHẬT THỰC HƯ KHÔNG! SIÊU BOSS ĐANG THẢ BOM ĐÁP XUỐNG — TRÁNH VÙNG ĐỎ!');
    return e;
  }

  _spawnLegendStage() {
    this.legendCountSpawned++;
    this._applyStageBiome('legend', true);
    const loopMult = Math.pow(1.25, Math.max(0, this.legendCountSpawned - 1));
    const p = this.player;
    const spawned = [];
    for (let i = 0; i < REGULAR_BOSS_COUNT; i++) {
      const a = (i / REGULAR_BOSS_COUNT) * Math.PI * 2 - Math.PI / 2;
      const bx = p.x + Math.cos(a) * 13.5;
      const bz = p.z + Math.sin(a) * 13.5;
      const e = this._spawnEnemy(ENEMY_KIND.BOSS, bx, bz, i);
      if (e) {
        e.isLegend = true;
        e.maxHp = Math.round(e.maxHp * 0.85 * loopMult);
        e.hp = e.maxHp;
        e.damage = Math.round(e.damage * 1.22 * (1 + (this.legendCountSpawned - 1) * 0.25));
        e.speed *= 1.08;
        e.skillA = 2.6 + i * 0.85;
        e.skillB = 4.6 + i * 0.95;
        this._initBossSkyDrop(e, BOSS_TIERS[i], i * 0.22);
        spawned.push(e);
      }
    }
    this.legendTotal = spawned.length;
    this.legendAlive = spawned.length;
    this.sound.superBoss();
    this.sound.announceBoss(true, true);
    this.cb.onBanner?.('💣 5 BOSS HUYỀN THOẠI ĐANG THẢ BOM ĐÁP XUỐNG — TRÁNH VÙNG ĐỎ!');
    this.cb.onFloat?.({ text: '💣 5 BOSS ĐÁP ĐẤT!', color: '#fbbf24', big: true });
    return spawned;
  }

  _getDifficultyScaling() {
    const diff = this.difficulty;
    // Smooth ramp 0 -> 1 over the first 2.5 minutes (150s) so Hard/Nightmare start fair & ramp steadily!
    const ramp = Math.min(1, this.elapsed / 150);
    const eased = ramp * ramp * (3 - 2 * ramp); // smoothstep
    const earlyFloor = 0.14;
    const t = earlyFloor + (1 - earlyFloor) * eased;
    const eliteRamp = Math.max(0, Math.min(1, (this.elapsed - 65) / 85));
    return {
      ramp: eased,
      hpMult: 1 + (diff.hpMult - 1) * t,
      dmgMult: 1 + (diff.dmgMult - 1) * t,
      spdMult: 1 + (diff.spdMult - 1) * (0.1 + 0.9 * eased),
      spawnMult: 1 + (diff.spawnMult - 1) * t,
      eliteChance: diff.eliteChance * eliteRamp,
      xpMult: diff.xpMult,
    };
  }

  _spawnHordeAmbush() {
    const p = this.player;
    const minutes = this.elapsed / 60;
    const ds = this._getDifficultyScaling();
    const cap = Math.min(this.preset.maxEnemies, LIMITS.totalEnemies - 6);
    const count = Math.min(
      cap - this.enemyCount,
      Math.max(5, Math.round((6 + minutes * 2.6) * ds.spawnMult * (0.62 + 0.38 * ds.ramp)))
    );
    if (count <= 0) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.2;
      const dist = 17.5 + Math.random() * 3.5;
      const kind = i % 5 === 0 && this.elapsed > 60 ? ENEMY_KIND.GOLEM : i % 2 === 0 ? ENEMY_KIND.BAT : ENEMY_KIND.SLIME;
      this._spawnEnemy(kind, p.x + Math.cos(a) * dist, p.z + Math.sin(a) * dist);
    }
    this.sound.charge();
    this.cb.onBanner?.('⚠️ ĐỢT TẬP KÍCH! Đàn quái đang bao vây quanh bạn!');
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
          const nextWave = this.bossCountSpawned + 1;
          const bt = BOSS_TIERS[Math.min(this.bossCountSpawned, REGULAR_BOSS_COUNT - 1)];
          const bossCount = nextWave >= 8 ? 3 : nextWave >= 5 ? 2 : 1;
          const prefix = bossCount === 3 ? 'TAM BOSS' : bossCount === 2 ? 'SONG BOSS' : bt.name.toUpperCase();
          label = `⚔️ MÀN ${nextWave} · ${prefix}`;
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

    // Periodic encircling Horde Ambush every 45s (first at 00:35)
    if (this.elapsed >= this.nextHordeTime) {
      this.nextHordeTime += 45;
      this._spawnHordeAmbush();
    }

    // Periodic evolving Boss every 60 seconds (scales to Dual Boss at Stage 5+, Triple Boss at Stage 8+!)
    if (this.elapsed >= this.nextBossTime) {
      this.nextBossTime += 60;
      this.bossCountSpawned++;
      const wave = this.bossCountSpawned;
      const tierIdx = Math.min(wave - 1, REGULAR_BOSS_COUNT - 1);
      const bt = BOSS_TIERS[tierIdx];
      const biomeId = BOSS_TIER_BIOME[tierIdx] || 'meadow';
      const biome = BIOMES[biomeId];
      this._applyStageBiome(biomeId, true);

      const spawnCount = wave >= 8 ? 3 : wave >= 5 ? 2 : 1;
      const baseAngle = Math.random() * Math.PI * 2;
      for (let k = 0; k < spawnCount; k++) {
        const a = baseAngle + (k / spawnCount) * Math.PI * 2;
        const dist = spawnCount > 1 ? 13.8 : 12.8;
        const bx = this.player.x + Math.cos(a) * dist;
        const bz = this.player.z + Math.sin(a) * dist;
        // Primary Boss is current tier; Escort Bosses in late stages vary across Tiers II-V for combo attacks!
        const escortTier = k === 0 ? tierIdx : Math.min(REGULAR_BOSS_COUNT - 1, Math.max(1, tierIdx - k));
        const e = this._spawnEnemy(ENEMY_KIND.BOSS, bx, bz, escortTier);
        if (e) {
          if (spawnCount > 1 && k > 0) {
            e.maxHp = Math.round(e.maxHp * 0.72);
            e.hp = e.maxHp;
          }
          this._initBossSkyDrop(e, BOSS_TIERS[escortTier], k * 0.28);
        }
      }
      this.sound.announceBoss(spawnCount >= 3, false);
      this._lastCountdownSec = 0;
      this.cb.onCountdown?.(null);
      const waveMsg =
        spawnCount === 3
          ? `${biome.icon} ${biome.name.toUpperCase()} · TAM BOSS ĐANG THẢ BOM ĐÁP XUỐNG!`
          : spawnCount === 2
            ? `${biome.icon} ${biome.name.toUpperCase()} · SONG BOSS ${bt.name.toUpperCase()} ĐÁP XUỐNG!`
            : `${biome.icon} ${biome.name.toUpperCase()} · ${bt.name} ĐANG THẢ BOM ĐÁP XUỐNG!`;
      this.cb.onBanner?.(waveMsg);
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;

    const ds = this._getDifficultyScaling();
    const interval = Math.max(0.12, (0.94 - minutes * 0.21) / ds.spawnMult);
    this.spawnTimer = interval;

    const cap = Math.min(this.preset.maxEnemies, LIMITS.totalEnemies - 4);
    if (this.enemyCount >= cap) return;

    const batch = Math.min(cap - this.enemyCount, Math.max(1, Math.round((1.0 + minutes * 1.65 + Math.random() * 1.2) * ds.spawnMult)));
    for (let i = 0; i < batch; i++) {
      const roll = Math.random();
      let kind = ENEMY_KIND.SLIME;
      if (this.elapsed > 50 && roll < Math.min(0.24, 0.08 + (minutes - 0.8) * 0.045)) {
        kind = ENEMY_KIND.GOLEM;
      } else if (this.elapsed > 22 && roll < Math.min(0.5, 0.2 + minutes * 0.09)) {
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
    const ds = this._getDifficultyScaling();
    const bossWave = this.bossCountSpawned;
    const lvBonus = Math.max(0, this.level - 1);
    const powerScale = 1 + Math.max(0, this.level - 5) * 0.055 + (this.player?.gun?.plus || 0) * 0.09;
    const isElite =
      !isBoss &&
      this.elapsed >= 65 &&
      (kind === ENEMY_KIND.BAT || kind === ENEMY_KIND.GOLEM) &&
      Math.random() < ds.eliteChance;
    const hpScale = isBoss
      ? bt.hpMult * Math.pow(1.38, extraBossWaves) * powerScale * ds.hpMult
      : (1 + minutes * 0.32 + minutes * minutes * 0.032 + bossWave * 0.16 + lvBonus * 0.03) *
        ds.hpMult *
        (isElite ? 2.4 : 1);

    let x = rawX;
    let z = rawZ;
    const effRadius = isBoss ? base.radius * bt.scale : base.radius * (isElite ? 1.32 : 1);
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
    // Balanced mob speed: scales smoothly by Difficulty & Boss Stage (+5%/stage, capped <= 88% player speed)
    const stageSpeedMult = 1 + Math.min(0.28, bossWave * 0.05);
    const maxMobSpeed = (this.player?.stats?.moveSpeed || 7.4) * 0.88;
    e.speed = isBoss
      ? base.speed * bt.speedMult * (0.94 + ds.spdMult * 0.06)
      : Math.min(maxMobSpeed, base.speed * stageSpeedMult * ds.spdMult * (isElite ? 1.1 : 1));
    e.damage = isBoss
      ? Math.round(base.damage * bt.dmgMult * (1 + extraBossWaves * 0.35) * ds.dmgMult)
      : Math.round(base.damage * (1 + minutes * 0.14 + bossWave * 0.12 + lvBonus * 0.02) * ds.dmgMult * (isElite ? 1.3 : 1));
    e.xp = isBoss
      ? Math.round(base.xp * (1 + bossIdx * 0.45) * ds.xpMult)
      : Math.round(base.xp * (1 + bossWave * 0.16) * ds.xpMult * (isElite ? 2.8 : 1));
    e.mass = isBoss ? base.mass * (1 + bossIdx * 0.25) : base.mass * (isElite ? 1.8 : 1);
    e.shadowScale = isBoss ? base.shadowScale * bt.scale : base.shadowScale * (isElite ? 1.32 : 1);
    e.bossTier = bossIdx;
    e.bossScale = isBoss ? bt.scale : 1;
    e.enraged = false;
    e.isLegend = false;
    e.isElite = isElite;
    e.eliteShotCd = 2.0 + Math.random() * 1.4;
    e.dropY = 0;
    e.dropVy = 0;
    e.dropDelay = 0;
    e.blastRadius = 7.4;
    e.landSquash = 0;
    e.airY = 0;
    e.airVy = 0;
    e.dead = false;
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
      if (e.dead || e.dropY > 0.5 || e.dropDelay > 0) continue;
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
    const odActive = this.overdriveTimer > 0;
    const dmgMult = p.stats.damageMult * (odActive ? 1.35 : 1);
    const cdMult = p.stats.cooldownMult;

    // 1. Primary PUBG Gun (M416 / AKM / Vector / UMP45 / S12K / DP-28) + attachments + Xạ Thủ level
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

        const evo = getActiveGunEvolution(p);
        if (evo && !this.announcedEvos.has(evo.evoName)) {
          this.announcedEvos.add(evo.evoName);
          this.sound.overdrive();
          this._spawnNova(p.x, p.z, 7.2);
          this._spawnBurst(p.x, 1.2, p.z, evo.bulletColor, 22, 9.2);
          this.cb.onBanner?.(`🧬 TIẾN HÓA VŨ KHÍ: ${evo.evoName.toUpperCase()}!`);
          this.cb.onFloat?.({ text: `🧬 ${evo.evoName}!`, color: '#fde047', big: true });
        }
        const muzDmg = muzT >= 0 ? 1 + ATTACHMENTS.muzzle.dmgBonus[muzT] : 1;
        const magRate = magT >= 0 ? 1 + ATTACHMENTS.mag.rateBonus[magT] : 1;
        const magExtra = magT >= 0 ? ATTACHMENTS.mag.extraPellets[magT] : 0;
        const levelCritBonus = Math.min(0.25, Math.floor((this.level - 1) / 2) * 0.01);
        const critChance =
          gun.critBonus +
          levelCritBonus +
          (scpT >= 0 ? ATTACHMENTS.scope.critChance[scpT] : 0) +
          (p.stats.critChanceBonus || 0) +
          (evo ? evo.critChance : 0);
        const critMult =
          (scpT >= 0 ? ATTACHMENTS.scope.critMult[scpT] : 1.65) +
          (p.stats.critDmgBonus || 0) +
          (evo ? evo.critDmg : 0);
        const range = gun.range + (scpT >= 0 ? ATTACHMENTS.scope.rangeBonus[scpT] : 0);
        const apPierce = apT >= 0 ? ATTACHMENTS.ap.pierceBonus[apT] : 0;
        const apSpeed = apT >= 0 ? 1 + ATTACHMENTS.ap.speedBonus[apT] : 1;

        const plusMultDmg = 1 + (p.gun.plus || 0) * 0.08;
        const plusMultRate = 1 + (p.gun.plus || 0) * 0.03;
        const perkRate = (p.stats.fireRateMult || 1) * (odActive ? 1.75 : 1) * (evo ? evo.rateMult : 1);
        const totalRate = rar.rateMult * lvRate * magRate * plusMultRate * perkRate;
        p.timers.bow = Math.max(0.042, (gun.cooldown * cdMult) / totalRate);

        let aimAngle = p.yaw;
        const nearest = this._findNearestEnemy(p.x, p.z, range);
        if (nearest !== -1) {
          const t = this.enemies[nearest];
          aimAngle = Math.atan2(t.x - p.x, t.z - p.z);
        }

        const n = Math.min(12, gun.pellets + lvExtra + magExtra + (p.stats.extraPellets || 0) + (evo ? evo.extraPellets : 0));
        const spread = n === 1 ? 0 : gun.spread;
        const baseDmg = gun.damage * rar.dmgMult * lvDmg * muzDmg * plusMultDmg * (evo ? evo.dmgMult : 1) * dmgMult;
        const speed = gun.speed * lvSpeed * apSpeed;
        const pierce = gun.pierce + lvPierce + apPierce + (p.stats.extraPierce || 0) + (evo ? evo.extraPierce : 0);
        const life = Math.max(0.5, range / speed);
        const scMult = evo ? evo.scaleMult : 1;
        const bScale: [number, number, number] = [
          gun.bulletScale[0] * scMult,
          gun.bulletScale[1] * scMult,
          gun.bulletScale[2] * scMult,
        ];
        const bColor = odActive ? 0xfde047 : evo ? evo.bulletColor : gun.bulletColor;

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
            isCrit ? 0xfef08a : bColor,
            bScale,
            life
          );
        }
        p.aimYaw = aimAngle;
        p.aimHoldTimer = 0.32;
        p.gunRecoil = gun.id === 's12k' ? 0.24 : gun.id === 'akm' || gun.id === 'dp28' ? 0.19 : gun.id === 'vector' ? 0.09 : 0.14;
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

      const orbEvo = isOrbitEvolved(p);
      if (orbEvo && !this.announcedEvos.has('Vòng Huyết Kiếm')) {
        this.announcedEvos.add('Vòng Huyết Kiếm');
        this.sound.overdrive();
        this._spawnNova(p.x, p.z, 7.0);
        this.cb.onBanner?.('🩸 TIẾN HÓA TINH THỂ: VÒNG HUYẾT KIẾM (+40% DMG & BÁN KÍNH RỘNG)!');
        this.cb.onFloat?.({ text: '🩸 VÒNG HUYẾT KIẾM!', color: '#f43f5e', big: true });
      }
      this.orbitAngle += ((rotSpeeds[idx] * (orbEvo ? 1.18 : 1)) / Math.sqrt(cdMult)) * dt;
      const n = counts[idx];
      const r = radii[idx] + (orbEvo ? 0.65 : 0);
      const orbDmg = dmgs[idx] * (orbEvo ? 1.4 : 1) * dmgMult;
      const orbMat = this.pools?.orbs?.material as any;
      if (orbMat?.color) orbMat.color.setHex(orbEvo ? 0xf43f5e : 0x38bdf8);
      if (orbMat?.emissive) orbMat.emissive.setHex(orbEvo ? 0x881337 : 0x0369a1);
      const ringMat = this.pools?.orbitRing?.material as any;
      if (ringMat?.color) ringMat.color.setHex(orbEvo ? 0xf43f5e : 0x38bdf8);
      const kb = knockbacks[idx];
      const orbHitR = 0.62 + idx * 0.06;

      for (let i = 0; i < n; i++) {
        const a = this.orbitAngle + (i * Math.PI * 2) / n;
        const ox = p.x + Math.cos(a) * r;
        const oz = p.z + Math.sin(a) * r;
        // Wide query radius (3.4) ensures large Golems and evolved Bosses never slip past orbit detection
        const hits = this.spatial.query(ox, oz, 3.4, this._queryBuf);
        for (let h = 0; h < hits; h++) {
          const eIdx = this._queryBuf[h];
          if (eIdx >= this.enemyCount) continue;
          const e = this.enemies[eIdx];
          if (e.dead || e.orbCd > 0) continue;
          const dx = e.x - ox;
          const dz = e.z - oz;
          const minD = e.radius + orbHitR;
          if (dx * dx + dz * dz <= minD * minD) {
            e.orbCd = 0.28;
            const px = e.x - p.x;
            const pz = e.z - p.z;
            const pd = Math.hypot(px, pz) || 1;
            this._spawnBurst(ox, 0.9, oz, 0x38bdf8, 2, 4.2);
            this._damageEnemy(eIdx, orbDmg, (px / pd) * kb, (pz / pd) * kb);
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
          const strikeCount = Math.min(strikes[idx], nearby, 8);
          let picked = 0;
          for (let s = 0; s < strikeCount; s++) {
            const pick = this._queryBuf[Math.floor(Math.random() * nearby)];
            if (this.enemies[pick].dead) continue;
            let dup = false;
            for (let k = 0; k < picked; k++) {
              if (this._pickedIds[k] === pick) {
                dup = true;
                break;
              }
            }
            if (dup && nearby > strikeCount) continue;
            this._pickedIds[picked] = pick;
            this._targetsX[picked] = this.enemies[pick].x;
            this._targetsZ[picked] = this.enemies[pick].z;
            picked++;
          }

          const aoe = aoes[idx];
          const aoeSq = aoe * aoe;
          const dmg = dmgs[idx] * dmgMult;
          for (let s = 0; s < picked; s++) {
            const tx = this._targetsX[s];
            const tz = this._targetsZ[s];
            this._spawnBolt(tx, tz);
            this._spawnBurst(tx, 0.6, tz, 0x67e8f9, 6, 6.2);
            const aoeHits = this.spatial.query(tx, tz, aoe + 2.5, this._queryBuf);
            for (let h = 0; h < aoeHits; h++) {
              const eIdx = this._queryBuf[h];
              const e = this.enemies[eIdx];
              if (e.dead) continue;
              const dx = e.x - tx;
              const dz = e.z - tz;
              if (dx * dx + dz * dz <= aoeSq + e.radius * e.radius) {
                const dist = Math.hypot(dx, dz) || 1;
                this._damageEnemy(eIdx, dmg, (dx / dist) * 10.5, (dz / dist) * 10.5);
              }
            }
          }
          this.sound.lightning();
          this.camShake = Math.max(this.camShake, 0.35);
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

        const novaHits = this.spatial.query(p.x, p.z, r + 2.8, this._queryBuf);
        for (let h = 0; h < novaHits; h++) {
          const i = this._queryBuf[h];
          const e = this.enemies[i];
          if (e.dead) continue;
          const dx = e.x - p.x;
          const dz = e.z - p.z;
          const limit = r + e.radius;
          const dSq = dx * dx + dz * dz;
          if (dSq <= limit * limit) {
            const d = Math.sqrt(dSq) || 1;
            this._damageEnemy(i, dmg, (dx / d) * kb, (dz / d) * kb);
          }
        }
      }
    }
  }

  _spawnWaterRipple(x: number, z: number, startScale: number, endScale: number, maxLife: number, splashCount = 0) {
    let slot = this.waterRippleCount;
    if (slot >= this.waterRipples.length) {
      slot = 0;
    } else {
      this.waterRippleCount++;
    }
    const r = this.waterRipples[slot];
    r.x = x;
    r.z = z;
    r.startScale = startScale;
    r.endScale = endScale;
    r.maxLife = maxLife;
    r.life = maxLife;
    for (let i = 0; i < splashCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      this._spawnParticle(
        x,
        0.1,
        z,
        Math.cos(a) * spd,
        2.6 + Math.random() * 2.4,
        Math.sin(a) * spd,
        0.26 + Math.random() * 0.16,
        0.55 + Math.random() * 0.35,
        i % 2 === 0 ? 0xf0fdff : 0x67e8f9
      );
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

      // Stop against solid ruins/rocks/trees via static spatial hash (0-3 checks vs 95!)
      if (!remove) {
        const nearCols = this.colliderHash.query(b.x, b.z, 2.8, this._colliderBuf);
        for (let k = 0; k < nearCols; k++) {
          const c = cols[this._colliderBuf[k]];
          const dx = b.x - c.x;
          const dz = b.z - c.z;
          const r = c.r + 0.16;
          if (dx * dx + dz * dz < r * r) {
            this._spawnBurst(b.x, 0.85, b.z, 0xfef08a, 2, 3.2);
            remove = true;
            break;
          }
        }
      }

      // Check enemy hit via spatial hash (deferred compaction -> ZERO mid-frame hash rebuilds!)
      if (!remove) {
        const hits = this.spatial.query(b.x, b.z, 2.0, this._queryBuf);
        for (let h = 0; h < hits; h++) {
          const eIdx = this._queryBuf[h];
          if (eIdx >= this.enemyCount) continue;
          const e = this.enemies[eIdx];
          if (e.dead || e.uid === b.hit0 || e.uid === b.hit1 || e.uid === b.hit2 || e.uid === b.hit3) continue;
          const dx = e.x - b.x;
          const dz = e.z - b.z;
          const minD = e.radius + 0.34;
          if (dx * dx + dz * dz <= minD * minD) {
            const spd = Math.hypot(b.vx, b.vz) || 1;
            const hitUid = e.uid;
            if (b.isCrit) {
              this._spawnBurst(e.x, 1.0, e.z, 0xfde047, 3, 5.6);
              this.sound.crit();
            }
            this._damageEnemy(
              eIdx,
              b.damage,
              (b.vx / spd) * b.knockback,
              (b.vz / spd) * b.knockback
            );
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
    if (e.dead || e.dropY > 0.5 || e.dropDelay > 0) return false;
    const p = this.player;
    const bossBonus = e.kind === ENEMY_KIND.BOSS || e.isElite ? p.stats.bossDamageMult || 1 : 1;
    const boosted = amount * bossBonus;
    const finalDmg = e.armorTimer > 0 ? boosted * 0.5 : boosted;
    const dealt = Math.min(Math.max(0, e.hp), finalDmg);
    e.hp -= finalDmg;
    // Lifesteal heals based on actual damage dealt (strictly capped per sec + briefly suppressed after taking damage)
    const ls = p.stats.lifesteal || 0;
    if (ls > 0 && dealt > 0 && p.hp > 0 && p.hp < p.maxHp && p.lsBudget > 0 && p.lsBlockTimer <= 0) {
      const heal = Math.min(dealt * ls, p.lsBudget, p.maxHp - p.hp);
      p.hp += heal;
      p.lsBudget -= heal;
      p.lsAccum += heal;
      if (Math.random() < 0.16) {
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
    this.comboCount++;
    this.comboTimer = 2.8;
    if (this.comboCount > this.maxCombo) this.maxCombo = this.comboCount;
    if (this.overdriveTimer <= 0) {
      const wasReady = this.overdriveCharge >= 100;
      const gain = isBoss ? 30 : e.isElite ? 7 : 2.3;
      this.overdriveCharge = Math.min(100, this.overdriveCharge + gain);
      if (!wasReady && this.overdriveCharge >= 100) {
        this.sound.combo(4);
        this.cb.onBanner?.('⚡ THANH NỘ ĐẦY! Nhấn [E] để kích hoạt OVERDRIVE!');
      }
    }
    if (this.comboCount === 15 || this.comboCount === 30 || this.comboCount === 50 || this.comboCount === 80 || (this.comboCount >= 100 && this.comboCount % 50 === 0)) {
      const tier = this.comboCount >= 100 ? 5 : this.comboCount >= 80 ? 4 : this.comboCount >= 50 ? 3 : this.comboCount >= 30 ? 2 : 1;
      const tag = this.comboCount >= 100 ? 'GODLIKE!' : this.comboCount >= 80 ? 'UNSTOPPABLE!' : this.comboCount >= 50 ? 'RAMPAGE!' : this.comboCount >= 30 ? 'DOMINATING!' : 'KILLING SPREE!';
      this.sound.combo(tier);
      this.cb.onFloat?.({ text: `🔥 ×${this.comboCount} ${tag}`, color: '#fbbf24', big: true });
    }
    this._spawnBurst(e.x, isBoss ? 1.5 : 0.65, e.z, baseColor, isBoss ? 22 : 6, isBoss ? 9.5 : 5.2);
    this._spawnGem(e.x, e.z, e.xp);

    if (isBoss) {
      const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
      // Dramatic double shockwave & particle explosion on every Boss defeat!
      this._spawnNova(e.x, e.z, e.radius * 3.6);
      this._spawnBurst(e.x, 1.9, e.z, bt.color, 26, 11.0);
      this.camShake = Math.max(this.camShake, 0.95);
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
        this._restoreStageBiome();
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
          this._restoreStageBiome();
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
    e.dead = true;
    this._kindAlive[e.kind]--;
    return true;
  }

  _compactDeadEnemies() {
    for (let i = this.enemyCount - 1; i >= 0; i--) {
      if (!this.enemies[i].dead) continue;
      const last = --this.enemyCount;
      if (i !== last) {
        const tmp = this.enemies[i];
        this.enemies[i] = this.enemies[last];
        this.enemies[last] = tmp;
      }
    }
  }

  _updateEnemies(dt) {
    const p = this.player;
    const damp = Math.exp(-5.0 * dt);
    const wasm: WasmSimKernel | null = this.wasmSim;
    let closeEnemies = 0;

    // Fast path: offload spatial-grid neighbor separation, steering & obstacle collision to Rust/WASM!
    if (wasm && this.enemyCount > 0) {
      const ex = wasm.ex;
      const ez = wasm.ez;
      const evx = wasm.evx;
      const evz = wasm.evz;
      const erad = wasm.erad;
      const espd = wasm.espd;
      const eflags = wasm.eflags;

      for (let i = 0; i < this.enemyCount; i++) {
        const e = this.enemies[i];
        if (e.dead) {
          eflags[i] = 0;
          continue;
        }
        if (e.hitFlash > 0) e.hitFlash -= dt;
        if (e.kbTimer > 0) e.kbTimer = Math.max(0, e.kbTimer - dt);
        if (e.orbCd > 0) e.orbCd -= dt;
        if (e.landSquash > 0) e.landSquash = Math.max(0, e.landSquash - dt * 2.5);
        if (e.airY > 0 || e.airVy > 0) {
          e.airVy -= 26 * dt;
          e.airY += e.airVy * dt;
          if (e.airY <= 0) {
            e.airY = 0;
            e.airVy = 0;
          }
        }

        if (e.dropDelay > 0) {
          e.dropDelay -= dt;
          if (e.dropDelay <= 0) this.sound.bossDrop();
          eflags[i] = 0;
          continue;
        }
        if (e.dropY > 0) {
          e.dropVy -= 54 * dt;
          e.dropY += e.dropVy * dt;
          if (Math.random() < 0.85) {
            const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
            this._spawnParticle(
              e.x + (Math.random() - 0.5) * e.radius * 1.1,
              e.dropY + 1.4,
              e.z + (Math.random() - 0.5) * e.radius * 1.1,
              (Math.random() - 0.5) * 3.0,
              9 + Math.random() * 7,
              (Math.random() - 0.5) * 3.0,
              0.34,
              1.25,
              Math.random() < 0.4 ? 0xf97316 : Math.random() < 0.65 ? 0xf8fafc : bt.color
            );
          }
          if (e.dropY <= 0) {
            e.dropY = 0;
            e.dropVy = 0;
            e.landSquash = 1.0;
            const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
            this._onBossLand(e, bt);
          }
          eflags[i] = 0;
          continue;
        }

        e.phase += dt * (e.kind === ENEMY_KIND.BAT ? 13.5 : e.kind === ENEMY_KIND.SLIME ? 7.2 : 4.4);

        // Boss special windup / charge states handled directly in TS
        if (e.kind === ENEMY_KIND.BOSS && (e.tpTimer > 0 || e.chargeWindup > 0 || e.chargeTimer > 0)) {
          eflags[i] = 0;
          e.vx *= damp;
          e.vz *= damp;
          if (e.chargeTimer > 0) {
            const lungeSpd = e.speed * 3.85;
            e.x += e.chargeDx * lungeSpd * dt;
            e.z += e.chargeDz * lungeSpd * dt;
            e.yaw = Math.atan2(e.chargeDx, e.chargeDz);
            this._resolveWorldBounds(e);
            if (Math.random() < 0.75) {
              const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
              this._spawnParticle(e.x, 0.45, e.z, (Math.random() - 0.5) * 1.8, 1.2, (Math.random() - 0.5) * 1.8, 0.3, 1.15, bt.color);
            }
          } else {
            e.yaw = Math.atan2(p.x - e.x, p.z - e.z);
          }
          continue;
        }

        ex[i] = e.x;
        ez[i] = e.z;
        evx[i] = e.vx;
        evz[i] = e.vz;
        erad[i] = e.radius;
        espd[i] = e.speed;
        eflags[i] = 1 | (e.kind === ENEMY_KIND.BAT ? 2 : 0) | (e.kbTimer > 0 ? 4 : 0);
      }

      // Single native Rust WebAssembly call steps ALL enemies!
      closeEnemies = wasm.stepEnemies(this.enemyCount, dt, damp, p.x, p.z, ARENA_RADIUS);

      const eyaw = wasm.eyaw;
      for (let i = 0; i < this.enemyCount; i++) {
        const e = this.enemies[i];
        if (e.dead || e.dropDelay > 0 || e.dropY > 0) continue;
        if (eflags[i] & 1) {
          e.x = ex[i];
          e.z = ez[i];
          e.vx = evx[i];
          e.vz = evz[i];
          e.yaw = eyaw[i];
        }

        const toPx = p.x - e.x;
        const toPz = p.z - e.z;
        const distSq = toPx * toPx + toPz * toPz;

        if (e.isElite) {
          e.eliteShotCd -= dt;
          if (e.eliteShotCd <= 0 && distSq < 324 && distSq > 10.24) {
            const distP = Math.sqrt(distSq) || 1;
            const dirX = toPx / distP;
            const dirZ = toPz / distP;
            e.eliteShotCd = this.difficulty.id === 'nightmare' ? 2.4 : 3.2;
            spawnEnemyOrb(this, e.x + dirX * 0.9, e.z + dirZ * 0.9, dirX * 9.8, dirZ * 9.8, Math.round(e.damage * 0.85), 0xfbbf24, 3.2);
            this.sound.bossShoot();
          }
        }

        const hitDist = e.radius + p.radius - 0.08;
        const isChargingBoss = e.kind === ENEMY_KIND.BOSS && e.chargeTimer > 0;
        if (distSq < hitDist * hitDist && (p.iFrames <= 0 || (isChargingBoss && p.bossHitCd <= 0 && p.dashTime <= 0))) {
          const distP = Math.sqrt(distSq) || 1;
          const dirX = toPx / distP;
          const dirZ = toPz / distP;
          const dmg = isChargingBoss ? Math.round(e.damage * 1.45) : e.damage;
          const kb = isChargingBoss ? 22 : 8.5;
          this._hurtPlayer(
            dmg,
            -dirX * kb,
            -dirZ * kb,
            isChargingBoss,
            isChargingBoss ? { bypassIFrames: true, kbDur: 0.34, launchY: 6.2 } : undefined
          );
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
      return;
    }

    // TypeScript fallback before WASM initializes

    for (let i = 0; i < this.enemyCount; i++) {
      const e = this.enemies[i];
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.kbTimer > 0) e.kbTimer = Math.max(0, e.kbTimer - dt);
      if (e.orbCd > 0) e.orbCd -= dt;
      if (e.landSquash > 0) e.landSquash = Math.max(0, e.landSquash - dt * 2.5);
      if (e.airY > 0 || e.airVy > 0) {
        e.airVy -= 26 * dt;
        e.airY += e.airVy * dt;
        if (e.airY <= 0) {
          e.airY = 0;
          e.airVy = 0;
        }
      }

      // Boss bomb-drop descent animation from high altitude!
      if (e.dropDelay > 0) {
        e.dropDelay -= dt;
        if (e.dropDelay <= 0) this.sound.bossDrop();
        continue;
      }
      if (e.dropY > 0) {
        e.dropVy -= 54 * dt;
        e.dropY += e.dropVy * dt;
        // Fiery meteor/bomb smoke & ember wake behind the plunging boss
        if (Math.random() < 0.85) {
          const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
          this._spawnParticle(
            e.x + (Math.random() - 0.5) * e.radius * 1.1,
            e.dropY + 1.4,
            e.z + (Math.random() - 0.5) * e.radius * 1.1,
            (Math.random() - 0.5) * 3.0,
            9 + Math.random() * 7,
            (Math.random() - 0.5) * 3.0,
            0.34,
            1.25,
            Math.random() < 0.4 ? 0xf97316 : Math.random() < 0.65 ? 0xf8fafc : bt.color
          );
        }
        if (e.dropY <= 0) {
          e.dropY = 0;
          e.dropVy = 0;
          e.landSquash = 1.0;
          const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
          this._onBossLand(e, bt);
        }
        continue;
      }

      e.phase += dt * (e.kind === ENEMY_KIND.BAT ? 13.5 : e.kind === ENEMY_KIND.SLIME ? 7.2 : 4.4);

      const toPx = p.x - e.x;
      const toPz = p.z - e.z;
      const distP = Math.hypot(toPx, toPz) || 1;
      const dirX = toPx / distP;
      const dirZ = toPz / distP;

      // Elite mobs periodically fire aimed golden energy orbs so players must keep dodging!
      if (e.isElite) {
        e.eliteShotCd -= dt;
        if (e.eliteShotCd <= 0 && distP < 18 && distP > 3.2) {
          e.eliteShotCd = this.difficulty.id === 'nightmare' ? 2.4 : 3.2;
          spawnEnemyOrb(this, e.x + dirX * 0.9, e.z + dirZ * 0.9, dirX * 9.8, dirZ * 9.8, Math.round(e.damage * 0.85), 0xfbbf24, 3.2);
          this.sound.bossShoot();
        }
      }

      // Soft separation against close neighbors using spatial hash
      let sepX = 0;
      let sepZ = 0;
      const neighbors = this.spatial.query(e.x, e.z, e.radius * 2.1, this._queryBuf);
      for (let n = 0; n < neighbors; n++) {
        const j = this._queryBuf[n];
        if (j === i) continue;
        const o = this.enemies[j];
        if (o.dead) continue;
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

      // Player contact damage (reduced by PUBG Vest; charging Boss hits harder & launches!)
      const hitDist = e.radius + p.radius - 0.08;
      const isChargingBoss = e.kind === ENEMY_KIND.BOSS && e.chargeTimer > 0;
      if (distP < hitDist && (p.iFrames <= 0 || (isChargingBoss && p.bossHitCd <= 0 && p.dashTime <= 0))) {
        const dmg = isChargingBoss ? Math.round(e.damage * 1.45) : e.damage;
        const kb = isChargingBoss ? 22 : 8.5;
        this._hurtPlayer(
          dmg,
          -dirX * kb,
          -dirZ * kb,
          isChargingBoss,
          isChargingBoss ? { bypassIFrames: true, kbDur: 0.34, launchY: 6.2 } : undefined
        );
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

  _hurtPlayer(
    rawDamage,
    kbX = 0,
    kbZ = 0,
    showFloat = false,
    opts?: { bypassIFrames?: boolean; kbDur?: number; launchY?: number; label?: string }
  ) {
    const p = this.player;
    if (this.state !== 'playing' || p.dashTime > 0) return;
    if (opts?.bypassIFrames) {
      if (p.bossHitCd > 0) return;
      p.bossHitCd = 0.28;
    } else if (p.iFrames > 0) {
      return;
    }
    const vestT = p.gear.vest;
    const dmgScale = vestT >= 0 ? 1 - ATTACHMENTS.vest.reduction[vestT] : 1;
    const finalDmg = Math.max(1, Math.round(rawDamage * dmgScale));
    p.hp -= finalDmg;
    p.iFrames = 0.42;
    p.lsBlockTimer = 0.48;
    p.vx += kbX;
    p.vz += kbZ;
    if (opts?.kbDur) p.kbTimer = Math.max(p.kbTimer, opts.kbDur);
    if (opts?.launchY) p.airVy = Math.max(p.airVy, opts.launchY);
    this.camShake = Math.max(this.camShake, opts?.bypassIFrames ? 1.15 : 0.72);
    this.sound.hurt();
    if (opts?.bypassIFrames) {
      this._spawnBurst(p.x, 1.1 + p.airY, p.z, 0xfb7185, 10, 7.2);
    }
    this.cb.onDamage?.();
    if (opts?.label) {
      this.cb.onFloat?.({ text: `${opts.label} -${finalDmg}`, color: '#fb7185', big: true });
    } else if (showFloat || finalDmg >= 22) {
      this.cb.onFloat?.({ text: `-${finalDmg}`, color: '#fb7185', big: finalDmg >= 36 });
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

  _updateSuperBossAttacks(dt: number): void {
    updateBossSkills(this, dt);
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

    let frameXpGained = 0;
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
          frameXpGained += gained;
          this.sound.gem();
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
    if (frameXpGained > 0) {
      this.cb.onFloat?.({ xp: frameXpGained });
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

    // Same gun -> Overcharge / Infuse (+1)! Keeps the higher rarity and permanently boosts DMG +8% & Rate +3%
    if (prevId === gunId) {
      const upgradedRarity = tier > prevTier;
      if (upgradedRarity) p.gun.tier = tier;
      p.gun.plus = (p.gunPlus[gunId] || 0) + 1;
      p.gunPlus[gunId] = p.gun.plus;
      const rar = RARITIES[p.gun.tier];
      const msg = upgradedRarity
        ? `${g.icon} ${g.name} lên ${rar.name} & +${p.gun.plus}! (+8% DMG, +3% Tốc bắn)`
        : `${g.icon} Cường hóa ${g.name} +${p.gun.plus}! (+8% DMG, +3% Tốc bắn)`;
      this.cb.onBanner?.(msg);
      this.cb.onFloat?.({
        text: upgradedRarity ? `${g.icon} ${g.name} (${rar.name}) +${p.gun.plus}!` : `⚡ ${g.name} +${p.gun.plus} (+8% DMG)`,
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

    // Build 3 balanced Airdrop choices: Gun/Attachment at fairer rarity odds + 1 guaranteed Special Perk!
    const choices = [];
    const crateWeights = this.elapsed >= 180 ? [0, 18, 38, 32, 12] : [0, 34, 42, 20, 4];
    const crateGunWeights: Record<GunId, number> = { m416: 14, akm: 20, vector: 14, ump45: 13, s12k: 16, dp28: 23 };

    const shuffledPerks = [...AIRDROP_PERKS];
    for (let i = shuffledPerks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = shuffledPerks[i];
      shuffledPerks[i] = shuffledPerks[j];
      shuffledPerks[j] = tmp;
    }
    let perkCursor = 0;
    const pushPerkChoice = () => {
      const pk = shuffledPerks[perkCursor++];
      if (!pk) return;
      choices.push({
        id: `crate_perk_${pk.id}`,
        crateKind: 'perk',
        itemId: pk.id,
        tier: 4,
        name: pk.name,
        tag: pk.tag,
        icon: pk.icon,
        accent: pk.accent,
        levelText: pk.levelText,
        desc: pk.desc,
      });
    };

    // Slot 1: Gun / Gun Upgrade (or 20% Special Perk if player already holds Legendary/Mythic gun)
    if (this.player.gun.tier >= 3 && Math.random() < 0.2) {
      pushPerkChoice();
    } else {
      const gunId = rollWeightedKey(crateGunWeights);
      const gunTier = rollWeightedIndex(crateWeights);
      const gun = GUNS[gunId];
      const gunRar = RARITIES[gunTier];
      const sameGun = this.player.gun.id === gunId;
      const gunLevelText = sameGun
        ? gunTier > this.player.gun.tier
          ? `NÂNG ${gunRar.name.toUpperCase()} + CƯỜNG HÓA +${(this.player.gun.plus || 0) + 1}!`
          : `CƯỜNG HÓA +${(this.player.gun.plus || 0) + 1}! (+8% DMG · +3% Tốc)`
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
        desc: sameGun ? 'Đã có khẩu này! Cộng dồn +8% sát thương & +3% tốc độ bắn vĩnh viễn.' : gun.desc,
      });
    }

    // Slot 2: Prioritize an unmaxed Attachment; if gear is already high-tier (>= Lv.4), 30% chance for a 2nd Perk
    const upgradeableAtts = ATTACHMENT_IDS.filter((id) => this.player.gear[id] < 4);
    if (upgradeableAtts.length > 0 && (this.player.gear[upgradeableAtts[0]] < 3 || Math.random() < 0.7)) {
      const attId = upgradeableAtts[Math.floor(Math.random() * upgradeableAtts.length)];
      const cur = this.player.gear[attId];
      const rolledTier = rollWeightedIndex(crateWeights);
      const tier = Math.min(4, Math.max(rolledTier, cur + 1));
      const att = ATTACHMENTS[attId];
      const rar = RARITIES[tier];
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
    } else {
      pushPerkChoice();
    }

    // Slot 3: ALWAYS guaranteed Exclusive Special Airdrop Perk!
    pushPerkChoice();

    this.pendingChoices = choices;
    this.pendingModalMeta = {
      mode: 'crate',
      eyebrow: '🪂 MỞ THÙNG THÍNH ĐẶC BIỆT!',
      title: 'Chọn 1 trang bị hiếm hoặc Chỉ số Đặc biệt',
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

    // Periodic airdrop every 50s (first at 30s)
    if (this.elapsed >= this.nextAirdropTime) {
      this.nextAirdropTime += 50;
      this._spawnAirdrop();
    }

    // Periodic ambient loot refill (sparse so the meadow stays clean & readable)
    this.lootRespawnTimer -= dt;
    if (this.lootRespawnTimer <= 0) {
      this.lootRespawnTimer = 18;
      if (this.lootCount < 8) {
        const maxT = Math.min(4, 1 + Math.floor(this.elapsed / 55));
        const minT = this.elapsed > 150 ? 2 : this.elapsed > 60 ? 1 : 0;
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

  _calcXpToNext(lv: number): number {
    return calcXpToNext(lv);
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

    // Passive RPG per-level growth (+4% dmg, +8 max HP & heal, +0.08 speed, -1.5% Dash CD)
    const p = this.player;
    p.stats.damageMult += 0.04;
    p.maxHp += 8;
    p.hp = Math.min(p.maxHp, p.hp + 8);
    p.stats.moveSpeed += 0.08;
    const { dashMaxCd: lvDashCd } = computeDashCooldown(p, this.level);
    p.dashMaxCd = lvDashCd;
    p.dashCd = Math.min(p.dashCd, p.dashMaxCd);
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

    // Shuffle available core upgrades first
    for (let i = available.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = available[i];
      available[i] = available[j];
      available[j] = tmp;
    }

    const picked = available.slice(0, 3);

    // Never run out of meaningful choices at high levels!
    // Top up to 3 cards with unmaxed Gear Forge upgrades, Gun Overcharge (+1), and Endless Limit-Break cards.
    if (picked.length < 3) {
      const extras = [];

      // 1) Offer upgrading an unmaxed Attachment (+1 tier) right on Level-Up!
      const unmaxedAtts = ATTACHMENT_IDS.filter((id) => p.gear[id] < 4);
      if (unmaxedAtts.length > 0) {
        const attId = unmaxedAtts[Math.floor(Math.random() * unmaxedAtts.length)];
        const cur = p.gear[attId];
        const nextTier = Math.min(4, cur + 1);
        const att = ATTACHMENTS[attId];
        const rar = RARITIES[nextTier];
        const curText = cur >= 0 ? `Đang có Lv.${cur + 1}` : 'Chưa lắp';
        extras.push({
          id: `lv_att_${attId}`,
          crateKind: 'att',
          itemId: attId,
          tier: nextTier,
          name: att.labels[nextTier],
          tag: 'Trang bị',
          icon: att.icon,
          accent: rar.css,
          levelText: `${curText} → ${rar.badge}`,
          desc: att.describe(nextTier),
        });
      }

      // 2) Offer Overcharging the currently equipped Gun (+1 -> +8% DMG, +3% Fire Rate)
      const curGun = GUNS[p.gun.id] || GUNS.m416;
      const curRar = RARITIES[p.gun.tier] || RARITIES[0];
      extras.push({
        id: `lv_gun_${curGun.id}`,
        crateKind: 'gun',
        itemId: curGun.id,
        tier: p.gun.tier,
        name: `${curGun.name} +${(p.gun.plus || 0) + 1}`,
        tag: 'Cường hóa',
        icon: curGun.icon,
        accent: curRar.css,
        levelText: `CƯỜNG HÓA +${(p.gun.plus || 0) + 1}`,
        desc: 'Cường hóa trực tiếp khẩu súng đang cầm: +8% sát thương & +3% tốc độ bắn vĩnh viễn.',
      });

      // 3) Endless Limit-Break cards (Vampire Survivors / Brotato style)
      const lbPool = [...LIMIT_BREAK_CARDS];
      for (let i = lbPool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = lbPool[i];
        lbPool[i] = lbPool[j];
        lbPool[j] = tmp;
      }
      for (const lb of lbPool) {
        extras.push({
          id: `lv_${lb.id}`,
          crateKind: 'limit',
          itemId: lb.id,
          name: lb.name,
          tag: lb.tag,
          icon: lb.icon,
          accent: lb.accent,
          levelText: lb.levelText,
          desc: lb.desc,
        });
      }

      for (let i = 0; i < extras.length && picked.length < 3; i++) {
        picked.push(extras[i]);
      }
    }

    this.pendingChoices = picked;
    this.pendingModalMeta = null;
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
    const idx = this.particleCount++;
    const wasm: WasmSimKernel | null = this.wasmSim;
    if (wasm) {
      wasm.ptx[idx] = x;
      wasm.pty[idx] = y;
      wasm.ptz[idx] = z;
      wasm.ptvx[idx] = vx;
      wasm.ptvy[idx] = vy;
      wasm.ptvz[idx] = vz;
      wasm.ptlife[idx] = life;
      wasm.ptmax[idx] = life;
      wasm.ptsize[idx] = size;
      wasm.ptcol[idx] = colorHex;
      return;
    }
    const pt = this.particles[idx];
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
    const wasm: WasmSimKernel | null = this.wasmSim;
    if (wasm) {
      if (this.particleCount > 0) {
        this.particleCount = wasm.stepParticles(this.particleCount, dt);
      }
    } else {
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

    const waterSink = this.world.isWater && p.airY <= 0.02 ? -0.09 : 0;
    this.playerMesh.position.set(p.x, bob + p.airY + waterSink, p.z);
    // Legs face movement direction; upper body smoothly turns to aim at shot target while strafing!
    this.playerMesh.rotation.y = p.yaw;
    this.playerMesh.rotation.x = p.airY > 0.08 ? -Math.min(0.65, p.airY * 0.25) : p.dashTime > 0 ? 0.32 : runAmt * 0.08;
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
    const bodyTurn = 1 - Math.exp(-22 * this._lastDt);
    ud.bodyPivot.rotation.y += (upperYaw - ud.bodyPivot.rotation.y) * bodyTurn;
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
      ud.scopeMesh.visible = p.gear.scope >= 0 && gId !== 'dp28';
    }
    if (ud.currentScopeTier !== p.gear.scope) {
      ud.currentScopeTier = p.gear.scope;
      ud.scopeMesh.visible = p.gear.scope >= 0 && p.gun.id !== 'dp28';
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

    // Hurt invulnerability blink + dynamic Hero Tactical Ground Locator Ring
    const hurtBlink = p.iFrames > 0 && Math.floor(p.iFrames * 22) % 2 === 0;
    ud.sharedMat.color.setHex(hurtBlink ? 0xff9999 : 0xffffff);
    if (ud.heroRing) {
      ud.heroRing.visible = this.state !== 'menu' && this.state !== 'gameover';
      const hpRatioNow = p.hp / Math.max(1, p.maxHp);
      if (p.dashTime > 0) {
        ud.heroRingMat.color.setHex(0xe0f2fe);
        ud.heroRingMat.opacity = 0.95;
        ud.heroRing.scale.set(1.18, 1, 1.18);
      } else if (p.stunTimer > 0) {
        ud.heroRingMat.color.setHex(0xfde047);
        ud.heroRingMat.opacity = 0.9;
        ud.heroRing.scale.set(1.06, 1, 1.06);
      } else if (hpRatioNow <= 0.3) {
        ud.heroRingMat.color.setHex(0xf43f5e);
        ud.heroRingMat.opacity = 0.65 + Math.sin(this.elapsed * 14) * 0.25;
        ud.heroRing.scale.set(1.04, 1, 1.04);
      } else {
        ud.heroRingMat.color.setHex(0x38bdf8);
        ud.heroRingMat.opacity = 0.78;
        ud.heroRing.scale.set(1, 1, 1);
      }
      // Keep ground ring anchored cleanly at y=0.07 even when Hero hops, wades in water, or gets launched airborne!
      ud.heroRing.position.y = 0.07 - (bob + p.airY + waterSink);
    }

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

    // 2. Dynamic shadows + Enemies (grouped into 4 InstancedMeshes; shadow count capped to cut alpha overdraw!)
    let shadowCount = 0;
    const shadowMesh = this.pools.shadows;
    const shadowArr = shadowMesh.instanceMatrix.array;
    const isTurbo = this.preset.id === 'turbo';
    const maxShadows = isTurbo ? 12 : this.preset.id === 'low' ? 64 : this.preset.id === 'medium' ? 120 : 180;
    writeScalePos(shadowArr, shadowCount++, p.x, 0.09, p.z, 1.35, 1, 1.35);

    this._kindCounters.fill(0);
    for (let i = 0; i < this.enemyCount; i++) {
      const e = this.enemies[i];
      if (e.dead || e.dropDelay > 0) continue;
      // Frustum-box cull far offscreen non-boss mobs so GPU/CPU never wastes work on unseen instances!
      if (e.kind !== ENEMY_KIND.BOSS && (Math.abs(e.x - p.x) > 38 || Math.abs(e.z - p.z) > 32)) continue;
      const slot = this._kindCounters[e.kind]++;
      const mesh = this.pools.enemies[e.kind];

      let y = 0;
      let sx = 1;
      let sy = 1;
      let sz = 1;

      let bossPitch = 0;
      let bossRoll = 0;
      if (e.kind === ENEMY_KIND.SLIME) {
        const s = Math.sin(e.phase);
        y = Math.max(0, s) * 0.28;
        sy = 0.88 + s * 0.16;
        sx = sz = 1.08 - s * 0.09;
      } else if (e.kind === ENEMY_KIND.BAT) {
        y = 1.25 + Math.sin(e.phase * 0.6) * 0.22;
        sy = 0.8 + Math.sin(e.phase) * 0.35;
        if (e.isElite) { sx = sz = 1.32; sy *= 1.32; }
      } else if (e.kind === ENEMY_KIND.GOLEM) {
        y = Math.abs(Math.sin(e.phase)) * 0.12;
        if (e.isElite) sx = sy = sz = 1.32;
      } else {
        sx = sy = sz = e.bossScale;
        if (e.dropY > 0) {
          // Diving vertically from the clouds (aerodynamic stretch!)
          y = e.dropY;
          sx *= 0.84;
          sz *= 0.84;
          sy *= 1.24;
        } else {
          const isEnraged = Boolean(e.enraged || e.superPhase >= 2);
          const stride = Math.sin(e.phase * (isEnraged ? 1.25 : 1.0));
          y = Math.abs(stride) * 0.2 * e.bossScale;
          bossRoll = stride * (isEnraged ? 0.095 : 0.06);
          if (isEnraged) {
            const ragePulse = 1 + Math.sin(this.elapsed * 11 + i) * 0.045;
            sx *= ragePulse;
            sz *= ragePulse;
          }
          if (e.landSquash > 0) {
            sx *= 1 + e.landSquash * 0.34;
            sz *= 1 + e.landSquash * 0.34;
            sy *= 1 - e.landSquash * 0.36;
          } else if (e.tpTimer > 0) {
            // Rising levitation & vortex stretch before teleport blink
            y += 0.55 * e.bossScale;
            sx *= 0.64;
            sz *= 0.64;
            sy *= 1.42;
            bossRoll = Math.sin(this.elapsed * 26) * 0.14;
          } else if (e.chargeWindup > 0) {
            // Tense crouch anticipation before charge lunge
            const crouch = 1 + Math.sin(this.elapsed * 22) * 0.07;
            sx *= 1.24 * crouch;
            sz *= 1.24 * crouch;
            sy *= 0.72;
            bossPitch = -0.18;
          } else if (e.chargeTimer > 0) {
            // Aggressive forward lunge tilt & speed stretch
            sx *= 0.88;
            sy *= 0.88;
            sz *= 1.2;
            bossPitch = 0.32;
          }
        }
      }

      const kbHop = e.kbTimer > 0 && e.kind !== ENEMY_KIND.BOSS ? e.kbTimer * 0.9 : 0;
      const launchTilt = e.airY > 0.05 ? Math.min(1.1, e.airY * 0.35) : 0;
      if (launchTilt === 0 && e.kind !== ENEMY_KIND.GOLEM && e.kind !== ENEMY_KIND.BOSS) {
        // Direct flat-matrix write skips Euler->Quaternion->Matrix4.compose for 90%+ of enemies!
        writeYRotScale(mesh.instanceMatrix.array, slot, e.x, y + kbHop + e.airY, e.z, e.yaw, sx, sy, sz);
      } else {
        d.position.set(e.x, y + kbHop + e.airY, e.z);
        if (e.kind === ENEMY_KIND.BOSS) {
          d.rotation.set(bossPitch, e.yaw, bossRoll, 'YXZ');
        } else {
          d.rotation.set(launchTilt, e.yaw, e.kind === ENEMY_KIND.GOLEM ? Math.sin(e.phase) * 0.06 : launchTilt * 0.5);
        }
        d.scale.set(sx, sy, sz);
        d.updateMatrix();
        mesh.setMatrixAt(slot, d.matrix);
      }
      const baseCol = e.kind === ENEMY_KIND.BOSS ? this._bossColors[e.bossTier] : this._baseColors[e.kind];
      const windupFlash = e.kind === ENEMY_KIND.BOSS && (e.tpTimer > 0 || e.chargeWindup > 0) && Math.floor(this.elapsed * 18) % 2 === 0;
      if (e.hitFlash > 0 || windupFlash) {
        mesh.setColorAt(slot, this._flashColor);
      } else if (e.isElite) {
        const pulse = 0.45 + Math.sin(this.elapsed * 10 + i) * 0.35;
        this._color.copy(baseCol).lerp(this._eliteColor, pulse);
        mesh.setColorAt(slot, this._color);
      } else {
        mesh.setColorAt(slot, baseCol);
      }

      if (shadowCount < maxShadows && (!isTurbo || e.kind === ENEMY_KIND.BOSS) && Math.abs(e.x - p.x) < 30 && Math.abs(e.z - p.z) < 24) {
        const dropFactor = e.dropY > 0 ? Math.max(0.28, 1 - e.dropY / 56) : Math.max(0.45, 1 - (y + e.airY) * 0.08);
        const ss = e.shadowScale * dropFactor;
        writeScalePos(shadowArr, shadowCount++, e.x, 0.09, e.z, ss, 1, ss);
      }
    }

    for (let k = 0; k < 4; k++) {
      uploadInstanced(this.pools.enemies[k], this._kindCounters[k], true);
    }
    uploadInstanced(shadowMesh, shadowCount, false);

    // 3. Bullets (fast direct flat-matrix writer!)
    const bMesh = this.pools.bullets;
    const bArr = bMesh.instanceMatrix.array;
    for (let i = 0; i < this.bulletCount; i++) {
      const b = this.bullets[i];
      writeYRotScale(bArr, i, b.x, 0.88, b.z, b.yaw, b.sx, b.sy, b.sz);
      this._color.setHex(b.colorHex);
      bMesh.setColorAt(i, this._color);
    }
    uploadInstanced(bMesh, this.bulletCount, true);

    // 4. Orbiting Crystals + subtle ground ring
    const oMesh = this.pools.orbs;
    const oRing = this.pools.orbitRing;
    const orbLv = p.weapons.orbit;
    if (orbLv > 0) {
      const counts = [2, 3, 4, 5, 6, 8];
      const radii = [2.65, 2.85, 3.25, 3.55, 3.85, 4.25];
      const idx = Math.min(orbLv - 1, 5);
      const n = counts[idx];
      const r = radii[idx] + (isOrbitEvolved(p) ? 0.65 : 0);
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

    // 5. XP Gems (frustum-culled + fast direct flat-matrix writer!)
    const gMesh = this.pools.gems;
    const gArr = gMesh.instanceMatrix.array;
    let gVis = 0;
    for (let i = 0; i < this.gemCount; i++) {
      const g = this.gems[i];
      if (Math.abs(g.x - p.x) > 35 || Math.abs(g.z - p.z) > 29) continue;
      const tier = g.value >= 35 ? 2 : g.value >= 18 ? 1 : 0;
      const baseSc = tier === 2 ? 1.34 : tier === 1 ? 1.12 : 0.94;
      const sc = baseSc * (1 + Math.sin(g.phase * 1.7) * 0.07);
      writeYRotScale(gArr, gVis, g.x, 0.68 + Math.sin(g.phase) * 0.16, g.z, g.phase * 2.1, sc, sc, sc);
      gMesh.setColorAt(gVis++, this._gemColors[tier]);
    }
    uploadInstanced(gMesh, gVis, true);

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
    uploadInstanced(hMesh, this.heartCount, false);

    // 7. Particles (frustum-culled + zero-copy Rust/WASM SoA read + direct 4x4 matrix writer!)
    const ptMesh = this.pools.particles;
    const ptArr = ptMesh.instanceMatrix.array;
    const wasmPt: WasmSimKernel | null = this.wasmSim;
    let ptVis = 0;
    if (wasmPt) {
      const ptx = wasmPt.ptx;
      const pty = wasmPt.pty;
      const ptz = wasmPt.ptz;
      const ptlife = wasmPt.ptlife;
      const ptmax = wasmPt.ptmax;
      const ptsize = wasmPt.ptsize;
      const ptcol = wasmPt.ptcol;
      for (let i = 0; i < this.particleCount; i++) {
        const x = ptx[i];
        const z = ptz[i];
        if (Math.abs(x - p.x) > 36 || Math.abs(z - p.z) > 30) continue;
        const life = ptlife[i];
        const s = ptsize[i] * Math.max(0.05, life / ptmax[i]);
        writeYRotScale(ptArr, ptVis, x, pty[i], z, life * 6, s, s, s);
        this._color.setHex(ptcol[i]);
        ptMesh.setColorAt(ptVis++, this._color);
      }
    } else {
      for (let i = 0; i < this.particleCount; i++) {
        const pt = this.particles[i];
        if (Math.abs(pt.x - p.x) > 36 || Math.abs(pt.z - p.z) > 30) continue;
        const s = pt.size * Math.max(0.05, pt.life / pt.maxLife);
        writeYRotScale(ptArr, ptVis, pt.x, pt.y, pt.z, pt.life * 6, s, s, s);
        this._color.setHex(pt.colorHex);
        ptMesh.setColorAt(ptVis++, this._color);
      }
    }
    uploadInstanced(ptMesh, ptVis, true);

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
    uploadInstanced(lMesh, this.boltCount, false);

    // 9. Ground Loot: Real 3D spinning guns & distinct attachments + rarity ground rings & beams
    const lg = this.pools.lootGuns;
    const gunCounts = this._gunCounts;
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
      const hoverY = (isGun ? 0.9 : 0.74) + Math.sin(it.phase) * 0.13;

      if (isGun) {
        const gId = lg[it.itemId] ? it.itemId : 'm416';
        const c = gunCounts[gId];
        if (c < 24) {
          d.position.set(it.x, hoverY, it.z);
          // Tilted hero showcase spin so the weapon silhouette reads instantly!
          d.rotation.set(0.32, it.phase * 1.15, 0.42);
          const sc = gId === 'dp28' ? 1.75 : gId === 'vector' ? 2.15 : 1.9;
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
        const ringPulse = (isGun ? 1.24 : 0.92) + Math.sin(it.phase * 2.0) * 0.06;
        d.position.set(it.x, 0.08, it.z);
        d.rotation.set(0, it.phase * 0.55, 0);
        d.scale.set(ringPulse, 1, ringPulse);
        d.updateMatrix();
        rgMesh.setMatrixAt(rgC, d.matrix);
        rgMesh.setColorAt(rgC++, col);

        // Only show slim vertical light beams on Medkits, Rare+ guns, or Legendary+ attachments (zero screen clutter!)
        const showBeam = it.kind === 'medkit' || (isGun && it.tier >= 1) || it.tier >= 3;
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
      uploadInstanced(lg[id], gunCounts[id], false);
    }
    uploadInstanced(mkMesh, mkC, false);
    uploadInstanced(vsMesh, vsC, true);
    uploadInstanced(scMesh, scC, true);
    uploadInstanced(atMesh, atC, true);
    uploadInstanced(rgMesh, rgC, true);
    uploadInstanced(bmMesh, bmC, true);

    // 9b. Shallow Water Footstep & Splash Ripples (0 GPU cost when not on water!)
    const wrMesh = this.pools.waterRipples;
    const wrArr = wrMesh.instanceMatrix.array;
    let wrC = 0;
    if (this.waterRippleCount > 0) {
      for (let i = 0; i < this.waterRippleCount; i++) {
        const r = this.waterRipples[i];
        const t = 1 - Math.max(0, r.life / r.maxLife);
        const eased = 1 - Math.pow(1 - t, 2.2);
        const sc = r.startScale + (r.endScale - r.startScale) * eased;
        writeScalePos(wrArr, wrC, r.x, 0.065, r.z, sc, 1, sc);
        // Bright seafoam white on foot press -> smoothly fades into deep turquoise as ripple expands!
        const fade = Math.max(0.08, 1 - t);
        this._color.setRGB(0.92 * fade + 0.08, 0.99 * fade + 0.34 * (1 - fade), 1.0 * fade + 0.48 * (1 - fade));
        wrMesh.setColorAt(wrC++, this._color);
      }
    }
    uploadInstanced(wrMesh, wrC, true);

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

    // 12. Hostile Boss & Elite energy spikes (unified single magenta-crimson danger palette — zero color clutter!)
    const eoMesh = this.pools.enemyOrbs;
    const eoArr = eoMesh.instanceMatrix.array;
    for (let i = 0; i < this.enemyOrbCount; i++) {
      const o = this.enemyOrbs[i];
      const pulse = 0.96 + Math.sin(this.elapsed * 14 + i) * 0.08;
      const yaw = Math.atan2(o.vx, o.vz);
      writeYRotScale(eoArr, i, o.x, 0.92, o.z, yaw, pulse, pulse, pulse);
    }
    uploadInstanced(eoMesh, this.enemyOrbCount, false);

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
    uploadInstanced(moMesh, this.meteorCount, true);
    uploadInstanced(miMesh, this.meteorCount, true);

    // 13. Per-Boss overhead HP bars
    const bossBars = this.pools.bossBars;
    let bbIdx = 0;
    if (showHpBar && this._kindAlive[ENEMY_KIND.BOSS] > 0) {
      for (let i = 0; i < this.enemyCount && bbIdx < bossBars.length; i++) {
        const e = this.enemies[i];
        if (e.kind !== ENEMY_KIND.BOSS || e.dropDelay > 0 || e.dropY > 2.5) continue;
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
      cpuMs: this.cpuMs,
      wasm: Boolean(this.wasmSim),
      calls: this.lastDrawCalls,
      tris: this.lastTriangles,
      enemies: this.enemyCount,
      dpr: this.currentDpr,
      quality: this.preset.id,
    };
  }

  _computeCombatSummary() {
    return computeCombatSummary(this.player, this.level);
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
        if (e.kind !== ENEMY_KIND.BOSS || e.dropDelay > 0 || e.dropY > 2.5) continue;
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
          id: g.id,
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

    const { dashMaxCd, dashCdrPct } = computeDashCooldown(p, this.level);
    p.dashMaxCd = dashMaxCd;
    if (p.dashCd > dashMaxCd) p.dashCd = dashMaxCd;

    const comboLabel =
      this.comboCount >= 100
        ? 'GODLIKE'
        : this.comboCount >= 80
          ? 'UNSTOPPABLE'
          : this.comboCount >= 50
            ? 'RAMPAGE'
            : this.comboCount >= 30
              ? 'DOMINATING'
              : this.comboCount >= 15
                ? 'SPREE'
                : 'COMBO';

    this.cb.onHud?.({
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      xp: this.xp,
      xpToNext: this.xpToNext,
      level: this.level,
      stage: boss && boss.isSuper ? 'Ω' : boss && boss.isLegend ? '★' : String(this.bossCountSpawned + 1),
      elapsed: this.elapsed,
      kills: this.kills,
      dashRatio: dashMaxCd > 0 ? 1 - p.dashCd / dashMaxCd : 1,
      dashCd: p.dashCd,
      dashMaxCd,
      dashCdrPct,
      combo: this.comboCount,
      comboLabel,
      overdriveCharge: this.overdriveCharge,
      overdriveActive: this.overdriveTimer > 0,
      overdriveRatio: this.overdriveTimer > 0 ? this.overdriveTimer / this.overdriveMaxDur : this.overdriveCharge / 100,
      grenadeCd: this.grenadeCd,
      grenadeMaxCd: this.grenadeMaxCd,
      droneActive: this.droneActive,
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
  drawMinimap(ctx: CanvasRenderingContext2D, size: number): void {
    drawTacticalMinimap(this, ctx, size);
  }

  saveSession(autoResume = false): boolean {
    return saveEngineSession(this, autoResume);
  }

  getSavedSessionMeta(): any | null {
    return getSavedSessionMeta();
  }

  clearSession(): void {
    clearSessionRaw();
  }

  restoreSession(data: any, bannerText = '▶️ Đã khôi phục ván chơi trước!'): boolean {
    return restoreEngineSession(this, data, bannerText);
  }

  getArmoryPreviews(): ArmoryPreviews {
    if (!this._armoryPreviews) {
      this._armoryPreviews = renderArmoryPreviews(this);
    }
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
    this.canvas.removeEventListener('pointerdown', this._onCanvasPointer);
    this.canvas.removeEventListener('contextmenu', this._onCanvasContextMenu);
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
