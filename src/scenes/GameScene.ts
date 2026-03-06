import Phaser from 'phaser';
import { BeatManager } from '../systems/BeatManager';
import { CombatSystem } from '../systems/CombatSystem';
import { StyleMeter } from '../systems/StyleMeter';
import { Player } from '../systems/Player';
import { EnemySystem } from '../systems/EnemySystem';
import { GameTimer } from '../systems/GameTimer';
import { MusicManager } from '../systems/MusicManager';
import {
  AccuracyTier,
  AttackType,
  Direction,
  EnemyState,
  DEFAULT_BPM,
  GAME_WIDTH,
  GAME_HEIGHT,
  GROUND_Y,
  PLAYER_SPEED,
  DODGE_DISTANCE,
  ENEMY_ATTACK_RANGE,
  BOSS_ATTACK_RANGE,
  BOSS_PROJECTILE_SPEED,
  BOSS_PROJECTILE_DAMAGE,
  BOSS_PROJECTILE_COOLDOWN_MS,
  BOSS_PROJECTILE_RANGE,
  RANK_B_RANGE_MULTIPLIER,
  PROJECTILE_SPEED,
  PROJECTILE_MAX_RANGE,
  PROJECTILE_DAMAGE_MULTIPLIER,
  AOE_RADIUS,
  AOE_DAMAGE_MULTIPLIER,
} from '../types';

/* ── colour palette ──────────────────────────────────── */
const C = {
  player: 0x00ffff,
  enemy: 0xff3366,
  boss: 0xff0000,
  perfectFlash: 0x00ffff,
  goodFlash: 0xffff00,
  offBeatFlash: 0x888888,
  hpBar: 0x00ff88,
  hpBarBg: 0x333333,
  beat: 0xff00ff,
  ground: 0x2a2a4e,
};

const RANK_COLORS: Record<string, string> = {
  D: '#666666',
  C: '#aaaaaa',
  B: '#00ff88',
  A: '#ffff00',
  S: '#ff00ff',
  SS: '#00ffff',
};

const TIER_COLORS: Record<AccuracyTier, string> = {
  [AccuracyTier.Perfect]: '#00ffff',
  [AccuracyTier.Good]: '#ffff00',
  [AccuracyTier.OffBeat]: '#666666',
};

export class GameScene extends Phaser.Scene {
  /* ── systems ───────────────────────────────────────── */
  private beatManager!: BeatManager;
  private combatSystem!: CombatSystem;
  private styleMeter!: StyleMeter;
  private player!: Player;
  private enemySystem!: EnemySystem;
  private gameTimer!: GameTimer;
  private musicManager!: MusicManager;

  /* ── state ─────────────────────────────────────────── */
  private enemies: EnemyState[] = [];
  private lastSpawnTime = 0;
  private gameClockMs = 0; // accumulates from Phaser delta
  private gameStarted = false;
  private gameOver = false;
  private bossDefeated = false;
  private enemyAttackCooldowns = new Map<number, number>();

  /* ── graphics ──────────────────────────────────────── */
  private gfx!: Phaser.GameObjects.Graphics;
  private hpGfx!: Phaser.GameObjects.Graphics;
  private beatGfx!: Phaser.GameObjects.Graphics;

  /* ── sprites ───────────────────────────────────────── */
  private playerSprite!: Phaser.GameObjects.Sprite;
  private enemySpriteMap = new Map<number, Phaser.GameObjects.Sprite>();
  private punchFxGfx!: Phaser.GameObjects.Graphics;

  /* ── HUD text ──────────────────────────────────────── */
  private timerText!: Phaser.GameObjects.Text;
  private styleText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private accuracyText!: Phaser.GameObjects.Text;
  private gameOverText!: Phaser.GameObjects.Text;

  /* ── input ─────────────────────────────────────────── */
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private keyK!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;

  /* ── attack flash ───────────────────────────────────── */
  private flashAlpha = 0;
  private flashColor = 0xffffff;

  /* ── rank perk state ───────────────────────────────── */
  private projectiles: { x: number; y: number; dir: number; startX: number; damage: number }[] = [];
  private aoeFlashAlpha = 0;
  private aoeFlashX = 0;

  /* ── boss projectile state ──────────────────────────── */
  private bossProjectiles: { x: number; y: number; dir: number; startX: number; damage: number }[] = [];
  private bossProjectileCooldowns = new Map<number, number>();

  /* ── animation state ───────────────────────────────── */
  private playerAnimState = 'idle';
  private enemyAnimStates = new Map<number, string>();

