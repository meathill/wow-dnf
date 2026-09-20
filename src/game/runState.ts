export interface RunProgress {
  exp: number;
  level: number;
  coinsCollected: number;
  upgrades: string[];
  takenUpgradeIds: string[];
}

export interface SceneWeapon {
  id: string;
  name: string;
  atk: number;
  uses: number;
}

export function createRunProgress(): RunProgress {
  return {
    exp: 0,
    level: 0,
    coinsCollected: 0,
    upgrades: [],
    takenUpgradeIds: [],
  };
}
