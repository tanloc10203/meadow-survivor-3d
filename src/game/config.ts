import type { AgentClassDef, AgentClassId, DifficultyDef, DifficultyId, EnemyStatDef, QualityId, QualityPreset, UpgradeDef } from '../types/game';

export const ARENA_RADIUS = 68;
export const STORAGE_KEY = 'meadowfall_save_v1';
export const SESSION_KEY = 'meadowfall_session_v1';

export const PALETTE = {
  sky: 0xb7e4ff,
  fog: 0xd4efff,
  hemiSky: 0xdff5ff,
  hemiGround: 0x5c8f43,
  sun: 0xfff3d1,
  grassBase: '#78c454',
  stone: 0xc2c8cf,
  stoneDark: 0x919aa6,
  trunk: 0x7d5336,
  foliageA: 0x3b9b51,
  foliageB: 0x2f8144,
  grassBladeA: 0x5eb243,
  grassBladeB: 0x8ad45f,
  flowerColors: [0xe6ebd0, 0xe8dc96, 0xdfc4b0],
  playerBody: 0x3b82f6,
  playerCloak: 0xf97316,
  playerSkin: 0xffe0bd,
  playerHat: 0x1e3a8a,
  bullet: 0xffb703,
  orb: 0x0ea5e9,
  bolt: 0x67e8f9,
  nova: 0xf59e0b,
  gemSmall: 0x00e5ff,
  gemMed: 0xffcf00,
  gemLarge: 0xf048ff,
  heart: 0xf43f5e,
};

export const LIMITS = {
  slime: 280,
  bat: 180,
  golem: 70,
  boss: 10,
  totalEnemies: 540,
  bullets: 220,
  orbs: 10,
  gems: 340,
  hearts: 12,
  particles: 360,
  bolts: 12,
  novas: 14,
  loot: 28,
  enemyOrbs: 140,
  meteors: 28,
  // Dynamic shadows only (static world shadows are baked into their own InstancedMesh once)
  dynamicShadows: 580,
};

export const QUALITY_PRESETS: Record<QualityId, QualityPreset> = {
  turbo: {
    id: 'turbo',
    label: '⚡ 120 FPS',
    maxDpr: 0.9,
    minDpr: 0.65,
    dynamicDpr: true,
    grassRatio: 0.1,
    particleScale: 0.3,
    maxEnemies: 240,
    fogDensity: 0.013,
  },
  low: {
    id: 'low',
    label: 'Siêu nhẹ',
    maxDpr: 0.85,
    minDpr: 0.65,
    dynamicDpr: true,
    grassRatio: 0.15,
    particleScale: 0.35,
    maxEnemies: 200,
    fogDensity: 0.0125,
  },
  medium: {
    id: 'medium',
    label: 'Cân bằng',
    maxDpr: 1.0,
    minDpr: 0.75,
    dynamicDpr: true,
    grassRatio: 0.45,
    particleScale: 0.68,
    maxEnemies: 300,
    fogDensity: 0.0102,
  },
  high: {
    id: 'high',
    label: 'Đẹp',
    maxDpr: 1.25,
    minDpr: 1.0,
    dynamicDpr: false,
    grassRatio: 0.85,
    particleScale: 1.0,
    maxEnemies: 440,
    fogDensity: 0.0086,
  },
};

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  normal: {
    id: 'normal',
    label: 'Thường',
    badge: '0.85×',
    hpMult: 0.85,
    dmgMult: 0.85,
    spdMult: 0.96,
    spawnMult: 0.92,
    eliteChance: 0.06,
    xpMult: 1.0,
  },
  hard: {
    id: 'hard',
    label: 'Khó',
    badge: '1.18×',
    hpMult: 1.18,
    dmgMult: 1.15,
    spdMult: 1.05,
    spawnMult: 1.15,
    eliteChance: 0.12,
    xpMult: 1.1,
  },
  nightmare: {
    id: 'nightmare',
    label: 'Ác Mộng',
    badge: '💀 1.65×',
    hpMult: 1.65,
    dmgMult: 1.55,
    spdMult: 1.12,
    spawnMult: 1.4,
    eliteChance: 0.2,
    xpMult: 1.25,
  },
};

export const DIFFICULTY_ORDER: DifficultyId[] = ['normal', 'hard', 'nightmare'];