  constructor() {
    super({ key: 'GameScene' });
  }

  /* ================================================================ */
  /*  PRELOAD                                                        */
  /* ================================================================ */

  preload(): void {
    // Samurai player sprite sheets (96×96 frames)
    this.load.spritesheet('samurai-idle', 'sprites/player/idle.png', { frameWidth: 96, frameHeight: 96 });
    this.load.spritesheet('samurai-run', 'sprites/player/run.png', { frameWidth: 96, frameHeight: 96 });
    this.load.spritesheet('samurai-attack', 'sprites/player/attack1.png', { frameWidth: 96, frameHeight: 96 });
    this.load.spritesheet('samurai-hurt', 'sprites/player/hurt.png', { frameWidth: 96, frameHeight: 96 });

    // Bringer-of-Death enemy frames (140×93 each)
    const enemyBase = 'sprites/enemies/Enemy';
    const enemyAnims: [string, number][] = [
      ['Idle', 8], ['Walk', 8], ['Attack', 10],
      ['Cast', 9], ['Hurt', 3], ['Death', 10], ['Spell', 16],
    ];
    for (const [anim, count] of enemyAnims) {
      for (let i = 1; i <= count; i++) {
        this.load.image(
          `enemy-${anim.toLowerCase()}-${i}`,
          `${enemyBase}/${anim}/Bringer-of-Death_${anim}_${i}.png`,
        );
      }
    }
  }

  /* ================================================================ */
  /*  CREATE                                                          */
  /* ================================================================ */

  create(): void {
    this.cameras.main.setBackgroundColor('#161625');

    // Systems (pure logic)
    this.beatManager = new BeatManager(DEFAULT_BPM);
    this.combatSystem = new CombatSystem();
    this.styleMeter = new StyleMeter();
    this.player = new Player();
    this.enemySystem = new EnemySystem();
    this.gameTimer = new GameTimer();
    this.musicManager = new MusicManager(DEFAULT_BPM);

    // Create sprite animations
    this.createAnimations();

    // Graphics layers (for VFX, HP bars, beat bar)
    this.gfx = this.add.graphics();
    this.punchFxGfx = this.add.graphics();
    this.hpGfx = this.add.graphics();
    this.beatGfx = this.add.graphics();

    // Player sprite (samurai, ~2.5× scale for pixel art visibility)
    this.playerSprite = this.add.sprite(400, GROUND_Y, 'samurai-idle');
    this.playerSprite.setOrigin(0.5, 0.75); // anchor near feet within 96×96 canvas
    this.playerSprite.setScale(2.0);
    this.playerSprite.play('samurai-idle');
    this.playerAnimState = 'idle';

    // HUD
    this.timerText = this.add
      .text(GAME_WIDTH / 2, 16, '0:00', {
        fontSize: '32px',
        fontFamily: 'monospace',
        color: '#ffffff',
      })
      .setOrigin(0.5, 0);

    this.styleText = this.add
      .text(GAME_WIDTH - 16, 16, 'D', {
        fontSize: '48px',
        fontFamily: 'Arial Black, Impact, sans-serif',
        color: '#ff00ff',
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color: '#ff00ff',
          blur: 15,
          fill: true,
          stroke: false,
        },
      })
      .setOrigin(1, 0);

