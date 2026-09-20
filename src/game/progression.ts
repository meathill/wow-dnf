import {
  AFFIXES,
  EQUIP_BASES,
  EXP_CURVE,
  LOOT_WEIGHTS,
  META,
  SCENE_WEAPONS,
  UPGRADES,
} from './balance';
import { pickWeighted, shuffle, type Rng } from './rng';
import type {
  AffixId,
  EquipBaseId,
  Equipment,
  LootDrop,
  MetaUnlockId,
  PlayerStats,
  UpgradeId,
} from './types';

let equipSeq = 0;

export function expToNext(level: number): number {
  if (level <= 0) return EXP_CURVE[1] ?? 40;
  return EXP_CURVE[level] ?? (EXP_CURVE[EXP_CURVE.length - 1]! + (level - EXP_CURVE.length + 1) * 200);
}

export function applyMeta(stats: PlayerStats, owned: readonly string[]): PlayerStats {
  const next = { ...stats };
  const set = new Set(owned);
  if (set.has('start_hp')) {
    next.maxHp += 15;
    next.hp = next.maxHp;
  }
  if (set.has('start_atk')) next.atk += 2;
  if (set.has('crit_seed')) next.critChance += 0.03;
  return next;
}

export function applyUpgrade(stats: PlayerStats, upgrade: UpgradeId | string): PlayerStats {
  const next = { ...stats };
  switch (upgrade) {
    case 'power':
      next.atk += 3;
      break;
    case 'vitality':
      next.maxHp += 20;
      next.hp = Math.min(next.maxHp, next.hp + 20);
      break;
    case 'fury':
      // combat scene reads this as combo timing scale
      break;
    case 'luck':
      next.critChance += 0.05;
      break;
    case 'guard':
      break;
    case 'footwork':
      next.moveSpeed *= 1.12;
      break;
  }
  return next;
}

export function rollUpgradeChoices(rng: Rng, taken: readonly string[] = []): UpgradeId[] {
  const all = Object.keys(UPGRADES) as UpgradeId[];
  const takenSet = new Set(taken);
  const untaken = all.filter((id) => !takenSet.has(id));
  if (untaken.length >= 3) return shuffle(rng, untaken).slice(0, 3);
  if (untaken.length > 0) {
    const takenPool = shuffle(rng, all.filter((id) => takenSet.has(id)));
    return [...shuffle(rng, untaken), ...takenPool].slice(0, 3);
  }
  return shuffle(rng, all).slice(0, 3);
}

export function applyEquipment(stats: PlayerStats, items: readonly Equipment[]): PlayerStats {
  const next = { ...stats };
  for (const item of items) {
    const base = EQUIP_BASES[item.baseId];
    next.atk += base.atk ?? 0;
    next.maxHp += base.hp ?? 0;
    next.critChance += base.crit ?? 0;
    for (const affix of item.affixes) {
      const a = AFFIXES[affix];
      next.atk += a.atk ?? 0;
      next.maxHp += a.hp ?? 0;
      next.critChance += a.crit ?? 0;
      next.lifesteal += a.lifesteal ?? 0;
      next.moveSpeed *= 1 + (a.move ?? 0);
      next.fireBonus += a.fire ?? 0;
    }
  }
  next.hp = Math.min(next.hp, next.maxHp);
  return next;
}

export function rollEquipment(rng: Rng, dropLevel = 1): Equipment {
  const baseIds = Object.keys(EQUIP_BASES) as EquipBaseId[];
  const baseId = baseIds[Math.floor(rng() * baseIds.length)]!;
  const base = EQUIP_BASES[baseId];
  const affixCount = rng() < 0.35 + dropLevel * 0.08 ? 2 : 1;
  const all = Object.keys(AFFIXES) as AffixId[];
  const affixes = shuffle(rng, all).slice(0, affixCount);
  equipSeq += 1;
  return {
    id: `eq-${equipSeq}`,
    slot: base.slot,
    baseId,
    name: `${affixes.map((a) => AFFIXES[a].name).join('·')}${base.name}`,
    affixes,
  };
}

export function rollLoot(rng: Rng, ctx: { isBoss?: boolean; dropLevel?: number } = {}): LootDrop {
  const equipmentLoot = (): LootDrop => {
    const eq = rollEquipment(rng, (ctx.dropLevel ?? 1) + (ctx.isBoss ? 1 : 0));
    return {
      kind: 'equipment',
      value: 0,
      name: eq.name,
      affixes: eq.affixes,
      slot: eq.slot,
      baseId: eq.baseId,
    };
  };

  if (ctx.isBoss) return equipmentLoot();

  const weights = { ...LOOT_WEIGHTS } as Record<string, number>;
  const total = Object.values(weights).reduce((s, w) => s + w, 0);
  if (total <= 0) {
    return { kind: 'coin', value: 5 };
  }

  const bucket = pickWeighted(rng, weights as typeof LOOT_WEIGHTS);
  switch (bucket) {
    case 'heal':
      return { kind: 'heal', value: 20 + Math.floor(rng() * 15) };
    case 'coin':
      return { kind: 'coin', value: 3 + Math.floor(rng() * 6) };
    case 'sceneWeapon': {
      const ids = Object.keys(SCENE_WEAPONS) as (keyof typeof SCENE_WEAPONS)[];
      const id = ids[Math.floor(rng() * ids.length)]!;
      return {
        kind: 'weapon',
        value: SCENE_WEAPONS[id].uses,
        name: SCENE_WEAPONS[id].name,
      };
    }
    case 'equipment':
    default:
      return equipmentLoot();
  }
}

export function gainExp(
  stats: { exp: number; level: number },
  amount: number,
): { exp: number; level: number; leveledUp: boolean; overflow: number } {
  let { exp, level } = stats;
  exp += amount;
  let leveledUp = false;
  let overflow = 0;
  while (exp >= expToNext(level)) {
    exp -= expToNext(level);
    level += 1;
    leveledUp = true;
  }
  overflow = exp;
  return { exp: overflow, level, leveledUp, overflow };
}

export function metaCost(id: MetaUnlockId): number {
  return META[id].cost;
}
