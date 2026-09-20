import Phaser from 'phaser';
import { ensureTextures } from '../textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload(): void {
    // CC0 Kenney / OGA stand-ins; missing files fall back to procedural textures.
    this.load.on('loaderror', () => {
      /* keep placeholders */
    });
    this.load.image('env-preview', 'assets/environment/preview-platformer.png');
    this.load.image('env-ground', 'assets/environment/tile_0001.png');
    this.load.image('char-sheet', 'assets/characters/roguelikeChar_transparent.png');
    this.load.image('oga-chars', 'assets/characters/oga_standard_sprites.png');
    this.load.image('ui-sample', 'assets/ui/tile_0008.png');
  }

  create(): void {
    ensureTextures(this);
    this.applyExternalTints();
    this.scene.start('level1');
  }

  private applyExternalTints(): void {
    // Keep gameplay readable with procedural body textures; external packs are
    // available under public/assets for later animation slicing.
  }
}

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('title');
  }

  create(): void {
    ensureTextures(this);
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x0b0f14).setOrigin(0);
    this.add
      .text(width / 2, height / 2 - 48, '妖途 · 黑风隘', {
        fontFamily: 'PingFang SC, sans-serif',
        fontSize: '42px',
        color: '#e8d5a3',
      })
      .setOrigin(0.5);
    this.add
      .text(
        width / 2,
        height / 2 + 8,
        '横版清版垂直切片\nA/D 移动 · J 普攻 · K 跳 · Space 冲刺 · E 抓投 · R 重开',
        {
          fontFamily: 'PingFang SC, sans-serif',
          fontSize: '16px',
          color: '#9fb0c3',
          align: 'center',
        },
      )
      .setOrigin(0.5);
    this.add
      .text(width / 2, height / 2 + 80, '按任意键进入', {
        fontFamily: 'PingFang SC, sans-serif',
        fontSize: '18px',
        color: '#c9a227',
      })
      .setOrigin(0.5);
    this.input.keyboard?.once('keydown', () => this.scene.start('level1'));
  }
}
