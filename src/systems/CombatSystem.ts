import {
  AccuracyTier,
  AttackType,
  LIGHT_BASE_DAMAGE,
  HEAVY_BASE_DAMAGE,
  ACCURACY_MULTIPLIERS,
  LIGHT_ATTACK_RANGES,
  HEAVY_ATTACK_RANGES,
  LIGHT_RECOVERY_MS,
  HEAVY_RECOVERY_MS,
  COMBO_BONUS_PER_STEP,
  MAX_COMBO,
  COMBO_WINDOW_MS,
} from '../types';

/**
 * Pure-logic combat calculations. Zero Phaser / Tone imports.
 */
export class CombatSystem {
  /** Final damage after accuracy + combo multipliers (rounded). */
  calculateDamage(
    attackType: AttackType,
    tier: AccuracyTier,
    comboCount: number = 0,
  ): number {
    const base =
      attackType === AttackType.Light ? LIGHT_BASE_DAMAGE : HEAVY_BASE_DAMAGE;
    const accuracy = ACCURACY_MULTIPLIERS[tier];
    const combo = 1 + Math.min(comboCount, MAX_COMBO) * COMBO_BONUS_PER_STEP;
    return Math.round(base * accuracy * combo);
  }

  /** Attack reach in pixels for the given type + accuracy. */
  getAttackRange(attackType: AttackType, tier: AccuracyTier): number {
    return attackType === AttackType.Light
      ? LIGHT_ATTACK_RANGES[tier]
      : HEAVY_ATTACK_RANGES[tier];
  }

  /** Recovery lockout in ms. */
  getRecoveryMs(attackType: AttackType): number {
    return attackType === AttackType.Light ? LIGHT_RECOVERY_MS : HEAVY_RECOVERY_MS;
  }

  /** Combo chain window in ms. */
  getComboWindowMs(): number {
    return COMBO_WINDOW_MS;
  }

  /** Max combo index (0-based, so 2 means a 3-hit chain). */
  getMaxCombo(): number {
    return MAX_COMBO;
  }
}
