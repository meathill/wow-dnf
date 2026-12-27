import Phaser from 'phaser'
import { toggleSound, watch } from './sounds.ts'
import { Raid } from './raid.ts'
import type { Input } from './field.ts'
import { Paint, preload } from './render.ts'
import './style.css'

const el = (id: string) => document.getElementById(id)!
const SAVE_KEY = 'embers.night.v1'
const controls = [
  ['WASD', '走位'],
  ['Shift', '潜行'],
  ['J', '短刀'],
  ['K', '射箭'],
  ['F', '投石'],
  ['Q', '布夹'],
  ['E', '营救'],
  ['Space', '闪避'],
  ['H', '包扎'],
  ['R', '读档'],
  ['Esc', '暂停'],
  ['L', '跳跃'],
]
const keymap: Record<string, keyof Input> = {
  KeyJ: 'attack',
  KeyK: 'bow',
  KeyF: 'rock',
  KeyQ: 'trap',
  Space: 'dash',
  KeyH: 'heal',
  KeyL: 'jump',
}
const held = new Set<string>()
let actions: Input = {}
let raid = new Raid()
let paused = false
let dialog = ''
let canResume = false
const bindings = controls.map(([key, name]) => '<span><kbd>' + key + '</kbd>' + name + '</span>')
el('keys').innerHTML = bindings.slice(0, 11).join('')
el('instructions').innerHTML = bindings.join('')
function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(raid.checkpoint))
  } catch {
    raid.note('本次存档仅在当前页面有效')
  }
}
function resume() {
  paused = false
  dialog = ''
  el('overlay').hidden = true
  held.clear()
  actions = {}
  el('pause').blur()
}
function showDialog() {
  const mode = raid.state === 'playing' ? 'pause' : raid.state
  if (dialog === mode) return
  dialog = mode
  const won = mode === 'won'
  el('overlay').hidden = false
  el('resume').hidden = mode !== 'pause'
  el('instructions').hidden = mode !== 'pause'
  el('eyebrow').textContent = '余火　 /　第三夜'
  el('headline').textContent =
    mode === 'pause' ? '行动暂停' : won ? (raid.rescued.length ? '穿过夜色' : '空手而归') : '倒在火光中'
  el('detail').textContent =
    mode === 'pause'
      ? 'M 开关音效。按住 Shift 放轻脚步，F 投石引开守卫。靠近俘虏按住 E 割绳。被发现后仍可继续营救，从右侧撤离。'
      : won
        ? '带回 ' +
          raid.rescued.length +
          ' 名幸存者　·　惊动 ' +
          raid.seen +
          ' 名哨兵　·　击倒 ' +
          raid.kills +
          ' 人。' +
          (raid.rescued.some((c) => c.name === '铁匠')
            ? '铁匠活了下来，明天有人能修刀了。'
            : '营地里少了铁匠的锤声。')
        : '区域入口的存档还在。试试从巡逻兵身后绕过，或用兽夹拖住追兵。'
}
function toggle() {
  if (raid.state !== 'playing') return
  if (paused) resume()
  else {
    paused = true
    showDialog()
  }
}
function load() {
  raid.load()
  resume()
}
el('load').onclick = load
el('resume').onclick = resume
el('restart').onclick = () => {
  raid = new Raid()
  save()
  resume()
}
el('pause').onclick = toggle
function set(id: string, v: string) {
  if (el(id).textContent !== v) el(id).textContent = v
}
function hud() {
  const p = raid.hero,
    n = raid.danger.length
  set('zone', raid.area.id ? '03 · 囚笼区' : '03 · 前哨外围')
  set(
    'objective',
    raid.area.id ? '营救村民  ' + raid.rescued.length + ' / 3　向右撤离' : '避开巡逻，向右进入囚笼区',
  )
  set('health', p.hp + ' / 100')
  el('hp').style.width = p.hp + '%'
  set('items', '箭矢 ' + p.arrows + '　 兽夹 ' + p.traps + '　 绷带 ' + p.bandages)
  set('message', raid.messageTime > 0 ? raid.message : '')
  const investigate = raid.area.guards.some((g) => !g.alert && g.search)
  set('status', n ? '!  警戒 × ' + n : investigate ? '？ 查探中' : p.quiet ? '◆ 潜行中' : '◆ 未暴露')
  el('status').style.color = n ? '#ff8761' : investigate ? '#ffdc85' : '#86edce'
}
function inputs(): Input {
  const down = (...keys: string[]) => keys.some((key) => held.has(key))
  const out = {
    ...actions,
    left: down('KeyA', 'ArrowLeft'),
    right: down('KeyD', 'ArrowRight'),
    up: down('KeyW', 'ArrowUp'),
    down: down('KeyS', 'ArrowDown'),
    quiet: down('ShiftLeft', 'ShiftRight'),
    rescue: down('KeyE'),
  }
  actions = {}
  return out
}
class Night extends Phaser.Scene {
  paint!: Paint
  preload() {
    preload(this)
  }
  create() {
    this.paint = new Paint(this)
    try {
      const checkpoint = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null')
      if (checkpoint?.id === 1 && checkpoint.hero?.hp > 0) {
        raid.checkpoint = checkpoint
        raid.load()
        canResume = true
      }
    } catch {
      raid = new Raid()
    }
    if (!canResume) save()
    this.paint.draw(raid)
    hud()
    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.altKey || e.ctrlKey) return
      if (['Space', 'ArrowDown', 'ArrowRight', 'ArrowLeft', 'ArrowUp'].includes(e.code)) e.preventDefault()
      if (e.repeat) return
      if (e.code === 'Escape') {
        toggle()
        return
      }
      if (e.code === 'KeyM') {
        raid.note(toggleSound() ? '音效已关闭' : '音效已开启')
        return
      }
      if (e.code === 'KeyR') {
        load()
        return
      }
      if (paused || raid.state !== 'playing') return
      held.add(e.code)
      if (keymap[e.code]) actions[keymap[e.code]] = true
    })
    window.addEventListener('keyup', (e) => held.delete(e.code))
    window.addEventListener('blur', () => {
      held.clear()
      actions = {}
    })
  }
  update(_time: number, delta: number) {
    if (paused || raid.state !== 'playing') return
    const cues = watch(raid)
    const start = raid.area.id
    let remaining = Math.min(delta, 80)
    while (remaining > 0) {
      const step = Math.min(remaining, 16)
      raid.step(step, inputs())
      remaining -= step
    }
    cues()
    if (raid.area.id !== start) save()
    this.paint.draw(raid)
    hud()
    if (String(raid.state) !== 'playing') showDialog()
  }
}
new Phaser.Game({
  type: Phaser.CANVAS,
  scene: Night,
  width: 960,
  height: 540,
  parent: 'game',
  backgroundColor: '#090e1c',
  pixelArt: true,
  roundPixels: true,
  audio: { noAudio: true },
  banner: false,
})
