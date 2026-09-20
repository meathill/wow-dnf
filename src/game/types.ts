export type AffixId =
  | 'atk_up'
  | 'hp_up'
  | 'crit_up'
  | 'lifesteal'
  | 'move_up'
  | 'fire_dmg';

export type EquipSlot = 'weapon' | 'trinket';

export type EquipBaseId = 'staff' | 'blade' | 'amulet' | 'ring';

export type UpgradeId =
  | 'power'
  | 'vitality'
  | 'fury'
  | 'luck'
  | 'guard'
  | 'footwork';

export type MetaUnlockId = 'start_hp' | 'start_atk' | 'crit_seed';

export interface Equipment {
  id: string;
  slot: EquipSlot;
  baseId: EquipBaseId;
  name: string;
  affixes: AffixId[];
  durability?: number;
}

export interface PlayerStats {
  maxHp: number;
  hp: number;
  atk: number;
  moveSpeed: number;
  critChance: number;
  lifesteal: number;
  fireBonus: number;
}

export interface LootDrop {
  kind: 'heal' | 'weapon' | 'coin' | 'equipment';
  value: number;
  name?: string;
  affixes?: AffixId[];
  slot?: EquipSlot;
  baseId?: EquipBaseId;
}
