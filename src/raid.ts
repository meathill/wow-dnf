import {
  approach,
  blocked,
  body,
  canSee,
  distance,
  inRange,
  makeArea,
  move,
  type Body,
  type Guard,
  type Input,
  type Point,
} from './field.ts'
export { createGuard, canSee, inRange, makeArea } from './field.ts'
type Action = 'attack' | 'rock' | 'bow' | 'trap' | 'dash' | ''
function hunter() {
  return {
    ...body(62, 421),
    arrows: 5,
    traps: 2,
    bandages: 2,
    quiet: false,
    action: '' as Action,
    remaining: 0,
    combo: 0,
    window: 0,
    dodge: 0,
    immune: 0,
    air: 0,
  }
}
export interface Checkpoint {
  id: number
  hero: ReturnType<typeof hunter>
  kills: number
  seen: number
}
export class Raid {
  area = makeArea(0)
  hero = hunter()
  kills = 0
  seen = 0
  checkpoint: Checkpoint = { id: 0, hero: { ...this.hero }, kills: 0, seen: 0 }
  state: 'playing' | 'lost' | 'won' = 'playing'
  clock = 0
  shots: (Point & { vx: number; time: number; rock: boolean })[] = []
  sparks: (Point & { ttl: number; damage: number })[] = []
  traps: Point[] = []
  message = ''
  messageTime = 0
  get rescued() {
    return this.area.captives.filter((c) => c.free && c.hp > 0)
  }
  get nearby() {
    return this.area.captives.find((c) => !c.free && c.hp > 0 && distance(this.hero, c) < 58)
  }
  get danger() {
    return this.area.guards.filter((g) => g.alert && g.hp > 0)
  }
  get height() {
    return Math.round(Math.sin((this.hero.air / 540) * Math.PI) * 58)
  }
  note(s: string) {
    this.message = s
    this.messageTime = 1500
  }
  enter(id: number) {
    const { hp, arrows, traps, bandages } = this.hero
    this.checkpoint = {
      id,
      kills: this.kills,
      seen: this.seen,
      hero: { ...hunter(), y: 481, hp, arrows, traps, bandages },
    }
    this.load()
    this.note('抵达囚笼区 · 已保存')
  }
  load() {
    const { id, kills, seen, hero } = this.checkpoint
    this.hero = { ...hero }
    this.kills = kills
    this.seen = seen
    this.area = makeArea(id)
    this.state = 'playing'
    this.clock = 0
    this.sparks = []
    this.shots = []
    this.traps = []
    this.note('已读档 · 区域入口')
  }
  step(dt: number, input: Input) {
    if (this.state !== 'playing') return
    this.clock += dt
    this.messageTime -= dt
    this.sparks = this.sparks.filter((s) => (s.ttl -= dt) > 0)
    const p = this.hero
    for (const key of ['window', 'hurt', 'dodge', 'immune', 'air'] as const) p[key] = Math.max(0, p[key] - dt)
    this.control(dt, input)
    this.projectiles(dt)
    for (const g of this.area.guards) if (g.hp > 0) this.guard(g, dt)
    if (p.hp <= 0) {
      this.state = 'lost'
      return
    }
    this.follow(dt)
    if (p.x >= 932 && input.right) {
      if (!this.area.id) this.enter(1)
      else if (this.rescued.length || this.area.captives.every((c) => c.hp <= 0)) {
        if (this.rescued.every((c) => c.x > 732)) this.state = 'won'
        else this.note('等一等身后的村民')
      } else this.note('先靠近囚笼，按住 E 割绳')
    }
  }
  control(dt: number, i: Input) {
    const p = this.hero
    p.moving = false
    p.quiet = !!i.quiet
    const dx = Number(!!i.right) - Number(!!i.left),
      dy = Number(!!i.down) - Number(!!i.up)
    const c = this.nearby
    const rescue = i.rescue && c && !p.remaining && !p.hurt && !p.air
    for (const npc of this.area.captives) if (npc !== c || !rescue) npc.progress = 0
    if (rescue) {
      c.progress += dt
      if (c.progress >= 650) {
        c.free = true
        this.note(c.name + ' 已获救 · 向右撤离')
      }
      return
    }
    if (!p.remaining && !p.hurt) {
      const speed = ((p.quiet ? 102 : 190) * dt) / 1000 / (Math.hypot(dx, dy) || 1)
      move(p, dx * speed, dy * speed, this.area.covers)
      if (i.jump && !p.air) p.air = 540
      if (i.attack) {
        p.combo = p.window ? (p.combo + 1) % 3 : 0
        p.window = 510
        p.action = 'attack'
        p.remaining = p.combo === 2 ? 350 : 220
      } else if (i.dash && !p.dodge) {
        p.action = 'dash'
        p.remaining = 155
        p.dodge = 850
        p.immune = Math.max(p.immune, 160)
      } else if (i.rock) {
        p.action = 'rock'
        p.remaining = 350
      } else if (i.bow && p.arrows) {
        p.action = 'bow'
        p.remaining = 440
        p.arrows--
      } else if (i.trap && p.traps && !p.air) {
        p.action = 'trap'
        p.remaining = 520
        p.traps--
      } else if (i.heal && p.bandages && p.hp < 100) {
        p.bandages--
        p.hp = Math.min(100, p.hp + 35)
        this.note('包扎伤口')
      }
    }
    if (!p.action) return
    const prev = p.remaining
    p.remaining = Math.max(0, p.remaining - dt)
    const cross = (ms: number) => prev > ms && p.remaining <= ms
    if (p.action === 'dash') move(p, p.dir * dt * 0.48, dy * dt * 0.24, this.area.covers)
    if (p.action === 'attack' && cross(p.combo === 2 ? 260 : 140)) {
      for (const g of this.area.guards)
        if (g.hp > 0 && inRange(p, g, 72) && !blocked(p, g, this.area.covers))
          this.damage(g, [10, 12, 16][p.combo])
      this.noise(p, 115)
    }
    if (p.action === 'trap' && cross(110)) this.traps.push({ x: p.x, y: p.y })
    if ((p.action === 'rock' || p.action === 'bow') && cross(120)) {
      const rock = p.action === 'rock'
      this.shots.push({ x: p.x, y: p.y, vx: p.dir * (rock ? 0.4 : 0.54), time: rock ? 510 : 1500, rock })
    }
    if (!p.remaining) p.action = ''
  }
  noise(at: Point, radius: number) {
    for (const g of this.area.guards)
      if (!g.alert && distance(g, at) < radius) {
        g.last = { x: at.x, y: at.y }
        g.search = 2600
      }
  }
  alert(g: Guard) {
    if (!g.alert) {
      this.seen++
      g.alert = true
    }
    g.last = { x: this.hero.x, y: this.hero.y }
  }
  damage(g: Guard, n: number) {
    this.alert(g)
    g.hp = Math.max(0, g.hp - n)
    g.hurt = 160
    g.stun = 195
    g.swing = 0
    this.sparks.push({ x: g.x, y: g.y - 50, ttl: 280, damage: n })
    if (!g.hp) this.kills++
  }
  projectiles(dt: number) {
    this.shots = this.shots.filter((s) => {
      const before = { ...s }
      s.x += s.vx * dt
      s.time -= dt
      if (s.rock) {
        if (s.time <= 0) this.noise(s, 205)
        return s.time > 0
      }
      if (blocked(before, s, this.area.covers)) return false
      const target = this.area.guards.find(
        (g) => g.hp > 0 && Math.abs(g.x - s.x) < 19 && Math.abs(g.y - s.y) < 19,
      )
      if (target) {
        this.damage(target, 17)
        return false
      }
      return s.time > 0 && s.x >= 0 && s.x < 960
    })
  }
  guard(g: Guard, dt: number) {
    const p = this.hero,
      { covers } = this.area
    g.moving = false
    g.hurt = Math.max(0, g.hurt - dt)
    g.cooldown -= dt
    g.stun -= dt
    if (g.stun > 0) return
    const trap = this.traps.findIndex((t) => distance(t, g) < 22)
    if (trap >= 0) {
      this.traps.splice(trap, 1)
      this.damage(g, 21)
      g.stun = 1200
      return
    }
    if (g.swing > 0) {
      const before = g.swing
      g.swing = Math.max(0, g.swing - dt)
      if (before > 230 && g.swing <= 230) {
        for (const target of [p, ...this.rescued]) {
          if (
            !inRange(g, target, 65) ||
            blocked(g, target, covers) ||
            (target === p && (p.immune || this.height > 30))
          )
            continue
          target.hp = Math.max(0, target.hp - 12)
          target.hurt = 175
          this.sparks.push({ x: target.x, y: target.y - 40, damage: -12, ttl: 280 })
          if (target === p) p.immune = 800
        }
      }
      return
    }
    const visible =
      canSee(g, p, covers, p.quiet) || (g.alert && distance(g, p) < 95 && !blocked(g, p, covers))
    if (visible) this.alert(g)
    g.search = Math.max(0, g.search - dt)
    if (g.alert || g.search) {
      if (visible && Math.abs(p.y - g.y) < 19 && Math.abs(g.x - p.x) < 51) {
        g.dir = Math.sign(p.x - g.x) || g.dir
        if (g.cooldown <= 0) {
          g.swing = 550
          g.cooldown = 1080
          this.noise(g, 122)
        }
      } else if (distance(g, g.last) > 3) approach(g, g.last, dt * (g.alert ? 0.104 : 0.073), covers)
      else g.dir = Math.floor(this.clock / 940) % 2 ? 1 : -1
      return
    }
    const target = { x: g.home.x + 64 * g.patrol, y: g.home.y }
    if (distance(g, target) < 3) g.patrol *= -1
    else approach(g, target, dt * 0.043, covers)
  }
  follow(dt: number) {
    let leader: Body = this.hero
    for (const c of this.rescued) {
      c.hurt = Math.max(0, c.hurt - dt)
      c.moving = false
      if (distance(c, leader) > 43) approach(c, leader, dt * 0.209, this.area.covers)
      leader = c
    }
  }
}
