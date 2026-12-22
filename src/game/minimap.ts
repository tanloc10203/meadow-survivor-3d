import { ARENA_RADIUS, ENEMY_KIND } from './config';
import { RARITIES } from './lootConfig';
import { BIOMES, type BiomeId } from './biomes';

const bgCache = new Map<string, HTMLCanvasElement>();

function getStaticMinimapBg(engine: any, size: number): HTMLCanvasElement {
  const biomeId: BiomeId = engine.world?.biomeId || 'meadow';
  const cacheKey = `${size}_${biomeId}`;
  const cached = bgCache.get(cacheKey);
  if (cached) return cached;
  const biome = BIOMES[biomeId] || BIOMES.meadow;

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const half = size * 0.5;
  const isLarge = size >= 300;
  const k = size / 152;
  const pad = Math.round(7 * k);
  const scale = (half - pad) / ARENA_RADIUS;
  const toX = (wx: number) => half + wx * scale;
  const toY = (wz: number) => half + wz * scale;

  ctx.save();
  ctx.beginPath();
  ctx.arc(half, half, half - 2 * k, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = biome.mapBg;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = biome.mapArena;
  ctx.beginPath();
  ctx.arc(half, half, ARENA_RADIUS * scale, 0, Math.PI * 2);
  ctx.fill();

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

  ctx.fillStyle = 'rgba(218, 211, 184, 0.48)';
  ctx.beginPath();
  ctx.arc(half, half, 9 * scale, 0, Math.PI * 2);
  ctx.fill();

  if (isLarge) {
    ctx.fillStyle = 'rgba(30, 58, 36, 0.55)';
    const cols = engine.world.colliders;
    for (let i = 0; i < cols.length; i++) {
      const col = cols[i];
      ctx.beginPath();
      ctx.arc(toX(col.x), toY(col.z), Math.max(2, col.r * scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = biome.mapBorder;
  ctx.lineWidth = Math.max(2, 2 * k * 0.7);
  ctx.beginPath();
  ctx.arc(half, half, ARENA_RADIUS * scale, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = isLarge ? 3 : 2;
  ctx.beginPath();
  ctx.arc(half, half, half - 2 * k, 0, Math.PI * 2);
  ctx.stroke();

  bgCache.set(cacheKey, c);
  return c;
}

/**
 * Renders the 2D tactical radar / expanded map canvas using a pre-baked static background
 * (zero per-frame `ctx.clip()` or static redraw overhead — eliminates 200ms frame dips!).
 */
export function drawTacticalMinimap(engine: any, ctx: CanvasRenderingContext2D, size: number): void {
  const half = size * 0.5;
  const isLarge = size >= 300;
  const k = size / 152;
  const pad = Math.round(7 * k);
  const scale = (half - pad) / ARENA_RADIUS;
  const toX = (wx: number) => half + wx * scale;
  const toY = (wz: number) => half + wz * scale;

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(getStaticMinimapBg(engine, size), 0, 0);

  // Temporary Shrinking Blue Zone ring on Minimap
  if (engine.blueZone?.active) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(2, 2.2 * k);
    ctx.beginPath();
    ctx.arc(half, half, engine.blueZone.radius * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Active Ancient Shrine marker (pulsing cyan-gold diamond)
  if (engine.shrine?.active) {
    const sx = toX(engine.shrine.x);
    const sy = toY(engine.shrine.z);
    const sr = isLarge ? 7 : 4.5;
    ctx.save();
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(1.5, 1.4 * k);
    ctx.beginPath();
    ctx.moveTo(sx, sy - sr);
    ctx.lineTo(sx + sr, sy);
    ctx.lineTo(sx, sy + sr);
    ctx.lineTo(sx - sr, sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const pl = engine.plane;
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

  const lowHp = engine.player.hp / Math.max(1, engine.player.maxHp) <= 0.4;
  const lootDot = isLarge ? 6 : 3;
  const lootHalf = lootDot * 0.5;
  for (let i = 0; i < engine.lootCount; i++) {
    const it = engine.loot[i];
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

  const step = engine.enemyCount > 160 && !isLarge ? 2 : 1;
  const eDot = isLarge ? 3.6 : 2;
  const eHalf = eDot * 0.5;
  ctx.fillStyle = 'rgba(248, 113, 113, 0.74)';
  for (let i = 0; i < engine.enemyCount; i += step) {
    const e = engine.enemies[i];
    if (e.dead || e.kind === ENEMY_KIND.BOSS) continue;
    ctx.fillRect(toX(e.x) - eHalf, toY(e.z) - eHalf, eDot, eDot);
  }

  if (engine._kindAlive[ENEMY_KIND.BOSS] > 0) {
    const br = isLarge ? 8 : 4.2;
    for (let i = 0; i < engine.enemyCount; i++) {
      const e = engine.enemies[i];
      if (e.dead || e.kind !== ENEMY_KIND.BOSS) continue;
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

  const p = engine.player;
  const pulse = (Math.sin(engine.elapsed * 6) + 1) * 0.5;
  const adHalf = isLarge ? 7 : 4;
  for (let i = 0; i < engine.airdrops.length; i++) {
    const ad = engine.airdrops[i];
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
}
