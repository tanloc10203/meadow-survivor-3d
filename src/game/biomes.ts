export type BiomeId = 'meadow' | 'storm' | 'thunder' | 'magma' | 'golden' | 'eclipse' | 'legend';

export interface BiomeDef {
  id: BiomeId;
  icon: string;
  name: string;
  sky: number;
  fog: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  ground: number;
  groundEmissive: number;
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
    ground: 0x7bc856,
    groundEmissive: 0x000000,
    grass: 0x6ec44c,
    canopy: 0x35964b,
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
    icon: '🌪️',
    name: 'Thung Lũng Bão Tố',
    sky: 0x453573,
    fog: 0x64509c,
    hemiSky: 0xc4b5fd,
    hemiGround: 0x3b2c63,
    hemiIntensity: 1.15,
    sunColor: 0xe9d5ff,
    sunIntensity: 1.22,
    ground: 0x675ca8,
    groundEmissive: 0x120c26,
    grass: 0x8b7bd4,
    canopy: 0x4c3d8a,
    trunk: 0x4b3b54,
    pillar: 0xa79ec2,
    rock: 0x6f6587,
    border: 0xa78bfa,
    disc: 0xd8cfff,
    mapBg: 'rgba(24, 18, 46, 0.9)',
    mapArena: 'rgba(103, 92, 168, 0.65)',
    mapBorder: '#a78bfa',
  },
  thunder: {
    id: 'thunder',
    icon: '⚡',
    name: 'Cao Nguyên Băng Lôi',
    sky: 0x1c3d66,
    fog: 0x2c6191,
    hemiSky: 0xbae6fd,
    hemiGround: 0x1e4066,
    hemiIntensity: 1.2,
    sunColor: 0xe0f2fe,
    sunIntensity: 1.3,
    ground: 0x5ca8cf,
    groundEmissive: 0x061b2e,
    grass: 0x7dd3fc,
    canopy: 0x25698f,
    trunk: 0x3c526b,
    pillar: 0xbfe3f7,
    rock: 0x6488a3,
    border: 0x38bdf8,
    disc: 0xdbf4ff,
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
    hemiGround: 0x571406,
    hemiIntensity: 1.18,
    sunColor: 0xffedd5,
    sunIntensity: 1.38,
    ground: 0xb8461c,
    groundEmissive: 0x541304,
    grass: 0xf97316,
    canopy: 0x9a2e12,
    trunk: 0x3b1f1a,
    pillar: 0x57423d,
    rock: 0x3d2a26,
    border: 0xff6b00,
    disc: 0xffbe94,
    mapBg: 'rgba(42, 14, 10, 0.92)',
    mapArena: 'rgba(194, 65, 12, 0.68)',
    mapBorder: '#f97316',
  },
  golden: {
    id: 'golden',
    icon: '🏛️',
    name: 'Thánh Địa Hoàng Kim',
    sky: 0x6e4716,
    fog: 0xa66d20,
    hemiSky: 0xfef3c7,
    hemiGround: 0x784912,
    hemiIntensity: 1.28,
    sunColor: 0xfef08a,
    sunIntensity: 1.45,
    ground: 0xd4a448,
    groundEmissive: 0x261504,
    grass: 0xeab308,
    canopy: 0xb47214,
    trunk: 0x6b4423,
    pillar: 0xf5dfa6,
    rock: 0xa88a56,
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
    hemiGround: 0x2b0718,
    hemiIntensity: 0.96,
    sunColor: 0xffc2d9,
    sunIntensity: 1.15,
    ground: 0x691d42,
    groundEmissive: 0x38061c,
    grass: 0xe11d48,
    canopy: 0x5c1133,
    trunk: 0x29111f,
    pillar: 0x755268,
    rock: 0x4a2a3d,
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
    hemiIntensity: 1.22,
    sunColor: 0xfef08a,
    sunIntensity: 1.4,
    ground: 0x7d5ca8,
    groundEmissive: 0x261508,
    grass: 0xfbbf24,
    canopy: 0x5e3b8c,
    trunk: 0x4a2f40,
    pillar: 0xf5e2ad,
    rock: 0x7d6596,
    border: 0xfde047,
    disc: 0xfff0b8,
    mapBg: 'rgba(30, 18, 48, 0.92)',
    mapArena: 'rgba(126, 87, 194, 0.62)',
    mapBorder: '#fde047',
  },
};

export const BOSS_TIER_BIOME: BiomeId[] = ['meadow', 'storm', 'thunder', 'magma', 'golden', 'eclipse'];
