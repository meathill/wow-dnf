import type { AffixId, EquipBaseId } from './types';

export const PLAYER_BASE = {
  maxHp: 100,
  hp: 100,
  atk: 10,
  moveSpeed: 220,
  critChance: 0.05,
  lifesteal: 0,
  fireBonus: 0,
} as const;

export const COMBAT = {
  combo: [1, 1.15, 1.45],
  jumpAttack: 1.35,
  grabThrow: 2.2,
  invulnMs: 800,
} as const;

export const ENEMIES = {
  wolf: { hp: 28, atk: 6, speed: 95, exp: 8, coin: 2 },
  snake: { hp: 22, atk: 5, speed: 120, exp: 7, coin: 2 },
  monk: { hp: 40, atk: 8, speed: 80, exp: 12, coin: 4 },
  boss: { hp: 420, atk: 14, speed: 70, exp: 120, coin: 80 },
} as const;

export const EXP_CURVE = [0, 40, 100, 180, 280, 400, 540, 700, 880, 1080];

export const UPGRADES = {
  power: { id: 'power', name: '力道', desc: '攻击 +3' },
  vitality: { id: 'vitality', name: '根骨', desc: '最大生命 +20，并回复等量生命' },
  fury: { id: 'fury', name: '怒意', desc: '攻击速度小幅提升（连段窗口缩短）' },
  luck: { id: 'luck', name: '机缘', desc: '暴击率 +5%' },
  guard: { id: 'guard', name: '护体', desc: '受到伤害降低 8%' },
  footwork: { id: 'footwork', name: '身法', desc: '移动速度 +12%' },
} as const;

export interface AffixDef {
  id: AffixId;
  name: string;
  atk?: number;
  hp?: number;
  crit?: number;
  lifesteal?: number;
  move?: number;
  fire?: number;
}

export interface EquipBaseDef {
  id: EquipBaseId;
  slot: 'weapon' | 'trinket';
  name: string;
  atk?: number;
  hp?: number;
  crit?: number;
}

export const AFFIXES: Record<AffixId, AffixDef> = {
  atk_up: { id: 'atk_up', name: '锐利', atk: 4 },
  hp_up: { id: 'hp_up', name: '厚实', hp: 15 },
  crit_up: { id: 'crit_up', name: '会心', crit: 0.06 },
  lifesteal: { id: 'lifesteal', name: '嗜血', lifesteal: 0.05 },
  move_up: { id: 'move_up', name: '疾风', move: 0.08 },
  fire_dmg: { id: 'fire_dmg', name: '赤焰', fire: 3 },
};

export const EQUIP_BASES: Record<EquipBaseId, EquipBaseDef> = {
  staff: { id: 'staff', slot: 'weapon', name: '行者短棍', atk: 3 },
  blade: { id: 'blade', slot: 'weapon', name: '山贼弯刀', atk: 5 },
  amulet: { id: 'amulet', slot: 'trinket', name: '护身符', hp: 10 },
  ring: { id: 'ring', slot: 'trinket', name: '铜戒', crit: 0.03 },
};

export const META = {
  start_hp: { id: 'start_hp', name: '淬体', cost: 40, desc: '开局最大生命 +15' },
  start_atk: { id: 'start_atk', name: '开锋', cost: 50, desc: '开局攻击 +2' },
  crit_seed: { id: 'crit_seed', name: '悟性', cost: 60, desc: '开局暴击率 +3%' },
} as const;

export const SCENE_WEAPONS = {
  board: { id: 'board', name: '木板', atk: 8, uses: 6 },
  spear: { id: 'spear', name: '断枪', atk: 12, uses: 4 },
} as const;

export const LOOT_WEIGHTS = {
  heal: 45,
  coin: 30,
  sceneWeapon: 15,
  equipment: 10,
} as const;

export const LEVEL1 = {
  id: 'black-wind-pass',
  name: '黑风隘',
  width: 4800,
  groundY: 520,
  waves: [
    { x: 600, enemies: ['wolf', 'wolf'] },
    { x: 1200, enemies: ['snake', 'wolf', 'wolf'] },
    { x: 2000, enemies: ['monk', 'snake', 'snake'] },
    { x: 2800, enemies: ['wolf', 'wolf', 'monk', 'snake'] },
    { x: 3600, enemies: ['monk', 'monk', 'snake'] },
  ],
  bossGateX: 4000,
  bossX: 4400,
} as const;
