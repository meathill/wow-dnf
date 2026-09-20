import Phaser from 'phaser';

export type EnemyKind = 'wolf' | 'snake' | 'monk' | 'boss';

export interface EnemyConfig {
  kind: EnemyKind;
  hp: number;
  atk: number;
  speed: number;
  exp: number;
  coin: number;
}

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  readonly kind: EnemyKind;
  readonly cfg: EnemyConfig;
  hp: number;
  isDead = false;
  private nextAttackAt = 0;
  private aggro = false;

  constructor(scene: Phaser.Scene, x: number, y: number, cfg: EnemyConfig) {
    super(scene, x, y, cfg.kind);
    this.kind = cfg.kind;
    this.cfg = cfg;
    this.hp = cfg.hp;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setDepth(8);
    this.setCollideWorldBounds(true);
    const body = this.body as Phaser.Physics.Arcade.Body;
    const isBoss = cfg.kind === 'boss';
    body.setSize(isBoss ? 48 : 28, isBoss ? 60 : 28);
    body.setOffset(isBoss ? 12 : 6, isBoss ? 14 : 4);
    if (isBoss) this.setScale(1);
  }

  activate(): void {
    this.aggro = true;
  }

  takeHit(damage: number, fromX: number): void {
    if (this.isDead) return;
    this.hp = Math.max(0, this.hp - damage);
    this.setTint(0xffcccc);
    this.scene.time.delayedCall(80, () => {
      if (!this.isDead) this.clearTint();
    });
    const dir = this.x >= fromX ? 1 : -1;
    this.setVelocityX(dir * 140);
    if (this.hp <= 0) {
      this.isDead = true;
      this.disableBody(true, true);
    }
  }

  updateAI(playerX: number, playerY: number, time: number): number {
    if (this.isDead || !this.aggro) {
      this.setVelocityX(0);
      return 0;
    }
    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.abs(dx);
    const laneTolerance = this.kind === 'boss' ? 80 : 36;
    if (Math.abs(dy) > laneTolerance) {
      this.setVelocityY(dy > 0 ? this.cfg.speed * 0.45 : -this.cfg.speed * 0.45);
    } else {
      this.setVelocityY(0);
    }

    if (dist > 42) {
      this.setVelocityX(Math.sign(dx) * this.cfg.speed);
      this.setFlipX(dx < 0);
      return 0;
    }

    this.setVelocityX(0);
    if (time >= this.nextAttackAt) {
      this.nextAttackAt = time + (this.kind === 'boss' ? 900 : 1100);
      return this.cfg.atk;
    }
    return 0;
  }
}
