export interface Point {
  x: number
  y: number
}
export interface Body extends Point {
  dir: number
  moving: boolean
  hp: number
  hurt: number
}
export interface Cover extends Point {
  frame: number
}
export interface Input {
  left?: boolean
  right?: boolean
  up?: boolean
  down?: boolean
  quiet?: boolean
  rescue?: boolean
  attack?: boolean
  bow?: boolean
  rock?: boolean
  trap?: boolean
  dash?: boolean
  heal?: boolean
  jump?: boolean
}
export function body(x: number, y: number, dir = 1, hp = 100): Body {
  return { x, y, dir, hp, moving: false, hurt: 0 }
}
export function createGuard(x: number, y: number, dir: number) {
  return {
    ...body(x, y, dir, 30),
    home: { x, y },
    last: { x, y },
    alert: false,
    search: 0,
    stun: 0,
    swing: 0,
    cooldown: 0,
    patrol: dir,
  }
}
export function makeArea(id: number) {
  const guards = (
    id === 0
      ? [
          [334, 376, 1],
          [556, 417, -1],
          [799, 361, -1],
        ]
      : [
          [237, 370, 1],
          [490, 405, -1],
          [724, 363, 1],
          [854, 409, 1],
        ]
  ).map(([x, y, dir]) => createGuard(x, y, dir))
  const covers: Cover[] = (
    id === 0
      ? [
          [225, 410, 0],
          [385, 494, 1],
          [454, 355, 1],
          [679, 420, 0],
        ]
      : [
          [161, 413, 1],
          [368, 375, 0],
          [614, 413, 0],
          [801, 355, 1],
        ]
  ).map(([x, y, frame]) => ({ x, y, frame }))
  const captives = (
    id === 0
      ? []
      : [
          [319, 465],
          [552, 468],
          [765, 465],
        ]
  ).map(([x, y], i) => ({
    ...body(x, y, 1, i === 0 ? 70 : 40),
    name: ['铁匠', '织工', '老农'][i],
    free: false,
    progress: 0,
    down: 0,
  }))
  return { id, guards, covers, captives }
}
export type Area = ReturnType<typeof makeArea>
export type Guard = Area['guards'][number]
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function inRange(a: Point & { dir: number }, b: Point, reach: number) {
  const dx = (b.x - a.x) * a.dir
  return dx >= -10 && dx <= reach && Math.abs(b.y - a.y) < 22
}
export function blocked(a: Point, b: Point, covers: Point[]) {
  return covers.some((c) => {
    const dx = b.x - a.x,
      dy = b.y - a.y
    const t = Math.min(
      1,
      Math.max(0, ((c.x - a.x) * dx + 4 * (c.y - a.y) * dy) / (dx * dx + 4 * dy * dy || 1)),
    )
    return Math.hypot(a.x + dx * t - c.x, (a.y + dy * t - c.y) * 2) < 35
  })
}
export function canSee(g: Guard, p: Point, covers: Point[], quiet: boolean) {
  const dx = (p.x - g.x) * g.dir
  const range = quiet ? 116 : 202
  return (
    (distance(g, p) < 24 || (dx >= 0 && dx < range && Math.abs(g.y - p.y) < 14 + dx * 0.3)) &&
    !blocked(g, p, covers)
  )
}
function hits(x: number, y: number, covers: Cover[]) {
  return covers.some((c) => Math.abs(x - c.x) < 43 && Math.abs(y - c.y) < 19)
}
export function move(b: Body, dx: number, dy: number, covers: Cover[]) {
  const x = Math.min(943, Math.max(18, b.x + dx))
  const y = Math.min(494, Math.max(339, b.y + dy))
  b.moving = false
  if (x !== b.x && !hits(x, b.y, covers)) {
    b.x = x
    b.moving = true
  }
  if (y !== b.y && !hits(b.x, y, covers)) {
    b.y = y
    b.moving = true
  }
  if (dx) b.dir = Math.sign(dx)
}
export function approach(b: Body, goal: Point, speed: number, covers: Cover[]) {
  let dx = goal.x - b.x,
    dy = goal.y - b.y
  const obstacle = covers.find(
    (c) => Math.abs(c.x - b.x) < 47 && Math.abs(c.y - b.y) < 21 && (c.x - b.x) * dx > 0,
  )
  if (obstacle && Math.abs(obstacle.y - b.y) < 19)
    dy = (b.y >= obstacle.y ? 1 : -1) * Math.max(1, Math.abs(dx))
  const factor = Math.min(1, speed / (Math.hypot(dx, dy) || 1))
  move(b, dx * factor, dy * factor, covers)
}
