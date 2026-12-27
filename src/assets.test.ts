import { existsSync, readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { expect, it } from 'vitest'
it('巡逻图集包含四列，教学样例存在时核对首行像素', () => {
  const game = PNG.sync.read(readFileSync('public/assets/guard.png'))
  expect([game.width, game.height]).toEqual([384, 384])
  if (!existsSync('cases/sprite/patrol.png')) return
  const sample = PNG.sync.read(readFileSync('cases/sprite/patrol.png'))
  expect([sample.width, sample.height]).toEqual([384, 96])
  expect(game.data.subarray(0, sample.data.length).equals(sample.data)).toBe(true)
})
it('每格都有像素、四周无截断，站立帧的脚底对齐', () => {
  for (const name of ['guard', 'hunter', 'archer', 'civilians', 'props', 'flames']) {
    const image = PNG.sync.read(readFileSync('public/assets/' + name + '.png'))
    for (let top = 0; top < image.height; top += 96) {
      for (let left = 0; left < image.width; left += 96) {
        let count = 0,
          bottom = 0,
          border = 0
        for (let y = 0; y < 96; y++)
          for (let x = 0; x < 96; x++) {
            const i = ((top + y) * image.width + left + x) * 4
            if (image.data[i + 3]) {
              count++
              bottom = y
              if (!x || !y || x === 95 || y === 95) border++
            }
          }
        expect(count).toBeGreaterThan(10)
        expect(border).toBe(0)
        if (name === 'guard' || name === 'hunter') expect(bottom).toBeGreaterThanOrEqual(92)
      }
    }
  }
})
