/**
 * Custom sleek game-UI Tooltip controller.
 * Replaces ugly native browser `title="..."` tooltips everywhere via delegated pointer/focus events.
 * Supports `data-tip`, optional `data-tip-title`, optional `data-tip-pos` ("top"|"bottom"|"left"|"right"),
 * and automatically migrates any residual `title` attribute on hover/focus.
 */
export function initTooltips(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('game-tooltip')) return;

  const tipEl = document.createElement('div');
  tipEl.id = 'game-tooltip';
  tipEl.className = 'game-tooltip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.innerHTML = '<div class="gt-title"></div><div class="gt-body"></div>';
  document.body.appendChild(tipEl);

  const titleEl = tipEl.querySelector<HTMLElement>('.gt-title')!;
  const bodyEl = tipEl.querySelector<HTMLElement>('.gt-body')!;

  let activeTarget: HTMLElement | null = null;
  let hideTimer = 0;

  const findTipTarget = (start: EventTarget | null): HTMLElement | null => {
    let cur = start instanceof Element ? start : null;
    while (cur && cur !== document.body) {
      if (cur instanceof HTMLElement) {
        if (cur.hasAttribute('title')) {
          const nativeTitle = cur.getAttribute('title') || '';
          cur.removeAttribute('title');
          if (nativeTitle && !cur.dataset.tip) {
            cur.dataset.tip = nativeTitle;
          }
        }
        if (cur.dataset.tip) return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  };

  const positionTooltip = (target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    const pref = target.dataset.tipPos || 'top';
    const margin = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Measure tooltip at its natural size
    const tw = tipEl.offsetWidth || 160;
    const th = tipEl.offsetHeight || 36;

    let pos = pref;
    if (pos === 'top' && rect.top - th - margin < 8) pos = 'bottom';
    else if (pos === 'bottom' && rect.bottom + th + margin > vh - 8) pos = 'top';
    else if (pos === 'left' && rect.left - tw - margin < 8) pos = 'right';
    else if (pos === 'right' && rect.right + tw + margin > vw - 8) pos = 'left';

    let x = rect.left + rect.width * 0.5 - tw * 0.5;
    let y = rect.top - th - margin;

    if (pos === 'bottom') {
      y = rect.bottom + margin;
    } else if (pos === 'left') {
      x = rect.left - tw - margin;
      y = rect.top + rect.height * 0.5 - th * 0.5;
    } else if (pos === 'right') {
      x = rect.right + margin;
      y = rect.top + rect.height * 0.5 - th * 0.5;
    }

    // Clamp cleanly inside viewport
    x = Math.max(8, Math.min(vw - tw - 8, x));
    y = Math.max(8, Math.min(vh - th - 8, y));

    tipEl.dataset.pos = pos;
    tipEl.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
  };

  const show = (target: HTMLElement) => {
    clearTimeout(hideTimer);
    const text = target.dataset.tip || '';
    if (!text) return;
    activeTarget = target;

    const heading = target.dataset.tipTitle || '';
    if (heading) {
      titleEl.textContent = heading;
      titleEl.style.display = 'block';
    } else {
      titleEl.style.display = 'none';
    }
    bodyEl.textContent = text;
    tipEl.style.setProperty('--gt-accent', target.dataset.tipAccent || '#38bdf8');
    tipEl.classList.add('visible');
    positionTooltip(target);
  };

  const hide = () => {
    activeTarget = null;
    tipEl.classList.remove('visible');
  };

  // Migrate any initial static `title` attributes so browser native tooltips never trigger
  document.querySelectorAll<HTMLElement>('[title]').forEach((el) => {
    const t = el.getAttribute('title');
    el.removeAttribute('title');
    if (t && !el.dataset.tip) el.dataset.tip = t;
  });

  document.addEventListener(
    'pointerover',
    (e) => {
      if ((e as PointerEvent).pointerType === 'touch') return;
      const target = findTipTarget(e.target);
      if (target) {
        if (target !== activeTarget) show(target);
      } else if (activeTarget) {
        hide();
      }
    },
    true
  );

  document.addEventListener(
    'pointerout',
    (e) => {
      if (!activeTarget) return;
      const related = (e as PointerEvent).relatedTarget;
      if (related instanceof Node && activeTarget.contains(related)) return;
      hideTimer = window.setTimeout(hide, 30);
    },
    true
  );

  document.addEventListener(
    'pointerdown',
    () => {
      if (activeTarget) hide();
    },
    true
  );

  document.addEventListener(
    'focusin',
    (e) => {
      const target = findTipTarget(e.target);
      if (target) show(target);
    },
    true
  );

  document.addEventListener(
    'focusout',
    () => {
      if (activeTarget) hide();
    },
    true
  );

  window.addEventListener('scroll', hide, { capture: true, passive: true });
  window.addEventListener('blur', hide);
}
