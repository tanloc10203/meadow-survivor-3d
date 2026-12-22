/**
 * Meadowfall Tactical SVG Icon Pack (36 bespoke geometric duotone icons).
 * Zero external fonts, zero HTTP requests, razor-sharp at every DPI on PC & Mobile.
 */
const ICONS: Record<string, string> = {
  // Core HUD & Actions
  heart:
    '<path d="M12 20.5 4.2 12.9a4.8 4.8 0 0 1 0-6.8 4.7 4.7 0 0 1 6.7 0L12 7.2l1.1-1.1a4.7 4.7 0 0 1 6.7 0 4.8 4.8 0 0 1 0 6.8L12 20.5Z" fill="#f43f5e" fill-opacity=".28" stroke="#fb7185" stroke-width="2" stroke-linejoin="round"/><path d="M8.5 7.5 10.5 9.5" stroke="#ffe4e6" stroke-width="1.6" stroke-linecap="round"/>',
  dash:
    '<path d="M3 8h9l-2 4h10l-7 7 1.5-5H6l2-4H3Z" fill="#38bdf8" fill-opacity=".25" stroke="#38bdf8" stroke-width="1.9" stroke-linejoin="round"/>',
  skull:
    '<path d="M12 3c-4.5 0-8 3.2-8 7.3 0 2.5 1.3 4.6 3.2 5.8V19a1.5 1.5 0 0 0 1.5 1.5h6.6a1.5 1.5 0 0 0 1.5-1.5v-2.9c1.9-1.2 3.2-3.3 3.2-5.8C20 6.2 16.5 3 12 3Z" fill="#f8fafc" fill-opacity=".18" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><circle cx="9.2" cy="10.8" r="1.4" fill="currentColor"/><circle cx="14.8" cy="10.8" r="1.4" fill="currentColor"/><path d="M10.2 17.5v3M13.8 17.5v3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  'sound-on':
    '<path d="M4 9.5h3.5L12.5 5v14l-5-4.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M16 8.5a5 5 0 0 1 0 7M18.8 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  'sound-off':
    '<path d="M4 9.5h3.5L12.5 5v14l-5-4.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="m16 9 5 6m0-6-5 6" stroke="#fb7185" stroke-width="2" stroke-linecap="round"/>',
  pause:
    '<rect x="6" y="4.5" width="4.2" height="15" rx="1.4" fill="currentColor"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.4" fill="currentColor"/>',
  play:
    '<path d="M6.5 4.8 19.5 12 6.5 19.2Z" fill="currentColor" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  settings:
    '<circle cx="12" cy="12" r="3.2" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-width="1.9"/><path d="M12 2.8v2.4m0 13.6v2.4M2.8 12h2.4m13.6 0h2.4M5.5 5.5l1.7 1.7m9.6 9.6 1.7 1.7m0-13-1.7 1.7m-9.6 9.6-1.7 1.7" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
  guide:
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22.5v-17Zm16 0A2.5 2.5 0 0 0 17.5 3H13v17h4.5a2.5 2.5 0 0 1 2.5 2.5v-17Z" fill="#38bdf8" fill-opacity=".18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  armory:
    '<path d="M2.5 10.5h15l2.5-1.5h1.5v3H19l-2 1h-3.5l-1.2 4.5h-2.6l.8-4.5H7.2l-2.7 3H2.5v-5.5Z" fill="#fbbf24" fill-opacity=".22" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9.5 7.5h4.5v3h-4.5z" fill="currentColor" fill-opacity=".35"/>',
  changelog:
    '<path d="M6 3.5h9l4 4v13a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20.5v-15.5A1.5 1.5 0 0 1 6.5 3.5Z" fill="#a78bfa" fill-opacity=".18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14.5 3.5v4.5H19M8.5 12h7M8.5 15.8h5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  restart:
    '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M19.5 4.5V9H15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  home:
    '<path d="M3.5 11.2 12 4l8.5 7.2V20a1 1 0 0 1-1 1H14.5v-5.5h-5V21h-5a1 1 0 0 1-1-1v-8.8Z" fill="currentColor" fill-opacity=".16" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>',
  close:
    '<path d="m6 6 12 12m0-12L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  check:
    '<path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  eye:
    '<path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" fill="#38bdf8" fill-opacity=".18" stroke="#7dd3fc" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="12" r="2.7" fill="#38bdf8"/>',
  rocket:
    '<path d="M14.5 3.5c3.5 0 6 2.5 6 6 0 4.5-4.5 8.5-8.5 10l-3.5-3.5c1.5-4 5.5-8.5 6-12.5Z" fill="#38bdf8" fill-opacity=".28" stroke="#7dd3fc" stroke-width="1.8" stroke-linejoin="round"/><circle cx="14.5" cy="9.5" r="1.8" fill="#fde047"/><path d="M8.5 15.5 4.5 19.5M6 12.5l-2.5 1M11.5 18l-1 2.5" stroke="#fbbf24" stroke-width="1.9" stroke-linecap="round"/>',
  bolt:
    '<path d="M13.5 2.5 5 13h6l-1 8.5L19 11h-6l.5-8.5Z" fill="#fde047" fill-opacity=".28" stroke="#fde047" stroke-width="1.8" stroke-linejoin="round"/>',
  gamepad:
    '<rect x="3" y="7" width="18" height="10" rx="4.5" fill="#38bdf8" fill-opacity=".18" stroke="currentColor" stroke-width="1.8"/><path d="M8 10v4m-2-2h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="15.5" cy="11" r="1" fill="#fb7185"/><circle cx="17.5" cy="13" r="1" fill="#4ade80"/>',
  monitor:
    '<rect x="3" y="4" width="18" height="12" rx="2" fill="#38bdf8" fill-opacity=".18" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 20h7M12 16v4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  voice:
    '<rect x="9" y="3.5" width="6" height="10" rx="3" fill="#38bdf8" fill-opacity=".22" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3.5M9 21h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  chart:
    '<path d="M4 19.5h16M7 16V11m5 5V6m5 10V9" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>',
  shake:
    '<rect x="7" y="5" width="10" height="14" rx="2" fill="#fbbf24" fill-opacity=".2" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 8.5v7M20.5 8.5v7" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>',
  tip:
    '<path d="M12 3a6 6 0 0 0-3.5 10.9c.5.4.8 1 .8 1.6h5.4c0-.6.3-1.2.8-1.6A6 6 0 0 0 12 3Z" fill="#fde047" fill-opacity=".26" stroke="#fde047" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 18.5h5M10.5 21h3" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>',

  // Guns (4 distinct weapon silhouettes!)
  'gun-ar':
    '<path d="M2 11h14.5l1.5-1h4v2h-4l-1.5 1h-2.5l-1 5h-2.4l.7-5H8l-1.5 3H4l1-3H2v-2Z" fill="currentColor" fill-opacity=".25" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.5 8.5h5V11h-5z" fill="currentColor"/>',
  'gun-smg':
    '<path d="M3 10h14v2.5h4v2h-4l-1.5 1H12l-1.2 4.5H8.5l.8-4.5H6l-1 2.8H3V10Z" fill="#38bdf8" fill-opacity=".26" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><rect x="12.5" y="15.5" width="2.2" height="5" rx=".5" fill="currentColor"/>',
  'gun-shotgun':
    '<path d="M2 11.5h19.5v2.4H16l-1.2 1.6h-5l-1.5 3.5H5.5l1.2-3.5H2v-4Z" fill="#f97316" fill-opacity=".28" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><rect x="11.5" y="13.9" width="5" height="2" rx=".6" fill="#f97316"/>',
  'gun-lmg':
    '<ellipse cx="11.5" cy="9" rx="4.5" ry="1.8" fill="#fbbf24" fill-opacity=".45" stroke="#fde047" stroke-width="1.5"/><path d="M2 11.5h19.5v2.2H15l-1.5 1.8h-4l-2 3.5H4.5l1.8-4.5H2v-3Z" fill="currentColor" fill-opacity=".24" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',

  // PUBG Attachments
  muzzle:
    '<path d="M12 2.5c3.5 3.5 6 6.8 6 10.5a6 6 0 0 1-12 0c0-3.7 2.5-7 6-10.5Z" fill="#f97316" fill-opacity=".3" stroke="#fb923c" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 10.5c1.5 1.5 2.5 3 2.5 4.5a2.5 2.5 0 0 1-5 0c0-1.5 1-3 2.5-4.5Z" fill="#fde047"/>',
  mag:
    '<path d="M13 2.5 5.5 13h5.8l-1 8.5L18.5 11h-5.8l.3-8.5Z" fill="#fbbf24" fill-opacity=".3" stroke="#fde047" stroke-width="1.8" stroke-linejoin="round"/>',
  scope:
    '<circle cx="12" cy="12" r="7.5" fill="#38bdf8" fill-opacity=".16" stroke="#38bdf8" stroke-width="1.9"/><circle cx="12" cy="12" r="2.2" fill="#fde047"/><path d="M12 2.5v3.5m0 12v3.5M2.5 12H6m12 0h3.5" stroke="#7dd3fc" stroke-width="1.8" stroke-linecap="round"/>',
  ap:
    '<path d="M12 2.5 16.5 9v9.5a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V9L12 2.5Z" fill="#a855f7" fill-opacity=".28" stroke="#c084fc" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.5 12.5h9M7.5 16h9" stroke="#e9d5ff" stroke-width="1.6"/>',
  vest:
    '<path d="M12 3 4.5 6v6.2c0 4.6 3.2 7.8 7.5 9.3 4.3-1.5 7.5-4.7 7.5-9.3V6L12 3Z" fill="#38bdf8" fill-opacity=".24" stroke="#7dd3fc" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 7.5v9M8.5 11.5h7" stroke="#e0f2fe" stroke-width="1.8" stroke-linecap="round"/>',

  // Weapons & Upgrades
  orbit:
    '<polygon points="12,3.5 18.5,12 12,20.5 5.5,12" fill="#38bdf8" fill-opacity=".32" stroke="#67e8f9" stroke-width="1.8" stroke-linejoin="round"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(-24 12 12)" fill="none" stroke="#bae6fd" stroke-width="1.5"/>',
  nova:
    '<circle cx="12" cy="12" r="4" fill="#fde047" fill-opacity=".45" stroke="#fde047" stroke-width="1.8"/><circle cx="12" cy="12" r="8.5" fill="none" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="4 3"/>',
  damage:
    '<path d="m5 19 4-4m-2 0 9.5-9.5L20 4l-1.5 3.5L9 17m-4-12 3.5 1.5L18 16m-2 3 3-3" stroke="#f43f5e" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
  haste:
    '<circle cx="12" cy="13" r="7.5" fill="#a855f7" fill-opacity=".22" stroke="#c084fc" stroke-width="1.9"/><path d="M12 9v4.2l2.8 1.6M9.5 3h5M12 3v2.5" stroke="#e9d5ff" stroke-width="1.9" stroke-linecap="round"/>',
  boots:
    '<path d="M5 17.5h14.5v-2.2c0-1.4-1-2.5-2.4-2.7l-3.6-.6-1.5-5H7.5L5 17.5Z" fill="#10b981" fill-opacity=".28" stroke="#34d399" stroke-width="1.8" stroke-linejoin="round"/><path d="M3 10h3.5M4 13h2.5" stroke="#a7f3d0" stroke-width="1.7" stroke-linecap="round"/>',
  magnet:
    '<path d="M6 5v7a6 6 0 0 0 12 0V5h-3.5v7a2.5 2.5 0 0 1-5 0V5H6Z" fill="#3b82f6" fill-opacity=".28" stroke="#60a5fa" stroke-width="1.8" stroke-linejoin="round"/><path d="M6 8.5h3.5M14.5 8.5H18" stroke="#fb7185" stroke-width="2.2"/>',
  lifesteal:
    '<path d="M12 3s6.5 6.8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 9.8 12 3 12 3Z" fill="#e11d48" fill-opacity=".35" stroke="#fb7185" stroke-width="1.9" stroke-linejoin="round"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" stroke="#ffe4e6" stroke-width="1.7" stroke-linecap="round"/>',

  // World, Airdrop & Bosses
  plane:
    '<path d="M21 11.5 14.5 9.8V4.5a1 1 0 0 0-2 0v5.3L5.5 12l-2.5-1.5v3l2.5-1 7 1.7v4.3l-2 1.2v1.3l3-1 3 1v-1.3l-2-1.2v-4.3l6.5-1.7a1 1 0 0 0 0-1Z" fill="#f8fafc" fill-opacity=".25" stroke="#f8fafc" stroke-width="1.5" stroke-linejoin="round"/>',
  airdrop:
    '<path d="M5 9a7 7 0 0 1 14 0H5Z" fill="#f8fafc" fill-opacity=".25" stroke="#f8fafc" stroke-width="1.7"/><path d="m7 9 3 4.5M17 9l-3 4.5" stroke="#cbd5e1" stroke-width="1.4"/><rect x="7" y="13.5" width="10" height="7" rx="1.2" fill="#ef4444" fill-opacity=".45" stroke="#f87171" stroke-width="1.7"/><path d="M7 15.8h10" stroke="#3b82f6" stroke-width="2"/>',
  crate:
    '<rect x="4" y="6" width="16" height="13" rx="2" fill="#ef4444" fill-opacity=".35" stroke="#f87171" stroke-width="1.8"/><path d="M4 10.5h16" stroke="#3b82f6" stroke-width="2.6"/><path d="M10.5 14.5h3" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>',
  medkit:
    '<rect x="3.5" y="6" width="17" height="13" rx="2.5" fill="#f8fafc" fill-opacity=".2" stroke="#f8fafc" stroke-width="1.8"/><path d="M9 6V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6" stroke="#f8fafc" stroke-width="1.7"/><path d="M12 9.5v6M9 12.5h6" stroke="#f43f5e" stroke-width="2.4" stroke-linecap="round"/>',
  crown:
    '<path d="M3.5 18 5 8l4.5 4L12 6l2.5 6L19 8l1.5 10H3.5Z" fill="#fbbf24" fill-opacity=".32" stroke="#fde047" stroke-width="1.8" stroke-linejoin="round"/>',
  boss:
    '<path d="M5 7 3 3l4.5 2h9L21 3l-2 4v6.5c0 4-3.1 7.2-7 7.5-3.9-.3-7-3.5-7-7.5V7Z" fill="#f43f5e" fill-opacity=".28" stroke="#fb7185" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 11.5 10.8 13M15.5 11.5 13.2 13" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>',
  warn:
    '<path d="M12 3.5 21 19.5H3L12 3.5Z" fill="#f59e0b" fill-opacity=".26" stroke="#fbbf24" stroke-width="1.9" stroke-linejoin="round"/><path d="M12 9.5v4.5" stroke="#fef08a" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.1" fill="#fef08a"/>',
  download:
    '<path d="M12 4v11m0 0-4-4m4 4 4-4" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 17.5v1.5a1.5 1.5 0 0 0 1.5 1.5h11a1.5 1.5 0 0 0 1.5-1.5v-1.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  compass:
    '<circle cx="12" cy="12" r="8.5" fill="#f43f5e" fill-opacity=".18" stroke="#fb7185" stroke-width="1.8"/><polygon points="15.5,8.5 13.4,13.4 8.5,15.5 10.6,10.6" fill="#fde047" stroke="#fde047" stroke-width="1.2" stroke-linejoin="round"/>',
  save:
    '<path d="M5 4.5h11l3.5 3.5V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V6A1.5 1.5 0 0 1 6 4.5Z" fill="#38bdf8" fill-opacity=".22" stroke="#7dd3fc" stroke-width="1.8" stroke-linejoin="round"/><rect x="8" y="4.5" width="7" height="4.5" fill="#e0f2fe" fill-opacity=".4"/><rect x="7.5" y="13.5" width="9" height="7" rx="1" fill="#38bdf8" fill-opacity=".3" stroke="#bae6fd" stroke-width="1.4"/>',
};

