import Phaser from 'phaser';
import { bossPhaseFromHp } from '../combat';
import { Enemy, type EnemyConfig } from './Enemy';

export type BossMove = 'sweep' | 'quake' | 'charge' | 'melee';

export class Boss extends Enemy {
  private phase = 1;
  private nextMoveAt = 0;
  private moveCooldown = 1100;
  private chargingUntil = 0;
  private chargeDir = 1;
  private rng: () => number = Math.random;

  constructor(scene: Phaser.Scene, x: number, y: number, cfg: EnemyConfig, rng?: () => number) {
    super(scene, x, y, cfg);
    if (rng) this.rng = rng;
    this.setDepth(12);
  }

  get currentPhase(): number {
    return this.phase;
  }

  get lastMove(): BossMove | null {
    return this.getData('lastMove') as BossMove | null;
  }

  takeHit(damage: number, fromX: number): void {
    super.takeHit(damage, fromX);
    if (this.isDead) return;
    const nextPhase = bossPhaseFromHp(this.hp, this.cfg.hp);
    if (nextPhase !== this.phase) {
      this.phase = nextPhase;
      this.moveCooldown = nextPhase === 3 ? 700 : nextPhase === 2 ? 900 : 1100;
      this.setTint(0xffaa66);
      this.scene.time.delayedCall(200, () => {
        if (!this.isDead) this.clearTint();
      });
    }
  }

  /** Returns special attack info on cast frames; 0 while idle or mid-charge sustain. */
  updateBossAI(playerX: number, playerY: number, time: number): { damage: number; move: BossMove; radius: number } | 0 {
    if (this.isDead || !this.active) return 0;

    if (time < this.chargingUntil) {
      this.setVelocityX(this.chargeDir * this.cfg.speed * 3.2);
      this.setFlipX(this.chargeDir < 0);
      // sustain phase: no re-cast signal (avoids VFX spam); damage applied by scene on contact
      return 0;
    }

    const dx = playerX - this.x;
    const dy = playerY - this.y;
    const dist = Math.abs(dx);
    if (Math.abs(dy) > 70) {
      this.setVelocityY(dy > 0 ? this.cfg.speed * 0.4 : -this.cfg.speed * 0.4);
    } else {
      this.setVelocityY(0);
    }

    if (time < this.nextMoveAt) {
      if (dist > 90) {
        this.setVelocityX(Math.sign(dx) * this.cfg.speed);
        this.setFlipX(dx < 0);
      } else {
        this.setVelocityX(0);
      }
      return 0;
    }

    const move = this.rollMove(dist);
    this.setData('lastMove', move);
    this.nextMoveAt = time + this.moveCooldown;

    if (move === 'charge') {
      this.chargeDir = dx >= 0 ? 1 : -1;
      this.chargingUntil = time + 420;
      this.setVelocityX(this.chargeDir * this.cfg.speed * 3.2);
      return { damage: this.cfg.atk, move, radius: 42 };
    }
    if (move === 'quake') {
      this.setVelocityX(0);
      this.setVelocityY(-180);
      return { damage: Math.round(this.cfg.atk * 1.1), move, radius: 110 };
    }
    if (move === 'sweep') {
      this.setVelocityX(0);
      this.setFlipX(dx < 0);
      return { damage: Math.round(this.cfg.atk * 0.9), move, radius: 85 };
    }

    // melee fallback
    if (dist > 48) {
      this.setVelocityX(Math.sign(dx) * this.cfg.speed);
      this.setFlipX(dx < 0);
      return 0;
    }
    this.setVelocityX(0);
    return { damage: this.cfg.atk, move: 'melee', radius: 48 };
  }

  private rollMove(dist: number): BossMove {
    const roll = this.rng();
    if (this.phase >= 2 && dist > 140 && roll < 0.45) return 'charge';
    if (this.phase >= 2 && roll < 0.7) return roll < 0.4 ? 'quake' : 'sweep';
    if (dist > 160) return this.phase >= 2 ? 'charge' : 'melee';
    if (dist > 70) return roll < 0.5 ? 'sweep' : 'quake';
    return roll < 0.35 ? 'quake' : roll < 0.7 ? 'sweep' : 'melee';
  }
}
