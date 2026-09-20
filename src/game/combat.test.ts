import { describe, expect, it } from 'vitest';
import { applyPlayerDefense, bossPhaseFromHp, lifestealHeal, rollDamage } from './combat';
import { buyUnlock, loadMeta, resetMeta, addCoins, saveMeta } from './meta';

describe('combat', () => {
  it('applies combo multiplier and crit', () => {
    const result = rollDamage({
      atk: 10,
      comboIndex: 2,
      critChance: 1,
      rng: () => 0,
    });
    expect(result.isCrit).toBe(true);
    expect(result.damage).toBe(Math.round(10 * 1.45 * 1.75));
  });

  it('jump and throw multipliers work', () => {
    const jump = rollDamage({ atk: 10, comboIndex: 0, jumpAttack: true, critChance: 0, rng: () => 0.99 });
    const throwHit = rollDamage({ atk: 10, comboIndex: 0, throwAttack: true, critChance: 0, rng: () => 0.99 });
    expect(jump.damage).toBe(Math.round(10 * 1.35));
    expect(throwHit.damage).toBe(Math.round(10 * 2.2));
  });

  it('reduces damage with guard and heals via lifesteal', () => {
    expect(applyPlayerDefense(20, 1)).toBe(Math.round(20 * 0.92));
    expect(lifestealHeal(20, 0.05)).toBe(1);
  });

  it('maps boss hp ratios to phases 1/2/3', () => {
    expect(bossPhaseFromHp(100, 100)).toBe(1);
    expect(bossPhaseFromHp(60, 100)).toBe(2);
    expect(bossPhaseFromHp(30, 100)).toBe(3);
    expect(bossPhaseFromHp(1, 0)).toBe(1);
  });
});

describe('meta storage', () => {
  it('buys unlock only when affordable', () => {
    // localStorage may be unavailable in node — polyfill
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
      removeItem: (k) => void store.delete(k),
      clear: () => store.clear(),
      key: () => null,
      length: 0,
    } as Storage;

    resetMeta();
    let meta = loadMeta();
    const fail = buyUnlock(meta, 'start_hp', 40);
    expect(fail.ok).toBe(false);
    meta = addCoins(meta, 50);
    const ok = buyUnlock(meta, 'start_hp', 40);
    expect(ok.ok).toBe(true);
    expect(ok.meta.coins).toBe(10);
    expect(ok.meta.owned).toContain('start_hp');
    saveMeta(ok.meta);
    expect(loadMeta().owned).toContain('start_hp');
  });
});
