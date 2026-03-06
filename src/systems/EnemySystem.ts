import {
  EnemyState,
  Direction,
  ENEMY_BASE_HP,
  ENEMY_BASE_SPEED,
  ENEMY_BASE_DAMAGE,
  BOSS_HP,
  BOSS_SPEED,
  BOSS_DAMAGE,
  GAME_WIDTH,
  GROUND_Y,
} from '../types';

/**
 * Enemy lifecycle helpers — spawning, movement, range queries.
 * Pure logic — no Phaser / Tone imports.
 */
export class EnemySystem {
  private nextId = 1;

  /* ── spawning ──────────────────────────────────────── */

  /** Spawn a regular enemy from a random side. Stats scale with time.
   *  Difficulty increases every 30 s. */
  spawnEnemy(elapsedMs: number = 0): EnemyState {
    const fromLeft = Math.random() < 0.5;
    // Step-based scaling: +12 % per 30-second wave (caps at 4 steps = +48 %)
    const wave = Math.min(Math.floor(elapsedMs / 30_000), 4);
    const scale = 1 + wave * 0.12;
    return {
      id: this.nextId++,
      x: fromLeft ? -20 : GAME_WIDTH + 20,
      y: GROUND_Y,
      hp: Math.round(ENEMY_BASE_HP * scale),
      maxHp: Math.round(ENEMY_BASE_HP * scale),
      speed: ENEMY_BASE_SPEED * scale,
      damage: ENEMY_BASE_DAMAGE,
      isBoss: false,
    };
  }

  /** Spawn a boss (enters from the right). */
  spawnBoss(): EnemyState {
    return {
      id: this.nextId++,
      x: GAME_WIDTH + 40,
      y: GROUND_Y,
      hp: BOSS_HP,
      maxHp: BOSS_HP,
      speed: BOSS_SPEED,
      damage: BOSS_DAMAGE,
      isBoss: true,
    };
  }

  /* ── queries ───────────────────────────────────────── */

  /** Enemies within attack `range` px in the given `direction`. */
  findEnemiesInRange(
    enemies: EnemyState[],
    playerX: number,
    range: number,
    direction: Direction,
  ): EnemyState[] {
    return enemies.filter((e) => {
      if (e.hp <= 0) return false;
      const dx = e.x - playerX;
      return direction === Direction.Right
        ? dx > 0 && dx <= range
        : dx < 0 && Math.abs(dx) <= range;
    });
  }

  /** Enemies close enough to strike the player. */
  getEnemiesInAttackRange(
    enemies: EnemyState[],
    playerX: number,
    attackRange: number = 40,
  ): EnemyState[] {
    return enemies.filter(
      (e) => e.hp > 0 && Math.abs(e.x - playerX) <= attackRange,
    );
  }

  /** Enemies within `radius` px of a point (omnidirectional). */
  findEnemiesInRadius(
    enemies: EnemyState[],
    originX: number,
    radius: number,
  ): EnemyState[] {
    return enemies.filter(
      (e) => e.hp > 0 && Math.abs(e.x - originX) <= radius,
    );
  }

  /* ── movement ──────────────────────────────────────── */

  /** Move all living enemies toward `playerX`. Returns new array.
   *  `elapsedMs` drives a global speed multiplier (+10 % every 30 s). */
  moveEnemies(
    enemies: EnemyState[],
    playerX: number,
    deltaSec: number,
    elapsedMs: number = 0,
  ): EnemyState[] {
    // Global speed multiplier: +10 % per 30-second wave (uncapped)
    const wave = Math.floor(elapsedMs / 30_000);
    const speedMul = 1 + wave * 0.1;
    return enemies.map((e) => {
      if (e.hp <= 0) return e;
      const dx = playerX - e.x;
      const dir = dx > 0 ? 1 : -1;
      const minDist = e.isBoss ? 50 : 35;
      const dist = Math.abs(dx);
      if (dist <= minDist) return e;
      return {
        ...e,
        x: e.x + dir * Math.min(e.speed * speedMul * deltaSec, dist - minDist),
      };
    });
  }

  /* ── damage ────────────────────────────────────────── */

  /** Apply damage, return `true` if enemy was killed. */
  damageEnemy(enemy: EnemyState, damage: number): boolean {
    enemy.hp = Math.max(0, enemy.hp - damage);
    return enemy.hp <= 0;
  }

  /** Strip dead enemies from array. */
  removeDeadEnemies(enemies: EnemyState[]): EnemyState[] {
    return enemies.filter((e) => e.hp > 0);
  }

  /* ── spawn timing ──────────────────────────────────── */

  /** Spawn interval in ms — decreases in steps every 30 s. */
  getSpawnInterval(elapsedMs: number): number {
    const INITIAL = 4000;
    const MIN = 800;
    // Step down every 30 seconds (4 steps total over 2 min)
    const wave = Math.min(Math.floor(elapsedMs / 30_000), 4);
    return INITIAL - ((INITIAL - MIN) / 4) * wave;
  }

  resetIds(): void {
    this.nextId = 1;
  }
}
