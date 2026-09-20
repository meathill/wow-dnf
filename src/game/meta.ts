export interface MetaSave {
  coins: number;
  owned: string[];
}

const KEY = 'my-dnf.meta.v1';

const EMPTY: MetaSave = { coins: 0, owned: [] };

export function loadMeta(): MetaSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY, owned: [] };
    const parsed = JSON.parse(raw) as Partial<MetaSave>;
    return {
      coins: Number(parsed.coins) || 0,
      owned: Array.isArray(parsed.owned) ? parsed.owned.filter((x) => typeof x === 'string') : [],
    };
  } catch {
    return { coins: 0, owned: [] };
  }
}

export function saveMeta(meta: MetaSave): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ coins: meta.coins, owned: meta.owned }));
  } catch {
    // ignore quota/private mode
  }
}

export function addCoins(meta: MetaSave, amount: number): MetaSave {
  const next = { ...meta, coins: Math.max(0, meta.coins + amount) };
  saveMeta(next);
  return next;
}

export function buyUnlock(meta: MetaSave, id: string, cost: number): { meta: MetaSave; ok: boolean; reason?: string } {
  if (meta.owned.includes(id)) return { meta, ok: false, reason: '已解锁' };
  if (meta.coins < cost) return { meta, ok: false, reason: '金币不足' };
  const next: MetaSave = {
    coins: meta.coins - cost,
    owned: [...meta.owned, id],
  };
  saveMeta(next);
  return { meta: next, ok: true };
}

export function resetMeta(): MetaSave {
  saveMeta(EMPTY);
  return { coins: 0, owned: [] };
}
