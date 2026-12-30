export type GameScreenState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'VICTORY'
  | 'GAME_OVER';

export type DifficultyMode = 'normal' | 'hard';

export type FruitWeaponId = 'jeruk' | 'semangka' | 'pisang' | 'nanas';

export type PickupKind =
  | 'ammo_semangka'
  | 'ammo_pisang'
  | 'ammo_nanas'
  | 'ammo_durian'
  | 'heal_mangga'
  | 'armor_kelapa'
  | 'boost_kopi'
  | 'paket_emas';

export type EnemyKind =
  | 'bandit'
  | 'scooter'
  | 'grenadier'
  | 'shield'
  | 'copter'
  | 'sniper'
  | 'bazooka'
  | 'jetpack';

export type BossKind =
  | 'truk_bengkel'
  | 'kapal_keruk'
  | 'kereta_pantura'
  | 'mech_gula'
  | 'benteng_langit';

export interface WeaponSpec {
  id: FruitWeaponId;
  name: string;
  shortTag: string;
  keyHint: string;
  cooldown: number;
  damage: number;
  speed: number;
  color: string;
  accentColor: string;
  description: string;
}

export interface Platform {
  x: number;
  y: number;
  w: number;
  style: 'awning' | 'container' | 'bridge' | 'dock';
  color?: string;
}

export interface Crate {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  drop: PickupKind;
  flashTimer: number;
  variant: 'wood' | 'steel' | 'basket';
}

export interface Pickup {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  kind: PickupKind;
  life: number;
  bobPhase: number;
  fromParachute?: boolean;
}

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  kind:
    | 'jeruk'
    | 'semangka'
    | 'pisang'
    | 'nanas'
    | 'durian'
    | 'durian_spike'
    | 'enemy_bullet'
    | 'enemy_grenade'
    | 'enemy_rocket'
    | 'boss_orb'
    | 'boss_mortar'
    | 'boss_tire'
    | 'boss_laser';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  pierce: number;
  hitIds: number[];
  gravity: number;
  bounces: number;
  angle: number;
  spin: number;
  color: string;
  targetY?: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  state: 'patrol' | 'windup' | 'attack' | 'recover' | 'charge';
  stateTimer: number;
  fireCooldown: number;
  flashTimer: number;
  shieldHp: number;
  animTime: number;
  onGround: boolean;
  anchorX: number;
  anchorY: number;
  scoreValue: number;
  dropChance: number;
  aimAngle: number;
}

export interface BossHazardZone {
  x: number;
  y: number;
  w: number;
  timer: number;
  maxTimer: number;
  kind: 'mortar' | 'beam';
}

export interface BossEntity {
  kind: BossKind;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  phase: 1 | 2;
  facing: -1 | 1;
  state:
    | 'enter'
    | 'idle'
    | 'telegraph_primary'
    | 'attack_primary'
    | 'telegraph_special'
    | 'attack_special'
    | 'ram_telegraph'
    | 'ram_charge'
    | 'dying';
  stateTimer: number;
  attackIndex: number;
  flashTimer: number;
  animTime: number;
  homeX: number;
  homeY: number;
  dyingExplosionTimer: number;
  turretAngle: number;
  clawOffset: number;
  beamActive: boolean;
  beamY: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'square' | 'shard' | 'ring';
  angle: number;
  spin: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface WaveTrigger {
  triggerX: number;
  triggered: boolean;
  spawns: Array<{
    kind: EnemyKind;
    offsetX: number;
    y?: number;
  }>;
  parachuteDrop?: PickupKind;
}

export interface LevelConfig {
  id: number;
  name: string;
  location: string;
  theme: 'market' | 'harbor' | 'mountain' | 'factory' | 'fortress';
  length: number;
  bossArenaX: number;
  groundY: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  groundColor: string;
  groundAccent: string;
  bossKind: BossKind;
  bossName: string;
  bossSubtitle: string;
  platforms: Platform[];
  crates: Array<{
    x: number;
    yOffset?: number;
    drop: PickupKind;
    variant?: 'wood' | 'steel' | 'basket';
  }>;
  waves: WaveTrigger[];
}

export interface HudSnapshot {
  screen: GameScreenState;
  levelIndex: number;
  levelCount: number;
  levelName: string;
  levelLocation: string;
  hp: number;
  maxHp: number;
  armor: number;
  lives: number;
  score: number;
  highScore: number;
  combo: number;
  comboTimer: number;
  activeWeapon: FruitWeaponId;
  ammo: Record<FruitWeaponId, number>; // -1 means infinite
  durianBombs: number;
  overdriveTimer: number;
  progress: number; // 0..1
  bossWarning: boolean;
  bossActive: boolean;
  bossName: string;
  bossSubtitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: 1 | 2;
  enemiesDefeated: number;
  packagesDelivered: number;
  difficulty: DifficultyMode;
  autoFire: boolean;
}
