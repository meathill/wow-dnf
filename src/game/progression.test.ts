import { describe, expect, it } from 'vitest';
import { AFFIXES, EQUIP_BASES, PLAYER_BASE } from './balance';
import {
  applyEquipment,
  applyMeta,
  applyUpgrade,
  expToNext,
  gainExp,
  metaCost,
  rollEquipment,
  rollLoot,
  rollUpgradeChoices,
} from './progression';
import { createRng } from './rng';
import type { PlayerStats } from './types';

function baseStats(): PlayerStats {
  return { ...PLAYER_BASE };
}

describe('progression', () => {
  it('gains exp and levels up with remainder', () => {
    const result = gainExp({ exp: 0, level: 0 }, 50);
    expect(result.level).toBe(1);
    expect(result.leveledUp).toBe(true);
    expect(result.exp).toBe(50 - expToNext(0));
  });

  it('rolls three unique upgrade choices', () => {
    const rng = createRng(42);
    const choices = rollUpgradeChoices(rng);
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
  });

  it('applies power and vitality upgrades', () => {
    let stats = baseStats();
    stats = applyUpgrade(stats, 'power');
    stats = applyUpgrade(stats, 'vitality');
    expect(stats.atk).toBe(PLAYER_BASE.atk + 3);
    expect(stats.maxHp).toBe(PLAYER_BASE.maxHp + 20);
    expect(stats.hp).toBe(stats.maxHp);
  });

  it('equips base item and affixes to stats', () => {
    const stats = applyEquipment(baseStats(), [
      {
        id: 'eq-1',
        slot: 'weapon',
        baseId: 'blade',
        name: '锐利·山贼弯刀',
        affixes: ['atk_up'],
      },
    ]);
    expect(stats.atk).toBe(PLAYER_BASE.atk + (EQUIP_BASES.blade.atk ?? 0) + (AFFIXES.atk_up.atk ?? 0));
  });

  it('rolls deterministic equipment for fixed seed', () => {
    const a = rollEquipment(createRng(7), 1);
    const b = rollEquipment(createRng(7), 1);
    expect(a.baseId).toBe(b.baseId);
    expect(a.affixes).toEqual(b.affixes);
  });

  it('boss loot is equipment', () => {
    const loot = rollLoot(createRng(3), { isBoss: true });
    expect(loot.kind).toBe('equipment');
    expect(loot.affixes?.length).toBeGreaterThan(0);
  });

  it('meta unlocks improve starting stats', () => {
    const stats = applyMeta(baseStats(), ['start_hp', 'start_atk', 'crit_seed']);
    expect(stats.maxHp).toBe(PLAYER_BASE.maxHp + 15);
    expect(stats.atk).toBe(PLAYER_BASE.atk + 2);
    expect(stats.critChance).toBeCloseTo(PLAYER_BASE.critChance + 0.03);
    expect(metaCost('start_hp')).toBe(40);
  });
});
