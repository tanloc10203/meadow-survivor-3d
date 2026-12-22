import type { AttachmentDef, AttachmentId, BossTierDef, GunDef, GunId, PlayerState, RarityDef } from '../types/game';

/**
 * PUBG-inspired guns (6 rapid/assault/SMG/shotgun/LMG models), 5 rarities, attachments,
 * and evolving Boss tiers with transparent probabilistic drop tables.
 */
export const RARITIES: RarityDef[] = [
  { id: 0, key: 'common', name: 'Thường', hex: 0x22c55e, css: '#22c55e', dmgMult: 1.0, rateMult: 1.0, badge: 'Lv.1' },
  { id: 1, key: 'rare', name: 'Hiếm', hex: 0x3b82f6, css: '#3b82f6', dmgMult: 1.28, rateMult: 1.1, badge: 'Lv.2' },
  { id: 2, key: 'epic', name: 'Sử Thi', hex: 0xa855f7, css: '#a855f7', dmgMult: 1.62, rateMult: 1.2, badge: 'Lv.3' },
  { id: 3, key: 'legendary', name: 'Huyền Thoại', hex: 0xf59e0b, css: '#f59e0b', dmgMult: 2.1, rateMult: 1.32, badge: 'THÍNH' },
  { id: 4, key: 'mythic', name: 'Thần Thoại', hex: 0xef4444, css: '#ef4444', dmgMult: 2.75, rateMult: 1.45, badge: 'THẦN' },
];

export const GUNS: Record<GunId, GunDef> = {
  m416: {
    id: 'm416',
    name: 'M416',
    label: 'Súng trường',
    icon: '🔫',
    damage: 23,
    cooldown: 0.34,
    pellets: 1,
    spread: 0.08,
    speed: 29,
    pierce: 0,
    range: 24,
    critBonus: 0.07,
    knockback: 7.4,
    bulletColor: 0xffb703,
    bulletScale: [0.85, 0.85, 1.15],
    desc: 'Cân bằng, ổn định mọi cự ly (mặc định).',
  },
  akm: {
    id: 'akm',
    name: 'AKM',
    label: 'Súng trường nặng',
    icon: '🧨',
    damage: 35,
    cooldown: 0.46,
    pellets: 1,
    spread: 0.1,
    speed: 28,
    pierce: 1,
    range: 23.5,
    critBonus: 0.09,
    knockback: 11.8,
    bulletColor: 0xfb923c,
    bulletScale: [0.95, 0.95, 1.35],
    desc: 'Đạn 7.62 cực rát, xuyên nhẹ & đẩy lùi mạnh.',
  },
  vector: {
    id: 'vector',
    name: 'Vector',
    label: 'Tiểu liên',
    icon: '💨',
    damage: 13,
    cooldown: 0.16,
    pellets: 1,
    spread: 0.13,
    speed: 28,
    pierce: 0,
    range: 19.5,
    critBonus: 0.07,
    knockback: 4.8,
    bulletColor: 0x38bdf8,
    bulletScale: [0.68, 0.68, 0.9],
    desc: 'Tốc bắn siêu nhanh, xả đạn liên thanh.',
  },
  ump45: {
    id: 'ump45',
    name: 'UMP45',
    label: 'Tiểu liên chiến thuật',
    icon: '⚡',
    damage: 20,
    cooldown: 0.24,
    pellets: 1,
    spread: 0.06,
    speed: 31,
    pierce: 0,
    range: 22.5,
    critBonus: 0.14,
    knockback: 6.6,
    bulletColor: 0x22d3ee,
    bulletScale: [0.76, 0.76, 1.15],
    desc: 'Nhanh, gọn, chính xác cao & tỉ lệ chí mạng tốt.',
  },
  s12k: {
    id: 's12k',
    name: 'S12K',
    label: 'Shotgun',
    icon: '💥',
    damage: 15,
    cooldown: 0.74,
    pellets: 5,
    spread: 0.13,
    speed: 25,
    pierce: 0,
    range: 16,
    critBonus: 0.06,
    knockback: 15.8,
    bulletColor: 0xf97316,
    bulletScale: [0.95, 0.95, 0.78],
    desc: 'Bắn chùm 5 viên cực rát, đẩy văng cả đàn.',
  },
  dp28: {
    id: 'dp28',
    name: 'DP-28',
    label: 'Súng máy nhẹ',
    icon: '🛸',
    damage: 24,
    cooldown: 0.43,
    pellets: 2,
    spread: 0.09,
    speed: 30,
    pierce: 1,
    range: 26,
    critBonus: 0.09,
    knockback: 10.5,
    bulletColor: 0xfde047,
    bulletScale: [0.92, 0.92, 1.4],
    desc: 'Băng đạn đĩa tròn, bắn đôi xuyên mục tiêu tầm xa.',
  },
};

