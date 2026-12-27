import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const read = (path: string) => readFileSync('dist/' + path, 'utf8')
const encode = (path: string, type: string) =>
  'data:' + type + ';base64,' + readFileSync('dist/' + path).toString('base64')
const files = readdirSync('dist/assets').filter((f) => /\.(wav|png)$/.test(f))
const media = Object.fromEntries(
  files.map((f) => [f, encode('assets/' + f, f.endsWith('.png') ? 'image/png' : 'audio/wav')]),
)
const license = readFileSync('node_modules/phaser/LICENSE.md', 'utf8')
let html = read('index.html')
const entry = html.match(/<script [^>]*src="\/([^"]+)"><\/script>/)
const style = html.match(/<link rel="stylesheet" [^>]*href="\/([^"]+)"[^>]*>/)
if (!entry || !style) throw Error('找不到 Vite 入口')
const code = read(entry[1]).replaceAll(/<\/script/gi, '<\\/script')
html = html
  .replace(entry[0], '')
  .replace(style[0], () => '<style>' + read(style[1]) + '</style>')
  .replaceAll('/hunter.png', encode('hunter.png', 'image/png'))
  .replace(
    '</body>',
    () =>
      '<script type="application/json" id="media">' +
      JSON.stringify(media) +
      '</script>\n<script type="module">' +
      code +
      '</script>\n<!-- ' +
      license +
      ' -->\n</body>',
  )
writeFileSync('dist/night-rescue.html', html)
