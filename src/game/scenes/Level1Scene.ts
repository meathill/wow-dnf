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
import { applyEquipment, applyMeta, applyUpgrade, expToNext, rollLoot } from '../progression';
import { rollDamage } from '../combat';
import { addCoins, buyUnlock, loadMeta, type MetaSave } from '../meta';
import { createRng } from '../rng';
import { createRunProgress } from '../runState';
import { ensureTextures } from '../textures';
import { Player } from '../entities/Player';
import { Enemy, type EnemyConfig, type EnemyKind } from '../entities/Enemy';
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
  private boss: Enemy | null = null;
  private finished = false;
  private gateX = LEVEL1.bossGateX;
  private attackHeld = false;
  private pickupLabels: Phaser.GameObjects.Text[] = [];

  constructor() {
    super('level1');
  }

  init(): void {
    this.run = createRunProgress();
    this.meta = loadMeta();
    this.rng = createRng((Date.now() ^ 0x9e3779b9) >>> 0);
    this.waves = LEVEL1.waves.map((w) => ({ x: w.x, enemies: [...w.enemies] as EnemyKind[], spawned: false }));
    this.bossSpawned = false;
    this.boss = null;
    this.finished = false;
    this.attackHeld = false;
    this.bossSpawned = false;
  }

  create(): void {
    ensureTextures(this);
    this.physics.world.setBounds(0, 0, LEVEL1.width, 620);
    this.cameras.main.setBounds(0, 0, LEVEL1.width, 540);
    this.cameras.main.setBackgroundColor('#152018');

    this.buildBackground();
    this.ground = this.physics.add.staticGroup();
    for (let x = 0; x < LEVEL1.width; x += 64) {
      const tile = this.ground.create(x + 32, LEVEL1.groundY + 12, 'ground');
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
      if (!this.finished) {
        this.finish('lose');
      }
    });

    this.showMessage('黑风隘 · 沿山路推进，清剿妖群');
    this.refreshHud();
  }

  private buildBackground(): void {
    const w = LEVEL1.width;
    for (let x = 0; x < w; x += 280) {
      this.add.image(x + 40, LEVEL1.groundY - 90, 'tree').setAlpha(0.35).setDepth(1);
    }
    for (let x = 400; x < w; x += 900) {
      this.add.image(x, LEVEL1.groundY - 40, 'temple').setAlpha(0.5).setDepth(2);
    }
    this.add.rectangle(0, 0, w, 540, 0x0f1a14).setOrigin(0).setDepth(0).setAlpha(0.2);
  }

  private makeEnemyConfig(kind: EnemyKind): EnemyConfig {
    const src = ENEMIES[kind];
    return { kind, hp: src.hp, atk: src.atk, speed: src.speed, exp: src.exp, coin: src.coin };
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
    this.boss = new Enemy(this, LEVEL1.bossX, LEVEL1.groundY - 50, cfg);
    this.enemies.add(this.boss);
    this.boss.activate();
    this.showMessage('黑风熊将现身！');
  }

  update(time: number): void {
    if (this.finished) return;
    this.player.updateMovement();
    this.updateAttackInput();
    this.updateEnemies(time);
    this.updateWavesAndBoss();
    this.refreshHud();
    this.pickupLabels.forEach((t) => {
      if (t.getData('owner') && t.getData('owner').active) {
        const p = t.getData('owner') as Phaser.GameObjects.Sprite;
        t.setPosition(p.x, p.y - 28);
      } else {
        t.destroy();
      }
    });
    this.pickupLabels = this.pickupLabels.filter((t) => t.active);
  }

  private updateAttackInput(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    const j = kb.addKey('J');
    const e = kb.addKey('E');
    const pressed = j.isDown || e.isDown;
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

    const children = this.enemies.getChildren() as Enemy[];
    for (const enemy of children) {
      if (!enemy.active || enemy.isDead) continue;
      const dx = enemy.x - originX;
      const dy = enemy.y - originY;
      const inFront = kind === 'jump' ? Math.abs(dx) < 56 : dx * facing > -8 && dx * facing < 64;
      const inLane = Math.abs(dy) < (enemy.kind === 'boss' ? 70 : 40);
      if (!inFront || !inLane) continue;

      const result = rollDamage({
        atk: this.player.stats.atk,
        comboIndex: Math.max(0, this.player.comboIndex - 1),
        jumpAttack: kind === 'jump',
        throwAttack: kind === 'throw',
        sceneWeaponBonus: weaponBonus,
        fireBonus: this.player.stats.fireBonus,
        critChance: this.player.stats.critChance,
        rng: this.rng,
      });
      enemy.takeHit(result.damage, this.player.x);
      const heal = Math.floor(result.damage * this.player.stats.lifesteal);
      if (heal > 0) this.player.heal(heal);
      if (enemy.isDead) this.onEnemyDefeated(enemy);
      if (kind === 'hit' && this.player.comboIndex === 3 && enemy.kind !== 'boss' && !this.player.grabTarget) {
        // allow grab setup on last combo hit leaving enemy near
        this.player.grabTarget = null;
      }
    }
  }

  private updateEnemies(time: number): void {
    const children = this.enemies.getChildren() as Enemy[];
    for (const enemy of children) {
      if (!enemy.active || enemy.isDead) continue;
      const atk = enemy.updateAI(this.player.x, this.player.y, time);
      if (atk > 0) {
        const dist = Math.abs(enemy.x - this.player.x);
        const lane = Math.abs(enemy.y - this.player.y) < (enemy.kind === 'boss' ? 90 : 40);
        if (dist < (enemy.kind === 'boss' ? 70 : 48) && lane) {
          this.player.takeHit(atk, enemy.x);
          if (this.player.isDead) this.finish('lose');
        }
      }
    }
  }

  private updateWavesAndBoss(): void {
    if (this.bossSpawned) {
      if (this.player.x > this.gateX) {
        this.player.x = this.gateX;
      }
      return;
    }

    for (const wave of this.waves) {
      if (!wave.spawned && this.player.x >= wave.x - 80) {
        this.spawnWave(wave);
      }
    }

    const pending = this.waves.filter((w) => w.spawned && this.aliveEnemyCount() > 0);
    if (this.waves.every((w) => w.spawned) && this.aliveEnemyCount() === 0 && this.player.x >= this.gateX - 40) {
      this.spawnBoss();
    } else if (pending.length > 0 && this.player.x > pending[0]!.x + 200) {
      // soft push forward only after current fight region
    }
  }

  private aliveEnemyCount(): number {
    return (this.enemies.getChildren() as Enemy[]).filter((e) => e.active && !e.isDead).length;
  }

  private onPlayerTouchEnemy(enemy: Enemy): void {
    if (this.finished || enemy.isDead) return;
    const kb = this.input.keyboard;
    if (kb && kb.addKey('E').isDown && enemy.kind !== 'boss' && enemy.hp <= enemy.cfg.hp * 0.45) {
      this.player.grabTarget = enemy;
      this.showMessage(`抓住了 ${enemy.kind}！再次 J/E 投技`);
    }
  }

  private onPlayerPickup(pickup: Pickup): void {
    const loot = pickup.loot;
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
      const base = Object.values(SCENE_WEAPONS).find((w) => w.name === loot.name) ?? SCENE_WEAPONS.board;
      this.player.sceneWeapon = { id: base.id, name: base.name, atk: base.atk, uses: loot.value || base.uses };
      this.showMessage(`拾取场景武器 ${base.name}`);
      return;
    }

    // equipment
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
    this.run.exp += enemy.cfg.exp;
    this.run.coinsCollected += enemy.cfg.coin;
    const loot = rollLoot(this.rng, { isBoss: enemy.kind === 'boss', dropLevel: this.run.level });
    const drop = new Pickup(this, enemy.x, enemy.y - 10, loot);
    this.pickups.add(drop);
    if (loot.kind === 'equipment' && loot.name) {
      const label = this.add.text(enemy.x, enemy.y - 40, loot.name, {
        fontFamily: 'PingFang SC, sans-serif',
        fontSize: '12px',
        color: '#d7c6ff',
      }).setOrigin(0.5);
      label.setData('owner', drop);
      this.pickupLabels.push(label);
    }

    const levelState = this.expToLevelState();
    this.run.exp = levelState.exp;
    this.run.level = levelState.level;
    if (levelState.leveledUp) {
      this.offerUpgrade();
    }

    if (enemy.kind === 'boss') {
      this.showMessage('熊将已诛！');
      this.finish('win');
    }
  }

  private expToLevelState(): { exp: number; level: number; leveledUp: boolean } {
    let exp = this.run.exp;
    let level = this.run.level;
    let leveledUp = false;
    while (exp >= expToNext(level)) {
      exp -= expToNext(level);
      level += 1;
      leveledUp = true;
    }
    return { exp, level, leveledUp };
  }

  private offerUpgrade(): void {
    const pool = (Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]).filter(
      (id) => !this.run.takenUpgradeIds.includes(id),
    );
    const source = pool.length >= 3 ? pool : (Object.keys(UPGRADES) as (keyof typeof UPGRADES)[]);
    const choices: string[] = [];
    const copy = [...source];
    while (choices.length < 3 && copy.length > 0) {
      const idx = Math.floor(this.rng() * copy.length);
      choices.push(copy.splice(idx, 1)[0]!);
    }
    while (choices.length < 3 && choices.length > 0) {
      choices.push(choices[choices.length % source.length]!);
    }
    this.scene.pause('level1');
    const ui = this.scene.get('ui') as UIScene;
    ui.showUpgrades(choices);
  }

  private applyUpgradeChoice(id: string): void {
    this.run.takenUpgradeIds.push(id);
    this.run.upgrades.push(id);
    switch (id) {
      case 'fury':
        this.player.furyLevel += 1;
        break;
      case 'guard':
        this.player.guardLevel += 1;
        break;
      default:
        break;
    }
    const upgraded = applyUpgrade(this.player.stats, id);
    this.player.setStats(upgraded);
    if (id === 'vitality') this.player.heal(20);
    this.showMessage(`获得强化：${UPGRADES[id as keyof typeof UPGRADES]?.name ?? id}`);
    this.scene.resume('level1');
  }

  private recomputeStats(): void {
    let stats = applyMeta({ ...PLAYER_BASE }, this.meta.owned);
    // upgrades already applied incrementally onto player.stats — rebuild carefully
    stats = { ...this.player.stats };
    // rebuild from base + meta + upgrades + equipment
    stats = applyMeta({ ...PLAYER_BASE }, this.meta.owned);
    for (const up of this.run.takenUpgradeIds) {
      stats = applyUpgrade(stats, up as never);
    }
    stats = applyEquipment(stats, this.player.equipment);
    this.player.setStats(stats);
  }

  private finish(kind: 'win' | 'lose'): void {
    if (this.finished) return;
    this.finished = true;
    const coins = this.run.coinsCollected + (kind === 'win' ? 20 : 0);
    this.meta = addCoins(this.meta, coins);
    const ui = this.scene.get('ui') as UIScene;
    ui.showResult(
      kind,
      coins,
      this.run.level,
      kind === 'win' ? '按 R 重开本关 · 按 M 打开局外解锁' : '金币已入账 · 按 R 重开',
    );
    this.input.keyboard?.once('keydown-R', () => {
      this.scene.stop('ui');
      this.scene.restart();
    });
    this.input.keyboard?.once('keydown-M', () => {
      this.showMetaShop();
    });
  }

  private showMetaShop(): void {
    const owned = new Set(this.meta.owned);
    const lines = Object.entries(META).map(([id, def]) => {
      const state = owned.has(id) ? '已解锁' : `${def.cost}金币`;
      return `${def.name} · ${def.desc} · ${state}`;
    });
    // cycle purchase with keys 1/2/3
    this.showMessage(`局外解锁（1/2/3购买）：${lines.join(' | ')} | 当前金币 ${this.meta.coins}`);
    const keys = ['ONE', 'TWO', 'THREE'] as const;
    const ids = Object.keys(META) as (keyof typeof META)[];
    keys.forEach((key, index) => {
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
    const ui = this.scene.get('ui') as UIScene;
    this.registry.set('hudMessage', text);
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
      bossHp: this.boss?.hp,
      bossMaxHp: this.boss?.cfg.hp,
      bossName: '黑风熊将',
      message: text,
    });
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
      bossName: '黑风熊将',
      message: this.registry.get('hudMessage') ?? '',
    });
  }
}