export const GUN_IDS = Object.keys(GUNS) as GunId[];

/**
 * Evolving Boss tiers spawned every 60 seconds.
 * Stronger bosses are larger, recolored, tougher, and have higher (but never guaranteed 100%)
 * gun drop rates & better rarity odds.
 */
export const BOSS_TIERS: BossTierDef[] = [
  {
    tier: 1,
    roman: 'I',
    name: 'Vệ Thần Đá',
    spawnAt: '01:00',
    color: 0xe11d48,
    css: '#e11d48',
    scale: 1.0,
    hpMult: 1.65,
    speedMult: 1.0,
    dmgMult: 1.25,
    gunDropChance: 0.72,
    // [Thường, Hiếm, Sử Thi, Huyền Thoại, Thần Thoại] — sums to 100
    rarityWeights: [30, 40, 22, 7, 1],
    gunWeights: { m416: 24, vector: 22, ump45: 19, s12k: 16, akm: 14, dp28: 5 },
    desc: 'Kẻ gác đền cổ xưa: lối đánh cận chiến cục súc, có thể gồng lao húc và dậm đất gây choáng.',
    skills: [
      { icon: '💥', name: 'Dậm Địa Chấn', desc: 'Tụ lực vòng đỏ quanh thân rồi dậm nổ, đẩy lùi và gây choáng 0.65s.' },
      { icon: '🦏', name: 'Lao Đâm Húc', desc: 'Gồng người rồi húc thẳng tốc độ cao (1.45× sát thương + choáng nhẹ).' },
    ],
  },
  {
    tier: 2,
    roman: 'II',
    name: 'Vệ Thần Bão Tố',
    spawnAt: '02:00',
    color: 0x7c3aed,
    css: '#7c3aed',
    scale: 1.15,
    hpMult: 3.4,
    speedMult: 1.08,
    dmgMult: 1.65,
    gunDropChance: 0.8,
    rarityWeights: [14, 36, 32, 14, 4],
    gunWeights: { m416: 16, vector: 16, ump45: 16, s12k: 18, akm: 20, dp28: 14 },
    desc: 'Cơ động và khó lường — tốc biến áp sát rồi xả loạt cầu gió tốc độ cao.',
    skills: [
      { icon: '🌪️', name: 'Quạt Đạn Lốc', desc: 'Bắn chùm 6 cầu gió hình nón siêu nhanh về phía người chơi.' },
      { icon: '💨', name: 'Tốc Biến Gió', desc: 'Dịch chuyển áp sát kèm vòng nổ gió và tỏa 8 cầu gió 360°.' },
    ],
  },
  {
    tier: 3,
    roman: 'III',
    name: 'Vệ Thần Lôi Thần',
    spawnAt: '03:00',
    color: 0x0284c7,
    css: '#0284c7',
    scale: 1.3,
    hpMult: 6.5,
    speedMult: 1.14,
    dmgMult: 2.15,
    gunDropChance: 0.75,
    rarityWeights: [10, 26, 34, 22, 8],
    gunWeights: { m416: 12, vector: 12, ump45: 14, s12k: 18, akm: 22, dp28: 22 },
    desc: 'Chúa tể sấm sét: chuyên dịch chuyển tập kích và gọi mưa sét gây choáng nặng.',
    skills: [
      { icon: '⚡', name: 'Dịch Chuyển Sét', desc: 'Biến mất và giáng xuống sau lưng bạn kèm tia sét — trúng gây choáng 0.75s.' },
      { icon: '🌩️', name: 'Mưa Sét Phạt', desc: 'Gọi 3 cột sét báo trước quanh người chơi, sát thương lớn + choáng 0.7s.' },
    ],
  },
  {
    tier: 4,
    roman: 'IV',
    name: 'Vệ Thần Dung Nham',
    spawnAt: '04:00',
    color: 0xea580c,
    css: '#ea580c',
    scale: 1.45,
    hpMult: 11.5,
    speedMult: 1.2,
    dmgMult: 2.8,
    gunDropChance: 0.84,
    rarityWeights: [0, 15, 33, 36, 16],
    gunWeights: { m416: 10, vector: 10, ump45: 12, s12k: 18, akm: 24, dp28: 26 },
    desc: 'Khổng lồ hỏa ngục: phủ kín mặt đất bằng thiên thạch và cầu lửa sát thương cực lớn.',
    skills: [
      { icon: '☄️', name: 'Mưa Thiên Thạch', desc: 'Thả 4 thiên thạch dung nham báo trước quanh bạn, nổ rộng sát thương cao.' },
      { icon: '🔥', name: 'Bộc Phá Nham Thạch', desc: 'Nổ địa chấn lửa diện rộng quanh thân và bắn 12 cầu lửa 360°.' },
    ],
  },
  {
    tier: 5,
    roman: 'V+',
    name: 'Thái Cổ Chiến Thần',
    spawnAt: '05:00+',
    color: 0xf59e0b,
    css: '#f59e0b',
    scale: 1.6,
    hpMult: 20.0,
    speedMult: 1.25,
    dmgMult: 3.65,
    gunDropChance: 0.92,
    rarityWeights: [0, 8, 24, 40, 28],
    gunWeights: { m416: 8, vector: 10, ump45: 10, s12k: 18, akm: 24, dp28: 30 },
    desc: 'Chiến thần toàn năng: kết hợp dịch chuyển ám sát, lao húc, đạn xoắn ốc và mưa phán quyết.',
    skills: [
      { icon: '✨', name: 'Ám Sát Dịch Chuyển', desc: 'Dịch chuyển áp sát kèm dậm sét vàng — sát thương rất to & choáng 0.85s.' },
      { icon: '⚔️', name: 'Liên Hoàn Đâm & Xoắn', desc: 'Lao húc cực nhanh rồi xả 12 cầu năng lượng vàng xoắn ốc.' },
      { icon: '🌟', name: 'Mưa Phán Quyết', desc: 'Gọi 4 vòng sét thiên thạch vàng rơi dày đặc quanh mục tiêu.' },
    ],
  },
  {
    tier: 6,
    roman: 'Ω',
    isSuper: true,
    name: 'Hủy Diệt Thái Cổ',
    spawnAt: '06:00',
    color: 0xff0055,
    css: '#ff0055',
    scale: 2.35,
    hpMult: 48.0,
    speedMult: 1.18,
    dmgMult: 4.5,
    gunDropChance: 1.0,
    rarityWeights: [0, 0, 0, 0, 100],
    gunWeights: { m416: 8, vector: 12, ump45: 10, s12k: 18, akm: 22, dp28: 30 },
    desc: 'Siêu Boss 3 giai đoạn cực căng! Triệu hồi Nhật Thực Đỏ và chắc chắn rớt súng + 2 phụ kiện Thần Thoại.',
    skills: [
      { icon: '🌑', name: 'Nhật Thực & Khiên 3 Pha', desc: 'Ở 66% và 33% máu: bật khiên giảm 50% sát thương trong 1.6s, tăng tốc và gọi đàn hộ vệ.' },
      { icon: '🌀', name: 'Dịch Chuyển Hư Không', desc: 'Từ Pha 2: dịch chuyển sát người chơi, nổ sóng âm gây choáng 0.9s + sát thương khủng.' },
      { icon: '☄️', name: 'Đại Hồng Thủy Thiên Thạch', desc: 'Thả 4–6 thiên thạch (Pha 3 có choáng nhẹ) kết hợp 11–17 cầu đạn xoắn ốc.' },
    ],
  },
];

