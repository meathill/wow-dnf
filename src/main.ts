import Phaser from 'phaser';
import './style.css';
import { BootScene, TitleScene } from './game/scenes/common';
import { Level1Scene } from './game/scenes/Level1Scene';
import { UIScene } from './game/scenes/UIScene';

const parent = document.querySelector<HTMLDivElement>('#app');
if (!parent) {
  throw new Error('#app not found');
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent,
  backgroundColor: '#0b0f14',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 960,
    height: 540,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 900 },
      debug: false,
    },
  },
  scene: [BootScene, TitleScene, Level1Scene, UIScene],
});
