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
    damage: 16,
    cooldown: 0.42,
    pellets: 1,
    spread: 0.08,
    speed: 28,
    pierce: 0,
    range: 24,
    critBonus: 0.05,
    knockback: 7.2,
    bulletColor: 0xffb703,
    bulletScale: [0.85, 0.85, 1.15],
    desc: 'Cân bằng, ổn định mọi cự ly (mặc định).',
  },
  akm: {
    id: 'akm',
    name: 'AKM',
    label: 'Súng trường nặng',
    icon: '🧨',
    damage: 25,
    cooldown: 0.54,
    pellets: 1,
    spread: 0.1,
    speed: 27,
    pierce: 1,
    range: 23,
    critBonus: 0.07,
    knockback: 11.5,
    bulletColor: 0xfb923c,
    bulletScale: [0.95, 0.95, 1.35],
    desc: 'Đạn 7.62 cực rát, xuyên nhẹ & đẩy lùi mạnh.',
  },
  vector: {
    id: 'vector',
    name: 'Vector',
    label: 'Tiểu liên',
    icon: '💨',
    damage: 10,
    cooldown: 0.17,
    pellets: 1,
    spread: 0.14,
    speed: 27,
    pierce: 0,
    range: 19,
    critBonus: 0.06,
    knockback: 4.4,
    bulletColor: 0x38bdf8,
    bulletScale: [0.68, 0.68, 0.9],
    desc: 'Tốc bắn siêu nhanh, xả đạn liên thanh.',
  },
  ump45: {
    id: 'ump45',
    name: 'UMP45',
    label: 'Tiểu liên chiến thuật',
    icon: '⚡',
    damage: 15,
    cooldown: 0.27,
    pellets: 1,
    spread: 0.06,
    speed: 31,
    pierce: 0,
    range: 22.5,
    critBonus: 0.12,
    knockback: 6.4,
    bulletColor: 0x22d3ee,
    bulletScale: [0.76, 0.76, 1.15],
    desc: 'Nhanh, gọn, chính xác cao & tỉ lệ chí mạng tốt.',
  },
  s12k: {
    id: 's12k',
    name: 'S12K',
    label: 'Shotgun',
    icon: '💥',
    damage: 13,
    cooldown: 0.82,
    pellets: 5,
    spread: 0.13,
    speed: 24,
    pierce: 0,
    range: 15.5,
    critBonus: 0.04,
    knockback: 15.5,
    bulletColor: 0xf97316,
    bulletScale: [0.95, 0.95, 0.78],
    desc: 'Bắn chùm 5 viên cực rát, đẩy văng cả đàn.',
  },
  dp28: {
    id: 'dp28',
    name: 'DP-28',
    label: 'Súng máy nhẹ',
    icon: '🛸',
    damage: 20,
    cooldown: 0.48,
    pellets: 2,
    spread: 0.09,
    speed: 30,
    pierce: 1,
    range: 26,
    critBonus: 0.08,
    knockback: 10.2,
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
    hpMult: 1.3,
    speedMult: 1.0,
    dmgMult: 1.25,
    gunDropChance: 0.55,
    // [Thường, Hiếm, Sử Thi, Huyền Thoại, Thần Thoại] — sums to 100
    rarityWeights: [46, 36, 14, 4, 0],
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
    hpMult: 2.5,
    speedMult: 1.08,
    dmgMult: 1.65,
    gunDropChance: 0.65,
    rarityWeights: [24, 38, 26, 10, 2],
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
    hpMult: 4.5,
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
    hpMult: 7.8,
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
    hpMult: 13.5,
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
    hpMult: 32.0,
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
 * 6 Exclusive Airdrop Special Perks — stackable permanent late-game power spikes
 * designed to make every C-130 crate exciting and give real Boss-melting power!
 */
export const AIRDROP_PERKS: AirdropPerkDef[] = [
  {
    id: 'boss_slayer',
    name: 'Đạn Diệt Thần',
    tag: 'Đặc biệt Thính',
    icon: '☠️',
    accent: '#ef4444',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '+30% sát thương trực tiếp lên mọi Boss & Quái Tinh Anh (khắc tinh Siêu Boss Ω).',
    floatText: '+30% Sát thương Boss!',
    apply: (p) => {
      p.stats.bossDamageMult = Math.round(((p.stats.bossDamageMult || 1) + 0.3) * 100) / 100;
    },
  },
  {
    id: 'crit_dmg',
    name: 'Xung Kích Chí Mạng',
    tag: 'Đặc biệt Thính',
    icon: '🎯',
    accent: '#f59e0b',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '+45% sát thương Chí mạng & +8% tỉ lệ chí mạng cho toàn bộ phát bắn.',
    floatText: '+45% DMG Chí mạng · +8% Crit!',
    apply: (p) => {
      p.stats.critDmgBonus = Math.round(((p.stats.critDmgBonus || 0) + 0.45) * 100) / 100;
      p.stats.critChanceBonus = Math.round(((p.stats.critChanceBonus || 0) + 0.08) * 100) / 100;
    },
  },
  {
    id: 'overclock',
    name: 'Lõi Quá Tải',
    tag: 'Đặc biệt Thính',
    icon: '⚡',
    accent: '#fde047',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '+1 tia đạn mỗi loạt bắn & +18% tốc độ bắn vĩnh viễn cho mọi khẩu súng.',
    floatText: '+1 Tia đạn · +18% Tốc bắn!',
    apply: (p) => {
      p.stats.extraPellets = (p.stats.extraPellets || 0) + 1;
      p.stats.fireRateMult = Math.round(((p.stats.fireRateMult || 1) + 0.18) * 100) / 100;
    },
  },
  {
    id: 'armor_break',
    name: 'Đạn Xuyên Phá',
    tag: 'Đặc biệt Thính',
    icon: '🔩',
    accent: '#a855f7',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '+2 xuyên mục tiêu & +20% sát thương toàn bộ vũ khí (xuyên qua đàn hộ vệ tới thẳng Boss).',
    floatText: '+2 Xuyên · +20% Sát thương!',
    apply: (p) => {
      p.stats.extraPierce = (p.stats.extraPierce || 0) + 2;
      p.stats.damageMult = Math.round((p.stats.damageMult + 0.2) * 100) / 100;
    },
  },
  {
    id: 'titan_blood',
    name: 'Huyết Thanh Titan',
    tag: 'Đặc biệt Thính',
    icon: '❤️',
    accent: '#f43f5e',
    levelText: 'HỒI ĐẦY 100% MÁU',
    desc: '+55 máu tối đa, hồi đầy 100% máu tức thì và +1.2 máu/giây suốt trận.',
    floatText: '+55 Max HP · Hồi Đầy Máu!',
    apply: (p) => {
      p.maxHp += 55;
      p.hp = p.maxHp;
      p.stats.regen = Math.round((p.stats.regen + 1.2) * 100) / 100;
    },
  },
  {
    id: 'chrono_core',
    name: 'Lõi Thời Gian',
    tag: 'Đặc biệt Thính',
    icon: '⏱️',
    accent: '#38bdf8',
    levelText: 'CỘNG DỒN VĨNH VIỄN',
    desc: '-15% hồi chiêu vũ khí & Dash [Space] + +14% tốc chạy thả diều Boss.',
    floatText: '-15% Hồi chiêu · +14% Tốc chạy!',
    apply: (p) => {
      p.stats.cooldownMult = Math.max(0.3, Math.round((p.stats.cooldownMult - 0.15) * 1000) / 1000);
      p.stats.moveSpeed = Math.round(p.stats.moveSpeed * 1.14 * 100) / 100;
    },
  },
];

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
  const weights = [50, 30, 14, 5, 1];
  const slice: number[] = [];
  for (let i = minTier; i <= maxTier; i++) slice.push(weights[i] || 0);
  return minTier + rollWeightedIndex(slice);
}
