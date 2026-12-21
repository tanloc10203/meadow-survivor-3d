import type { FloatPayload } from '../../types/game';

/**
 * Pre-allocated 12-slot DOM pool for floating "+XP / +HP / +Stat / -DMG" combat labels.
 * Zero DOM element allocations during gameplay!
 */
export function createFloatPool(layer: HTMLElement) {
  const pool = Array.from({ length: 12 }, () => {
    const el = document.createElement('span');
    el.className = 'float-pop';
    layer.appendChild(el);
    return el;
  });

  let cursor = 1; // Slot 0 is reserved for batched XP counter
  let xpAccum = 0;
  let xpLastAt = 0;

  return function spawnFloat({ xp, text, color = '#fde047', big = false }: FloatPayload): void {
    const now = performance.now();
    if (typeof xp === 'number' && xp > 0) {
      xpAccum = now - xpLastAt < 480 ? xpAccum + xp : xp;
      xpLastAt = now;
      const el = pool[0];
      el.textContent = `+${xpAccum} XP`;
      el.style.color = '#67e8f9';
      el.style.setProperty('--fx', '58px');
      el.style.setProperty('--fy', '-18px');
      el.className = 'float-pop';
      void el.offsetWidth;
      el.className = 'float-pop show';
      return;
    }

    const slot = cursor;
    cursor = cursor + 1 >= pool.length ? 1 : cursor + 1;
    const el = pool[slot];
    const jitterX = Math.round(((slot % 5) - 2) * 28 + (Math.random() - 0.5) * 14);
    const jitterY = -28 - (slot % 3) * 18;
    el.textContent = text || '';
    el.style.color = color;
    el.style.setProperty('--fx', `${jitterX}px`);
    el.style.setProperty('--fy', `${jitterY}px`);
    el.className = big ? 'float-pop big' : 'float-pop';
    void el.offsetWidth;
    el.className = big ? 'float-pop big show' : 'float-pop show';
  };
}
