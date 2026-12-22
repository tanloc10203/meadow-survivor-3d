export type QualityId = 'turbo' | 'low' | 'medium' | 'high';

export type DifficultyId = 'normal' | 'hard' | 'nightmare';

export interface DifficultyDef {
  id: DifficultyId;
  label: string;
  badge: string;
  hpMult: number;
  dmgMult: number;
  spdMult: number;
  spawnMult: number;
  eliteChance: number;
  xpMult: number;
}

export type GameState = 'menu' | 'playing' | 'paused' | 'levelup' | 'gameover';

export type GunId = 'm416' | 'akm' | 'vector' | 'ump45' | 's12k' | 'dp28';

export type AttachmentId = 'muzzle' | 'mag' | 'scope' | 'ap' | 'vest';

export type WeaponId = 'bow' | 'orbit' | 'lightning' | 'nova';

export type ChangelogItemType = 'new' | 'balance' | 'fix';

export type MinimapPos = 'bottom-right' | 'top-right' | 'top-left' | 'top-center' | 'off';

export type MinimapSize = 'sm' | 'md' | 'lg';

export type BannerPos = 'top-right' | 'bottom' | 'top-center';

export type AgentClassId = 'assault' | 'assassin' | 'engineer';

export interface AgentClassDef {
  id: AgentClassId;
  name: string;
  short: string;
  icon: string;
  accent: string;
  startGun: GunId;
  maxHp: number;
  moveSpeedMult: number;
  dmgMult: number;
  critBonus: number;
  cooldownMult: number;
  startVest: number;
  startDrone: boolean;
  desc: string;
}

export interface SaveData {
  bestTime: number;
  bestKills: number;
  quality: QualityId;
  difficulty: DifficultyId;
  agentClass: AgentClassId;
  muted: boolean;
  voiceEnabled: boolean;
  screenShake: boolean;
  minimapPos: MinimapPos;
  minimapSize: MinimapSize;
  bannerPos: BannerPos;
}

export interface QualityPreset {
  id: QualityId;
  label: string;
  maxDpr: number;
  minDpr: number;
  dynamicDpr: boolean;
  grassRatio: number;
  particleScale: number;
  maxEnemies: number;
  fogDensity: number;
}

export interface EnemyStatDef {
  kind: number;
  name: string;
  color: number;
  hp: number;
  speed: number;
  radius: number;
  shadowScale: number;
  damage: number;
  xp: number;
  mass: number;
}

export interface RarityDef {
  id: number;
  key: string;
  name: string;
  badge: string;
  hex: number;
  css: string;
  dmgMult: number;
  rateMult: number;
}

export interface GunDef {
  id: GunId;
  name: string;
  label: string;
  icon: string;
  damage: number;
  cooldown: number;
  pellets: number;
  spread: number;
  speed: number;
  pierce: number;
  range: number;
  critBonus: number;
  knockback: number;
  bulletColor: number;
  bulletScale: [number, number, number];
  desc: string;
}

export interface BossSkillDef {
  icon: string;
  name: string;
  desc: string;
}

export interface BossTierDef {
  tier: number;
  roman: string;
  isSuper?: boolean;
  name: string;
  spawnAt: string;
  color: number;
  css: string;
  scale: number;
  hpMult: number;
  speedMult: number;
  dmgMult: number;
  gunDropChance: number;
  rarityWeights: number[];
  gunWeights: Record<GunId, number>;
  desc: string;
  skills: BossSkillDef[];
}

export interface AttachmentDef {
  id: AttachmentId;
  name: string;
  short: string;
  icon: string;
  labels: string[];
  dmgBonus?: number[];
  rateBonus?: number[];
  extraPellets?: number[];
  critChance?: number[];
  critMult?: number[];
  rangeBonus?: number[];
  pierceBonus?: number[];
  speedBonus?: number[];
  reduction?: number[];
  describe: (tier: number) => string;
}

export interface PlayerGunState {
  id: GunId;
  tier: number;
  plus: number;
}

export type PlayerGearState = Record<AttachmentId, number>;

export type PlayerWeaponsState = Record<WeaponId, number>;

export interface PlayerStats {
  moveSpeed: number;
  damageMult: number;
  cooldownMult: number;
  pickupRadius: number;
  xpMult: number;
  regen: number;
  lifesteal: number;
  bossDamageMult: number;
  critDmgBonus: number;
  critChanceBonus: number;
  extraPellets: number;
  extraPierce: number;
  fireRateMult: number;
}

