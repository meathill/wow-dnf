import Phaser from 'phaser';
import { META, UPGRADES } from '../balance';
import type { Equipment } from '../types';
import type { RunProgress } from '../runState';

export interface HudModel {
  hp: number;
  maxHp: number;
  exp: number;
  expNext: number;
  level: number;
  coins: number;
  metaCoins: number;
  equipment: Equipment[];
  sceneWeaponName?: string;
  sceneWeaponUses?: number;
  bossHp?: number;
  bossMaxHp?: number;
  bossName?: string;
  message?: string;
}

export class UIScene extends Phaser.Scene {
  private hpText!: Phaser.GameObjects.Text;
  private expText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private equipText!: Phaser.GameObjects.Text;
  private msgText!: Phaser.GameObjects.Text;
  private bossText!: Phaser.GameObjects.Text;
  private upgradeOverlay?: Phaser.GameObjects.Container;
  private onUpgradePick: ((id: string) => void) | null = null;

  constructor() {
    super('ui');
  }

  create(): void {
    const panel = this.add.rectangle(8, 8, 420, 88, 0x000000, 0.45).setOrigin(0);
    panel.setDepth(0);
    this.hpText = this.add.text(16, 14, '', { fontFamily: 'PingFang SC, sans-serif', fontSize: '16px', color: '#ff8f8f' });
    this.expText = this.add.text(16, 36, '', { fontFamily: 'PingFang SC, sans-serif', fontSize: '14px', color: '#9fd0ff' });
    this.coinText = this.add.text(16, 56, '', { fontFamily: 'PingFang SC, sans-serif', fontSize: '14px', color: '#f1c40f' });
    this.equipText = this.add.text(200, 14, '', { fontFamily: 'PingFang SC, sans-serif', fontSize: '13px', color: '#d7c6ff', wordWrap: { width: 220 } });
    this.msgText = this.add.text(this.scale.width / 2, 28, '', {
      fontFamily: 'PingFang SC, sans-serif',
      fontSize: '16px',
      color: '#ffe9a8',
      backgroundColor: '#00000055',
      padding: { x: 8, y: 4 },
    }).setOrigin(0.5, 0);
    this.bossText = this.add.text(this.scale.width / 2, this.scale.height - 36, '', {
      fontFamily: 'PingFang SC, sans-serif',
      fontSize: '14px',
      color: '#ffb4b4',
      backgroundColor: '#00000066',
      padding: { x: 10, y: 4 },
    }).setOrigin(0.5, 0);
  }

  bindUpgradePick(cb: (id: string) => void): void {
    this.onUpgradePick = cb;
  }

  showUpgrades(choices: string[]): void {
    this.closeUpgrades();
    const { width, height } = this.scale;
    const container = this.add.container(0, 0);
    container.setDepth(20);
    const dim = this.add.rectangle(0, 0, width, height, 0x000000, 0.55).setOrigin(0);
    container.add(dim);
    container.add(
      this.add
        .text(width / 2, height / 2 - 120, '升级！选择一项强化（点击或按 1/2/3）', {
          fontFamily: 'PingFang SC, sans-serif',
          fontSize: '22px',
          color: '#f5d76e',
        })
        .setOrigin(0.5),
    );

    const pick = (id: string) => {
      this.onUpgradePick?.(id);
      this.closeUpgrades();
    };

    choices.forEach((id, index) => {
      const def = UPGRADES[id as keyof typeof UPGRADES];
      const label = def ? `[${index + 1}] ${def.name}\n${def.desc}` : id;
      const x = width / 2 + (index - 1) * 220;
      const bg = this.add
        .rectangle(x, height / 2 + 10, 200, 120, 0x1a2430, 0.95)
        .setStrokeStyle(2, 0xc9a227)
        .setInteractive({ useHandCursor: true });
      const text = this.add
        .text(x, height / 2 + 10, label, {
          fontFamily: 'PingFang SC, sans-serif',
          fontSize: '16px',
          color: '#e8eef7',
          align: 'center',
          wordWrap: { width: 180 },
        })
        .setOrigin(0.5);
      bg.on('pointerover', () => bg.setFillStyle(0x2a3a50, 0.95));
      bg.on('pointerout', () => bg.setFillStyle(0x1a2430, 0.95));
      bg.on('pointerdown', () => pick(id));
      container.add([bg, text]);
    });

    const kb = this.input.keyboard;
    const handlers = choices.map((id, index) => {
      const key = kb?.addKey(Phaser.Input.Keyboard.KeyCodes.ONE + index);
      const fn = () => pick(id);
      key?.on('down', fn);
      return { key, fn };
    });
    container.setData('keyHandlers', handlers);

    this.upgradeOverlay = container;
  }

  closeUpgrades(): void {
    const handlers = this.upgradeOverlay?.getData('keyHandlers') as
      | { key?: Phaser.Input.Keyboard.Key; fn: () => void }[]
      | undefined;
    handlers?.forEach(({ key, fn }) => key?.off('down', fn));
    this.upgradeOverlay?.destroy(true);
    this.upgradeOverlay = undefined;
  }

  showResult(kind: 'win' | 'lose', coins: number, level: number, hint: string): void {
    const { width, height } = this.scale;
    const container = this.add.container(0, 0).setDepth(30);
    container.add(this.add.rectangle(0, 0, width, height, 0x000000, 0.65).setOrigin(0));
    container.add(
      this.add
        .text(width / 2, height / 2 - 60, kind === 'win' ? '通关 · 黑风隘已破' : '身死道消', {
          fontFamily: 'PingFang SC, sans-serif',
          fontSize: '32px',
          color: kind === 'win' ? '#e8d5a3' : '#ff8f8f',
        })
        .setOrigin(0.5),
    );
    container.add(
      this.add
        .text(width / 2, height / 2, `等级 ${level} · 本关金币 +${coins}`, {
          fontFamily: 'PingFang SC, sans-serif',
          fontSize: '18px',
          color: '#f1c40f',
        })
        .setOrigin(0.5),
    );
    container.add(
      this.add
        .text(width / 2, height / 2 + 40, hint, {
          fontFamily: 'PingFang SC, sans-serif',
          fontSize: '16px',
          color: '#9fb0c3',
        })
        .setOrigin(0.5),
    );
  }

  refresh(model: HudModel): void {
    this.hpText.setText(`HP ${Math.ceil(model.hp)}/${model.maxHp}`);
    this.expText.setText(`Lv.${model.level}  EXP ${model.exp}/${model.expNext}`);
    const weapon =
      model.sceneWeaponName != null
        ? `  武器:${model.sceneWeaponName}x${model.sceneWeaponUses ?? 0}`
        : '';
    this.coinText.setText(`关卡金币 ${model.coins}  局外金币 ${model.metaCoins}${weapon}`);
    if (model.equipment.length === 0) {
      this.equipText.setText('装备: 无');
    } else {
      const lines = model.equipment.map((e) => `${e.slot}:${e.name}`);
      this.equipText.setText(`装备:\n${lines.join('\n')}`);
    }
    this.msgText.setText(model.message ?? '');
    if (model.bossHp != null && model.bossMaxHp != null) {
      this.bossText.setText(`${model.bossName ?? 'Boss'}  ${model.bossHp}/${model.bossMaxHp}`);
    } else {
      this.bossText.setText('');
    }
  }
}

export function metaUnlockLabel(id: keyof typeof META): string {
  return `${META[id].name}（${META[id].cost}）`;
}

export function describeRun(run: RunProgress): string {
  return `等级 ${run.level} · 金币 ${run.coinsCollected}`;
}
