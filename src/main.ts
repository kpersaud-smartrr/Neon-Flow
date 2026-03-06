import Phaser from 'phaser';
import { StartScene } from './scenes/StartScene';
import { GameScene } from './scenes/GameScene';
import { GAME_WIDTH, GAME_HEIGHT } from './types';

new Phaser.Game({
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#0a0a0f',
  parent: document.body,
  scene: [StartScene, GameScene],
  physics: { default: 'arcade' },
  pixelArt: true,
  input: {
    keyboard: true,
    mouse: true,
  },
  disableContextMenu: true,
});
