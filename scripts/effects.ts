import { writeFileSync } from 'node:fs'
const RATE = 24000
// 冲击声共用一个下扫包络，金属感由短噪声和不谐波控制。
const EFFECTS = {
  hit: [220, 55, 0.18, 0.72, 0.012],
  cut: [920, 130, 0.115, 0.14, 0.085],
  bow: [680, 120, 0.17, 0.35, 0.035],
  trap: [1280, 176, 0.16, 0.5, 0.021],
  warn: [235, 107, 0.27, 0.55, 0.07],
  rescue: [430, 965, 0.22, 0.54, 0.014],
}
let seed = 176
for (const [name, [start, end, seconds, tonal, burst]] of Object.entries(EFFECTS)) {
  const n = Math.round(seconds * RATE),
    wav = Buffer.alloc(44 + 2 * n)
  wav.write('RIFF')
  wav.writeUInt32LE(36 + n * 2, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(RATE, 24)
  wav.writeUInt32LE(RATE * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(2 * n, 40)
  let phase = 0,
    low = 0
  for (let j = 0; j < n; j++) {
    const t = j / RATE,
      q = j / n
    seed = (seed * 16807) % 2147483647
    low += 0.62 * (seed / 1073741824 - 1 - low)
    phase += (2 * Math.PI * (end + (start - end) * (1 - q) ** 5)) / RATE
    const noise = low * Math.max(0, 1 - t / burst)
    const tone = (Math.sin(phase) + 0.18 * Math.sin(phase * 2.03)) * tonal
    const sample = Math.tanh(1.4 * (tone + noise)) * Math.min(1, t * 1200) * (1 - q) ** 3
    wav.writeInt16LE(Math.round(sample * 31500), 44 + j * 2)
  }
  writeFileSync('public/assets/' + name + '.wav', wav)
}
