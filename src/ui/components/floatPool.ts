import type { FloatPayload } from '../../types/game';

/**
 * Pre-allocated 12-slot DOM pool for floating "+XP / +HP / +Stat / -DMG" combat labels.
 * ZERO DOM element allocations & ZERO forced synchronous layout reflows (`offsetWidth`)!
 */
export function createFloatPool(layer: HTMLElement) {
  const pool = Array.from({ length: 12 }, () => {
    const el = document.createElement('span');
    el.className = 'float-pop';
    layer.appendChild(el);
    return { el, flip: false };
  });

  let cursor = 1; // Slot 0 is reserved for batched XP counter
  let xpAccum = 0;
  let xpLastAt = 0;
  let xpRenderAt = 0;

  return function spawnFloat({ xp, text, color = '#fde047', big = false }: FloatPayload): void {
    const now = performance.now();
    if (typeof xp === 'number' && xp > 0) {
      xpAccum = now - xpLastAt < 520 ? xpAccum + xp : xp;
      xpLastAt = now;
      // Throttle XP label DOM animation restarts to max ~6/sec so high-level Magnet never lags!
      if (now - xpRenderAt < 165) {
        pool[0].el.textContent = `+${xpAccum} XP`;
        return;
      }
      xpRenderAt = now;
      const item = pool[0];
      item.flip = !item.flip;
      const el = item.el;
      el.textContent = `+${xpAccum} XP`;
      el.style.color = '#67e8f9';
      el.style.setProperty('--fx', '58px');
      el.style.setProperty('--fy', '-18px');
      el.className = item.flip ? 'float-pop show-a' : 'float-pop show-b';
      return;
    }

    const slot = cursor;
    cursor = cursor + 1 >= pool.length ? 1 : cursor + 1;
    const item = pool[slot];
    item.flip = !item.flip;
    const el = item.el;
    const jitterX = Math.round(((slot % 5) - 2) * 28 + (Math.random() - 0.5) * 14);
    const jitterY = -28 - (slot % 3) * 18;
    el.textContent = text || '';
    el.style.color = color;
    el.style.setProperty('--fx', `${jitterX}px`);
    el.style.setProperty('--fy', `${jitterY}px`);
    const base = big ? 'float-pop big ' : 'float-pop ';
    el.className = base + (item.flip ? 'show-a' : 'show-b');
  };
}
