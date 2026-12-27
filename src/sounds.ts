import { media } from './media.ts'
import type { Raid } from './raid.ts'

const bank = new Map<string, HTMLAudioElement>()
let muted = false
export function toggleSound() {
  muted = !muted
  return muted
}
function play(key: string, combo = 0) {
  if (muted) return
  let clip = bank.get(key)
  if (!clip) {
    clip = new Audio(media(key + '.wav'))
    bank.set(key, clip)
  }
  clip.currentTime = 0
  clip.volume = 0.4 * 10 ** (-Math.random() * 0.1)
  clip.preservesPitch = false
  clip.playbackRate = 2 ** ((2 * Math.min(combo, 6) + 0.16 * Math.random() - 0.08) / 12)
  void clip.play().catch(() => {})
}
export function watch(raid: Raid) {
  const { hero, seen, area } = raid
  const last = raid.sparks.at(-1),
    action = hero.action,
    freed = raid.rescued.length
  return () => {
    if (area !== raid.area) return
    if (raid.seen > seen) play('warn')
    if (raid.rescued.length > freed) play('rescue')
    if (raid.sparks.length && last !== raid.sparks.at(-1)) play('hit', hero.combo)
    if (hero.action !== action && hero.action)
      play(hero.action === 'trap' ? 'trap' : hero.action === 'bow' ? 'bow' : 'cut')
  }
}
