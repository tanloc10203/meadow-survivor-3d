export function $<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T;
}

export function formatTime(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function statBarHtml(label: string, valText: string, pct: number, color: string): string {
  return `
    <div class="st-item">
      <div class="st-row"><span>${label}</span><strong>${valText}</strong></div>
      <div class="st-track"><i style="width:${Math.max(4, Math.min(100, pct))}%;background:${color}"></i></div>
    </div>
  `;
}

export function guideItemCardHtml(img: string, glow: string, title: string, desc: string): string {
  return `
    <div class="g-item-card">
      <div class="g-item-thumb" style="--ig:${glow}"><img src="${img}" alt="${title}" /></div>
      <div class="g-item-info"><strong>${title}</strong><span>${desc}</span></div>
    </div>
  `;
}

export interface RackItemSpec {
  key: string;
  thumb: string;
  title: string;
  subtitle: string;
  accent?: string;
  thumbClass?: string;
}

/**
 * Shared 2-column left-rail selector list used by both the Gun Armory and Boss Dossier.
 */
export function renderRackList(
  container: HTMLElement,
  items: RackItemSpec[],
  activeKey: string,
  onSelect: (key: string) => void
): void {
  container.innerHTML = items
    .map(
      (it) => `
      <button class="rack-item${it.key === activeKey ? ' active' : ''}" type="button" data-rack-key="${it.key}"${
        it.accent ? ` style="--ri-accent:${it.accent}"` : ''
      }>
        <img class="rack-thumb${it.thumbClass ? ` ${it.thumbClass}` : ''}" src="${it.thumb}" alt="${it.title}" />
        <div class="rack-meta">
          <strong>${it.title}</strong>
          <span>${it.subtitle}</span>
        </div>
      </button>
    `
    )
    .join('');

  container.querySelectorAll<HTMLButtonElement>('.rack-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.rackKey;
      if (k !== undefined) onSelect(k);
    });
  });
}

export interface ModalController {
  isOpen: () => boolean;
  setOpen: (open: boolean) => void;
}

export interface ModalConfig {
  overlay: HTMLElement;
  closeBtn: HTMLElement;
  onSoundClick: () => void;
  onVisibilityChange?: (open: boolean) => void;
  onOpen?: () => void;
}

/**
 * Shared modal lifecycle controller (open/close toggle, backdrop dismiss, close button).
 */
export function createModalController(cfg: ModalConfig): ModalController {
  let open = false;

  const setOpen = (next: boolean) => {
    open = next;
    if (next) cfg.onOpen?.();
    cfg.overlay.classList.toggle('hidden', !next);
    cfg.onVisibilityChange?.(next);
  };

  cfg.closeBtn.addEventListener('click', () => {
    cfg.onSoundClick();
    setOpen(false);
  });

  cfg.overlay.addEventListener('click', (e) => {
    if (e.target === cfg.overlay) setOpen(false);
  });

  return {
    isOpen: () => open,
    setOpen,
  };
}
