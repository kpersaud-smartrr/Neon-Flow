import { describe, it, expect } from 'vitest';
import { CombatSystem } from '../src/systems/CombatSystem';
import { AccuracyTier, AttackType } from '../src/types';

describe('CombatSystem', () => {
  const cs = new CombatSystem();

  /* ── base damage ───────────────────────────────────── */

  it('light + Perfect = 20 (10 × 2.0)', () => {
    expect(cs.calculateDamage(AttackType.Light, AccuracyTier.Perfect)).toBe(20);
  });

  it('light + Good = 15 (10 × 1.5)', () => {
    expect(cs.calculateDamage(AttackType.Light, AccuracyTier.Good)).toBe(15);
  });

  it('light + OffBeat = 10 (10 × 1.0)', () => {
    expect(cs.calculateDamage(AttackType.Light, AccuracyTier.OffBeat)).toBe(10);
  });

  it('heavy + Perfect = 50 (25 × 2.0)', () => {
    expect(cs.calculateDamage(AttackType.Heavy, AccuracyTier.Perfect)).toBe(50);
  });

  it('heavy + Good = 38 (25 × 1.5 rounded)', () => {
    expect(cs.calculateDamage(AttackType.Heavy, AccuracyTier.Good)).toBe(38);
  });

  it('heavy + OffBeat = 25 (25 × 1.0)', () => {
    expect(cs.calculateDamage(AttackType.Heavy, AccuracyTier.OffBeat)).toBe(25);
  });

  /* ── combo multiplier ─────────────────────────────── */

  it('combo 1 adds 10 % bonus', () => {
    // 10 × 2.0 × 1.1 = 22
    expect(cs.calculateDamage(AttackType.Light, AccuracyTier.Perfect, 1)).toBe(22);
  });

  it('combo 2 adds 20 % bonus', () => {
    // 10 × 2.0 × 1.2 = 24
    expect(cs.calculateDamage(AttackType.Light, AccuracyTier.Perfect, 2)).toBe(24);
  });

  it('combo count is capped at MAX_COMBO', () => {
    // combo 5 should clamp to 2 → same as combo 2
    expect(cs.calculateDamage(AttackType.Light, AccuracyTier.Perfect, 5)).toBe(24);
  });

  /* ── ranges ────────────────────────────────────────── */

  it('light Perfect range = 120', () => {
    expect(cs.getAttackRange(AttackType.Light, AccuracyTier.Perfect)).toBe(120);
  });

  it('light OffBeat range = 80', () => {
    expect(cs.getAttackRange(AttackType.Light, AccuracyTier.OffBeat)).toBe(80);
  });

  it('heavy Perfect range = 150', () => {
    expect(cs.getAttackRange(AttackType.Heavy, AccuracyTier.Perfect)).toBe(150);
  });

  it('heavy OffBeat range = 100', () => {
    expect(cs.getAttackRange(AttackType.Heavy, AccuracyTier.OffBeat)).toBe(100);
  });

  /* ── recovery ──────────────────────────────────────── */

  it('light recovery = 150 ms', () => {
    expect(cs.getRecoveryMs(AttackType.Light)).toBe(150);
  });

  it('heavy recovery = 500 ms', () => {
    expect(cs.getRecoveryMs(AttackType.Heavy)).toBe(500);
  });
});
