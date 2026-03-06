import { describe, it, expect, beforeEach } from 'vitest';
import { EnemySystem } from '../src/systems/EnemySystem';
import { Direction, GAME_WIDTH, ENEMY_BASE_HP, BOSS_HP } from '../src/types';

describe('EnemySystem', () => {
  let es: EnemySystem;

  beforeEach(() => {
    es = new EnemySystem();
  });

  /* ── spawning ──────────────────────────────────────── */

  it('spawns enemy with base HP at t=0', () => {
    const e = es.spawnEnemy(0);
    expect(e.hp).toBe(ENEMY_BASE_HP);
    expect(e.isBoss).toBe(false);
  });

  it('spawns enemy with scaled HP at 2 min', () => {
    const e = es.spawnEnemy(120_000);
    // wave = min(floor(120000/30000), 4) = 4, scale = 1 + 4*0.12 = 1.48
    expect(e.hp).toBe(Math.round(ENEMY_BASE_HP * 1.48));
  });

  it('spawns boss with correct stats', () => {
    const b = es.spawnBoss();
    expect(b.hp).toBe(BOSS_HP);
    expect(b.isBoss).toBe(true);
    expect(b.x).toBeGreaterThan(GAME_WIDTH);
  });

  it('assigns unique IDs', () => {
    const a = es.spawnEnemy();
    const b = es.spawnEnemy();
    expect(a.id).not.toBe(b.id);
  });

  /* ── findEnemiesInRange ────────────────────────────── */

  it('finds enemies in direction and range', () => {
    const enemies = [
      { ...es.spawnEnemy(), x: 500 },
      { ...es.spawnEnemy(), x: 300 },
      { ...es.spawnEnemy(), x: 700 },
    ];
    const found = es.findEnemiesInRange(enemies, 400, 120, Direction.Right);
    // x=500 → dx=100 ✓, x=300 → dx=-100 ✗, x=700 → dx=300 ✗
    expect(found.length).toBe(1);
    expect(found[0].x).toBe(500);
  });

  it('finds enemies to the left', () => {
    const enemies = [
      { ...es.spawnEnemy(), x: 350 },
      { ...es.spawnEnemy(), x: 250 },
    ];
    const found = es.findEnemiesInRange(enemies, 400, 80, Direction.Left);
    // x=350 → dx=-50 ✓, x=250 → dx=-150 ✗
    expect(found.length).toBe(1);
    expect(found[0].x).toBe(350);
  });

  it('excludes dead enemies', () => {
    const enemies = [{ ...es.spawnEnemy(), x: 500, hp: 0 }];
    const found = es.findEnemiesInRange(enemies, 400, 200, Direction.Right);
    expect(found.length).toBe(0);
  });

  /* ── movement ──────────────────────────────────────── */

  it('moves enemies toward player', () => {
    const enemies = [{ ...es.spawnEnemy(), x: 100 }];
    const moved = es.moveEnemies(enemies, 400, 1); // 1 second
    expect(moved[0].x).toBeGreaterThan(100);
  });

  it('stops at minimum distance', () => {
    const enemies = [{ ...es.spawnEnemy(), x: 410 }]; // 10px away
    const moved = es.moveEnemies(enemies, 400, 1);
    expect(moved[0].x).toBe(410); // already within minDist (35)
  });

  /* ── damage ────────────────────────────────────────── */

  it('applies damage and returns true on kill', () => {
    const e = es.spawnEnemy(0);
    const killed = es.damageEnemy(e, ENEMY_BASE_HP);
    expect(killed).toBe(true);
    expect(e.hp).toBe(0);
  });

  it('returns false when enemy survives', () => {
    const e = es.spawnEnemy(0);
    const killed = es.damageEnemy(e, 1);
    expect(killed).toBe(false);
    expect(e.hp).toBe(ENEMY_BASE_HP - 1);
  });

  /* ── cleanup ───────────────────────────────────────── */

  it('removes dead enemies', () => {
    const enemies = [
      { ...es.spawnEnemy(), hp: 0 },
      { ...es.spawnEnemy(), hp: 10 },
    ];
    const alive = es.removeDeadEnemies(enemies);
    expect(alive.length).toBe(1);
  });

  /* ── spawn interval ────────────────────────────────── */

  it('starts at 4000 ms', () => {
    expect(es.getSpawnInterval(0)).toBe(4000);
  });

  it('reaches 800 ms at 2 minutes', () => {
    expect(es.getSpawnInterval(120_000)).toBe(800);
  });

  it('steps down every 30 seconds', () => {
    // wave 1 (30s): 4000 - 800 = 3200
    expect(es.getSpawnInterval(30_000)).toBe(3200);
    // wave 2 (60s): 4000 - 1600 = 2400
    expect(es.getSpawnInterval(60_000)).toBe(2400);
  });
});