export const ATTACHMENTS: Record<AttachmentId, AttachmentDef> = {
  muzzle: {
    id: 'muzzle',
    name: 'Nòng giảm giật',
    short: 'Nòng',
    icon: '🔥',
    labels: ['Nòng Lv.1', 'Nòng Lv.2', 'Nòng Lv.3', 'Nòng Vàng', 'Nòng Thần'],
    dmgBonus: [0.16, 0.34, 0.56, 0.85, 1.25],
    describe: (t) => `+${Math.round(ATTACHMENTS.muzzle.dmgBonus[t] * 100)}% sát thương súng`,
  },
  mag: {
    id: 'mag',
    name: 'Băng đạn nhanh',
    short: 'Băng đạn',
    icon: '⚡',
    labels: ['Băng Lv.1', 'Băng Lv.2', 'Băng Lv.3', 'Băng Vàng', 'Băng Thần'],
    rateBonus: [0.16, 0.34, 0.52, 0.75, 1.05],
    extraPellets: [0, 0, 1, 2, 3],
    describe: (t) => {
      const r = Math.round(ATTACHMENTS.mag.rateBonus[t] * 100);
      const p = ATTACHMENTS.mag.extraPellets[t];
      return p > 0 ? `+${r}% tốc bắn & +${p} tia` : `+${r}% tốc độ bắn`;
    },
  },
  scope: {
    id: 'scope',
    name: 'Ống ngắm',
    short: 'Scope',
    icon: '🔭',
    labels: ['Scope 2x', 'Scope 4x', 'Scope 6x', 'Scope 8x', 'Scope 15x'],
    critChance: [0.14, 0.26, 0.4, 0.56, 0.72],
    critMult: [1.75, 1.95, 2.15, 2.45, 2.8],
    rangeBonus: [2, 4, 6, 9, 13],
    describe: (t) =>
      `+${Math.round(ATTACHMENTS.scope.critChance[t] * 100)}% chí mạng (×${ATTACHMENTS.scope.critMult[t]})`,
  },
  ap: {
    id: 'ap',
    name: 'Đạn xuyên giáp',
    short: 'Xuyên',
    icon: '🔩',
    labels: ['Xuyên +1', 'Xuyên +2', 'Xuyên +3', 'Xuyên +4', 'Xuyên +6'],
    pierceBonus: [1, 2, 3, 4, 6],
    speedBonus: [0.12, 0.22, 0.32, 0.45, 0.6],
    describe: (t) => `+${ATTACHMENTS.ap.pierceBonus[t]} xuyên mục tiêu`,
  },
  vest: {
    id: 'vest',
    name: 'Áo giáp',
    short: 'Giáp',
    icon: '🛡️',
    labels: ['Giáp Lv.1', 'Giáp Lv.2', 'Giáp Lv.3', 'Giáp Vàng', 'Giáp Thần'],
    reduction: [0.15, 0.28, 0.42, 0.56, 0.68],
    describe: (t) => `Giảm ${Math.round(ATTACHMENTS.vest.reduction[t] * 100)}% sát thương nhận`,
  },
};

