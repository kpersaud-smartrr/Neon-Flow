import { AccuracyTier, PERFECT_WINDOW_MS, GOOD_WINDOW_MS } from '../types';

/**
 * Pure-logic beat manager. No Tone.js dependency — testable in isolation.
 *
 * Time inputs should be in milliseconds from a consistent clock.
 * In production the clock is Tone.Transport.seconds * 1000.
 */
export class BeatManager {
  private bpm: number;
  private beatIntervalMs: number;
  private started = false;

  constructor(bpm: number) {
    this.bpm = bpm;
    this.beatIntervalMs = (60 / bpm) * 1000;
  }

  /* ── lifecycle ─────────────────────────────────────── */

  start(): void {
    this.started = true;
  }

  isStarted(): boolean {
    return this.started;
  }

  /* ── queries ───────────────────────────────────────── */

  getBpm(): number {
    return this.bpm;
  }

  getBeatIntervalMs(): number {
    return this.beatIntervalMs;
  }

  /**
   * Given a transport-relative time in **ms**, return how close
   * it lands to the nearest beat.
   */
  getAccuracyTier(transportMs: number): { tier: AccuracyTier; offsetMs: number } {
    const nearestBeatIdx = Math.round(transportMs / this.beatIntervalMs);
    const nearestBeatMs = nearestBeatIdx * this.beatIntervalMs;
    const offsetMs = Math.abs(transportMs - nearestBeatMs);

    if (offsetMs <= PERFECT_WINDOW_MS) return { tier: AccuracyTier.Perfect, offsetMs };
    if (offsetMs <= GOOD_WINDOW_MS) return { tier: AccuracyTier.Good, offsetMs };
    return { tier: AccuracyTier.OffBeat, offsetMs };
  }

  /** 0-indexed beat number at the given transport time. */
  getCurrentBeat(transportMs: number): number {
    return Math.floor(transportMs / this.beatIntervalMs);
  }

  /** Progress through the current beat, 0 → 1. */
  getBeatProgress(transportMs: number): number {
    return (transportMs % this.beatIntervalMs) / this.beatIntervalMs;
  }
}
