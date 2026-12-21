import { ENEMY_KIND, LIMITS, UPGRADES } from './config';
import { GUNS, RARITIES } from './lootConfig';
import { BOSS_TIER_BIOME } from './biomes';
import { calcXpToNext, computeDashCooldown } from './combatMath';
import { clearSessionRaw, readSessionRaw, writeSessionRaw } from './storage';
import type { GunId } from '../types/game';

const SUPER_BOSS_IDX = 5;

export function saveEngineSession(engine: any, autoResume = false): boolean {
  if (engine._updatingReload && !autoResume) return false;
  if (autoResume) engine._updatingReload = true;
  if (engine.state !== 'playing' && engine.state !== 'paused' && engine.state !== 'levelup') return false;
  try {
    const p = engine.player;
    const lootSnap = [];
    for (let i = 0; i < engine.lootCount; i++) {
      const it = engine.loot[i];
      lootSnap.push([it.kind, it.itemId, it.tier, Math.round(it.x * 10) / 10, Math.round(it.z * 10) / 10]);
    }
    const adSnap = [];
    for (let i = 0; i < engine.airdrops.length; i++) {
      const ad = engine.airdrops[i];
      if (!ad.active) continue;
      adSnap.push({
        x: Math.round(ad.x * 10) / 10,
        z: Math.round(ad.z * 10) / 10,
        y: Math.round(ad.y * 10) / 10,
        landed: ad.landed,
      });
    }
    const enemySnap = [];
    for (let i = 0; i < engine.enemyCount && enemySnap.length < 64; i++) {
      const e = engine.enemies[i];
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
      elapsed: Math.round(engine.elapsed * 10) / 10,
      kills: engine.kills,
      level: engine.level,
      xp: Math.round(engine.xp),
      xpToNext: engine.xpToNext,
      nextBossTime: engine.nextBossTime,
      bossCountSpawned: engine.bossCountSpawned,
      nextSuperBossTime: engine.nextSuperBossTime,
      superBossCountSpawned: engine.superBossCountSpawned,
      nextLegendTime: engine.nextLegendTime,
      legendCountSpawned: engine.legendCountSpawned,
      nextAirdropTime: engine.nextAirdropTime,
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
      pendingModal:
        (engine.state === 'levelup' || engine.pendingModalTimer > 0) && engine.pendingChoices.length > 0
          ? {
              meta: engine.pendingModalMeta,
              choices: engine.pendingChoices.map(({ def: _def, ...rest }: any) => rest),
            }
          : null,
    };
    writeSessionRaw(payload);
    return true;
  } catch {
    return false;
  }
}

export function getSavedSessionMeta(): any | null {
  const data = readSessionRaw();
  if (!data) return null;
  if (Date.now() - (data.savedAt || 0) > 24 * 60 * 60 * 1000) {
    clearSessionRaw();
    return null;
  }
  return data;
}

