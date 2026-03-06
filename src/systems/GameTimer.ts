import { BOSS_SPAWN_TIME_MS } from '../types';

/**
 * Tracks elapsed game time and boss-spawn trigger.
 * Pure logic — no Phaser / Tone imports.
 */
export class GameTimer {
  private elapsedMs = 0;
  private running = false;
  private bossSpawned = false;

  /* ── lifecycle ─────────────────────────────────────── */

  start(): void {
    this.elapsedMs = 0;
    this.running = true;
    this.bossSpawned = false;
  }

  stop(): void {
    this.running = false;
  }

  reset(): void {
    this.elapsedMs = 0;
    this.running = false;
    this.bossSpawned = false;
  }

  /* ── per-frame ─────────────────────────────────────── */

  update(deltaMs: number): void {
    if (this.running) this.elapsedMs += deltaMs;
  }

  /* ── queries ───────────────────────────────────────── */

  getElapsedMs(): number {
    return this.elapsedMs;
  }

  isRunning(): boolean {
    return this.running;
  }

  /** Formatted as `M:SS`. */
  getFormattedTime(): string {
    const total = Math.floor(this.elapsedMs / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  /** Returns `true` exactly once when elapsed reaches boss-spawn time. */
  shouldSpawnBoss(): boolean {
    if (this.bossSpawned) return false;
    if (this.elapsedMs >= BOSS_SPAWN_TIME_MS) {
      this.bossSpawned = true;
      return true;
    }
    return false;
  }

  hasBossSpawned(): boolean {
    return this.bossSpawned;
  }
}
