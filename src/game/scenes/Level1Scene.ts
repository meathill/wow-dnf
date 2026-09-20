import Phaser from 'phaser';
import {
  ENEMIES,
  EQUIP_BASES,
  LEVEL1,
  META,
  PLAYER_BASE,
  SCENE_WEAPONS,
  UPGRADES,
} from '../balance';
import {
  applyEquipment,
  applyMeta,
  applyUpgrade,
  expToNext,
  rollLoot,
  rollUpgradeChoices,
} from '../progression';
import { rollDamage } from '../combat';
import { addCoins, buyUnlock, loadMeta, type MetaSave } from '../meta';
import { createRng } from '../rng';
import { createRunProgress } from '../runState';
import { ensureTextures, pickTexture } from '../textures';
import { Player } from '../entities/Player';
import { Enemy, type EnemyConfig, type EnemyKind } from '../entities/Enemy';
import { Boss } from '../entities/Boss';
import { Pickup } from '../entities/Pickup';
import type { UIScene } from './UIScene';
import type { Equipment, PlayerStats } from '../types';

interface WaveState {
  x: number;
  enemies: EnemyKind[];
  spawned: boolean;
}

export class Level1Scene extends Phaser.Scene {
  private player!: Player;
  private enemies!: Phaser.Physics.Arcade.Group;
  private pickups!: Phaser.Physics.Arcade.Group;
  private ground!: Phaser.Physics.Arcade.StaticGroup;
  private waves: WaveState[] = [];
  private run = createRunProgress();
  private meta: MetaSave = { coins: 0, owned: [] };
  private rng = createRng(Date.now() % 2147483647);
  private baseStats: PlayerStats = { ...PLAYER_BASE };
  private bossSpawned = false;
  private boss: Boss | null = null;
  private finished = false;
  private gateX = LEVEL1.bossGateX;
  private arenaRight = LEVEL1.width - 40;
  private attackHeld = false;
  private pickupLabels: Phaser.GameObjects.Text[] = [];
  private pendingUpgrades = 0;
  private upgradeQueueOpen = false;
  private message = '';
  private bossMoveFlash?: Phaser.GameObjects.Arc;

  constructor() {
    super('level1');
  }

  init(): void {
    this.run = createRunProgress();
    this.meta = loadMeta();
    this.rng = createRng((Date.now() ^ 0x9e3779b9) >>> 0);
    this.waves = LEVEL1.waves.map((w) => ({
      x: w.x,
      enemies: [...w.enemies] as EnemyKind[],
      spawned: false,
    }));
    this.bossSpawned = false;
    this.boss = null;
    this.finished = false;
    this.attackHeld = false;
    this.pendingUpgrades = 0;
    this.upgradeQueueOpen = false;
    this.message = '';
  }

  create(): void {
    ensureTextures(this);
    this.physics.world.setBounds(0, 0, LEVEL1.width, 620);
    this.cameras.main.setBounds(0, 0, LEVEL1.width, 540);
    this.cameras.main.setBackgroundColor('#152018');

    this.buildBackground();
    this.ground = this.physics.add.staticGroup();
    const groundKey = pickTexture(this, 'ground-tile', 'ground');
    for (let x = 0; x < LEVEL1.width; x += 64) {
      const tile = this.ground.create(x + 32, LEVEL1.groundY + 12, groundKey);
      tile.setDisplaySize(64, groundKey === 'ground' ? 24 : 24);
      tile.refreshBody();
    }

    this.enemies = this.physics.add.group({ runChildUpdate: false });
    this.pickups = this.physics.add.group();

    this.baseStats = applyMeta({ ...PLAYER_BASE }, this.meta.owned);
    this.player = new Player(this, 120, LEVEL1.groundY - 40, this.baseStats);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    this.physics.add.collider(this.player, this.ground);
    this.physics.add.collider(this.enemies, this.ground);
    this.physics.add.collider(this.pickups, this.ground);

    this.physics.add.overlap(
      this.player,
      this.enemies,
      (_obj1, obj2) => this.onPlayerTouchEnemy(obj2 as Enemy),
      undefined,
      this,
    );
    this.physics.add.overlap(
      this.player,
      this.pickups,
      (_obj1, obj2) => this.onPlayerPickup(obj2 as Pickup),
      undefined,
      this,
    );

    this.scene.launch('ui');
    const ui = this.scene.get('ui') as UIScene;
    ui.bindUpgradePick((id) => this.applyUpgradeChoice(id));

    this.input.keyboard?.on('keydown-ESC', () => {
      if (!this.finished) this.finish('lose');
    });

    this.showMessage('黑风隘 · 清剿妖群后攻入 Boss 场');
    this.refreshHud();
  }

