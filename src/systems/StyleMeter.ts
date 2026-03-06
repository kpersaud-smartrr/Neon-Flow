import {
  AccuracyTier,
  StyleRank,
  STYLE_THRESHOLDS,
  STYLE_POINTS,
  STYLE_RANK_ORDER,
} from '../types';

/**
 * Tracks style points and rank (D → SS).
 * Pure logic — no Phaser / Tone imports.
 */
export class StyleMeter {
  private points = 0;
  private hitStreak = 0;

  /* ── mutations ─────────────────────────────────────── */

  /** Award points for an attack hit. Streak multiplier for consecutive on-beat hits.
   *  Off-beat attacks penalise: lose 15 % of points and reset streak. */
  addPoints(tier: AccuracyTier): void {
    if (tier === AccuracyTier.OffBeat) {
      this.hitStreak = 0;
      this.points = Math.max(0, this.points * 0.85);
      return;
    }
    this.hitStreak++;
    const streakBonus = 1 + Math.min(this.hitStreak, 10) * 0.05;
    this.points += STYLE_POINTS[tier] * streakBonus;
  }

  /** No-op kept for API compatibility. Passive decay is disabled. */
  update(_deltaMs: number): void {
    // Rank only decreases on player hit (onPlayerHit) or off-beat attacks.
  }

  /** Player got hit — drop 30 % of points and reset streak. */
  onPlayerHit(): void {
    this.hitStreak = 0;
    this.points = Math.max(0, this.points * 0.7);
  }

  reset(): void {
    this.points = 0;
    this.hitStreak = 0;
  }

  /* ── queries ───────────────────────────────────────── */

  getRank(): StyleRank {
    let rank = StyleRank.D;
    for (const r of STYLE_RANK_ORDER) {
      if (this.points >= STYLE_THRESHOLDS[r]) rank = r;
    }
    return rank;
  }

  /** Rank as a 0-based index (D=0 … SS=5). Handy for music layers. */
  getRankIndex(): number {
    return STYLE_RANK_ORDER.indexOf(this.getRank());
  }

  getPoints(): number {
    return this.points;
  }

  getHitStreak(): number {
    return this.hitStreak;
  }
}
