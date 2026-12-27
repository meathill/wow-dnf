import { describe, expect, it } from 'vitest'
import { Raid, createGuard, canSee, inRange, makeArea } from './raid.ts'
describe('夜袭前哨', () => {
  it('隔墙和背后看不见，纵深不同不会误击', () => {
    const g = createGuard(120, 380, 1)
    expect(canSee(g, { x: 220, y: 380 }, [], false)).toBe(true)
    expect(canSee(g, { x: 220, y: 380 }, [{ x: 164, y: 380 }], false)).toBe(false)
    expect(canSee(g, { x: 60, y: 380 }, [], false)).toBe(false)
    expect(inRange(g, { x: 151, y: 420 }, 60)).toBe(false)
  })
  it('六名敌人只惊动看见猎人的一个，等待不消警，暴露不自动读档', () => {
    const raid = new Raid()
    raid.area.guards = Array.from({ length: 6 }, (_, i) =>
      createGuard(i ? 700 + i * 25 : 160, raid.hero.y, -1),
    )
    raid.step(16, {})
    expect(raid.area.guards.filter((g) => g.alert)).toHaveLength(1)
    raid.hero.x = 800
    const first = raid.area.guards[0]
    for (let i = 0; i < 180; i++) raid.step(16, {})
    expect(first.alert).toBe(true)
    expect(raid.hero.x).toBeGreaterThan(600)
  })
  it('跨区域保留消耗，主动读档恢复入口，重复读档不会积累奖励', () => {
    const raid = new Raid()
    raid.hero.hp = 73
    raid.hero.arrows = 2
    raid.enter(1)
    raid.hero.hp = 1
    raid.area.guards[0].alert = true
    raid.area.captives[0].free = true
    raid.load()
    expect(raid.hero.hp).toBe(73)
    expect(raid.area.guards.some((g) => g.alert)).toBe(false)
    expect(raid.area.captives[0].free).toBe(false)
    raid.hero.arrows = 0
    raid.load()
    expect(raid.hero.arrows).toBe(2)
  })
  it('无需清场可从两区潜入救人并撤离', () => {
    const raid = new Raid()
    for (let i = 0; i < 30; i++) raid.step(16, { down: true, quiet: true })
    for (let i = 0; i < 800 && raid.area.id === 0; i++) raid.step(16, { right: true, quiet: true })
    expect(raid.area.id).toBe(1)
    for (const c of raid.area.captives) {
      while (raid.hero.x < c.x - 10 && raid.clock < 15000) raid.step(16, { quiet: true, right: true })
      for (let i = 0; i < 55; i++) raid.step(16, { rescue: true, quiet: true })
    }
    expect(raid.area.captives.every((c) => c.free)).toBe(true)
    for (let i = 0; i < 200; i++) raid.step(16, { quiet: true, right: true })
    expect(raid.state).toBe('won')
    expect(raid.seen).toBe(0)
    expect(raid.kills).toBe(0)
    expect(raid.area.guards.some((g) => g.alert)).toBe(false)
  })
  it('铁匠死亡不会锁住其他人的出口，人数在上限内', () => {
    const raid = new Raid()
    raid.enter(1)
    raid.area.captives[0].hp = 0
    raid.area.captives[1].free = true
    raid.area.captives[1].x = 847
    raid.hero.x = 940
    raid.step(16, { right: true })
    expect(raid.state).toBe('won')
    expect(makeArea(0).guards.length + makeArea(1).guards.length).toBeLessThanOrEqual(100)
  })
})
it('沿出生点一直向右冲会受阻，需观察掩体改变纵深', () => {
  const r = new Raid()
  for (let i = 0; i < 370; i++) r.step(16, { right: true })
  expect(r.area.id).toBe(0)
})
it('近战连击可以击倒斥候，不凭空补充消耗品', () => {
  const r = new Raid()
  r.area.guards = [createGuard(112, r.hero.y, -1)]
  for (let j = 0; j < 3; j++) for (let k = 0; k < 18; k++) r.step(16, { attack: k === 0 })
  expect(r.kills).toBe(1)
  expect(r.hero.arrows).toBe(5)
})
it('石头只引起查探，布夹有实际消耗，主动读档可复原', () => {
  const r = new Raid()
  const g = createGuard(284, r.hero.y, 1)
  r.area.guards = [g]
  for (let k = 0; k < 52; k++) r.step(16, { rock: k === 0 })
  expect(g.search).toBeGreaterThan(0)
  expect(g.alert).toBe(false)
  for (let k = 0; k < 35; k++) r.step(16, { trap: k === 0 })
  expect(r.hero.traps).toBe(1)
  r.load()
  expect(r.hero.traps).toBe(2)
  expect(r.traps).toHaveLength(0)
})

it('遭遇战后能继续潜行，救回同样三人会多耗两支箭', () => {
  const r = new Raid()
  const tick = (n: number, buttons: Parameters<Raid['step']>[1]) => {
    for (let i = 0; i < n; i++) r.step(16, buttons)
  }
  tick(15, { up: true })
  tick(1, { bow: true })
  tick(28, {})
  tick(1, { bow: true })
  tick(55, {})
  expect([r.kills, r.seen]).toEqual([1, 1])
  tick(57, { down: true, quiet: true })
  for (let n = 0; n < 800 && !r.area.id; n++) tick(1, { right: true, quiet: true })
  expect(r.area.id).toBe(1)
  expect(r.checkpoint.hero.arrows).toBe(3)
  for (const npc of r.area.captives) {
    for (let n = 0; n < 240 && r.hero.x < npc.x - 10; n++) tick(1, { quiet: true, right: true })
    tick(55, { quiet: true, rescue: true })
  }
  tick(205, { quiet: true, right: true })
  expect(r.state).toBe('won')
  expect([r.rescued.length, r.hero.arrows, r.seen]).toEqual([3, 3, 1])
})
