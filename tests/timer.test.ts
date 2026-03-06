import { describe, it, expect } from 'vitest';
import { GameTimer } from '../src/systems/GameTimer';

describe('GameTimer', () => {
  it('starts at 0', () => {
    const t = new GameTimer();
    t.start();
    expect(t.getElapsedMs()).toBe(0);
    expect(t.isRunning()).toBe(true);
  });

  it('accumulates time', () => {
    const t = new GameTimer();
    t.start();
    t.update(1000);
    t.update(500);
    expect(t.getElapsedMs()).toBe(1500);
  });

  it('does not accumulate when stopped', () => {
    const t = new GameTimer();
    t.start();
    t.update(1000);
    t.stop();
    t.update(5000);
    expect(t.getElapsedMs()).toBe(1000);
  });

  it('formats time as M:SS', () => {
    const t = new GameTimer();
    t.start();
    t.update(65_000); // 1:05
    expect(t.getFormattedTime()).toBe('1:05');
  });

  it('formats zero as 0:00', () => {
    const t = new GameTimer();
    t.start();
    expect(t.getFormattedTime()).toBe('0:00');
  });

  /* ── boss spawn ────────────────────────────────────── */

  it('shouldSpawnBoss returns false before 2:00', () => {
    const t = new GameTimer();
    t.start();
    t.update(119_999);
    expect(t.shouldSpawnBoss()).toBe(false);
  });

  it('shouldSpawnBoss returns true exactly once at 2:00', () => {
    const t = new GameTimer();
    t.start();
    t.update(120_000);
    expect(t.shouldSpawnBoss()).toBe(true);
    expect(t.shouldSpawnBoss()).toBe(false); // second call
  });

  it('hasBossSpawned reflects trigger', () => {
    const t = new GameTimer();
    t.start();
    expect(t.hasBossSpawned()).toBe(false);
    t.update(120_000);
    t.shouldSpawnBoss();
    expect(t.hasBossSpawned()).toBe(true);
  });

  /* ── reset ─────────────────────────────────────────── */

  it('reset clears everything', () => {
    const t = new GameTimer();
    t.start();
    t.update(120_000);
    t.shouldSpawnBoss();
    t.reset();
    expect(t.getElapsedMs()).toBe(0);
    expect(t.isRunning()).toBe(false);
    expect(t.hasBossSpawned()).toBe(false);
  });
});
