import { describe, it, expect } from 'vitest';
import { Player } from '../src/systems/Player';
import { AttackType, Direction, LIGHT_RECOVERY_MS, HEAVY_RECOVERY_MS, DODGE_IFRAME_MS, DODGE_COOLDOWN_MS, COMBO_WINDOW_MS, GROUND_Y } from '../src/types';

describe('Player', () => {
  /* ── initial state ─────────────────────────────────── */

  it('starts alive with full HP', () => {
    const p = new Player();
    expect(p.isAlive()).toBe(true);
    expect(p.getState().hp).toBe(100);
  });

  /* ── attacks ───────────────────────────────────────── */

  it('can attack when idle', () => {
    const p = new Player();
    expect(p.canAttack(0)).toBe(true);
  });

  it('cannot attack during recovery', () => {
    const p = new Player();
    p.startAttack(AttackType.Light, 0);
    expect(p.canAttack(10)).toBe(false);
    expect(p.canAttack(LIGHT_RECOVERY_MS)).toBe(true);
  });

  it('heavy attack has longer recovery', () => {
    const p = new Player();
    p.startAttack(AttackType.Heavy, 0);
    expect(p.canAttack(LIGHT_RECOVERY_MS)).toBe(false);
    expect(p.canAttack(HEAVY_RECOVERY_MS)).toBe(true);
  });

  /* ── combo chain ───────────────────────────────────── */

  it('builds combo on consecutive light attacks within window', () => {
    const p = new Player();
    p.startAttack(AttackType.Light, 0);
    expect(p.getComboCount()).toBe(0); // first hit

    p.update(LIGHT_RECOVERY_MS); // clear recovery
    p.startAttack(AttackType.Light, LIGHT_RECOVERY_MS);
    expect(p.getComboCount()).toBe(1);

    p.update(LIGHT_RECOVERY_MS * 2);
    p.startAttack(AttackType.Light, LIGHT_RECOVERY_MS * 2);
    expect(p.getComboCount()).toBe(2); // max
  });

  it('resets combo if window is exceeded', () => {
    const p = new Player();
    p.startAttack(AttackType.Light, 0);
    p.update(LIGHT_RECOVERY_MS);

    const late = COMBO_WINDOW_MS + 100;
    p.startAttack(AttackType.Light, late);
    expect(p.getComboCount()).toBe(0);
  });

  it('heavy attack resets combo', () => {
    const p = new Player();
    p.startAttack(AttackType.Light, 0);
    p.update(LIGHT_RECOVERY_MS);
    p.startAttack(AttackType.Light, LIGHT_RECOVERY_MS);
    expect(p.getComboCount()).toBe(1);

    p.update(LIGHT_RECOVERY_MS * 2);
    p.startAttack(AttackType.Heavy, LIGHT_RECOVERY_MS * 2);
    expect(p.getComboCount()).toBe(0);
  });

  /* ── dodge ─────────────────────────────────────────── */

  it('can dodge when idle', () => {
    const p = new Player();
    expect(p.canDodge(0)).toBe(true);
  });

  it('cannot dodge during cooldown', () => {
    const p = new Player();
    p.startDodge(0);
    expect(p.canDodge(DODGE_COOLDOWN_MS - 1)).toBe(false);
    expect(p.canDodge(DODGE_COOLDOWN_MS)).toBe(true);
  });

  it('i-frames block damage', () => {
    const p = new Player();
    p.startDodge(0);
    expect(p.isInvulnerable(0)).toBe(true);
    expect(p.isInvulnerable(DODGE_IFRAME_MS - 1)).toBe(true);
    expect(p.isInvulnerable(DODGE_IFRAME_MS)).toBe(false);

    const hp = p.takeDamage(50, 10); // within i-frames
    expect(hp).toBe(100); // no damage
  });

  it('takes damage after i-frames expire', () => {
    const p = new Player();
    p.startDodge(0);
    p.update(DODGE_IFRAME_MS); // clear dodge state
    const hp = p.takeDamage(30, DODGE_IFRAME_MS);
    expect(hp).toBe(70);
  });

  /* ── movement ──────────────────────────────────────── */

  it('moves right and updates direction', () => {
    const p = new Player();
    p.move(50);
    expect(p.getState().x).toBe(450);
    expect(p.getState().direction).toBe(Direction.Right);
  });

  it('moves left and updates direction', () => {
    const p = new Player();
    p.move(-50);
    expect(p.getState().x).toBe(350);
    expect(p.getState().direction).toBe(Direction.Left);
  });

  it('clamps position within bounds', () => {
    const p = new Player();
    p.move(-9999);
    expect(p.getState().x).toBe(20);
    p.move(99999);
    expect(p.getState().x).toBe(780); // GAME_WIDTH - 20
  });

  /* ── death ─────────────────────────────────────────── */

  it('dies when HP reaches 0', () => {
    const p = new Player();
    p.takeDamage(100, 0);
    expect(p.isAlive()).toBe(false);
    expect(p.getState().hp).toBe(0);
  });

  it('HP does not go negative', () => {
    const p = new Player();
    p.takeDamage(200, 0);
    expect(p.getState().hp).toBe(0);
  });

  /* ── reset ─────────────────────────────────────────── */

  it('reset restores full state', () => {
    const p = new Player();
    p.move(100);
    p.takeDamage(50, 0);
    p.reset();
    expect(p.getState().hp).toBe(100);
    expect(p.getState().x).toBe(400);
    expect(p.isAlive()).toBe(true);
  });

  /* ── jump ──────────────────────────────────────────── */

  it('starts on the ground', () => {
    const p = new Player();
    expect(p.isOnGround()).toBe(true);
    expect(p.getState().y).toBe(GROUND_Y);
  });

  it('jump sets isJumping and gives upward velocity', () => {
    const p = new Player();
    p.jump();
    expect(p.getState().isJumping).toBe(true);
    expect(p.getState().velocityY).toBeLessThan(0);
  });

  it('cannot double jump', () => {
    const p = new Player();
    p.jump();
    const v1 = p.getState().velocityY;
    // simulate some time in air
    p.update(16, 0.016);
    p.jump(); // should be ignored
    // velocity should have changed due to gravity, not reset
    expect(p.getState().velocityY).toBeGreaterThan(v1);
  });

  it('lands back at ground after jump arc', () => {
    const p = new Player();
    p.jump();
    // simulate ~1 second of frames
    let now = 0;
    for (let i = 0; i < 100; i++) {
      now += 16;
      p.update(now, 0.016);
    }
    expect(p.getState().y).toBe(GROUND_Y);
    expect(p.getState().isJumping).toBe(false);
    expect(p.isOnGround()).toBe(true);
  });
});