  private buildBackground(): void {
    const w = LEVEL1.width;
    if (this.textures.exists('env-preview')) {
      this.add
        .tileSprite(0, 0, w, 540, 'env-preview')
        .setOrigin(0)
        .setDepth(0)
        .setAlpha(0.28)
        .setTileScale(2.4, 2.4);
    } else {
      this.add.rectangle(0, 0, w, 540, 0x0f1a14).setOrigin(0).setDepth(0).setAlpha(0.2);
    }
    for (let x = 0; x < w; x += 280) {
      this.add.image(x + 40, LEVEL1.groundY - 90, 'tree').setAlpha(0.35).setDepth(1);
    }
    for (let x = 400; x < w; x += 900) {
      this.add.image(x, LEVEL1.groundY - 40, 'temple').setAlpha(0.5).setDepth(2);
    }
  }

  private makeEnemyConfig(kind: EnemyKind): EnemyConfig {
    const src = ENEMIES[kind];
    return {
      kind,
      hp: src.hp,
      atk: src.atk,
      speed: src.speed,
      exp: src.exp,
      coin: src.coin,
    };
  }

  private spawnWave(wave: WaveState): void {
    wave.spawned = true;
    wave.enemies.forEach((kind, i) => {
      const x = wave.x + i * 46;
      const enemy = new Enemy(this, x, LEVEL1.groundY - 30, this.makeEnemyConfig(kind));
      this.enemies.add(enemy);
      enemy.activate();
    });
    this.showMessage(`敌群出现！(${wave.enemies.length})`);
  }

  private spawnBoss(): void {
    this.bossSpawned = true;
    const cfg = this.makeEnemyConfig('boss');
    this.boss = new Boss(this, LEVEL1.bossX, LEVEL1.groundY - 50, cfg, this.rng);
    this.enemies.add(this.boss);
    this.boss.activate();
    this.showMessage('黑风熊将现身！门闸已闭');
    this.physics.world.setBounds(this.gateX, 0, this.arenaRight - this.gateX, 620);
  }

  update(time: number): void {
    if (this.finished) return;
    this.player.updateMovement();
    this.applyMovementGates();
    this.updateAttackInput();
    this.updateEnemies(time);
    this.updateWavesAndBoss(time);
    this.refreshHud();
    this.tickPickupLabels();
  }

  private applyMovementGates(): void {
    if (this.bossSpawned) {
      // Lock player INSIDE the boss arena (cannot flee left).
      if (this.player.x < this.gateX + 24) {
        this.player.x = this.gateX + 24;
      }
      return;
    }

    // Hard-gate: alive enemies block advancing past current theater.
    if (this.aliveEnemyCount() > 0) {
      const spawned = this.waves.filter((w) => w.spawned);
      if (spawned.length > 0) {
        const frontier = Math.max(...spawned.map((w) => w.x)) + 200;
        if (this.player.x > frontier) this.player.x = frontier;
      }
    } else if (this.player.x > this.gateX - 8) {
      // At gate waiting for boss trigger — soft hold before arena opens.
      if (!this.waves.every((w) => w.spawned)) {
        this.player.x = Math.min(this.player.x, this.gateX - 8);
      }
    }
  }

  private tickPickupLabels(): void {
    this.pickupLabels = this.pickupLabels.filter((t) => {
      const owner = t.getData('owner') as Phaser.GameObjects.Sprite | undefined;
      if (!owner || !owner.active) {
        t.destroy();
        return false;
      }
      t.setPosition(owner.x, owner.y - 28);
      return true;
    });
  }

  private updateAttackInput(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    const pressed = kb.addKey('J').isDown || kb.addKey('E').isDown;
    if (pressed && !this.attackHeld) {
      this.attackHeld = true;
      this.performPlayerAttack();
    }
    if (!pressed) this.attackHeld = false;
  }

