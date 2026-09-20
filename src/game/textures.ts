import Phaser from 'phaser';

export type TextureKey =
  | 'hero'
  | 'wolf'
  | 'snake'
  | 'monk'
  | 'boss'
  | 'ground'
  | 'ground-tile'
  | 'tree'
  | 'temple'
  | 'bg-far'
  | 'pickup-heal'
  | 'pickup-coin'
  | 'pickup-weapon'
  | 'pickup-equip'
  | 'slash'
  | 'hud-panel';

export function ensureTextures(scene: Phaser.Scene): void {
  // Prefer free pack crops/aliases first so placeholders don't block T8 usage.
  ensureExternalSpriteAliases(scene);

  const make = (
    key: string,
    width: number,
    height: number,
    draw: (g: Phaser.GameObjects.Graphics) => void,
  ) => {
    if (scene.textures.exists(key)) return;
    const g = scene.add.graphics();
    draw(g);
    g.generateTexture(key, width, height);
    g.destroy();
  };

  make('hero', 36, 52, (g) => {
    g.fillStyle(0x2f6fed);
    g.fillRoundedRect(8, 14, 20, 28, 4);
    g.fillStyle(0xf0c7a0);
    g.fillCircle(18, 10, 8);
    g.fillStyle(0x1b2a4a);
    g.fillRect(6, 40, 10, 12);
    g.fillRect(20, 40, 10, 12);
    g.fillStyle(0xf5d76e);
    g.fillRect(28, 18, 6, 16);
  });

  make('wolf', 40, 30, (g) => {
    g.fillStyle(0x6b5b4b);
    g.fillRoundedRect(4, 8, 30, 16, 4);
    g.fillTriangle(28, 8, 36, 2, 36, 12);
    g.fillStyle(0x222222);
    g.fillRect(34, 10, 3, 3);
  });

  make('snake', 36, 28, (g) => {
    g.fillStyle(0x3d8b4f);
    g.fillEllipse(18, 16, 30, 14);
    g.fillStyle(0x8f4f3d);
    g.fillTriangle(28, 16, 36, 10, 36, 22);
  });

  make('monk', 36, 48, (g) => {
    g.fillStyle(0x8b3a3a);
    g.fillRoundedRect(8, 16, 20, 28, 3);
    g.fillStyle(0xd2b48c);
    g.fillCircle(18, 10, 8);
    g.fillStyle(0x2b2b2b);
    g.fillRect(10, 42, 6, 6);
    g.fillRect(20, 42, 6, 6);
  });

  make('boss', 72, 80, (g) => {
    g.fillStyle(0x3a2a22);
    g.fillRoundedRect(12, 20, 48, 50, 8);
    g.fillStyle(0x5a4030);
    g.fillCircle(36, 18, 16);
    g.fillStyle(0x111111);
    g.fillRect(28, 14, 6, 6);
    g.fillRect(40, 14, 6, 6);
    g.fillStyle(0xc9a227);
    g.fillRect(20, 40, 32, 6);
  });

  make('ground', 64, 24, (g) => {
    g.fillStyle(0x3c2f23);
    g.fillRect(0, 0, 64, 24);
    g.fillStyle(0x5a7d3a);
    g.fillRect(0, 0, 64, 6);
  });

  make('tree', 64, 96, (g) => {
    g.fillStyle(0x4e342e);
    g.fillRect(28, 48, 8, 48);
    g.fillStyle(0x2f5d3a);
    g.fillCircle(32, 40, 28);
    g.fillStyle(0x3f7a48);
    g.fillCircle(20, 48, 16);
  });

  make('temple', 120, 80, (g) => {
    g.fillStyle(0x4a3b32);
    g.fillRect(10, 30, 100, 50);
    g.fillStyle(0x6d4c41);
    g.fillRect(0, 20, 120, 12);
    g.fillStyle(0x2e241c);
    g.fillRect(50, 45, 20, 35);
  });

  make('pickup-heal', 18, 18, (g) => {
    g.fillStyle(0xe74c3c);
    g.fillCircle(9, 9, 8);
    g.fillStyle(0xffffff);
    g.fillRect(7, 4, 4, 10);
    g.fillRect(4, 7, 10, 4);
  });

  make('pickup-coin', 16, 16, (g) => {
    g.fillStyle(0xf1c40f);
    g.fillCircle(8, 8, 7);
    g.fillStyle(0xd4ac0d);
    g.fillCircle(8, 8, 4);
  });

  make('pickup-weapon', 22, 22, (g) => {
    g.fillStyle(0x8d6e63);
    g.fillRect(4, 10, 14, 4);
    g.fillRect(14, 4, 4, 14);
  });

  make('pickup-equip', 20, 20, (g) => {
    g.fillStyle(0x9b59b6);
    g.fillRoundedRect(2, 2, 16, 16, 3);
    g.fillStyle(0xffffff);
    g.fillRect(8, 6, 4, 8);
  });

  make('slash', 48, 24, (g) => {
    g.fillStyle(0xffffff, 0.65);
    g.fillTriangle(0, 12, 48, 0, 48, 24);
  });

  make('hud-panel', 8, 8, (g) => {
    g.fillStyle(0x000000, 0.55);
    g.fillRect(0, 0, 8, 8);
  });

  ensureExternalSpriteAliases(scene);
}

/** Use loaded CC0 packs when present so gameplay visually consumes public/assets. */
export function ensureExternalSpriteAliases(scene: Phaser.Scene): void {
  const crop = (
    sourceKey: string,
    frameKey: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    if (!scene.textures.exists(sourceKey)) return;
    // Allow external packs to replace a key only if we are intentionally overwriting.
    if (scene.textures.exists(frameKey) && !frameKey.startsWith('ext-')) return;
    const base = scene.textures.get(sourceKey);
    const source = base.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    if (!source || !('width' in source)) return;
    if (x + w > source.width || y + h > source.height) return;
    const key = scene.textures.exists(frameKey) ? `ext-${frameKey}` : frameKey;
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h);
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(source, x, y, w, h, 0, 0, w, h);
    tex.refresh();
  };

  // OGA classic sheet — humanoid stand-ins for hero/monk/boss.
  crop('oga-chars', 'hero', 0, 0, 32, 48);
  crop('oga-chars', 'monk', 32, 0, 32, 48);
  crop('oga-chars', 'boss', 0, 48, 48, 64);

  // Kenney roguelike sheet — beast stand-ins + ground tile.
  crop('char-sheet', 'wolf', 0, 0, 16, 16);
  crop('char-sheet', 'snake', 16, 0, 16, 16);
  crop('char-sheet', 'ground-tile', 0, 32, 16, 16);

  if (scene.textures.exists('env-ground') && !scene.textures.exists('ground-tile')) {
    const img = scene.textures.get('env-ground').getSourceImage() as HTMLImageElement;
    if (img) scene.textures.addImage('ground-tile', img);
  }
}

export function pickTexture(scene: Phaser.Scene, preferred: string, fallback: string): string {
  return scene.textures.exists(preferred) ? preferred : fallback;
}