export const ATTACHMENT_IDS: AttachmentId[] = ['muzzle', 'mag', 'scope', 'ap', 'vest'];

export interface AirdropPerkDef {
  id: 'boss_slayer' | 'crit_dmg' | 'overclock' | 'armor_break' | 'titan_blood' | 'chrono_core';
  name: string;
  tag: string;
  icon: string;
  accent: string;
  levelText: string;
  desc: string;
  floatText: string;
  apply: (p: PlayerState) => void;
}

/**
 * 6 Exclusive Airdrop Special Perks — balanced stackable late-game bonuses
 * so every C-130 crate feels rewarding without breaking late-game tension.
 */
export const AIRDROP_PERKS: AirdropPerkDef[] = [
  {
    id: 'boss_slayer',
    name: 'Đạn Diệt Thần',
    tag: 'Đặc biệt Thính',
    icon: '☠️',
    accent: '#ef4444',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '+15% sát thương trực tiếp lên mọi Boss & Quái Tinh Anh.',
    floatText: '+15% Sát thương Boss!',
    apply: (p) => {
      p.stats.bossDamageMult = Math.round(((p.stats.bossDamageMult || 1) + 0.15) * 100) / 100;
    },
  },
  {
    id: 'crit_dmg',
    name: 'Xung Kích Chí Mạng',
    tag: 'Đặc biệt Thính',
    icon: '🎯',
    accent: '#f59e0b',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '+20% sát thương Chí mạng & +4% tỉ lệ chí mạng cho toàn bộ phát bắn.',
    floatText: '+20% DMG Chí mạng · +4% Crit!',
    apply: (p) => {
      p.stats.critDmgBonus = Math.round(((p.stats.critDmgBonus || 0) + 0.2) * 100) / 100;
      p.stats.critChanceBonus = Math.round(((p.stats.critChanceBonus || 0) + 0.04) * 100) / 100;
    },
  },
  {
    id: 'overclock',
    name: 'Lõi Quá Tải',
    tag: 'Đặc biệt Thính',
    icon: '⚡',
    accent: '#fde047',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '+12% tốc độ bắn & +8% sát thương vĩnh viễn cho mọi khẩu súng.',
    floatText: '+12% Tốc bắn · +8% Sát thương!',
    apply: (p) => {
      p.stats.fireRateMult = Math.round(((p.stats.fireRateMult || 1) + 0.12) * 100) / 100;
      p.stats.damageMult = Math.round((p.stats.damageMult + 0.08) * 100) / 100;
    },
  },
  {
    id: 'armor_break',
    name: 'Đạn Xuyên Phá',
    tag: 'Đặc biệt Thính',
    icon: '🔩',
    accent: '#a855f7',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '+1 xuyên mục tiêu & +10% sát thương toàn bộ vũ khí.',
    floatText: '+1 Xuyên · +10% Sát thương!',
    apply: (p) => {
      p.stats.extraPierce = (p.stats.extraPierce || 0) + 1;
      p.stats.damageMult = Math.round((p.stats.damageMult + 0.1) * 100) / 100;
    },
  },
  {
    id: 'titan_blood',
    name: 'Huyết Thanh Titan',
    tag: 'Đặc biệt Thính',
    icon: '❤️',
    accent: '#f43f5e',
    levelText: 'TĂNG MÁU & HỒI PHỤC',
    desc: '+25 máu tối đa, hồi ngay +40 HP và +0.5 máu/giây suốt trận.',
    floatText: '+25 Max HP · +40 HP!',
    apply: (p) => {
      p.maxHp += 25;
      p.hp = Math.min(p.maxHp, p.hp + 40);
      p.stats.regen = Math.round((p.stats.regen + 0.5) * 100) / 100;
    },
  },
  {
    id: 'chrono_core',
    name: 'Lõi Thời Gian',
    tag: 'Đặc biệt Thính',
    icon: '⏱️',
    accent: '#38bdf8',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '-8% hồi chiêu vũ khí & Dash [Space] + +7% tốc chạy.',
    floatText: '-8% Hồi chiêu · +7% Tốc chạy!',
    apply: (p) => {
      p.stats.cooldownMult = Math.max(0.3, Math.round((p.stats.cooldownMult - 0.08) * 1000) / 1000);
      p.stats.moveSpeed = Math.round(p.stats.moveSpeed * 1.07 * 100) / 100;
    },
  },
];

