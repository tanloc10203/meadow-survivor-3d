export type BiomeId = 'meadow' | 'storm' | 'thunder' | 'magma' | 'golden' | 'eclipse' | 'legend';

export interface BiomeDef {
  id: BiomeId;
  icon: string;
  name: string;
  isWater?: boolean;
  sky: number;
  fog: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  ground: number;
  groundEmissive: number;
  propEmissive?: number;
  grass: number;
  canopy: number;
  trunk: number;
  pillar: number;
  rock: number;
  border: number;
  disc: number;
  mapBg: string;
  mapArena: string;
  mapBorder: string;
}

/**
 * 7 signature 3D arena biomes matched to Meadowfall's Boss tiers.
 * Transitions run via live material/light color lerping -> ZERO extra draw calls & 60 FPS!
 */
export const BIOMES: Record<BiomeId, BiomeDef> = {
  meadow: {
    id: 'meadow',
    icon: '🌿',
    name: 'Thảo Nguyên Ánh Nắng',
    sky: 0xb7e4ff,
    fog: 0xd4efff,
    hemiSky: 0xdff5ff,
    hemiGround: 0x5c8f43,
    hemiIntensity: 1.25,
    sunColor: 0xfff3d1,
    sunIntensity: 1.35,
    ground: 0xffffff,
    groundEmissive: 0x000000,
    grass: 0x76c752,
    canopy: 0x3b9b51,
    trunk: 0x7d5336,
    pillar: 0xc2c8cf,
    rock: 0x919aa6,
    border: 0x38bdf8,
    disc: 0xffffff,
    mapBg: 'rgba(20, 42, 30, 0.88)',
    mapArena: 'rgba(72, 134, 62, 0.65)',
    mapBorder: '#38bdf8',
  },
  storm: {
    id: 'storm',
    icon: '🌊',
    name: 'Biển Nông Bão Tố',
    isWater: true,
    sky: 0x3b86bd,
    fog: 0x76c0e3,
    hemiSky: 0xdff7ff,
    hemiGround: 0x165c7a,
    hemiIntensity: 1.28,
    sunColor: 0xf0fbff,
    sunIntensity: 1.38,
    ground: 0xffffff,
    groundEmissive: 0x05283a,
    grass: 0x38bdf8,
    canopy: 0x266c85,
    trunk: 0x4b3b54,
    pillar: 0xa6dce8,
    rock: 0x3e6a7d,
    border: 0x67e8f9,
    disc: 0xd9f7ff,
    mapBg: 'rgba(8, 36, 52, 0.9)',
    mapArena: 'rgba(14, 148, 184, 0.72)',
    mapBorder: '#67e8f9',
  },
  thunder: {
    id: 'thunder',
    icon: '⚡',
    name: 'Cao Nguyên Băng Lôi',
    sky: 0x1c3d66,
    fog: 0x2c6191,
    hemiSky: 0xdbf4ff,
    hemiGround: 0x1e4066,
    hemiIntensity: 1.26,
    sunColor: 0xe0f2fe,
    sunIntensity: 1.35,
    ground: 0xffffff,
    groundEmissive: 0x071d33,
    grass: 0xbae6fd,
    canopy: 0x38bdf8,
    trunk: 0x3c526b,
    pillar: 0xdbf4ff,
    rock: 0x7dd3fc,
    border: 0x38bdf8,
    disc: 0xe0f2fe,
    mapBg: 'rgba(12, 28, 48, 0.9)',
    mapArena: 'rgba(56, 138, 184, 0.65)',
    mapBorder: '#38bdf8',
  },
  magma: {
    id: 'magma',
    icon: '🌋',
    name: 'Vùng Đất Dung Nham',
    sky: 0x47150a,
    fog: 0x7c2810,
    hemiSky: 0xfdba74,
    hemiGround: 0x6b1d0a,
    hemiIntensity: 1.28,
    sunColor: 0xffedd5,
    sunIntensity: 1.48,
    ground: 0xffffff,
    groundEmissive: 0x260802,
    propEmissive: 0x3d1c0a,
    grass: 0xff7b1c,
    canopy: 0xe8a454,
    trunk: 0x5c2e22,
    pillar: 0xf0d6bc,
    rock: 0xc99672,
    border: 0xff6b00,
    disc: 0xffbe94,
    mapBg: 'rgba(42, 14, 10, 0.92)',
    mapArena: 'rgba(194, 65, 12, 0.68)',
    mapBorder: '#f97316',
  },
  golden: {
    id: 'golden',
    icon: '🏛️',
    name: 'Sa Mạc Hoàng Kim',
    sky: 0x875c1d,
    fog: 0xc28a32,
    hemiSky: 0xfef3c7,
    hemiGround: 0x8a5618,
    hemiIntensity: 1.3,
    sunColor: 0xfef08a,
    sunIntensity: 1.45,
    ground: 0xffffff,
    groundEmissive: 0x1c1002,
    grass: 0xeab308,
    canopy: 0xd99b26,
    trunk: 0x6b4423,
    pillar: 0xf5dfa6,
    rock: 0xb89456,
    border: 0xfbbf24,
    disc: 0xfff3c4,
    mapBg: 'rgba(42, 28, 10, 0.9)',
    mapArena: 'rgba(202, 138, 4, 0.62)',
    mapBorder: '#fbbf24',
  },
  eclipse: {
    id: 'eclipse',
    icon: '🌑',
    name: 'Nhật Thực Hư Không',
    sky: 0x2b0a1f,
    fog: 0x4d1232,
    hemiSky: 0xf9a8d4,
    hemiGround: 0x380c24,
    hemiIntensity: 1.16,
    sunColor: 0xffc2d9,
    sunIntensity: 1.32,
    ground: 0xffa6c9,
    groundEmissive: 0x240414,
    propEmissive: 0x2b1048,
    grass: 0xff2a6d,
    canopy: 0xc084fc,
    trunk: 0x3d192e,
    pillar: 0xead1fa,
    rock: 0xb88cd8,
    border: 0xff0055,
    disc: 0xffb3cf,
    mapBg: 'rgba(34, 8, 24, 0.92)',
    mapArena: 'rgba(136, 19, 55, 0.68)',
    mapBorder: '#ff0055',
  },
  legend: {
    id: 'legend',
    icon: '👑',
    name: 'Đấu Trường Thần Thoại',
    sky: 0x2d1e47,
    fog: 0x54387a,
    hemiSky: 0xfde68a,
    hemiGround: 0x3b235c,
    hemiIntensity: 1.24,
    sunColor: 0xfef08a,
    sunIntensity: 1.4,
    ground: 0xe9d5ff,
    groundEmissive: 0x1e1129,
    grass: 0xfbbf24,
    canopy: 0xf59e0b,
    trunk: 0x4a2f40,
    pillar: 0xf5e2ad,
    rock: 0x8b6eb3,
    border: 0xfde047,
    disc: 0xfff0b8,
    mapBg: 'rgba(30, 18, 48, 0.92)',
    mapArena: 'rgba(126, 87, 194, 0.62)',
    mapBorder: '#fde047',
  },
};

export const BOSS_TIER_BIOME: BiomeId[] = ['meadow', 'storm', 'thunder', 'magma', 'golden', 'eclipse'];
