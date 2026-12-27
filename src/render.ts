import { media } from './media.ts'
import Phaser from 'phaser'
import type { Body, Guard } from './field.ts'
import type { Raid } from './raid.ts'
const { Math: PM } = Phaser
export function preload(scene: Phaser.Scene) {
  for (const name of ['camp', 'prison']) scene.load.image(name, media(name + '.png'))
  for (const name of ['hunter', 'guard', 'archer', 'civilians', 'props', 'flames']) {
    scene.load.spritesheet(name, media(name + '.png'), { frameWidth: 96, frameHeight: 96 })
  }
}
export class Paint {
  scene: Phaser.Scene
  ground: Phaser.GameObjects.Graphics
  fx: Phaser.GameObjects.Graphics
  images: Phaser.GameObjects.Image[] = []
  labels: Phaser.GameObjects.Text[] = []
  index = 0
  count = 0
  time = 0
  constructor(scene: Phaser.Scene) {
    this.scene = scene
    this.ground = scene.add.graphics().setDepth(0)
    this.fx = scene.add.graphics().setDepth(900)
  }
  image(name: string, frame: number, x: number, y: number, size: number, depth = y) {
    const sprite = (this.images[this.index] ??= this.scene.add.image(0, 0, name))
    this.index++
    return sprite
      .setVisible(true)
      .setTexture(name, frame)
      .setPosition(Math.round(x), Math.round(y))
      .setOrigin(0.5, 94 / 96)
      .setScale(size / 96)
      .setDepth(depth)
      .setAlpha(1)
      .clearTint()
      .setFlipX(false)
      .setAngle(0)
  }
  text(value: string, x: number, y: number, color = '#ffe4a2', size = 15) {
    const label = (this.labels[this.count] ??= this.scene.add
      .text(0, 0, '', {
        fontFamily: '"PingFang SC",sans-serif',
        fontStyle: 'bold',
        stroke: '#0b0c19',
        strokeThickness: 4,
        resolution: 2,
      })
      .setOrigin(0.5, 1)
      .setDepth(1000))
    this.count++
    label.setPosition(Math.round(x), Math.round(y)).setVisible(true).setText(value).setColor(color)
    if (label.style.fontSize !== size + 'px') label.setFontSize(size)
  }
  shadow(x: number, y: number, w = 58) {
    this.ground
      .fillStyle(0x0a0916, 0.48)
      .fillEllipse(x, y, w, 13)
      .fillStyle(0x090715, 0.46)
      .fillEllipse(x, y, w * 0.69, 7)
  }
  actor(b: Body, key: string, frame: number, scale: number, z = 0) {
    this.shadow(b.x, b.y, b.hp <= 0 ? 83 : 55)
    const f = this.image(key, frame, b.x, b.y - z, scale, b.y).setFlipX(b.dir < 0)
    if (b.hurt > 60) f.setTintFill(0xffd8a8)
    if (b.hp <= 0) f.setAlpha(0.65).setDepth(5)
    return f
  }
  fire(x: number, y: number) {
    this.shadow(x, y, 52)
    const t = Math.floor((x + this.time) / 118) % 4
    this.image('props', 4, x, y, 48)
    this.image('flames', t, x, y - 24, 58, y + 0.2)
    for (let i = 1; i <= 12; i++) {
      const dy = (this.time * 0.038 + i * 11) % 105
      this.fx
        .fillStyle(i % 2 ? 0xffc858 : 0xf96c30, 0.9 - dy * 0.008)
        .fillRect(x + Math.sin(dy * i * 0.02) * 15 - dy * 0.07, y - 32 - dy, 2, 2)
    }
    this.ground.fillStyle(0xff8833, 0.09).fillEllipse(x, y, 120 + 3 * t, 27)
  }
  drawGuard(g: Guard) {
    const walk = Math.floor(this.time / (g.alert ? 96 : 170)) % 4
    const frame = !g.hp
      ? 15
      : g.hurt
        ? 13
        : g.stun > 0
          ? 14
          : g.swing > 230
            ? 8
            : g.swing > 150
              ? 9
              : g.swing > 80
                ? 10
                : g.swing
                  ? 11
                  : g.moving
                    ? walk + (g.alert ? 4 : 0)
                    : 12
    const guard = this.actor(g, 'guard', frame, 115)
    if (!g.hp) return
    const y = g.y - 91
    if (g.alert) {
      this.fx.fillStyle(0x1a0d19).fillRect(g.x - 22, y, 44, 6)
      this.fx.fillStyle(0xf46d4e).fillRect(g.x - 21, y + 1, (42 * g.hp) / 30, 4)
      this.text('!', g.x, y - 2, '#ff754e', 20)
    } else if (g.search) this.text('?', g.x, y, '#ffe790', 20)
    if (g.swing > 230) {
      guard.setTint(0xff9977)
      this.ground.fillStyle(0xff5438, 0.3).fillEllipse(g.x + g.dir * 35, g.y, 70, 32)
    }
  }
  drawHero(raid: Raid) {
    const p = raid.hero
    const walk = p.moving ? Math.floor(this.time / (p.quiet ? 147 : 98)) % 4 : 0
    let key = p.quiet ? 'archer' : 'hunter'
    let frame = p.quiet ? walk : p.moving ? 4 + walk : 12
    if (p.air) {
      key = 'hunter'
      frame = 6
    }
    if (p.action === 'attack') {
      key = 'hunter'
      const a = p.remaining - (p.combo === 2 ? 120 : 0)
      frame = a > 140 ? 8 : a > 80 ? 9 + (p.combo % 2) : a > 30 ? 10 : 11
    } else if (p.action === 'dash') {
      key = 'archer'
      frame = 2
    } else if (p.action === 'bow') {
      key = 'archer'
      frame = 4 + PM.Clamp(3 - Math.floor(p.remaining / 110), 0, 3)
    } else if (p.action === 'rock') {
      key = 'archer'
      frame = 8 + PM.Clamp(3 - Math.floor(p.remaining / 88), 0, 3)
    } else if (p.action === 'trap') {
      key = 'archer'
      frame = 12 + PM.Clamp(3 - Math.floor(p.remaining / 134), 0, 3)
    } else if (raid.nearby?.progress) {
      key = 'hunter'
      frame = 14
    }
    if (p.hurt || !p.hp) {
      key = 'hunter'
      frame = p.hp ? 13 : 15
    }
    const hero = this.actor(p, key, frame, key === 'archer' ? 87 : 102, raid.height)
    if (p.immune > 0 && Math.floor(this.time / 80) % 2) hero.setAlpha(0.6)
    this.ground.lineStyle(2, 0x5eedcc, 0.87).strokeEllipse(p.x, p.y, 52, 12)
    if (p.hp && raid.clock < 3800) this.text('▼', p.x, p.y - 80 - raid.height, '#67f5dc', 13)
  }
  draw(raid: Raid) {
    this.index = 0
    this.count = 0
    this.time = raid.clock
    const { hero: p, area: a } = raid
    this.fx.clear()
    this.ground.clear()
    this.image(a.id ? 'prison' : 'camp', 0, 480, 270, 96, -1).setOrigin(0.5)
    for (const o of a.covers) {
      this.shadow(o.x, o.y, 95)
      const prop = this.image('props', o.frame, o.x, o.y, 93)
      if (
        [p, ...a.guards, ...a.captives].some((b) => b.y < o.y && o.y - b.y < 95 && Math.abs(b.x - o.x) < 58)
      )
        prop.setAlpha(0.47)
    }
    this.image('props', 3, 56, 347, 117)
    this.image('props', 5, 902, 362, 77)
    this.fire(110, 356)
    this.fire(a.id ? 460 : 611, 341)
    this.image('props', 7, 911, 435, 55)
    this.text(a.id ? '撤离 ›' : '囚笼区 ›', 909, 378)
    for (const trap of raid.traps) this.image('props', 8, trap.x, trap.y, 40, 3)
    for (const [i, c] of a.captives.entries()) {
      this.image('props', 2, [319, 552, 765][i], 478, 104, 10).setAlpha(0.86)
      if (c.hp <= 0) continue
      const walking = c.moving ? 2 + (Math.floor(this.time / 130) % 2) : 1
      this.actor(c, 'civilians', i * 4 + (c.free ? walking : 0), 78)
      if (!c.free) {
        const near = c === raid.nearby
        this.text(near ? '按住 E · 割绳' : c.name, c.x, c.y - 54, near ? '#fff3bd' : '#ffd592', 14)
        this.fx.fillStyle(0x70f6c3).fillRect(c.x - 28, c.y - 56, (56 * c.progress) / 650, 4)
      } else this.text('◆', c.x, c.y - 69, '#77ecd8', 11)
    }
    for (const g of a.guards) this.drawGuard(g)
    this.drawHero(raid)
    for (const s of raid.shots) {
      if (s.rock)
        this.fx.fillStyle(0xfadc93).fillCircle(s.x, s.y - 6 - 78 * Math.sin((Math.PI * s.time) / 510), 4)
      else this.fx.lineStyle(3, 0xfdd086).lineBetween(s.x - Math.sign(s.vx) * 29, s.y - 48, s.x, s.y - 48)
    }
    for (const s of raid.sparks) {
      this.image('flames', 7 - Math.min(3, Math.floor(s.ttl / 70)), s.x, s.y, 66, 999).setOrigin(0.5)
      this.text(
        String(-Math.abs(s.damage)),
        s.x + 17,
        s.y - 39 + s.ttl * 0.08,
        s.damage < 0 ? '#ff7958' : '#ffe999',
        19,
      )
    }
    for (let i = this.index; i < this.images.length; i++) this.images[i].setVisible(false)
    for (let i = this.count; i < this.labels.length; i++) this.labels[i].setVisible(false)
  }
}
