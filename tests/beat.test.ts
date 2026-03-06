import { describe, it, expect } from 'vitest';
import { BeatManager } from '../src/systems/BeatManager';
import { AccuracyTier } from '../src/types';

describe('BeatManager', () => {
  // 120 BPM → 500 ms per beat
  const bpm = 120;
  const interval = 500;

  it('computes correct beat interval', () => {
    const bm = new BeatManager(bpm);
    expect(bm.getBeatIntervalMs()).toBe(interval);
  });

  it('returns Perfect when exactly on a beat', () => {
    const bm = new BeatManager(bpm);
    bm.start();
    const { tier, offsetMs } = bm.getAccuracyTier(1000); // beat 2
    expect(tier).toBe(AccuracyTier.Perfect);
    expect(offsetMs).toBe(0);
  });

  it('returns Perfect within ±60 ms window', () => {
    const bm = new BeatManager(bpm);
    bm.start();
    expect(bm.getAccuracyTier(530).tier).toBe(AccuracyTier.Perfect); // 30 ms late
    expect(bm.getAccuracyTier(470).tier).toBe(AccuracyTier.Perfect); // 30 ms early
    expect(bm.getAccuracyTier(560).tier).toBe(AccuracyTier.Perfect); // 60 ms edge
  });

  it('returns Good between 61-150 ms from beat', () => {
    const bm = new BeatManager(bpm);
    bm.start();
    expect(bm.getAccuracyTier(570).tier).toBe(AccuracyTier.Good); // 70 ms off
    expect(bm.getAccuracyTier(430).tier).toBe(AccuracyTier.Good); // 70 ms early
    expect(bm.getAccuracyTier(650).tier).toBe(AccuracyTier.Good); // 150 ms edge
  });

  it('returns OffBeat beyond 150 ms', () => {
    const bm = new BeatManager(bpm);
    bm.start();
    expect(bm.getAccuracyTier(660).tier).toBe(AccuracyTier.OffBeat); // 160 ms off
    expect(bm.getAccuracyTier(750).tier).toBe(AccuracyTier.OffBeat); // mid-beat
  });

  it('getCurrentBeat counts beats from zero', () => {
    const bm = new BeatManager(bpm);
    expect(bm.getCurrentBeat(0)).toBe(0);
    expect(bm.getCurrentBeat(499)).toBe(0);
    expect(bm.getCurrentBeat(500)).toBe(1);
    expect(bm.getCurrentBeat(1250)).toBe(2);
  });

  it('getBeatProgress returns 0-1 within each beat', () => {
    const bm = new BeatManager(bpm);
    expect(bm.getBeatProgress(0)).toBeCloseTo(0);
    expect(bm.getBeatProgress(250)).toBeCloseTo(0.5);
    expect(bm.getBeatProgress(500)).toBeCloseTo(0); // wraps
  });

  it('handles 128 BPM correctly', () => {
    const bm = new BeatManager(128);
    const expectedInterval = (60 / 128) * 1000;
    expect(bm.getBeatIntervalMs()).toBeCloseTo(expectedInterval);
    // Exactly on beat 1
    const { tier } = bm.getAccuracyTier(expectedInterval);
    expect(tier).toBe(AccuracyTier.Perfect);
  });
});