export const AGENT_CLASSES: Record<AgentClassId, AgentClassDef> = {
  assault: {
    id: 'assault',
    name: 'Lính Đột Kích',
    short: 'Đột Kích',
    icon: '🪖',
    accent: '#38bdf8',
    startGun: 'm416',
    maxHp: 100,
    moveSpeedMult: 1.0,
    dmgMult: 1.06,
    critBonus: 0,
    cooldownMult: 1.0,
    startVest: -1,
    startDrone: false,
    desc: 'Cân bằng toàn diện: khởi đầu M416, +6% sát thương nền.',
  },
  assassin: {
    id: 'assassin',
    name: 'Sát Thủ Bóng Đêm',
    short: 'Sát Thủ',
    icon: '🥷',
    accent: '#a855f7',
    startGun: 'ump45',
    maxHp: 85,
    moveSpeedMult: 1.14,
    dmgMult: 1.0,
    critBonus: 0.12,
    cooldownMult: 0.84,
    startVest: -1,
    startDrone: false,
    desc: 'Cơ động cực cao: khởi đầu UMP45, +14% tốc chạy, +12% Crit & -16% hồi chiêu Dash/vũ khí.',
  },
  engineer: {
    id: 'engineer',
    name: 'Kỹ Sư Hỏa Lực',
    short: 'Kỹ Sư',
    icon: '🛠️',
    accent: '#f97316',
    startGun: 'dp28',
    maxHp: 130,
    moveSpeedMult: 0.96,
    dmgMult: 1.0,
    critBonus: 0,
    cooldownMult: 1.0,
    startVest: 0,
    startDrone: true,
    desc: 'Cực trâu & hỏa lực sớm: khởi đầu DP-28, 130 HP, có sẵn Giáp Lv.1 & Drone Hộ Tống ngay từ Lv.1!',
  },
};

export const ENEMY_KIND = {
  SLIME: 0,
  BAT: 1,
  GOLEM: 2,
  BOSS: 3,
};