export interface PlayerState {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  facingX: number;
  facingZ: number;
  radius: number;
  hp: number;
  maxHp: number;
  iFrames: number;
  bossHitCd: number;
  kbTimer: number;
  airY: number;
  airVy: number;
  stunTimer: number;
  stunImmunity: number;
  walkPhase: number;
  dashTime: number;
  dashCd: number;
  dashMaxCd: number;
  dashDirX: number;
  dashDirZ: number;
  boostTimer: number;
  lsBudget: number;
  lsAccum: number;
  lsFloatCd: number;
  lsBlockTimer: number;
  aimYaw: number;
  aimHoldTimer: number;
  gunRecoil: number;
  muzzleTimer: number;
  gun: PlayerGunState;
  gunPlus: Record<string, number>;
  gear: PlayerGearState;
  weapons: PlayerWeaponsState;
  timers: { bow: number; lightning: number; nova: number };
  upgradeLevels: Record<string, number>;
  stats: PlayerStats;
}

export interface UpgradeDef {
  id: string;
  name: string;
  tag: string;
  icon: string;
  accent: string;
  maxLevel: number;
  describe: (lv: number) => string;
  apply: (p: PlayerState) => void;
}

export interface UpgradeChoice {
  id: string;
  name: string;
  tag: string;
  icon: string;
  accent: string;
  levelLabel?: string;
  levelText?: string;
  desc: string;
  crateKind?: 'gun' | 'att' | 'perk' | 'limit';
  itemId?: string;
  tier?: number;
  def?: UpgradeDef;
}

export interface ModalMeta {
  kicker?: string;
  title?: string;
}

export interface CombatSummary {
  gunDmg: number;
  dmgBonusPct: number;
  rateBonusPct: number;
  extraPellets: number;
  critPct: number;
  pierce: number;
  armorPct: number;
  cdrPct: number;
  lifestealPct: number;
  bossDmgPct: number;
  critDmgPct: number;
}

export interface BossHudState {
  hp: number;
  maxHp: number;
  name: string;
  css: string;
  isSuper: boolean;
  isLegend: boolean;
}

export interface AirdropHudState {
  dist: number;
  angle: number;
  status: 'plane' | 'falling' | 'landed';
}

export interface NearbyGunHud {
  id: GunId;
  name: string;
  label: string;
  icon: string;
  rarityName: string;
  rarityCss: string;
  desc: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  xp: number;
  xpToNext: number;
  level: number;
  stage: string;
  elapsed: number;
  kills: number;
  dashRatio: number;
  dashCd: number;
  dashMaxCd: number;
  dashCdrPct: number;
  combo: number;
  comboLabel: string;
  overdriveCharge: number;
  overdriveActive: boolean;
  overdriveRatio: number;
  grenadeCd: number;
  grenadeMaxCd: number;
  droneActive: boolean;
  summary: CombatSummary;
  surrounded: boolean;
  stunned: boolean;
  boostTimer: number;
  weapons: PlayerWeaponsState;
  gun: PlayerGunState;
  gear: PlayerGearState;
  nearbyGun: NearbyGunHud | null;
  airdrop: AirdropHudState | null;
  boss: BossHudState | null;
  bestTime: number;
  bestKills: number;
}

export interface PerfSnapshot {
  fps: number;
  cpuMs: number;
  wasm: boolean;
  calls: number;
  tris: number;
  enemies: number;
  dpr: number;
  quality: QualityId;
}

export interface GameOverSummary {
  time: number;
  kills: number;
  level: number;
  bestTime: number;
  bestKills: number;
  isRecord: boolean;
}

export interface CountdownPayload {
  sec: number;
  label: string;
  isSuper: boolean;
  color: string;
}

export interface FloatPayload {
  text?: string;
  xp?: number;
  color?: string;
  big?: boolean;
}

export interface ArmoryPreviews {
  guns: Record<string, string>;
  bosses: string[];
  guide: Record<string, string>;
}

export interface ChangelogItem {
  type: ChangelogItemType;
  text: string;
}

export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  latest?: boolean;
  items: ChangelogItem[];
}

export interface EngineCallbacks {
  onStateChange?: (state: GameState) => void;
  onHud?: (data: HudSnapshot) => void;
  onPerf?: (perf: PerfSnapshot) => void;
  onLevelUp?: (choices: UpgradeChoice[], meta?: ModalMeta | null) => void;
  onGameOver?: (summary: GameOverSummary) => void;
  onBanner?: (text: string) => void;
  onCountdown?: (info: CountdownPayload | null) => void;
  onFloat?: (payload: FloatPayload) => void;
  onDamage?: () => void;
}