export interface LimitBreakDef {
  id: 'lb_might' | 'lb_rate' | 'lb_crit' | 'lb_boss' | 'lb_vital';
  name: string;
  tag: string;
  icon: string;
  accent: string;
  levelText: string;
  desc: string;
  floatText: string;
  apply: (p: PlayerState) => void;
}

/**
 * Endless Limit-Break cards (Vampire Survivors / Brotato style) so high-level players
 * ALWAYS have meaningful 3-card choices even after maxing out all 10 core upgrades.
 */
export const LIMIT_BREAK_CARDS: LimitBreakDef[] = [
  {
    id: 'lb_might',
    name: 'Đột Phá Hỏa Lực',
    tag: 'Vượt Giới Hạn',
    icon: '🔥',
    accent: '#f97316',
    levelText: 'CỘNG DỒN VÔ HẠN',
    desc: '+10% sát thương toàn bộ vũ khí & kỹ năng.',
    floatText: '+10% Sát thương!',
    apply: (p) => {
      p.stats.damageMult = Math.round((p.stats.damageMult + 0.1) * 100) / 100;
    },
  },
  {
    id: 'lb_rate',
    name: 'Đột Phá Tốc Xả',
    tag: 'Vượt Giới Hạn',
    icon: '⚡',
    accent: '#fde047',
    levelText: 'CỘNG DỒN VÔ HẠN',
    desc: '+8% tốc độ bắn vĩnh viễn cho mọi khẩu súng.',
    floatText: '+8% Tốc bắn!',
    apply: (p) => {
      p.stats.fireRateMult = Math.round(((p.stats.fireRateMult || 1) + 0.08) * 100) / 100;
    },
  },
  {
    id: 'lb_crit',
    name: 'Đột Phá Chí Mạng',
    tag: 'Vượt Giới Hạn',
    icon: '🎯',
    accent: '#f59e0b',
    levelText: 'CỘNG DỒN VÔ HẠN',
    desc: '+4% tỉ lệ chí mạng & +15% sát thương chí mạng.',
    floatText: '+4% Crit · +15% DMG Crit!',
    apply: (p) => {
      p.stats.critChanceBonus = Math.round(((p.stats.critChanceBonus || 0) + 0.04) * 100) / 100;
      p.stats.critDmgBonus = Math.round(((p.stats.critDmgBonus || 0) + 0.15) * 100) / 100;
    },
  },
  {
    id: 'lb_boss',
    name: 'Đột Phá Diệt Boss',
    tag: 'Vượt Giới Hạn',
    icon: '☠️',
    accent: '#ef4444',
    levelText: 'CỘNG DỒN VÔ HẠN',
    desc: '+12% sát thương trực tiếp lên Boss & Quái Tinh Anh.',
    floatText: '+12% Sát thương Boss!',
    apply: (p) => {
      p.stats.bossDamageMult = Math.round(((p.stats.bossDamageMult || 1) + 0.12) * 100) / 100;
    },
  },
  {
    id: 'lb_vital',
    name: 'Đột Phá Sinh Lực',
    tag: 'Vượt Giới Hạn',
    icon: '❤️',
    accent: '#22c55e',
    levelText: 'CỘNG DỒN VÔ HẠN',
    desc: '+22 máu tối đa, hồi ngay +35 HP và +0.4 máu/giây.',
    floatText: '+22 Max HP · +35 HP!',
    apply: (p) => {
      p.maxHp += 22;
      p.hp = Math.min(p.maxHp, p.hp + 35);
      p.stats.regen = Math.round((p.stats.regen + 0.4) * 100) / 100;
    },
  },
];

