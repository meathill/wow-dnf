import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { PNG } from 'pngjs'

for (const [name, cols, rows] of [
  ['archer', 4, 4],
  ['hunter', 4, 4],
  ['guard', 4, 4],
  ['civilians', 4, 4],
  ['props', 3, 3],
  ['flames', 4, 2],
] as const) {
  execFileSync(
    process.execPath,
    [
      'scripts/slice-spritesheet.ts',
      'art/' + name + '.png',
      'public/assets/' + name,
      String(cols),
      String(rows),
      '96',
    ],
    { stdio: 'inherit' },
  )
}
for (const name of ['camp', 'prison']) {
  const raw = PNG.sync.read(readFileSync('art/' + name + '.png'))
  const plate = new PNG({ width: 960, height: 540 })
  for (let y = 0; y < 540; y++)
    for (let x = 0; x < 960; x++) {
      const i =
        (Math.floor(((y + 0.5) * raw.height) / 540) * raw.width + Math.floor(((x + 0.5) * raw.width) / 960)) *
        4
      raw.data.copy(plate.data, (y * 960 + x) * 4, i, i + 4)
    }
  writeFileSync('public/assets/' + name + '.png', PNG.sync.write(plate))
}
