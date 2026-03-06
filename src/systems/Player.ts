import {
  PlayerState,
  Direction,
  AttackType,
  PLAYER_MAX_HP,
  PLAYER_START_X,
  GROUND_Y,
  LIGHT_RECOVERY_MS,
  HEAVY_RECOVERY_MS,
  DODGE_IFRAME_MS,
  DODGE_COOLDOWN_MS,
  COMBO_WINDOW_MS,
  MAX_COMBO,
  GAME_WIDTH,
  JUMP_VELOCITY,
  GRAVITY,
} from '../types';

/**
 * Pure player state machine. All times are game-clock ms.
 */
export class Player {
  private state: PlayerState;

  constructor() {
    this.state = Player.freshState();
  }

  /* ── queries ───────────────────────────────────────── */

  getState(): Readonly<PlayerState> {
    return this.state;
  }

  isAlive(): boolean {
    return this.state.hp > 0;
  }

  canAttack(now: number): boolean {
    return now >= this.state.attackRecoveryEnd && !this.state.isDodging;
  }

  canDodge(now: number): boolean {
    return now >= this.state.dodgeCooldownEnd && !this.state.isAttacking;
  }

  isInvulnerable(now: number): boolean {
    return this.state.isDodging && now < this.state.dodgeIFrameEnd;
  }

  isOnGround(): boolean {
    return !this.state.isJumping;
  }

  getComboCount(): number {
    return this.state.comboCount;
  }

  /* ── actions ───────────────────────────────────────── */

  startAttack(type: AttackType, now: number): void {
    if (!this.canAttack(now)) return;

    const recoveryMs =
      type === AttackType.Light ? LIGHT_RECOVERY_MS : HEAVY_RECOVERY_MS;

    if (type === AttackType.Light) {
      const inWindow = now - this.state.lastAttackTime <= COMBO_WINDOW_MS;
      this.state.comboCount =
        inWindow && this.state.comboCount < MAX_COMBO
          ? this.state.comboCount + 1
          : 0;
    } else {
      this.state.comboCount = 0;
    }

    this.state.isAttacking = true;
    this.state.attackRecoveryEnd = now + recoveryMs;
    this.state.lastAttackTime = now;
  }

  startDodge(now: number): void {
    if (!this.canDodge(now)) return;
    this.state.isDodging = true;
    this.state.dodgeIFrameEnd = now + DODGE_IFRAME_MS;
    this.state.dodgeCooldownEnd = now + DODGE_COOLDOWN_MS;
  }

  /** Returns remaining HP. Dodge i-frames block all damage. */
  takeDamage(amount: number, now: number): number {
    if (this.isInvulnerable(now)) return this.state.hp;
    this.state.hp = Math.max(0, this.state.hp - amount);
    return this.state.hp;
  }

  move(dx: number): void {
    this.state.x = Math.max(20, Math.min(GAME_WIDTH - 20, this.state.x + dx));
    if (dx > 0) this.state.direction = Direction.Right;
    if (dx < 0) this.state.direction = Direction.Left;
  }

  setDirection(dir: Direction): void {
    this.state.direction = dir;
  }

  jump(): void {
    if (this.state.isJumping) return; // no double jump
    this.state.isJumping = true;
    this.state.velocityY = JUMP_VELOCITY;
  }

  /* ── per-frame update ──────────────────────────────── */

  update(now: number, deltaSec?: number): void {
    if (this.state.isAttacking && now >= this.state.attackRecoveryEnd) {
      this.state.isAttacking = false;
    }
    if (this.state.isDodging && now >= this.state.dodgeIFrameEnd) {
      this.state.isDodging = false;
    }

    // Gravity / jump physics
    if (this.state.isJumping && deltaSec !== undefined) {
      this.state.velocityY += GRAVITY * deltaSec;
      this.state.y += this.state.velocityY * deltaSec;

      if (this.state.y >= GROUND_Y) {
        this.state.y = GROUND_Y;
        this.state.velocityY = 0;
        this.state.isJumping = false;
      }
    }
  }

  reset(): void {
    this.state = Player.freshState();
  }

  /* ── helper ────────────────────────────────────────── */

  private static freshState(): PlayerState {
    return {
      x: PLAYER_START_X,
      y: GROUND_Y,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      direction: Direction.Right,
      isAttacking: false,
      isDodging: false,
      attackRecoveryEnd: 0,
      dodgeCooldownEnd: 0,
      dodgeIFrameEnd: 0,
      comboCount: 0,
      lastAttackTime: -(COMBO_WINDOW_MS + 1),
      isJumping: false,
      velocityY: 0,
    };
  }
}