export function restoreEngineSession(engine: any, data: any, bannerText = '▶️ Đã khôi phục ván chơi trước!'): boolean {
  if (!data || !data.player) return false;
  engine.sound.unlock();

  engine.enemyCount = 0;
  engine._kindAlive.fill(0);
  engine.bulletCount = 0;
  engine.gemCount = 0;
  engine.heartCount = 0;
  engine.particleCount = 0;
  engine.boltCount = 0;
  engine.lootCount = 0;
  engine.nearbyGunIdx = -1;
  engine.enemyOrbCount = 0;
  engine.meteorCount = 0;
  engine.eclipseFactor = 0;
  engine._lastCountdownSec = 0;
  engine.cb.onCountdown?.(null);
  const restoredBossCount = Number(data.bossCountSpawned) || 0;
  const restoredBiome =
    restoredBossCount > 0 ? BOSS_TIER_BIOME[Math.min(restoredBossCount - 1, 4)] : 'meadow';
  engine.world.setBiome(restoredBiome, true);
  engine.pendingChoices = [];
  engine.pendingModalMeta = null;
  engine.pendingModalTimer = 0;
  engine.levelUpFxTimer = 0;
  engine.levelUpCd = 0.8;
  engine.plane.active = false;
  engine.sound.stopPlaneLoop();
  for (let i = 0; i < LIMITS.novas; i++) {
    engine.novas[i].active = false;
    engine.pools.novas[i].visible = false;
  }
  for (let i = 0; i < engine.airdrops.length; i++) {
    engine.airdrops[i].active = false;
    engine.pools.airdrops[i].root.visible = false;
  }
  if (engine.pools.levelUpFx) engine.pools.levelUpFx.group.visible = false;

  engine.elapsed = Number(data.elapsed) || 0;
  engine.kills = Number(data.kills) || 0;
  engine.level = Math.max(1, Number(data.level) || 1);
  engine.xp = Math.max(0, Number(data.xp) || 0);
  engine.xpToNext = Math.max(85, Number(data.xpToNext) || calcXpToNext(engine.level));
  engine.nextBossTime = Number(data.nextBossTime) || Math.ceil((engine.elapsed + 1) / 60) * 60;
  engine.bossCountSpawned = Number(data.bossCountSpawned) || 0;
  engine.nextSuperBossTime = Number(data.nextSuperBossTime) || 360;
  engine.superBossCountSpawned = Number(data.superBossCountSpawned) || 0;
  engine.nextLegendTime = Number(data.nextLegendTime) || 450;
  engine.legendCountSpawned = Number(data.legendCountSpawned) || 0;
  engine.legendAlive = 0;
  engine.legendTotal = 0;
  engine.nextAirdropTime = Number(data.nextAirdropTime) || engine.elapsed + 20;

  engine._resetPlayer();
  const sp = data.player;
  const p = engine.player;
  p.x = Number(sp.x) || 0;
  p.z = Number(sp.z) || 0;
  p.yaw = Number(sp.yaw) || 0;
  p.facingX = Math.sin(p.yaw);
  p.facingZ = Math.cos(p.yaw);
  p.maxHp = Math.max(50, Number(sp.maxHp) || 100);
  p.hp = Math.max(1, Math.min(p.maxHp, Number(sp.hp) || p.maxHp));
  p.boostTimer = Math.max(0, Number(sp.boostTimer) || 0);
  p.iFrames = 2.0;
  if (sp.gun) {
    const validId: GunId = GUNS[sp.gun.id as GunId] ? (sp.gun.id as GunId) : 'akm';
    p.gun = {
      id: validId,
      tier: Math.min(RARITIES.length - 1, Math.max(0, sp.gun.tier || 0)),
      plus: sp.gun.plus || 0,
    };
  }
  if (sp.gunPlus) p.gunPlus = Object.assign(Object.create(null), sp.gunPlus);
  if (sp.gear) Object.assign(p.gear, sp.gear);
  if (sp.weapons) Object.assign(p.weapons, sp.weapons);
  if (sp.upgradeLevels) p.upgradeLevels = Object.assign(Object.create(null), sp.upgradeLevels);
  if (sp.stats) Object.assign(p.stats, sp.stats);
  p.stats.lifesteal = Math.max(0, Math.min(0.03, Number(p.stats.lifesteal) || 0));
  p.stats.cooldownMult = Math.max(0.3, Math.min(1, Number(p.stats.cooldownMult) || 1));
  p.stats.bossDamageMult = Math.max(1, Number(p.stats.bossDamageMult) || 1);
  p.stats.critDmgBonus = Math.max(0, Number(p.stats.critDmgBonus) || 0);
  p.stats.critChanceBonus = Math.max(0, Number(p.stats.critChanceBonus) || 0);
  p.stats.extraPellets = Math.max(0, Number(p.stats.extraPellets) || 0);
  p.stats.extraPierce = Math.max(0, Number(p.stats.extraPierce) || 0);
  p.stats.fireRateMult = Math.max(1, Number(p.stats.fireRateMult) || 1);
  p.dashMaxCd = computeDashCooldown(p, engine.level).dashMaxCd;

  if (Array.isArray(data.loot)) {
    for (const row of data.loot) {
      if (!Array.isArray(row) || row.length < 5) continue;
      const itemId = row[0] === 'gun' && !GUNS[row[1] as GunId] ? 'akm' : row[1];
      engine._spawnLoot(row[0], itemId, Math.min(RARITIES.length - 1, row[2] || 0), row[3], row[4]);
    }
  }
  if (Array.isArray(data.airdrops)) {
    for (let i = 0; i < data.airdrops.length && i < engine.airdrops.length; i++) {
      const ad = data.airdrops[i];
      engine.airdrops[i].active = true;
      engine.airdrops[i].x = ad.x;
      engine.airdrops[i].z = ad.z;
      engine.airdrops[i].y = ad.y;
      engine.airdrops[i].landed = Boolean(ad.landed);
    }
  }
  if (Array.isArray(data.enemies)) {
    const savedBossCount = engine.bossCountSpawned;
    for (const row of data.enemies) {
      if (!Array.isArray(row) || row.length < 6) continue;
      const [kind, rawX, rawZ, hp, maxHp, bossTier] = row;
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
        const e = engine._spawnEnemy(kind, ex, ez, bossTier);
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
      const e = engine._spawnEnemy(kind, ex, ez);
      if (e) {
        e.maxHp = Math.max(1, maxHp);
        e.hp = Math.max(1, Math.min(e.maxHp, hp));
      }
    }
    engine.bossCountSpawned = savedBossCount;
  }

  engine.camPos.set(p.x, 21.8, p.z + 18.2);
  engine.lastTime = performance.now();

  if (data.pendingModal && Array.isArray(data.pendingModal.choices) && data.pendingModal.choices.length > 0) {
    const restored = data.pendingModal.choices
      .map((c: any) => {
        if (c.crateKind === 'gun' && !GUNS[c.itemId as GunId]) {
          return { ...c, id: 'crate_gun_akm', itemId: 'akm', name: GUNS.akm.name, icon: GUNS.akm.icon, desc: GUNS.akm.desc };
        }
        if (c.crateKind || c.id === 'heal_fallback') return c;
        const def = UPGRADES.find((u) => u.id === c.id);
        return def ? { ...c, def } : null;
      })
      .filter(Boolean);
    if (restored.length > 0) {
      engine.pendingChoices = restored;
      engine.pendingModalMeta = data.pendingModal.meta || null;
      engine.state = 'levelup';
      engine.saveSession(false);
      engine._syncInstances();
      engine.cb.onStateChange?.('levelup');
      engine.cb.onLevelUp?.(engine.pendingChoices, engine.pendingModalMeta);
      engine.cb.onBanner?.(bannerText);
      engine._emitHud(true);
      return true;
    }
  }

  engine.state = 'playing';
  engine.saveSession(false);
  engine._syncInstances();
  engine.cb.onStateChange?.('playing');
  engine.cb.onBanner?.(bannerText);
  engine._emitHud(true);
  return true;
}