export type IconName = keyof typeof ICONS;

/**
 * Returns an inline crisp SVG icon HTML string for use in HUD, cards, modals & loadout slots.
 */
export function iconHtml(name: string, size = 16, extraClass = ''): string {
  const body = ICONS[name] || ICONS.bolt;
  const cls = extraClass ? `g-ico ${extraClass}` : 'g-ico';
  return `<span class="${cls}" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">${body}</svg></span>`;
}

/**
 * Maps any Meadowfall gun ID, attachment ID, or upgrade ID to its bespoke SVG icon name.
 */
export function getGameIconName(id: string): string {
  switch (id) {
    case 'm416':
    case 'akm':
    case 'bow':
      return 'gun-ar';
    case 'vector':
    case 'ump45':
      return 'gun-smg';
    case 's12k':
      return 'gun-shotgun';
    case 'dp28':
      return 'gun-lmg';
    case 'muzzle':
    case 'mag':
    case 'scope':
    case 'ap':
    case 'vest':
    case 'orbit':
    case 'nova':
    case 'damage':
    case 'haste':
    case 'magnet':
    case 'lifesteal':
    case 'medkit':
      return id;
    case 'might':
    case 'lb_might':
      return 'damage';
    case 'lightning':
    case 'lb_rate':
      return 'bolt';
    case 'speed':
      return 'boots';
    case 'vitality':
    case 'heal_fallback':
    case 'titan_blood':
    case 'lb_vital':
      return 'heart';
    case 'boss_slayer':
    case 'lb_boss':
      return 'boss';
    case 'crit_dmg':
    case 'lb_crit':
      return 'scope';
    case 'overclock':
      return 'bolt';
    case 'armor_break':
      return 'ap';
    case 'chrono_core':
      return 'haste';
    default:
      return 'bolt';
  }
}

/**
 * Hydrates all `<i data-ico="name" data-size="16"></i>` placeholders in static HTML once at startup.
 */
export function hydrateStaticIcons(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>('[data-ico]').forEach((el) => {
    const name = el.dataset.ico || 'bolt';
    const size = Number(el.dataset.size) || 16;
    const body = ICONS[name] || ICONS.bolt;
    el.classList.add('g-ico');
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none">${body}</svg>`;
  });
}