  private performPlayerAttack(): void {
    const kind = this.player.tryAttack();
    if (kind === 'none') return;

    const facing = this.player.flipX ? -1 : 1;
    const originX = this.player.x;
    const originY = this.player.y;
    let weaponBonus = 0;
    if (kind !== 'throw') {
      weaponBonus = this.player.consumeSceneWeapon();
    }

    if (kind === 'throw' && this.player.grabTarget) {
      const target = this.player.grabTarget;
      const result = rollDamage({
        atk: this.player.stats.atk,
        comboIndex: 0,
        throwAttack: true,
        sceneWeaponBonus: weaponBonus,
        fireBonus: this.player.stats.fireBonus,
        critChance: this.player.stats.critChance,
        rng: this.rng,
      });
      this.player.performThrow();
      target.takeHit(result.damage, this.player.x);
      if (target.isDead) this.onEnemyDefeated(target);
      return;
    }

    const children = this.enemies.getChildren() as Enemy[];
    for (const enemy of children) {
      if (!enemy.active || enemy.isDead) continue;
      const dx = enemy.x - originX;
      const dy = enemy.y - originY;
      const inFront =
        kind === 'jump' ? Math.abs(dx) < 56 : dx * facing > -8 && dx * facing < 64;
      const inLane = Math.abs(dy) < (enemy.kind === 'boss' ? 70 : 40);
      if (!inFront || !inLane) continue;

      const result = rollDamage({
        atk: this.player.stats.atk,
        comboIndex: Math.max(0, this.player.comboIndex - 1),
        jumpAttack: kind === 'jump',
        sceneWeaponBonus: weaponBonus,
        fireBonus: this.player.stats.fireBonus,
        critChance: this.player.stats.critChance,
        rng: this.rng,
      });
      enemy.takeHit(result.damage, this.player.x);
      const heal = Math.floor(result.damage * this.player.stats.lifesteal);
      if (heal > 0) this.player.heal(heal);
      if (enemy.isDead) this.onEnemyDefeated(enemy);
    }
  }

  private updateEnemies(time: number): void {
    const children = this.enemies.getChildren() as Enemy[];
    for (const enemy of children) {
      if (!enemy.active || enemy.isDead) continue;

      if (enemy instanceof Boss) {
        const action = enemy.updateBossAI(this.player.x, this.player.y, time);
        // Charge sustain still deals contact damage even without a cast-frame signal.
        const lastMove = enemy.lastMove;
        const body = enemy.body as Phaser.Physics.Arcade.Body | null;
        const charging = lastMove === 'charge' && !!body && body.velocity.x !== 0;
        if (action !== 0) {
          this.flashBossMove(enemy, action.move);
        }
        const dist = Math.abs(enemy.x - this.player.x);
        const lane = Math.abs(enemy.y - this.player.y) < 90;
        const move = action !== 0 ? action.move : charging ? 'charge' : null;
        if (move) {
          const radius = action !== 0 ? action.radius : move === 'charge' ? 42 : 48;
          const damage = action !== 0 ? action.damage : enemy.cfg.atk;
          const inRange =
            move === 'quake'
              ? dist < radius
              : move === 'sweep'
                ? dist < radius && lane
                : dist < radius && lane;
          if (inRange) {
            this.player.takeHit(damage, enemy.x);
            if (this.player.isDead) this.finish('lose');
          }
        }
        continue;
      }

      const atk = enemy.updateAI(this.player.x, this.player.y, time);
      if (atk > 0) {
        const dist = Math.abs(enemy.x - this.player.x);
        const lane = Math.abs(enemy.y - this.player.y) < 40;
        if (dist < 48 && lane) {
          this.player.takeHit(atk, enemy.x);
          if (this.player.isDead) this.finish('lose');
        }
      }
    }
  }

  private flashBossMove(boss: Boss, move: string): void {
    this.bossMoveFlash?.destroy();
    const color =
      move === 'quake' ? 0xff8844 : move === 'charge' ? 0xffcc44 : 0xff6666;
    const radius = move === 'quake' ? 110 : move === 'sweep' ? 85 : 48;
    this.bossMoveFlash = this.add
      .circle(boss.x, boss.y, radius, color, 0.22)
      .setDepth(15);
    this.tweens.add({
      targets: this.bossMoveFlash,
      alpha: 0,
      duration: 280,
      onComplete: () => {
        this.bossMoveFlash?.destroy();
        this.bossMoveFlash = undefined;
      },
    });
  }

  private updateWavesAndBoss(time: number): void {
    if (this.bossSpawned) {
      if (this.player.x > this.arenaRight) this.player.x = this.arenaRight;
      return;
    }

    for (const wave of this.waves) {
      if (!wave.spawned && this.player.x >= wave.x - 80) {
        this.spawnWave(wave);
      }
    }

    const allSpawned = this.waves.every((w) => w.spawned);
    const cleared = this.aliveEnemyCount() === 0;
    if (allSpawned && cleared && this.player.x >= this.gateX - 40) {
      this.spawnBoss();
      void time;
    }
  }

