import { ARENA_RADIUS, ENEMY_KIND, LIMITS } from './config';
import { BOSS_TIERS } from './lootConfig';
import type { BossTierDef } from '../types/game';

export interface TelegraphOpts {
  stun?: number;
  kb?: number;
  bolt?: boolean;
  slam?: boolean;
  orbs?: number;
  orbDmg?: number;
  hint?: boolean;
}

export interface TeleportOpts {
  behind?: boolean;
  bolt?: boolean;
  orbs?: number;
}

export function spawnEnemyOrb(
  engine: any,
  x: number,
  z: number,
  vx: number,
  vz: number,
  damage: number,
  color = 0xff2a6d,
  life = 4.2,
  stun = 0
): void {
  if (engine.enemyOrbCount >= LIMITS.enemyOrbs) return;
  const o = engine.enemyOrbs[engine.enemyOrbCount++];
  o.x = x;
  o.z = z;
  o.vx = vx;
  o.vz = vz;
  o.life = life;
  o.damage = damage;
  o.color = color;
  o.stun = stun;
}

export function spawnTelegraph(
  engine: any,
  rawX: number,
  rawZ: number,
  radius: number,
  maxTimer: number,
  damage: number,
  color: number,
  opts: TelegraphOpts = {}
): void {
  if (engine.meteorCount >= LIMITS.meteors) return;
  let x = rawX;
  let z = rawZ;
  const maxR = ARENA_RADIUS - Math.min(radius, 3.0);
  const dSq = x * x + z * z;
  if (dSq > maxR * maxR) {
    const d = Math.sqrt(dSq);
    x = (x / d) * maxR;
    z = (z / d) * maxR;
  }
  const mt = engine.meteors[engine.meteorCount++];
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

export function fireRadialOrbs(
  engine: any,
  x: number,
  z: number,
  count: number,
  speed: number,
  damage: number,
  color: number,
  startAngle = 0,
  radius = 2.0
): void {
  for (let k = 0; k < count; k++) {
    const a = startAngle + (k / count) * Math.PI * 2;
    spawnEnemyOrb(
      engine,
      x + Math.cos(a) * radius,
      z + Math.sin(a) * radius,
      Math.cos(a) * speed,
      Math.sin(a) * speed,
      damage,
      color
    );
  }
  engine.sound.bossShoot();
}

function startBossTeleport(
  engine: any,
  e: any,
  bt: BossTierDef,
  dist: number,
  windup: number,
  radius: number,
  dmg: number,
  stun: number,
  opts: TeleportOpts = {}
): void {
  const p = engine.player;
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
  engine._spawnBurst(e.x, 1.4, e.z, bt.color, 12, 6.5);
  spawnTelegraph(engine, tx, tz, radius, windup, 0, bt.color, { hint: true });
  engine.sound.charge();
}

function startBossCharge(engine: any, e: any, bt: BossTierDef, windup: number, duration: number, orbsAfter = 0): void {
  const p = engine.player;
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
  spawnTelegraph(engine, e.x + e.chargeDx * 4.5, e.z + e.chargeDz * 4.5, 1.35, windup, 0, bt.color, { hint: true });
  spawnTelegraph(engine, e.x + e.chargeDx * 9.0, e.z + e.chargeDz * 9.0, 1.35, windup, 0, bt.color, { hint: true });
  engine._spawnBurst(e.x, 1.1, e.z, bt.color, 8, 5.0);
  engine.sound.charge();
}

/**
 * Updates all 6 Boss skill kits, Super Boss 3-phase transitions, active ground telegraphs,
 * enemy orbs, and the Crimson Eclipse sky tint.
 */
export function updateBossSkills(engine: any, dt: number): void {
  const p = engine.player;
  let hasSuper = false;

  if (engine._kindAlive[ENEMY_KIND.BOSS] > 0) {
    for (let i = 0; i < engine.enemyCount; i++) {
      const e = engine.enemies[i];
      if (e.dead || e.kind !== ENEMY_KIND.BOSS) continue;
      if (e.dropDelay > 0 || e.dropY > 0) continue; // Still plummeting from the sky!
      const bt = BOSS_TIERS[e.bossTier] || BOSS_TIERS[0];
      if (e.armorTimer > 0) e.armorTimer = Math.max(0, e.armorTimer - dt);

      // Active Teleport windup -> blink arrival
      if (e.tpTimer > 0) {
        e.tpTimer -= dt;
        if (e.tpTimer <= 0) {
          engine._spawnBurst(e.x, 1.4, e.z, e.tpColor, 10, 5.5);
          e.x = e.tpX;
          e.z = e.tpZ;
          engine._resolveWorldBounds(e);
          engine.sound.teleport();
          engine.camShake = Math.max(engine.camShake, 0.85);
          e.landSquash = 0.72;
          engine._spawnNova(e.x, e.z, e.tpRadius * 1.45);
          engine._spawnBurst(e.x, 1.5, e.z, e.tpColor, 18, 9.0);
          if (e.tpBolt) engine._spawnBolt(e.x, e.z);
          const dx = p.x - e.x;
          const dz = p.z - e.z;
          if (dx * dx + dz * dz <= e.tpRadius * e.tpRadius) {
            const d = Math.hypot(dx, dz) || 1;
            engine._hurtPlayer(e.tpDmg, (dx / d) * 18, (dz / d) * 18, true, {
              bypassIFrames: true,
              kbDur: 0.32,
              launchY: 5.8,
            });
            if (e.tpStun > 0 && engine.state === 'playing') engine._stunPlayer(e.tpStun);
          }
          if (e.tpOrbs > 0) {
            e.spiralAngle += 0.4;
            fireRadialOrbs(engine, e.x, e.z, e.tpOrbs, 8.8, Math.round(e.damage * 0.62), e.tpColor, e.spiralAngle, e.radius + 0.6);
          }
        }
        if (bt.isSuper) hasSuper = true;
        continue;
      }

      // Active Charge windup -> lunge
      if (e.chargeWindup > 0) {
        e.chargeWindup -= dt;
        if (e.chargeWindup <= 0) {
          e.chargeTimer = e._chargeDur || 0.48;
          engine.sound.dash();
        }
        if (bt.isSuper) hasSuper = true;
        continue;
      }
      if (e.chargeTimer > 0) {
        e.chargeTimer -= dt;
        // Trailing dust/ember sparks during high-speed Boss lunge!
        if (Math.random() < dt * 22) {
          engine._spawnParticle(
            e.x + (Math.random() - 0.5) * e.radius,
            0.35 + Math.random() * 0.6,
            e.z + (Math.random() - 0.5) * e.radius,
            -e.chargeDx * 2.5 + (Math.random() - 0.5) * 1.5,
            1.4 + Math.random() * 1.8,
            -e.chargeDz * 2.5 + (Math.random() - 0.5) * 1.5,
            0.35,
            0.75,
            bt.color
          );
        }
        if (e.chargeTimer <= 0 && e.chargeOrbs > 0) {
          e.landSquash = 0.6;
          e.spiralAngle += 0.35;
          fireRadialOrbs(engine, e.x, e.z, e.chargeOrbs, 9.2, Math.round(e.damage * 0.58), bt.color, e.spiralAngle, e.radius + 0.6);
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
          e.landSquash = 0.9;
          e.speed *= 1.15;
          engine.sound.superBoss();
          engine.camShake = 1.25;
          engine._spawnNova(e.x, e.z, 9.8);
          engine._spawnBurst(e.x, 2.2, e.z, 0xff0055, 22, 10.5);
          for (let s = 0; s < 5; s++) {
            const a = (s / 5) * Math.PI * 2;
            engine._spawnEnemy(ENEMY_KIND.BAT, e.x + Math.cos(a) * 5.5, e.z + Math.sin(a) * 5.5);
          }
          engine._spawnEnemy(ENEMY_KIND.GOLEM, e.x + 5, e.z);
          engine._spawnEnemy(ENEMY_KIND.GOLEM, e.x - 5, e.z);
          const tag = e.superPhase === 3 ? 'CUỒNG NỘ · PHA 3/3' : 'PHA 2/3';
          engine.cb.onBanner?.(`🔥 SIÊU BOSS BỘC PHÁT — ${tag}!`);
        }

        e.meteorTimer -= dt;
        if (e.meteorTimer <= 0) {
          e.meteorTimer = e.superPhase === 3 ? 2.4 : e.superPhase === 2 ? 3.0 : 3.6;
          const count = 3 + e.superPhase;
          const mDmg = Math.round(e.damage * (0.85 + e.superPhase * 0.14));
          for (let m = 0; m < count; m++) {
            const a = Math.random() * Math.PI * 2;
            const dist = m === 0 ? 0.5 : 3.0 + Math.random() * 7.5;
            spawnTelegraph(
              engine,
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

        e.orbTimer -= dt;
        if (e.orbTimer <= 0) {
          e.orbTimer = e.superPhase === 3 ? 2.6 : e.superPhase === 2 ? 3.4 : 4.2;
          const count = 8 + e.superPhase * 3;
          const spd = 8.8 + e.superPhase * 1.1;
          e.spiralAngle += 0.38;
          fireRadialOrbs(engine, e.x, e.z, count, spd, Math.round(e.damage * (0.45 + e.superPhase * 0.08)), 0xff2a6d, e.spiralAngle, 2.5);
        }

        if (e.superPhase >= 2) {
          e.skillB -= dt;
          if (e.skillB <= 0) {
            e.skillB = e.superPhase === 3 ? 5.2 : 6.6;
            startBossTeleport(engine, e, bt, 5.2, 0.82, 4.2, Math.round(e.damage * 1.25), 0.9, { behind: true, bolt: true });
          }
        }
        continue;
      }

      // Regular Boss Enrage at <= 38% HP: dramatic roar burst, faster skill cadence & fiery aura!
      const hpRatio = e.hp / Math.max(1, e.maxHp);
      if (!e.enraged && hpRatio <= 0.38) {
        e.enraged = true;
        e.speed *= 1.12;
        e.landSquash = 0.85;
        engine.sound.charge();
        engine.camShake = Math.max(engine.camShake, 0.72);
        engine._spawnNova(e.x, e.z, e.radius * 3.4);
        engine._spawnBurst(e.x, 1.8, e.z, bt.color, 18, 9.2);
        engine.cb.onBanner?.(`🔥 ${bt.name.toUpperCase()} NỔI ĐIÊN CUỒNG NỘ!`);
      }
      if (e.enraged && Math.random() < dt * 10) {
        const a = Math.random() * Math.PI * 2;
        engine._spawnParticle(
          e.x + Math.cos(a) * e.radius * 0.85,
          0.4 + Math.random() * 1.4,
          e.z + Math.sin(a) * e.radius * 0.85,
          (Math.random() - 0.5) * 1.2,
          2.6 + Math.random() * 2.2,
          (Math.random() - 0.5) * 1.2,
          0.42,
          0.65,
          bt.color
        );
      }

      // Distinct Regular Boss Skill Kits (Tiers I -> V+, faster tempo when enraged)
      const skillDt = e.enraged ? dt * 1.22 : dt;
      e.skillA -= skillDt;
      e.skillB -= skillDt;

      if (e.bossTier === 0) {
        if (e.skillA <= 0 && distP < 12) {
          e.skillA = 4.6;
          spawnTelegraph(engine, e.x, e.z, 4.4, 0.95, Math.round(e.damage * 1.35), bt.color, { stun: 0.65, kb: 12, slam: true });
          engine.sound.charge();
        } else if (e.skillB <= 0 && distP > 5.0 && distP < 22) {
          e.skillB = 6.0;
          startBossCharge(engine, e, bt, 0.62, 0.48);
        }
      } else if (e.bossTier === 1) {
        if (e.skillA <= 0) {
          e.skillA = 3.1;
          const aim = Math.atan2(p.z - e.z, p.x - e.x);
          const count = 6;
          const spread = 0.95;
          for (let k = 0; k < count; k++) {
            const a = aim - spread * 0.5 + (k / (count - 1)) * spread;
            spawnEnemyOrb(
              engine,
              e.x + Math.cos(a) * 1.8,
              e.z + Math.sin(a) * 1.8,
              Math.cos(a) * 11.4,
              Math.sin(a) * 11.4,
              Math.round(e.damage * 0.72),
              0xa78bfa
            );
          }
          engine.sound.bossShoot();
        } else if (e.skillB <= 0) {
          e.skillB = 5.8;
          startBossTeleport(engine, e, bt, 6.2, 0.78, 3.3, Math.round(e.damage * 1.1), 0.45, { orbs: 8 });
        }
      } else if (e.bossTier === 2) {
        if (e.skillA <= 0) {
          e.skillA = 4.0;
          for (let m = 0; m < 3; m++) {
            const a = Math.random() * Math.PI * 2;
            const dist = m === 0 ? 0.6 : 2.8 + Math.random() * 5.0;
            spawnTelegraph(
              engine,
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
          startBossTeleport(engine, e, bt, 5.0, 0.78, 3.6, Math.round(e.damage * 1.35), 0.75, { behind: true, bolt: true });
        }
      } else if (e.bossTier === 3) {
        if (e.skillA <= 0) {
          e.skillA = 3.6;
          for (let m = 0; m < 4; m++) {
            const a = Math.random() * Math.PI * 2;
            const dist = m === 0 ? 0.6 : 3.0 + Math.random() * 6.5;
            spawnTelegraph(
              engine,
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
          spawnTelegraph(engine, e.x, e.z, 5.4, 1.0, Math.round(e.damage * 1.4), 0xea580c, {
            stun: 0.6,
            kb: 13,
            slam: true,
            orbs: 12,
            orbDmg: Math.round(e.damage * 0.62),
          });
          engine.sound.charge();
        }
      } else {
        if (e.skillA <= 0) {
          e.skillA = 3.4;
          e.skillFlip = 1 - e.skillFlip;
          if (e.skillFlip === 1) {
            for (let m = 0; m < 4; m++) {
              const a = Math.random() * Math.PI * 2;
              const dist = m === 0 ? 0.5 : 2.8 + Math.random() * 6.0;
              spawnTelegraph(
                engine,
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
            startBossCharge(engine, e, bt, 0.54, 0.48, 12);
          }
        } else if (e.skillB <= 0) {
          e.skillB = 5.2;
          startBossTeleport(engine, e, bt, 4.8, 0.74, 3.9, Math.round(e.damage * 1.4), 0.85, { behind: true, bolt: true, orbs: 8 });
        }
      }
    }
  }

  // Update active ground telegraphs
  for (let i = engine.meteorCount - 1; i >= 0; i--) {
    const mt = engine.meteors[i];
    mt.timer -= dt;
    if (mt.timer <= 0) {
      if (!mt.hint) {
        engine._spawnBurst(mt.x, 0.9, mt.z, mt.color, mt.slam ? 18 : 11, mt.slam ? 9.5 : 7.5);
        if (mt.bolt) {
          engine._spawnBolt(mt.x, mt.z);
          engine.sound.lightning();
        } else if (mt.slam) {
          engine._spawnNova(mt.x, mt.z, mt.radius * 1.35);
          engine.sound.slam();
        } else {
          engine.sound.meteor();
        }
        engine.camShake = Math.max(engine.camShake, mt.slam ? 0.75 : 0.48);
        const dx = p.x - mt.x;
        const dz = p.z - mt.z;
        if (dx * dx + dz * dz <= mt.radius * mt.radius) {
          const d = Math.hypot(dx, dz) || 1;
          const kbForce = mt.kb ? Math.max(14, mt.kb * 1.4) : 11;
          const kx = (dx / d) * kbForce;
          const kz = (dz / d) * kbForce;
          engine._hurtPlayer(mt.damage, kx, kz, true, {
            bypassIFrames: true,
            kbDur: mt.slam ? 0.36 : 0.26,
            launchY: mt.slam ? 7.2 : 4.5,
          });
          if (mt.stun > 0 && engine.state === 'playing') engine._stunPlayer(mt.stun);
        }
        if (mt.orbs > 0) {
          fireRadialOrbs(engine, mt.x, mt.z, mt.orbs, 9.0, mt.orbDmg, mt.color, Math.random() * 0.5, 1.4);
        }
      }
      const last = --engine.meteorCount;
      if (i !== last) {
        const tmp = engine.meteors[i];
        engine.meteors[i] = engine.meteors[last];
        engine.meteors[last] = tmp;
      }
    }
  }

  // Update enemy orbs
  const maxR = ARENA_RADIUS + 2;
  for (let i = engine.enemyOrbCount - 1; i >= 0; i--) {
    const o = engine.enemyOrbs[i];
    o.x += o.vx * dt;
    o.z += o.vz * dt;
    o.life -= dt;
    let remove = o.life <= 0 || o.x * o.x + o.z * o.z > maxR * maxR;
    if (!remove) {
      const dx = p.x - o.x;
      const dz = p.z - o.z;
      const hitR = p.radius + 0.36;
      if (dx * dx + dz * dz <= hitR * hitR) {
        engine._hurtPlayer(o.damage, o.vx * 0.75, o.vz * 0.75, true, { bypassIFrames: true, kbDur: 0.18 });
        if (o.stun > 0 && engine.state === 'playing') engine._stunPlayer(o.stun);
        engine._spawnBurst(o.x, 0.8, o.z, o.color, 5, 4.5);
        remove = true;
      }
    }
    if (remove) {
      const last = --engine.enemyOrbCount;
      if (i !== last) {
        const tmp = engine.enemyOrbs[i];
        engine.enemyOrbs[i] = engine.enemyOrbs[last];
        engine.enemyOrbs[last] = tmp;
      }
    }
  }

  // Update active map biome transition (handled uniformly by world.updateBiome for all 7 Boss biomes!)
  engine.world.updateBiome(dt);
}
