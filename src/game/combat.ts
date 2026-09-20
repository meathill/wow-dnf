import { COMBAT } from './balance';
import type { PlayerStats } from './types';

export interface DamageInput {
  atk: number;
  comboIndex: number;
  jumpAttack?: boolean;
  throwAttack?: boolean;
  sceneWeaponBonus?: number;
  fireBonus?: number;
  critChance: number;
  rng: () => number;
}

export interface DamageResult {
  damage: number;
  isCrit: boolean;
}

export function rollDamage(input: DamageInput): DamageResult {
  let multiplier = 1;
  if (input.throwAttack) multiplier = COMBAT.grabThrow;
  else if (input.jumpAttack) multiplier = COMBAT.jumpAttack;
  else {
    const idx = Math.max(0, Math.min(input.comboIndex, COMBAT.combo.length - 1));
    multiplier = COMBAT.combo[idx] ?? 1;
  }
  const isCrit = input.rng() < input.critChance;
  const base =
    input.atk * multiplier +
    (input.sceneWeaponBonus ?? 0) +
    (input.fireBonus ?? 0);
  const damage = Math.max(1, Math.round(base * (isCrit ? 1.75 : 1)));
  return { damage, isCrit };
}

export function applyPlayerDefense(raw: number, guardLevel: number): number {
  const reduction = Math.min(0.45, guardLevel * 0.08);
  return Math.max(1, Math.round(raw * (1 - reduction)));
}

export function lifestealHeal(damage: number, lifesteal: number): number {
  return Math.floor(damage * lifesteal);
}

export function createRunStats(metaOwned: readonly string[], applyMetaFn: (s: PlayerStats, owned: readonly string[]) => PlayerStats, base: PlayerStats): PlayerStats {
  return applyMetaFn({ ...base }, metaOwned);
}