export const ENEMY_STATS: EnemyStatDef[] = [
  {
    kind: ENEMY_KIND.SLIME,
    name: 'Slime Gai',
    color: 0xff5a36,
    hp: 20,
    speed: 2.65,
    radius: 0.6,
    shadowScale: 1.35,
    damage: 10,
    xp: 8,
    mass: 1.0,
  },
  {
    kind: ENEMY_KIND.BAT,
    name: 'Dơi Ma',
    color: 0xe11d48,
    hp: 13,
    speed: 4.35,
    radius: 0.48,
    shadowScale: 1.0,
    damage: 8,
    xp: 9,
    mass: 0.65,
  },
  {
    kind: ENEMY_KIND.GOLEM,
    name: 'Golem Hắc Diện',
    color: 0xf97316,
    hp: 86,
    speed: 1.95,
    radius: 1.02,
    shadowScale: 2.15,
    damage: 18,
    xp: 22,
    mass: 2.1,
  },
  {
    kind: ENEMY_KIND.BOSS,
    name: 'Vệ Thần Cổ Đại',
    color: 0xe11d48,
    hp: 2200,
    speed: 2.75,
    radius: 1.75,
    shadowScale: 3.8,
    damage: 30,
    xp: 140,
    mass: 6.5,
  },
];

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'bow',
    name: 'Kỹ Năng Xạ Thủ',
    tag: 'Vũ khí',
    icon: '🔫',
    accent: '#f59e0b',
    maxLevel: 6,
    describe: (lv) => {
      const notes = [
        'Tăng sức mạnh cho khẩu súng chính đang cầm.',
        '+1 tia đạn mỗi loạt, tăng 18% sát thương súng.',
        '+18% tốc độ bắn, đạn bay nhanh hơn.',
        '+1 tia đạn, xuyên thêm 1 mục tiêu.',
        'Tăng 28% sát thương súng, +15% tốc độ bắn.',
        '+1 tia đạn, xuyên thêm 1 mục tiêu.',
      ];
      return notes[Math.min(lv - 1, notes.length - 1)];
    },
    apply: (p) => {
      p.weapons.bow += 1;
    },
  },
  {
    id: 'orbit',
    name: 'Tinh Thể Xoay',
    tag: 'Vũ khí',
    icon: '💠',
    accent: '#0ea5e9',
    maxLevel: 6,
    describe: (lv) => {
      const notes = [
        'Triệu hồi 2 tinh thể quay quanh đẩy lùi quái.',
        '+1 tinh thể (3 viên), quay nhanh hơn.',
        '+1 tinh thể (4 viên), +30% sát thương & rộng hơn.',
        '+1 tinh thể (5 viên), đẩy lùi cực mạnh.',
        '+1 tinh thể (6 viên), +35% sát thương & quay nhanh.',
        '+2 tinh thể (8 viên) tạo vòng khiên bảo vệ kín!',
      ];
      return notes[Math.min(lv - 1, notes.length - 1)];
    },
    apply: (p) => {
      p.weapons.orbit += 1;
    },
  },
  {
    id: 'lightning',
    name: 'Sét Thảo Nguyên',
    tag: 'Vũ khí',
    icon: '⚡',
    accent: '#06b6d4',
    maxLevel: 6,
    describe: (lv) => {
      const notes = [
        'Giáng 1 tia sét diện rộng vào quái gần.',
        '+1 tia sét mỗi đợt, tăng 20% sát thương.',
        'Giảm 20% thời gian hồi, nổ rộng hơn.',
        '+1 tia sét (3 tia), sát thương +25%.',
        'Giảm 18% thời gian hồi, tăng vùng nổ.',
        '+2 tia sét (5 tia) dọn đàn cực nhanh.',
      ];
      return notes[Math.min(lv - 1, notes.length - 1)];
    },
    apply: (p) => {
      p.weapons.lightning += 1;
    },
  },
  {
    id: 'nova',
    name: 'Sóng Xung Kích',
    tag: 'Vũ khí',
    icon: '☀️',
    accent: '#eab308',
    maxLevel: 5,
    describe: (lv) => {
      const notes = [
        'Phát vòng sóng đẩy lùi và gây sát thương quanh thân.',
        'Tăng 25% bán kính sóng & +20% sát thương.',
        'Giảm 22% thời gian hồi chiêu.',
        'Tăng 35% sát thương & đẩy lùi cực mạnh.',
        'Sóng cực đại, hồi chiêu nhanh hơn 20%.',
      ];
      return notes[Math.min(lv - 1, notes.length - 1)];
    },
    apply: (p) => {
      p.weapons.nova += 1;
    },
  },
  {
    id: 'might',
    name: 'Sức Mạnh Cổ Ngữ',
    tag: 'Chỉ số',
    icon: '⚔️',
    accent: '#ef4444',
    maxLevel: 5,
    describe: () => '+18% sát thương cho tất cả vũ khí.',
    apply: (p) => {
      p.stats.damageMult += 0.18;
    },
  },
  {
    id: 'haste',
    name: 'Nhịp Gió',
    tag: 'Chỉ số',
    icon: '⏱️',
    accent: '#8b5cf6',
    maxLevel: 5,
    describe: (lv) => `-14% hồi chiêu vũ khí & Dash (tổng -${Math.min(70, lv * 14)}% hồi chiêu).`,
    apply: (p) => {
      p.stats.cooldownMult = Math.max(0.3, Math.round((p.stats.cooldownMult - 0.14) * 1000) / 1000);
      p.dashMaxCd = Math.max(0.55, Math.round(2.2 * p.stats.cooldownMult * 100) / 100);
      p.dashCd = Math.min(p.dashCd, p.dashMaxCd);
    },
  },
  {
    id: 'speed',
    name: 'Giày Lông Vũ',
    tag: 'Chỉ số',
    icon: '👟',
    accent: '#10b981',
    maxLevel: 5,
    describe: () => '+12% tốc độ di chuyển để né đàn dễ hơn.',
    apply: (p) => {
      p.stats.moveSpeed *= 1.12;
    },
  },
  {
    id: 'vitality',
    name: 'Sinh Lực Rừng',
    tag: 'Chỉ số',
    icon: '❤️',
    accent: '#f43f5e',
    maxLevel: 5,
    describe: () => '+25 máu tối đa, hồi ngay 35 máu và +0.5 máu/giây.',
    apply: (p) => {
      p.maxHp += 25;
      p.hp = Math.min(p.maxHp, p.hp + 35);
      p.stats.regen += 0.5;
    },
  },
  {
    id: 'magnet',
    name: 'Nam Châm Ngọc',
    tag: 'Chỉ số',
    icon: '🧲',
    accent: '#3b82f6',
    maxLevel: 4,
    describe: () => '+40% tầm hút ngọc kinh nghiệm và +10% XP nhận được.',
    apply: (p) => {
      p.stats.pickupRadius *= 1.4;
      p.stats.xpMult += 0.1;
    },
  },
  {
    id: 'lifesteal',
    name: 'Huyết Ấn Hút Máu',
    tag: 'Chỉ số',
    icon: '🩸',
    accent: '#e11d48',
    maxLevel: 5,
    describe: (lv) => {
      const total = +(Math.min(3.0, lv * 0.6)).toFixed(1);
      return `+0.6% hút máu (tổng ${total}%, có trần hồi/giây) & hồi ngay +8 HP.`;
    },
    apply: (p) => {
      const cur = p.stats.lifesteal || 0;
      p.stats.lifesteal = Math.min(0.03, Math.round((cur + 0.006) * 1000) / 1000);
      p.hp = Math.min(p.maxHp, p.hp + 8);
    },
  },
];
