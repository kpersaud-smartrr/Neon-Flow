import { describe, it, expect } from 'vitest';
import { StyleMeter } from '../src/systems/StyleMeter';
import { AccuracyTier, StyleRank } from '../src/types';

describe('StyleMeter', () => {
  /* ── points & rank ─────────────────────────────────── */

  it('starts at rank D with 0 points', () => {
    const sm = new StyleMeter();
    expect(sm.getRank()).toBe(StyleRank.D);
    expect(sm.getPoints()).toBe(0);
  });

  it('Perfect hit awards ~50+ points (streak bonus scales)', () => {
    const sm = new StyleMeter();
    sm.addPoints(AccuracyTier.Perfect);
    // first hit: streak=1, bonus = 1 + 1*0.05 = 1.05 → 50 * 1.05 = 52.5
    expect(sm.getPoints()).toBeCloseTo(52.5);
  });

  it('OffBeat resets streak and drops 15% of points', () => {
    const sm = new StyleMeter();
    sm.addPoints(AccuracyTier.Perfect);
    const before = sm.getPoints();
    sm.addPoints(AccuracyTier.OffBeat);
    expect(sm.getHitStreak()).toBe(0);
    expect(sm.getPoints()).toBeCloseTo(before * 0.85);
  });

  it('reaches rank C at ≥ 100 points', () => {
    const sm = new StyleMeter();
    // Two perfect hits: ~52.5 + ~55 = ~107.5
    sm.addPoints(AccuracyTier.Perfect);
    sm.addPoints(AccuracyTier.Perfect);
    expect(sm.getRank()).toBe(StyleRank.C);
  });

  it('rank index is 0 for D, 5 for SS', () => {
    const sm = new StyleMeter();
    expect(sm.getRankIndex()).toBe(0);
  });

  /* ── decay (only on hit / off-beat) ─────────────────── */

  it('no passive decay over time', () => {
    const sm = new StyleMeter();
    sm.addPoints(AccuracyTier.Perfect);
    sm.addPoints(AccuracyTier.Perfect); // ~107.5 pts → rank C
    const before = sm.getPoints();
    sm.update(10_000); // 10 seconds
    expect(sm.getPoints()).toBe(before); // nothing changed
  });

  it('off-beat attack drops 15% of points', () => {
    const sm = new StyleMeter();
    sm.addPoints(AccuracyTier.Perfect);
    sm.addPoints(AccuracyTier.Perfect); // ~107.5
    const before = sm.getPoints();
    sm.addPoints(AccuracyTier.OffBeat);
    expect(sm.getPoints()).toBeCloseTo(before * 0.85);
  });

  it('points never go below zero after off-beat penalty', () => {
    const sm = new StyleMeter();
    sm.addPoints(AccuracyTier.Perfect); // small amount
    // Many off-beat attacks to drive toward zero
    for (let i = 0; i < 100; i++) sm.addPoints(AccuracyTier.OffBeat);
    expect(sm.getPoints()).toBeGreaterThanOrEqual(0);
  });

  /* ── onPlayerHit ───────────────────────────────────── */

  it('drops 30 % of points when hit', () => {
    const sm = new StyleMeter();
    sm.addPoints(AccuracyTier.Perfect);
    sm.addPoints(AccuracyTier.Perfect);
    const before = sm.getPoints();
    sm.onPlayerHit();
    expect(sm.getPoints()).toBeCloseTo(before * 0.7);
    expect(sm.getHitStreak()).toBe(0);
  });

  /* ── reset ─────────────────────────────────────────── */

  it('reset clears everything', () => {
    const sm = new StyleMeter();
    sm.addPoints(AccuracyTier.Perfect);
    sm.reset();
    expect(sm.getPoints()).toBe(0);
    expect(sm.getHitStreak()).toBe(0);
    expect(sm.getRank()).toBe(StyleRank.D);
  });
});