export interface GunEvolutionDef {
  gunId: GunId;
  reqAtt: AttachmentId;
  reqTier: number;
  evoName: string;
  bulletColor: number;
  dmgMult: number;
  rateMult: number;
  extraPellets: number;
  extraPierce: number;
  critChance: number;
  critDmg: number;
  scaleMult: number;
  desc: string;
}

/**
 * 6 Signature Weapon Evolutions (Vampire Survivors style):
 * Triggered automatically when the gun is paired with its matching Legendary/Mythic attachment (>= tier 3)!
 */
export const GUN_EVOLUTIONS: Record<GunId, GunEvolutionDef> = {
  m416: {
    gunId: 'm416',
    reqAtt: 'muzzle',
    reqTier: 3,
    evoName: 'M416 Hỏa Thần',
    bulletColor: 0xfde047,
    dmgMult: 1.28,
    rateMult: 1.12,
    extraPellets: 0,
    extraPierce: 1,
    critChance: 0,
    critDmg: 0,
    scaleMult: 1.24,
    desc: 'Tiến hóa từ Nòng Vàng/Thần: +28% DMG, +12% tốc bắn & +1 xuyên, đạn ánh kim rực sáng!',
  },
  akm: {
    gunId: 'akm',
    reqAtt: 'ap',
    reqTier: 3,
    evoName: 'AKM Phá Giáp',
    bulletColor: 0xff4d00,
    dmgMult: 1.3,
    rateMult: 1.08,
    extraPellets: 0,
    extraPierce: 2,
    critChance: 0,
    critDmg: 0,
    scaleMult: 1.28,
    desc: 'Tiến hóa từ Xuyên Vàng/Thần: +30% DMG & +2 xuyên giáp, đạn lửa đỏ xé toạc cả hàng quái!',
  },
  vector: {
    gunId: 'vector',
    reqAtt: 'mag',
    reqTier: 3,
    evoName: 'Plasma Minigun',
    bulletColor: 0x00f5ff,
    dmgMult: 1.12,
    rateMult: 1.32,
    extraPellets: 1,
    extraPierce: 0,
    critChance: 0,
    critDmg: 0,
    scaleMult: 1.18,
    desc: 'Tiến hóa từ Băng Vàng/Thần: +32% tốc bắn & +1 tia Plasma xanh ngọc siêu liên thanh!',
  },
  ump45: {
    gunId: 'ump45',
    reqAtt: 'scope',
    reqTier: 3,
    evoName: 'UMP45 Sát Thủ',
    bulletColor: 0xd946ef,
    dmgMult: 1.18,
    rateMult: 1.1,
    extraPellets: 0,
    extraPierce: 1,
    critChance: 0.15,
    critDmg: 0.45,
    scaleMult: 1.22,
    desc: 'Tiến hóa từ Scope 8x/15x: +15% Crit, +45% DMG Chí mạng & đạn laser tím chí tử!',
  },
  s12k: {
    gunId: 's12k',
    reqAtt: 'muzzle',
    reqTier: 3,
    evoName: 'Long Hỏa Pháo',
    bulletColor: 0xff3300,
    dmgMult: 1.24,
    rateMult: 1.1,
    extraPellets: 2,
    extraPierce: 0,
    critChance: 0,
    critDmg: 0,
    scaleMult: 1.26,
    desc: 'Tiến hóa từ Nòng Vàng/Thần: +2 tia chùm lửa rồng & +24% sát thương quét sạch cận chiến!',
  },
  dp28: {
    gunId: 'dp28',
    reqAtt: 'mag',
    reqTier: 3,
    evoName: 'Pháo Đài Đĩa Bay',
    bulletColor: 0xa3e635,
    dmgMult: 1.24,
    rateMult: 1.15,
    extraPellets: 1,
    extraPierce: 1,
    critChance: 0,
    critDmg: 0,
    scaleMult: 1.24,
    desc: 'Tiến hóa từ Băng Vàng/Thần: +1 tia đạn, +1 xuyên & +24% DMG năng lượng xanh lục!',
  },
};

export function getActiveGunEvolution(p: PlayerState): GunEvolutionDef | null {
  const evo = GUN_EVOLUTIONS[p.gun.id];
  if (!evo) return null;
  return (p.gear[evo.reqAtt] ?? -1) >= evo.reqTier ? evo : null;
}

export function isOrbitEvolved(p: PlayerState): boolean {
  return (p.weapons.orbit || 0) >= 6 && (p.stats.lifesteal || 0) > 0;
}

export function rollWeightedIndex(weights: number[]): number {
  let total = 0;
  for (let i = 0; i < weights.length; i++) total += weights[i];
  if (total <= 0) return 0;
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r <= 0) return i;
  }
  return weights.length - 1;
}

export function rollWeightedKey<K extends string>(weightMap: Record<K, number>): K {
  const keys = Object.keys(weightMap) as K[];
  const vals = keys.map((k) => weightMap[k]);
  return keys[rollWeightedIndex(vals)];
}

export function rollRarity(minTier = 0, maxTier = 4): number {
  const weights = [34, 34, 20, 9, 3];
  const slice: number[] = [];
  for (let i = minTier; i <= maxTier; i++) slice.push(weights[i] || 0);
  return minTier + rollWeightedIndex(slice);
}
