import { buildSync } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
const root = fileURLToPath(new URL('../', import.meta.url))
const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')
const js = buildSync({
  absWorkingDir: root,
  entryPoints: ['guide/manual.ts'],
  bundle: true,
  write: false,
  platform: 'browser',
  target: 'es2022',
  minify: true,
  charset: 'utf8',
}).outputFiles[0].text
// File URLs can open as JSON instead of honoring "download". Inline only the
// three linked examples, byte-for-byte, so no fetch or file permissions are needed.
const html = read('manual.html').replace(/href="examples\/([^"/\\]+\.json)" download/g, (_, name) => {
  const data = readFileSync(path.join(root, 'examples', name)).toString('base64')
  return 'href="data:application/json;base64,' + data + '" download="' + name + '"'
})
if (!html.includes('/*BOOK_STYLE*/') || !html.includes('/*BOOK_SCRIPT*/'))
  throw Error('Missing handbook template placeholders')
writeFileSync(
  new URL('../玩家手册.html', import.meta.url),
  html
    .replace('/*BOOK_STYLE*/', () => read('manual.css'))
    .replace('/*BOOK_SCRIPT*/', () => js.replace(/<\/script/gi, '<\\/script'))
)
console.log('玩家手册.html 已生成')
