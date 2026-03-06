import Phaser from 'phaser';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: number;
  alpha: number;
}

/**
 * Neon-glow start screen.
 * Click starts the game (and satisfies AudioContext user-gesture requirement).
 */
export class StartScene extends Phaser.Scene {
  private particles: Particle[] = [];
  private gfx!: Phaser.GameObjects.Graphics;
  private beatPhase = 0;

  constructor() {
    super({ key: 'StartScene' });
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#0a0a0f');

    // Background particle field
    this.gfx = this.add.graphics();
    for (let i = 0; i < 60; i++) {
      this.particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 30,
        vy: (Math.random() - 0.5) * 30,
        size: Math.random() * 3 + 1,
        color: Phaser.Math.RND.pick([0x00ffff, 0xff00ff, 0xffff00, 0x00ff88]),
        alpha: Math.random() * 0.6 + 0.2,
      });
    }

    // Title
    this.add
      .text(width / 2, height * 0.3, 'NEON FLOW', {
        fontSize: '72px',
        fontFamily: 'Arial Black, Impact, sans-serif',
        color: '#00ffff',
        stroke: '#ff00ff',
        strokeThickness: 3,
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color: '#00ffff',
          blur: 20,
          fill: true,
          stroke: true,
        },
      })
      .setOrigin(0.5);

    // Subtitle
    this.add
      .text(width / 2, height * 0.43, 'RHYTHM BRAWLER', {
        fontSize: '28px',
        fontFamily: 'Arial, sans-serif',
        color: '#ff00ff',
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color: '#ff00ff',
          blur: 10,
          fill: true,
          stroke: false,
        },
      })
      .setOrigin(0.5);

    // Controls
    this.add
      .text(
        width / 2,
        height * 0.58,
        [
          'A / D  or  ← / →   — Move',
          'J  or  Left Click   — Light Attack',
          'K  or  Right Click  — Heavy Attack',
          'Space  or  Shift    — Dodge',
        ].join('\n'),
        {
          fontSize: '15px',
          fontFamily: 'monospace',
          color: '#666688',
          align: 'center',
          lineSpacing: 8,
        },
      )
      .setOrigin(0.5);

    // Start prompt (pulsing)
    const startText = this.add
      .text(width / 2, height * 0.82, '[ CLICK TO START ]', {
        fontSize: '24px',
        fontFamily: 'Arial, sans-serif',
        color: '#ffff00',
        shadow: {
          offsetX: 0,
          offsetY: 0,
          color: '#ffff00',
          blur: 8,
          fill: true,
          stroke: false,
        },
      })
      .setOrigin(0.5);

    this.tweens.add({
      targets: startText,
      alpha: { from: 1, to: 0.3 },
      duration: 800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Click → fade → GameScene
    this.input.once('pointerdown', () => {
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.time.delayedCall(400, () => this.scene.start('GameScene'));
    });
  }

  update(_time: number, delta: number): void {
    const { width, height } = this.scale;
    this.beatPhase += delta * 0.003;

    this.gfx.clear();
    for (const p of this.particles) {
      p.x += p.vx * (delta / 1000);
      p.y += p.vy * (delta / 1000);
      if (p.x < 0) p.x += width;
      if (p.x > width) p.x -= width;
      if (p.y < 0) p.y += height;
      if (p.y > height) p.y -= height;

      this.gfx.fillStyle(
        p.color,
        p.alpha * (0.5 + 0.5 * Math.sin(this.beatPhase + p.x * 0.01)),
      );
      this.gfx.fillCircle(p.x, p.y, p.size);
    }
  }
}