    this.comboText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 80, '', {
        fontSize: '20px',
        fontFamily: 'Arial, sans-serif',
        color: '#ffff00',
      })
      .setOrigin(0.5);

    this.accuracyText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 50, '', {
        fontSize: '24px',
        fontFamily: 'Arial Black, sans-serif',
        color: '#00ffff',
      })
      .setOrigin(0.5);

    this.gameOverText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '', {
        fontSize: '48px',
        fontFamily: 'Arial Black, sans-serif',
        color: '#ffffff',
        align: 'center',
      })
      .setOrigin(0.5)
      .setVisible(false);

    // Input
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keyA = this.input.keyboard!.addKey('A');
    this.keyD = this.input.keyboard!.addKey('D');
    this.keyW = this.input.keyboard!.addKey('W');
    this.keyJ = this.input.keyboard!.addKey('J');
    this.keyK = this.input.keyboard!.addKey('K');
    this.keySpace = this.input.keyboard!.addKey('SPACE');
    this.keyShift = this.input.keyboard!.addKey('SHIFT');

    // Mouse attacks + disable right-click menu
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.gameOver || !this.gameStarted) return;
      if (pointer.leftButtonDown()) this.handleAttack(AttackType.Light);
      else if (pointer.rightButtonDown()) this.handleAttack(AttackType.Heavy);
    });

    // Boot music + game
    this.startGame();
  }

  private async startGame(): Promise<void> {
    await this.musicManager.init();
    this.musicManager.start();
    this.beatManager.start();
    this.gameTimer.start();
    this.gameClockMs = 0;
    this.gameStarted = true;
  }

  /* ================================================================ */
  /*  UPDATE                                                          */
  /* ================================================================ */

  update(_time: number, delta: number): void {
    if (!this.gameStarted) return;
    if (this.gameOver) {
      this.handleGameOverInput();
      return;
    }

    this.gameClockMs += delta;
    const transportMs = this.musicManager.getTransportSeconds() * 1000;

    // Tick systems
    this.gameTimer.update(delta);
    this.player.update(this.gameClockMs, delta / 1000);

    // Input
    this.processMovement(delta);
    this.processAttackKeys();
    this.processDodge();
    this.processJump();

    // Boss spawn
    if (this.gameTimer.shouldSpawnBoss()) {
      this.enemies.push(this.enemySystem.spawnBoss());
    }

    // Regular spawning (stops once boss appears)
    if (!this.gameTimer.hasBossSpawned()) {
      const elapsed = this.gameTimer.getElapsedMs();
      const interval = this.enemySystem.getSpawnInterval(elapsed);
      if (elapsed - this.lastSpawnTime >= interval) {
        this.enemies.push(this.enemySystem.spawnEnemy(elapsed));
        this.lastSpawnTime = elapsed;
      }
    }

    // Move enemies
    const ps = this.player.getState();
    this.enemies = this.enemySystem.moveEnemies(
      this.enemies,
      ps.x,
      delta / 1000,
      this.gameTimer.getElapsedMs(),
    );

    // Enemy attacks
    this.processEnemyAttacks();

    // Win / lose
    if (!this.player.isAlive()) {
      this.endGame(false);
      return;
    }
    if (this.bossDefeated) {
      this.endGame(true);
      return;
    }

    // Music layers track style rank
    this.musicManager.setLayerCount(this.styleMeter.getRankIndex());

    // Update projectiles
    this.updateProjectiles(delta / 1000);
    this.updateBossProjectiles(delta / 1000);

    // Render
    this.renderWorld(transportMs);
  }

  /* ── input helpers ─────────────────────────────────── */

  private processMovement(delta: number): void {
    const speed = PLAYER_SPEED * (delta / 1000);
    let dx = 0;
    if (this.cursors.left.isDown || this.keyA.isDown) dx -= speed;
    if (this.cursors.right.isDown || this.keyD.isDown) dx += speed;
    if (dx !== 0) this.player.move(dx);
  }

  private processAttackKeys(): void {
    if (Phaser.Input.Keyboard.JustDown(this.keyJ))
      this.handleAttack(AttackType.Light);
    if (Phaser.Input.Keyboard.JustDown(this.keyK))
      this.handleAttack(AttackType.Heavy);
  }

  private processDodge(): void {
    if (
      Phaser.Input.Keyboard.JustDown(this.keySpace) ||
      Phaser.Input.Keyboard.JustDown(this.keyShift)
    ) {
      if (this.player.canDodge(this.gameClockMs)) {
        this.player.startDodge(this.gameClockMs);
        const dir =
          this.player.getState().direction === Direction.Right ? 1 : -1;
        this.player.move(DODGE_DISTANCE * dir);
      }
    }
  }

  private processJump(): void {
    if (
      Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
      Phaser.Input.Keyboard.JustDown(this.keyW)
    ) {
      this.player.jump();
    }
  }

  /* ── combat ────────────────────────────────────────── */

  private handleAttack(type: AttackType): void {
    if (!this.player.canAttack(this.gameClockMs)) return;

    // Accuracy from transport clock
    const transportMs = this.musicManager.getTransportSeconds() * 1000;
    const { tier } = this.beatManager.getAccuracyTier(transportMs);

    // Commit attack (game clock)
    this.player.startAttack(type, this.gameClockMs);

    const combo = this.player.getComboCount();
    const damage = this.combatSystem.calculateDamage(type, tier, combo);
    let range = this.combatSystem.getAttackRange(type, tier);
    const ps = this.player.getState();
    const rankIndex = this.styleMeter.getRankIndex();

    // ── Rank B+: increased attack range ──────────────
    if (rankIndex >= 2) {
      range = Math.round(range * RANK_B_RANGE_MULTIPLIER);
    }

    // Multi-hit (base melee)
    const targets = this.enemySystem.findEnemiesInRange(
      this.enemies,
      ps.x,
      range,
      ps.direction,
    );

    const alreadyHit = new Set<number>();
    let hitCount = 0;
    for (const t of targets) {
      const killed = this.enemySystem.damageEnemy(t, damage);
      alreadyHit.add(t.id);
      hitCount++;
      this.spawnDamageNumber(t.x, t.y - 30, damage, tier);
      if (killed && t.isBoss) this.bossDefeated = true;
    }

    // ── Rank A+: projectile ──────────────────────────
    if (rankIndex >= 3) {
      const dir = ps.direction === Direction.Right ? 1 : -1;
      const projDamage = Math.round(damage * PROJECTILE_DAMAGE_MULTIPLIER);
      this.projectiles.push({
        x: ps.x + dir * 30,
        y: ps.y - 40,
        dir,
        startX: ps.x + dir * 30,
        damage: projDamage,
      });
    }

    // ── Rank S+: close-range AOE burst ───────────────
    if (rankIndex >= 4) {
      const aoeDamage = Math.round(damage * AOE_DAMAGE_MULTIPLIER);
      const aoeTargets = this.enemySystem.findEnemiesInRadius(
        this.enemies,
        ps.x,
        AOE_RADIUS,
      );
      for (const t of aoeTargets) {
        if (alreadyHit.has(t.id)) continue; // don't double-hit melee targets
        const killed = this.enemySystem.damageEnemy(t, aoeDamage);
        alreadyHit.add(t.id);
        hitCount++;
        this.spawnDamageNumber(t.x, t.y - 30, aoeDamage, tier);
        if (killed && t.isBoss) this.bossDefeated = true;
      }
      this.aoeFlashAlpha = 0.6;
      this.aoeFlashX = ps.x;
    }

    if (hitCount > 0) this.styleMeter.addPoints(tier);

    // Per-enemy hurt / death animations (all hit enemies: melee + AOE)
    for (const e of this.enemies) {
      if (!alreadyHit.has(e.id)) continue;
      const eSprite = this.enemySpriteMap.get(e.id);
      if (!eSprite) continue;

      if (e.hp <= 0) {
        this.enemySpriteMap.delete(e.id);
        this.enemyAnimStates.delete(e.id);
        eSprite.play('enemy-death');
        eSprite.once('animationcomplete', () => eSprite.destroy());
      } else {
        eSprite.play('enemy-hurt');
        this.enemyAnimStates.set(e.id, 'hurt');
        eSprite.once('animationcomplete', () => {
          if (this.enemyAnimStates.get(e.id) === 'hurt') {
            this.enemyAnimStates.set(e.id, 'idle');
          }
        });
      }
    }

    // Visual feedback
    this.showAccuracyFeedback(tier, combo);
    this.flashAlpha = 0.8;
    this.flashColor =
      tier === AccuracyTier.Perfect
        ? C.perfectFlash
        : tier === AccuracyTier.Good
          ? C.goodFlash
          : C.offBeatFlash;

    // Play attack animation
    this.playerSprite.removeAllListeners('animationcomplete');
    this.playerSprite.play('samurai-attack');
    this.playerAnimState = 'attack';
    this.playerSprite.once('animationcomplete', () => {
      if (this.playerAnimState === 'attack') {
        this.playerAnimState = 'idle';
      }
    });

    // Clean dead
    this.enemies = this.enemySystem.removeDeadEnemies(this.enemies);
  }

  /* ── projectile update ─────────────────────────────── */

  private updateProjectiles(deltaSec: number): void {
    const surviving: typeof this.projectiles = [];

    for (const p of this.projectiles) {
      p.x += p.dir * PROJECTILE_SPEED * deltaSec;
      const travelled = Math.abs(p.x - p.startX);

      // Out of range or off-screen — discard
      if (travelled > PROJECTILE_MAX_RANGE || p.x < -20 || p.x > GAME_WIDTH + 20) {
        continue;
      }

      // Hit first enemy along the path
      let hit = false;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if (Math.abs(e.x - p.x) > 20) continue;
        const killed = this.enemySystem.damageEnemy(e, p.damage);
        this.spawnDamageNumber(e.x, e.y - 30, p.damage, AccuracyTier.Good);
        if (killed && e.isBoss) this.bossDefeated = true;

        // Hurt / death animation
        const eSprite = this.enemySpriteMap.get(e.id);
        if (eSprite) {
          if (e.hp <= 0) {
            this.enemySpriteMap.delete(e.id);
            this.enemyAnimStates.delete(e.id);
            eSprite.play('enemy-death');
            eSprite.once('animationcomplete', () => eSprite.destroy());
          } else {
            eSprite.play('enemy-hurt');
            this.enemyAnimStates.set(e.id, 'hurt');
            eSprite.once('animationcomplete', () => {
              if (this.enemyAnimStates.get(e.id) === 'hurt') {
                this.enemyAnimStates.set(e.id, 'idle');
              }
            });
          }
        }
        hit = true;
        break; // consume projectile on first hit
      }
      if (hit) continue; // don't add to surviving

      surviving.push(p);
    }

    this.projectiles = surviving;
    this.enemies = this.enemySystem.removeDeadEnemies(this.enemies);
  }

  /* ── boss projectile update ─────────────────────────── */

  private updateBossProjectiles(deltaSec: number): void {
    const surviving: typeof this.bossProjectiles = [];
    const ps = this.player.getState();

    for (const p of this.bossProjectiles) {
      p.x += p.dir * BOSS_PROJECTILE_SPEED * deltaSec;
      const travelled = Math.abs(p.x - p.startX);

      // Out of range or off-screen — discard
      if (travelled > BOSS_PROJECTILE_RANGE || p.x < -20 || p.x > GAME_WIDTH + 20) {
        continue;
      }

      // Hit player check (±16 px hitbox)
      if (Math.abs(p.x - ps.x) < 16 && Math.abs(p.y - ps.y + 30) < 30) {
        if (!this.player.isInvulnerable(this.gameClockMs)) {
          const hpBefore = ps.hp;
          this.player.takeDamage(p.damage, this.gameClockMs);
          if (this.player.getState().hp < hpBefore) {
            this.styleMeter.onPlayerHit();
            this.cameras.main.shake(80, 0.008);
            if (this.playerAnimState !== 'attack') {
              this.playerSprite.removeAllListeners('animationcomplete');
              this.playerSprite.play('samurai-hurt');
              this.playerAnimState = 'hurt';
              this.playerSprite.once('animationcomplete', () => {
                if (this.playerAnimState === 'hurt') {
                  this.playerAnimState = 'idle';
                }
              });
            }
          }
        }
        continue; // projectile consumed on hit
      }

      surviving.push(p);
    }

    this.bossProjectiles = surviving;
  }

  private processEnemyAttacks(): void {
    const ps = this.player.getState();

    // Boss ranged projectile attacks
    for (const e of this.enemies) {
      if (!e.isBoss || e.hp <= 0) continue;
      const lastShot = this.bossProjectileCooldowns.get(e.id) ?? 0;
      if (this.gameClockMs - lastShot < BOSS_PROJECTILE_COOLDOWN_MS) continue;

      const dir = e.x > ps.x ? -1 : 1;
      this.bossProjectiles.push({
        x: e.x + dir * 30,
        y: e.y - 40,
        dir,
        startX: e.x + dir * 30,
        damage: BOSS_PROJECTILE_DAMAGE,
      });
      this.bossProjectileCooldowns.set(e.id, this.gameClockMs);

      // Play cast animation for projectile
      const eSprite = this.enemySpriteMap.get(e.id);
      if (eSprite) {
        eSprite.play('enemy-cast');
        this.enemyAnimStates.set(e.id, 'attack');
        eSprite.once('animationcomplete', () => {
          if (this.enemyAnimStates.get(e.id) === 'attack') {
            this.enemyAnimStates.set(e.id, 'idle');
          }
        });
      }
    }

    // Airborne player can't be hit by ground enemies
    if (!this.player.isOnGround()) return;

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const dist = Math.abs(e.x - ps.x);
      const range = e.isBoss ? BOSS_ATTACK_RANGE : ENEMY_ATTACK_RANGE;
      if (dist > range) continue;

      const last = this.enemyAttackCooldowns.get(e.id) ?? 0;
      const cd = e.isBoss ? 1500 : 1000;
      if (this.gameClockMs - last < cd) continue;

      const hpBefore = ps.hp;
      this.player.takeDamage(e.damage, this.gameClockMs);
      this.enemyAttackCooldowns.set(e.id, this.gameClockMs);

      // Enemy attack animation
      const eSprite = this.enemySpriteMap.get(e.id);
      if (eSprite) {
        const attackAnims = ['enemy-attack', 'enemy-cast', 'enemy-spell'];
        const pick = attackAnims[Math.floor(Math.random() * attackAnims.length)];
        eSprite.play(pick);
        this.enemyAnimStates.set(e.id, 'attack');
        eSprite.once('animationcomplete', () => {
          if (this.enemyAnimStates.get(e.id) === 'attack') {
            this.enemyAnimStates.set(e.id, 'idle');
          }
        });
      }

      if (this.player.getState().hp < hpBefore) {
        this.styleMeter.onPlayerHit();
        this.cameras.main.shake(100, 0.01);

        // Player hurt animation
        if (this.playerAnimState !== 'attack') {
          this.playerSprite.removeAllListeners('animationcomplete');
          this.playerSprite.play('samurai-hurt');
          this.playerAnimState = 'hurt';
          this.playerSprite.once('animationcomplete', () => {
            if (this.playerAnimState === 'hurt') {
              this.playerAnimState = 'idle';
            }
          });
        }
      }
    }
  }

  /* ── visual helpers ────────────────────────────────── */

  private spawnDamageNumber(
    x: number,
    y: number,
    dmg: number,
    tier: AccuracyTier,
  ): void {
    const color = TIER_COLORS[tier];
    const size = tier === AccuracyTier.Perfect ? '28px' : '20px';
    const t = this.add
      .text(x, y, `${dmg}`, {
        fontSize: size,
        fontFamily: 'Arial Black, sans-serif',
        color,
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: t,
      y: y - 40,
      alpha: 0,
      duration: 600,
      ease: 'Power2',
      onComplete: () => t.destroy(),
    });
  }

  private showAccuracyFeedback(tier: AccuracyTier, combo: number): void {
    this.accuracyText.setText(tier).setColor(TIER_COLORS[tier]).setAlpha(1);
    if (combo > 0) {
      this.comboText.setText(`COMBO x${combo + 1}`).setAlpha(1);
    }
    this.tweens.add({
      targets: [this.accuracyText, this.comboText],
      alpha: 0,
      duration: 500,
      delay: 200,
    });
  }

  /* ── render ────────────────────────────────────────── */

  private renderWorld(transportMs: number): void {
    this.gfx.clear();
    this.hpGfx.clear();
    this.beatGfx.clear();
    this.punchFxGfx.clear();
    const ps = this.player.getState();

    // Ground
    this.gfx.fillStyle(C.ground, 1);
    this.gfx.fillRect(0, GROUND_Y + 24, GAME_WIDTH, GAME_HEIGHT - GROUND_Y);
    this.gfx.lineStyle(2, 0x00ffff, 0.3);
    this.gfx.lineBetween(0, GROUND_Y + 24, GAME_WIDTH, GROUND_Y + 24);

    // Decay flash
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - 0.04);

    // ── Player sprite ───────────────────────────────
    const pAlpha = this.player.isInvulnerable(this.gameClockMs) ? 0.35 : 1;
    this.playerSprite.setPosition(ps.x, ps.y);
    this.playerSprite.setFlipX(ps.direction === Direction.Left);
    this.playerSprite.setAlpha(pAlpha);

    // Animation state management (only change if not locked in attack/hurt)
    const isMoving =
      this.cursors.left.isDown ||
      this.cursors.right.isDown ||
      this.keyA.isDown ||
      this.keyD.isDown;

    if (this.playerAnimState !== 'attack' && this.playerAnimState !== 'hurt') {
      if (isMoving) {
        if (this.playerAnimState !== 'run') {
          this.playerSprite.play('samurai-run');
          this.playerAnimState = 'run';
        }
      } else {
        if (this.playerAnimState !== 'idle') {
          this.playerSprite.play('samurai-idle');
          this.playerAnimState = 'idle';
        }
      }
    }

    // Slash VFX
    if (this.flashAlpha > 0) {
      const dx = ps.direction === Direction.Right ? 1 : -1;
      const fxX = ps.x + dx * 55;
      const fxY = ps.y - 50;
      this.punchFxGfx.fillStyle(this.flashColor, this.flashAlpha * 0.3);
      this.punchFxGfx.fillCircle(fxX, fxY, 18);
      this.punchFxGfx.lineStyle(1.5, this.flashColor, this.flashAlpha * 0.5);
      for (let i = 0; i < 4; i++) {
        const ly = fxY - 10 + i * 7;
        this.punchFxGfx.lineBetween(
          fxX + dx * 2, ly,
          fxX + dx * (16 + i * 6), ly,
        );
      }
    }

    // Projectile VFX
    for (const p of this.projectiles) {
      this.punchFxGfx.fillStyle(0x00ffff, 0.9);
      this.punchFxGfx.fillCircle(p.x, p.y, 5);
      this.punchFxGfx.lineStyle(2, 0x00ffff, 0.6);
      this.punchFxGfx.lineBetween(p.x - p.dir * 12, p.y, p.x, p.y);
    }

    // Boss projectile VFX
    for (const p of this.bossProjectiles) {
      this.punchFxGfx.fillStyle(0xff3366, 0.9);
      this.punchFxGfx.fillCircle(p.x, p.y, 7);
      this.punchFxGfx.fillStyle(0xff0000, 0.5);
      this.punchFxGfx.fillCircle(p.x, p.y, 4);
      this.punchFxGfx.lineStyle(2, 0xff3366, 0.6);
      this.punchFxGfx.lineBetween(p.x - p.dir * 16, p.y, p.x, p.y);
    }

    // AOE burst VFX
    if (this.aoeFlashAlpha > 0) {
      this.punchFxGfx.lineStyle(2, 0xff00ff, this.aoeFlashAlpha);
      this.punchFxGfx.strokeCircle(this.aoeFlashX, GROUND_Y - 20, AOE_RADIUS * this.aoeFlashAlpha);
      this.aoeFlashAlpha = Math.max(0, this.aoeFlashAlpha - 0.03);
    }

    // ── Enemy sprites ───────────────────────────────
    const aliveIds = new Set<number>();

    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      aliveIds.add(e.id);

      let sprite = this.enemySpriteMap.get(e.id);
      if (!sprite) {
        sprite = this.add.sprite(e.x, e.y, 'enemy-idle-1');
        sprite.setOrigin(0.76, 0.75); // will be adjusted per-frame based on flip
        const scale = e.isBoss ? 2.5 : 1.5;
        sprite.setScale(scale);
        sprite.play('enemy-walk');
        this.enemyAnimStates.set(e.id, 'run');
        this.enemySpriteMap.set(e.id, sprite);
      }

      // Bringer-of-Death body center is at ~76 % of the 140 px frame width.
      // Adjust origin dynamically so the visible body aligns with e.x.
      const flipX = e.x < ps.x;
      sprite.setFlipX(flipX);
      sprite.setOrigin(flipX ? 0.24 : 0.76, 0.75);
      sprite.setPosition(e.x, e.y);
      sprite.setAlpha(0.95);

      // Manage enemy animation state
      const eAnimState = this.enemyAnimStates.get(e.id) ?? 'run';
      const eDist = Math.abs(e.x - ps.x);
      const attackRange = e.isBoss ? BOSS_ATTACK_RANGE : ENEMY_ATTACK_RANGE;

      if (eAnimState !== 'attack' && eAnimState !== 'hurt') {
        if (eDist <= attackRange + 10) {
          if (eAnimState !== 'idle') {
            sprite.play('enemy-idle');
            this.enemyAnimStates.set(e.id, 'idle');
          }
        } else {
          if (eAnimState !== 'run') {
            sprite.play('enemy-walk');
            this.enemyAnimStates.set(e.id, 'run');
          }
        }
      }

      // HP bar above head
      if (e.hp < e.maxHp) {
        const spriteH = e.isBoss ? 80 : 50;
        const barTop = e.y - spriteH - 6;
        const bw = e.isBoss ? 50 : 32;
        this.gfx.fillStyle(0x333333, 0.8);
        this.gfx.fillRect(e.x - bw / 2, barTop, bw, 4);
        this.gfx.fillStyle(e.isBoss ? 0xff4444 : 0xff6644, 1);
        this.gfx.fillRect(e.x - bw / 2, barTop, bw * (e.hp / e.maxHp), 4);
      }
    }

    // Remove sprites for dead/removed enemies
    for (const [id, sprite] of this.enemySpriteMap) {
      if (!aliveIds.has(id)) {
        sprite.destroy();
        this.enemySpriteMap.delete(id);
        this.enemyAnimStates.delete(id);
      }
    }

    // ── HP bar (top-left) ────────────────────────────
    const hpW = 200;
    const hpH = 16;
    const pct = ps.hp / ps.maxHp;
    this.hpGfx.fillStyle(C.hpBarBg, 0.8);
    this.hpGfx.fillRect(16, 16, hpW, hpH);
    const hpCol = pct > 0.5 ? C.hpBar : pct > 0.25 ? 0xffff00 : 0xff3333;
    this.hpGfx.fillStyle(hpCol, 1);
    this.hpGfx.fillRect(16, 16, hpW * pct, hpH);
    this.hpGfx.lineStyle(1, 0x00ffff, 0.5);
    this.hpGfx.strokeRect(16, 16, hpW, hpH);

    // ── Beat bar (bottom) ───────────────────────────
    const bp = this.beatManager.getBeatProgress(transportMs);
    const barW = GAME_WIDTH - 32;
    const barY = GAME_HEIGHT - 20;
    this.beatGfx.fillStyle(0x222233, 0.8);
    this.beatGfx.fillRect(16, barY, barW, 8);

    const ix = 16 + bp * barW;
    this.beatGfx.fillStyle(C.beat, 0.9);
    this.beatGfx.fillCircle(ix, barY + 4, 7);

    // Flash on beat
    if (bp < 0.06 || bp > 0.94) {
      this.beatGfx.fillStyle(C.beat, 0.12);
      this.beatGfx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    // ── HUD text ────────────────────────────────────
    this.timerText.setText(this.gameTimer.getFormattedTime());
    const rank = this.styleMeter.getRank();
    this.styleText.setText(rank).setColor(RANK_COLORS[rank] ?? '#ffffff');
  }

  /* ── animation creation ────────────────────────────── */

  private createAnimations(): void {
    // Skip if animations already exist (scene restart)
    if (this.anims.exists('samurai-idle')) return;
    this.anims.create({
      key: 'samurai-idle',
      frames: this.anims.generateFrameNumbers('samurai-idle', { start: 0, end: 9 }),
      frameRate: 10,
      repeat: -1,
    });
    this.anims.create({
      key: 'samurai-run',
      frames: this.anims.generateFrameNumbers('samurai-run', { start: 0, end: 15 }),
      frameRate: 20,
      repeat: -1,
    });
    this.anims.create({
      key: 'samurai-attack',
      frames: this.anims.generateFrameNumbers('samurai-attack', { start: 0, end: 6 }),
      frameRate: 18,
      repeat: 0,
    });
    this.anims.create({
      key: 'samurai-hurt',
      frames: this.anims.generateFrameNumbers('samurai-hurt', { start: 0, end: 3 }),
      frameRate: 10,
      repeat: 0,
    });

    // Bringer-of-Death enemy animations (individual frames)
    const makeFrames = (name: string, count: number) =>
      Array.from({ length: count }, (_, i) => ({ key: `enemy-${name}-${i + 1}` }));

    this.anims.create({
      key: 'enemy-idle',
      frames: makeFrames('idle', 8),
      frameRate: 8,
      repeat: -1,
    });
    this.anims.create({
      key: 'enemy-walk',
      frames: makeFrames('walk', 8),
      frameRate: 10,
      repeat: -1,
    });
    this.anims.create({
      key: 'enemy-attack',
      frames: makeFrames('attack', 10),
      frameRate: 13,
      repeat: 0,
    });
    this.anims.create({
      key: 'enemy-cast',
      frames: makeFrames('cast', 9),
      frameRate: 10,
      repeat: 0,
    });
    this.anims.create({
      key: 'enemy-hurt',
      frames: makeFrames('hurt', 3),
      frameRate: 10,
      repeat: 0,
    });
    this.anims.create({
      key: 'enemy-death',
      frames: makeFrames('death', 10),
      frameRate: 8,
      repeat: 0,
    });
    this.anims.create({
      key: 'enemy-spell',
      frames: makeFrames('spell', 16),
      frameRate: 12,
      repeat: 0,
    });
  }

  /* ── end-game ──────────────────────────────────────── */

  private endGame(won: boolean): void {
    this.gameOver = true;
    this.gameTimer.stop();
    this.musicManager.stop();

    const rank = this.styleMeter.getRank();
    const time = this.gameTimer.getFormattedTime();
    const label = won ? 'VICTORY!' : 'DEFEATED';
    const col = won ? '#00ffff' : '#ff3333';

    this.gameOverText
      .setText(`${label}\n\nTime: ${time}\nFinal Rank: ${rank}\n\n[ Click to Restart ]`)
      .setColor(col)
      .setVisible(true);
  }

  private handleGameOverInput(): void {
    if (this.input.activePointer.isDown) {
      // Clean up enemy sprites before restart
      for (const [, sprite] of this.enemySpriteMap) sprite.destroy();
      this.enemySpriteMap.clear();
      this.enemyAnimStates.clear();
      this.bossProjectiles = [];
      this.bossProjectileCooldowns.clear();
      this.scene.restart();
    }
  }
}
