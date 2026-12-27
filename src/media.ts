// 离线版由打包脚本内嵌资源，网页版本由浏览器独立缓存。
const embedded = document.getElementById('media')
const assets: Record<string, string> = JSON.parse(embedded?.textContent ?? '{}')
export function media(name: string) {
  return assets[name] ?? '/assets/' + name
}
