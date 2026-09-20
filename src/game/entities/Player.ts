import Phaser from 'phaser';
import { PLAYER_BASE } from '../balance';
import type { Equipment, PlayerStats } from '../types';
import type { SceneWeapon } from '../runState';

export type PlayerAnimState = 'idle' | 'run' | 'attack' | 'jump' | 'hurt' | 'throw' | 'dead';

export class Player extends Phaser.Physics.Arcade.Sprite {
  stats: PlayerStats;
  equipment: Equipment[] = [];
  sceneWeapon: SceneWeapon | null = null;
  guardLevel = 0;
  furyLevel = 0;
  comboIndex = 0;
  comboTimer = 0;
  invulnUntil = 0;
  attackCooldownUntil = 0;
  isDead = false;
  grabTarget: Phaser.Physics.Arcade.Sprite | null = null;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<'A' | 'D' | 'W' | 'S' | 'J' | 'K' | 'SPACE' | 'E', Phaser.Input.Keyboard.Key>;

  constructor(scene: Phaser.Scene, x: number, y: number, stats: PlayerStats = { ...PLAYER_BASE }) {
    super(scene, x, y, 'hero');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.stats = { ...stats };
    this.setCollideWorldBounds(true);
    this.setDepth(10);
    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setSize(24, 40);
    body.setOffset(6, 10);

    const kb = scene.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.keys = kb.addKeys('A,D,W,S,J,K,SPACE,E') as Player['keys'];
    }
  }

  setStats(stats: PlayerStats): void {
    const ratio = stats.maxHp > 0 ? this.stats.hp / this.stats.maxHp : 1;
    this.stats = { ...stats };
    this.stats.hp = Math.min(stats.maxHp, Math.round(stats.maxHp * ratio));
  }

  heal(amount: number): void {
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + amount);
  }

  takeHit(raw: number, fromX: number): boolean {
    if (this.isDead) return false;
    const now = this.scene.time.now;
    if (now < this.invulnUntil) return false;
    const dmg = Math.max(1, Math.round(raw * (1 - Math.min(0.45, this.guardLevel * 0.08))));
    this.stats.hp = Math.max(0, this.stats.hp - dmg);
    this.invulnUntil = now + 800;
    this.setTint(0xff6666);
    this.scene.time.delayedCall(180, () => this.clearTint());
    const dir = this.x >= fromX ? 1 : -1;
    this.setVelocityX(dir * 160);
    if (this.stats.hp <= 0) {
      this.isDead = true;
      this.setTint(0x888888);
      this.setVelocity(0, 0);
    }
    return true;
  }

  tryAttack(): 'none' | 'hit' | 'jump' | 'throw' {
    if (this.isDead) return 'none';
    const now = this.scene.time.now;
    if (now < this.attackCooldownUntil) return 'none';

    if (this.grabTarget) {
      this.attackCooldownUntil = now + 450;
      this.performThrow();
      return 'throw';
    }

    const body = this.body as Phaser.Physics.Arcade.Body;
    const airborne = !body.blocked.down && !body.touching.down;
    if (airborne) {
      this.attackCooldownUntil = now + 280;
      this.comboIndex = 0;
      this.playSlash();
      return 'jump';
    }

    if (now - this.comboTimer > 420 - this.furyLevel * 40) {
      this.comboIndex = 0;
    }
    this.comboIndex = (this.comboIndex + 1) % 3;
    this.comboTimer = now;
    this.attackCooldownUntil = now + (220 - this.furyLevel * 18);
    this.playSlash();
    return 'hit';
  }

  private playSlash(): void {
    const facing = this.flipX ? -1 : 1;
    const slash = this.scene.add.image(this.x + facing * 28, this.y - 8, 'slash');
    slash.setDepth(20);
    slash.setFlipX(facing < 0);
    slash.setAlpha(0.85);
    this.scene.tweens.add({
      targets: slash,
      alpha: 0,
      scaleX: 1.4,
      duration: 120,
      onComplete: () => slash.destroy(),
    });
  }

  private performThrow(): void {
    const target = this.grabTarget;
    this.grabTarget = null;
    if (!target || !target.active) return;
    const facing = this.flipX ? -1 : 1;
    const body = target.body as Phaser.Physics.Arcade.Body | null;
    if (body) {
      target.setVelocity(facing * 320, -220);
    }
    target.setData('hurtUntil', this.scene.time.now + 400);
  }

  consumeSceneWeapon(): number {
    if (!this.sceneWeapon) return 0;
    const bonus = this.sceneWeapon.atk;
    this.sceneWeapon.uses -= 1;
    if (this.sceneWeapon.uses <= 0) this.sceneWeapon = null;
    return bonus;
  }

  updateMovement(): void {
    if (this.isDead || !this.keys) {
      this.setVelocityX(0);
      return;
    }
    const left = this.cursors.left.isDown || this.keys.A.isDown;
    const right = this.cursors.right.isDown || this.keys.D.isDown;
    const jump = this.cursors.up.isDown || this.keys.K.isDown || this.keys.W.isDown;
    const dash = this.keys.SPACE.isDown;
    const body = this.body as Phaser.Physics.Arcade.Body;
    const speed = this.stats.moveSpeed * (dash ? 1.45 : 1);

    if (left && !right) {
      this.setVelocityX(-speed);
      this.setFlipX(true);
    } else if (right && !left) {
      this.setVelocityX(speed);
      this.setFlipX(false);
    } else {
      this.setVelocityX(0);
    }

    if (jump && body.blocked.down) {
      this.setVelocityY(-420);
    }
  }
}
