/* ── Neon Flow: Rhythm Brawler — shared types & constants ── */

// ─── Enums ───────────────────────────────────────────────

export enum AccuracyTier {
  Perfect = 'Perfect', // ±40 ms from beat
  Good = 'Good', // ±100 ms
  OffBeat = 'OffBeat', // >100 ms
}

export enum StyleRank {
  D = 'D',
  C = 'C',
  B = 'B',
  A = 'A',
  S = 'S',
  SS = 'SS',
}

export enum AttackType {
  Light = 'Light',
  Heavy = 'Heavy',
}

export enum Direction {
  Left = 'Left',
  Right = 'Right',
}

// ─── State interfaces ────────────────────────────────────

export interface EnemyState {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  isBoss: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  direction: Direction;
  isAttacking: boolean;
  isDodging: boolean;
  attackRecoveryEnd: number; // game-clock ms
  dodgeCooldownEnd: number;
  dodgeIFrameEnd: number;
  comboCount: number; // 0–2 for 3-hit chain
  lastAttackTime: number;
  isJumping: boolean;
  velocityY: number;
}

// ─── Layout ──────────────────────────────────────────────

export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;
export const GROUND_Y = 500;

// ─── Player ──────────────────────────────────────────────

export const PLAYER_SPEED = 200; // px / s
export const PLAYER_MAX_HP = 100;
export const PLAYER_START_X = 400;

// ─── Attacks ─────────────────────────────────────────────

export const LIGHT_BASE_DAMAGE = 10;
export const HEAVY_BASE_DAMAGE = 25;
export const LIGHT_RECOVERY_MS = 150;
export const HEAVY_RECOVERY_MS = 500;
export const COMBO_WINDOW_MS = 400;
export const MAX_COMBO = 2;
export const COMBO_BONUS_PER_STEP = 0.1; // +10 % per step

// ─── Accuracy multipliers & ranges ──────────────────────

export const ACCURACY_MULTIPLIERS: Record<AccuracyTier, number> = {
  [AccuracyTier.Perfect]: 2.0,
  [AccuracyTier.Good]: 1.5,
  [AccuracyTier.OffBeat]: 1.0,
};

export const LIGHT_ATTACK_RANGES: Record<AccuracyTier, number> = {
  [AccuracyTier.Perfect]: 120,
  [AccuracyTier.Good]: 100,
  [AccuracyTier.OffBeat]: 80,
};

export const HEAVY_ATTACK_RANGES: Record<AccuracyTier, number> = {
  [AccuracyTier.Perfect]: 150,
  [AccuracyTier.Good]: 130,
  [AccuracyTier.OffBeat]: 100,
};

// ─── Dodge ───────────────────────────────────────────────

export const DODGE_IFRAME_MS = 300;
export const DODGE_COOLDOWN_MS = 600;
export const DODGE_DISTANCE = 100; // px per dodge

// ─── Jump ────────────────────────────────────────────────

export const JUMP_VELOCITY = -550; // initial upward px/s
export const GRAVITY = 1400;       // px/s²

// ─── Beat / Rhythm ──────────────────────────────────────

export const DEFAULT_BPM = 128;
export const PERFECT_WINDOW_MS = 60;
export const GOOD_WINDOW_MS = 150;

// ─── Style meter ─────────────────────────────────────────

export const STYLE_THRESHOLDS: Record<StyleRank, number> = {
  [StyleRank.D]: 0,
  [StyleRank.C]: 100,
  [StyleRank.B]: 250,
  [StyleRank.A]: 500,
  [StyleRank.S]: 800,
  [StyleRank.SS]: 1200,
};

export const STYLE_POINTS: Record<AccuracyTier, number> = {
  [AccuracyTier.Perfect]: 50,
  [AccuracyTier.Good]: 25,
  [AccuracyTier.OffBeat]: 5,
};

export const STYLE_DECAY_RATES: Record<StyleRank, number> = {
  [StyleRank.D]: 0,
  [StyleRank.C]: 5,
  [StyleRank.B]: 10,
  [StyleRank.A]: 20,
  [StyleRank.S]: 35,
  [StyleRank.SS]: 50,
};

export const STYLE_RANK_ORDER: StyleRank[] = [
  StyleRank.D,
  StyleRank.C,
  StyleRank.B,
  StyleRank.A,
  StyleRank.S,
  StyleRank.SS,
];

// ─── Enemies ─────────────────────────────────────────────

export const ENEMY_BASE_HP = 30;
export const ENEMY_BASE_SPEED = 35; // px / s
export const ENEMY_BASE_DAMAGE = 10;
export const ENEMY_ATTACK_RANGE = 40;

export const BOSS_HP = 500;
export const BOSS_SPEED = 40;
export const BOSS_DAMAGE = 25;
export const BOSS_ATTACK_RANGE = 60;
export const BOSS_PROJECTILE_SPEED = 250; // px/s
export const BOSS_PROJECTILE_DAMAGE = 15;
export const BOSS_PROJECTILE_COOLDOWN_MS = 2500; // ms between shots
export const BOSS_PROJECTILE_RANGE = 600; // max travel distance

// ─── Rank Perks ──────────────────────────────────────────

/** Rank B+: attack range multiplier */
export const RANK_B_RANGE_MULTIPLIER = 1.5;
/** Rank A+: projectile speed (px/s) */
export const PROJECTILE_SPEED = 400;
/** Rank A+: projectile max travel distance (px) */
export const PROJECTILE_MAX_RANGE = 500;
/** Rank A+: projectile damage multiplier (of base attack damage) */
export const PROJECTILE_DAMAGE_MULTIPLIER = 0.5;
/** Rank S+: AOE radius (px) around the player */
export const AOE_RADIUS = 120;
/** Rank S+: AOE damage multiplier (of base attack damage) */
export const AOE_DAMAGE_MULTIPLIER = 0.3;

// ─── Game timer ──────────────────────────────────────────

export const BOSS_SPAWN_TIME_MS = 120_000; // 2:00
export const INITIAL_SPAWN_INTERVAL_MS = 4000;
export const MIN_SPAWN_INTERVAL_MS = 800;