  private aliveEnemyCount(): number {
    return (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && !e.isDead).length;
  }

  private onPlayerTouchEnemy(enemy: Enemy): void {
    if (this.finished || enemy.isDead || enemy.kind === 'boss') return;
    const kb = this.input.keyboard;
    if (
      kb &&
      kb.addKey('E').isDown &&
      enemy.hp <= enemy.cfg.hp * 0.45 &&
      !this.player.grabTarget
    ) {
      this.player.grabTarget = enemy;
      this.showMessage('抓取成功！再按 J/E 投出');
    }
  }

  private onPlayerPickup(pickup: Pickup): void {
    const loot = pickup.loot;
    const labelOwner = this.pickupLabels.find((t) => t.getData('owner') === pickup);
    labelOwner?.destroy();
    pickup.destroy();

    if (loot.kind === 'heal') {
      this.player.heal(loot.value);
      this.showMessage(`恢复 ${loot.value} HP`);
      return;
    }
    if (loot.kind === 'coin') {
      this.run.coinsCollected += loot.value;
      this.showMessage(`金币 +${loot.value}`);
      return;
    }
    if (loot.kind === 'weapon') {
      const base =
        Object.values(SCENE_WEAPONS).find((w) => w.name === loot.name) ?? SCENE_WEAPONS.board;
      this.player.sceneWeapon = {
        id: base.id,
        name: base.name,
        atk: base.atk,
        uses: loot.value || base.uses,
      };
      this.showMessage(`拾取场景武器 ${base.name}`);
      return;
    }

    const baseId = loot.baseId ?? 'staff';
    const eq: Equipment = {
      id: `drop-${Date.now()}`,
      slot: loot.slot ?? EQUIP_BASES[baseId].slot,
      baseId,
      name: loot.name ?? '未知道具',
      affixes: loot.affixes ?? [],
    };
    const existingIndex = this.player.equipment.findIndex((e) => e.slot === eq.slot);
    if (existingIndex >= 0) {
      this.player.equipment[existingIndex] = eq;
      this.showMessage(`替换装备：${eq.name}`);
    } else {
      this.player.equipment.push(eq);
      this.showMessage(`获得装备：${eq.name}`);
    }
    this.recomputeStats();
  }

  private onEnemyDefeated(enemy: Enemy): void {
    if (enemy.kind !== 'boss') {
      this.run.coinsCollected += enemy.cfg.coin;
    }
    const loot = rollLoot(this.rng, {
      isBoss: enemy.kind === 'boss',
      dropLevel: this.run.level,
    });
    const drop = new Pickup(this, enemy.x, enemy.y - 10, loot);
    this.pickups.add(drop);
    if (loot.kind === 'equipment' && loot.name) {
      const label = this.add
        .text(enemy.x, enemy.y - 40, loot.name, {
          fontFamily: 'PingFang SC, sans-serif',
          fontSize: '12px',
          color: '#d7c6ff',
        })
        .setOrigin(0.5);
      label.setData('owner', drop);
      this.pickupLabels.push(label);
    }

    const prevLevel = this.run.level;
    const levelState = this.expToLevelState(enemy.cfg.exp);
    this.run.exp = levelState.exp;
    this.run.level = levelState.level;

    if (enemy.kind === 'boss') {
      this.pendingUpgrades = 0;
      this.upgradeQueueOpen = false;
      this.scene.get('ui') && (this.scene.get('ui') as UIScene).closeUpgrades();
      this.showMessage('熊将已诛！');
      this.finish('win');
      return;
    }

    const levelsGained = levelState.level - prevLevel;
    if (levelsGained > 0) {
      this.pendingUpgrades += levelsGained;
      this.offerNextUpgradeIfNeeded();
    }
  }

  private expToLevelState(gain: number): { exp: number; level: number; leveledUp: boolean } {
    let exp = this.run.exp + gain;
    let level = this.run.level;
    let leveledUp = false;
    while (exp >= expToNext(level)) {
      exp -= expToNext(level);
      level += 1;
      leveledUp = true;
    }
    return { exp, level, leveledUp };
  }

  private offerNextUpgradeIfNeeded(): void {
    if (this.upgradeQueueOpen || this.pendingUpgrades <= 0 || this.finished) return;
    this.upgradeQueueOpen = true;
    this.pendingUpgrades -= 1;
    const choices = rollUpgradeChoices(this.rng, this.run.takenUpgradeIds);
    this.scene.pause('level1');
    const ui = this.scene.get('ui') as UIScene;
    ui.showUpgrades(choices);
  }

