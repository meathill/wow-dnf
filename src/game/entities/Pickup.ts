import Phaser from 'phaser';
import type { LootDrop } from '../types';

export class Pickup extends Phaser.Physics.Arcade.Sprite {
  readonly loot: LootDrop;

  constructor(scene: Phaser.Scene, x: number, y: number, loot: LootDrop) {
    const key =
      loot.kind === 'heal'
        ? 'pickup-heal'
        : loot.kind === 'coin'
          ? 'pickup-coin'
          : loot.kind === 'weapon'
            ? 'pickup-weapon'
            : 'pickup-equip';
    super(scene, x, y, key);
    this.loot = loot;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(6);
    this.setBounce(0.4);
    this.setVelocityY(-160);
    scene.tweens.add({
      targets: this,
      y: y - 6,
      duration: 500,
      yoyo: true,
      repeat: -1,
      ease: 'sine.inOut',
    });
  }
}