  private applyUpgradeChoice(id: string): void {
    this.run.takenUpgradeIds.push(id);
    this.run.upgrades.push(id);
    if (id === 'fury') this.player.furyLevel += 1;
    if (id === 'guard') this.player.guardLevel += 1;

    const beforeMax = this.player.stats.maxHp;
    const beforeHp = this.player.stats.hp;
    const upgraded = applyUpgrade(this.player.stats, id);
    // Preserve explicit hp math for vitality (bypass ratio recompute).
    if (id === 'vitality') {
      upgraded.hp = Math.min(upgraded.maxHp, beforeHp + (upgraded.maxHp - beforeMax));
    }
    this.player.stats = upgraded;
    this.recomputeStats(true);

    const def = UPGRADES[id as keyof typeof UPGRADES];
    this.showMessage(`获得强化：${def?.name ?? id}`);
    this.upgradeQueueOpen = false;
    this.scene.resume('level1');
    this.offerNextUpgradeIfNeeded();
  }

  private recomputeStats(preserveHp = false): void {
    const hp = this.player.stats.hp;
    const maxHp = this.player.stats.maxHp;
    let stats = applyMeta({ ...PLAYER_BASE }, this.meta.owned);
    for (const up of this.run.takenUpgradeIds) {
      stats = applyUpgrade(stats, up);
    }
    stats = applyEquipment(stats, this.player.equipment);
    // keep runtime modifiers that are not in pure stat tables
    stats.fireBonus = this.player.stats.fireBonus;
    if (preserveHp) {
      stats.hp = Math.min(stats.maxHp, hp + Math.max(0, stats.maxHp - maxHp));
    }
    this.player.stats = stats;
  }

  private finish(kind: 'win' | 'lose'): void {
    if (this.finished) return;
    this.finished = true;
    this.upgradeQueueOpen = false;
    this.scene.resume('level1');
    const coins = this.run.coinsCollected + (kind === 'win' ? 20 : 0);
    this.meta = addCoins(this.meta, coins);
    const ui = this.scene.get('ui') as UIScene;
    ui.showResult(
      kind,
      coins,
      this.run.level,
      kind === 'win' ? 'R 重开本关 · M 局外解锁' : '金币已入账 · R 重开 · M 局外解锁',
    );
    const kb = this.input.keyboard;
    kb?.once('keydown-R', () => {
      this.scene.stop('ui');
      this.scene.restart();
    });
    kb?.once('keydown-M', () => this.showMetaShop());
  }

  private showMetaShop(): void {
    const owned = new Set(this.meta.owned);
    const ids = Object.keys(META) as (keyof typeof META)[];
    const lines = ids.map((id, index) => {
      const def = META[id];
      const state = owned.has(id) ? '已解锁' : `${def.cost}金`;
      return `${index + 1}.${def.name}${state}`;
    });
    this.showMessage(`局外解锁 1/2/3购买 | ${lines.join(' ')} | 金:${this.meta.coins}`);
    (['ONE', 'TWO', 'THREE'] as const).forEach((key, index) => {
      this.input.keyboard?.once(`keydown-${key}`, () => {
        const id = ids[index];
        if (!id) return;
        const result = buyUnlock(this.meta, id, META[id].cost);
        this.meta = result.meta;
        this.showMessage(result.ok ? `已解锁 ${META[id].name}` : (result.reason ?? '无法购买'));
        this.refreshHud();
        this.showMetaShop();
      });
    });
  }

  private showMessage(text: string): void {
    this.message = text;
    this.refreshHud();
  }

  private refreshHud(): void {
    const ui = this.scene.get('ui') as UIScene;
    if (!ui || !this.player) return;
    ui.refresh({
      hp: this.player.stats.hp,
      maxHp: this.player.stats.maxHp,
      exp: this.run.exp,
      expNext: expToNext(this.run.level),
      level: this.run.level,
      coins: this.run.coinsCollected,
      metaCoins: this.meta.coins,
      equipment: this.player.equipment,
      sceneWeaponName: this.player.sceneWeapon?.name,
      sceneWeaponUses: this.player.sceneWeapon?.uses,
      bossHp: this.boss && !this.boss.isDead ? this.boss.hp : undefined,
      bossMaxHp: this.boss?.cfg.hp,
      bossName: this.boss ? `黑风熊将 P${this.boss.currentPhase}` : undefined,
      message: this.message,
    });
  }
}
