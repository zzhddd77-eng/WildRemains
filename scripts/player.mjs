/** Produce a deterministic, dependency-free Windows player ZIP from an explicit allow-list. */
import { readFileSync, mkdirSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { zipSync, unzipSync } from 'fflate'

process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const read = (f) => readFileSync(f, 'utf8')
const version = JSON.parse(read('package.json')).version
const examples = ['白帆湾-第二天', '松风小楼-第一天', '白石溪农庄-第四天'].map((n) => 'examples/' + n + '.json')
const shots = [
  '02-海岸营地',
  '08-木屋避雨',
  '09-玄武岩洞',
  '10-水下',
  '17-松风小楼',
  '18-外楼梯',
  '19-二楼卧室',
  '43-农庄暮色',
].map((n) => 'screenshots/' + n + '.jpg')
const paths = [
  'index.html',
  'dist/index.html',
  '启动游戏.cmd',
  '玩家手册.html',
  'THIRD_PARTY_NOTICES.txt',
  ...(existsSync('LICENSE') ? ['LICENSE'] : []),
  ...examples,
  ...shots,
]
const handbook = read('玩家手册.html'),
  game = read('dist/index.html')
assert.deepEqual(readdirSync('dist'), ['index.html'])
assert(!game.includes('inspectIsland') && !/<script[^>]+\bsrc=/i.test(game))
assert(game.includes('v' + version) && handbook.includes('v' + version))
assert(game.includes(read('THIRD_PARTY_NOTICES.txt').trim()))
for (const match of handbook.matchAll(/screenshots\/([^'"()<>]+\.(?:png|jpg))/g))
  assert(shots.includes(match[0]), match[0])
for (const file of examples) assert(handbook.includes(readFileSync(file).toString('base64')))
const files = Object.fromEntries(paths.map((f) => ['WildRemains/' + f, readFileSync(f)]))
files['WildRemains/开始前请读.txt'] = Buffer.from(
  '\ufeff' + read('docs/PLAYER.txt').replaceAll('{VERSION}', version).replace(/\r?\n/g, '\r\n')
)
// The archive date describes no player or machine, and is stable across builds.
const bytes = zipSync(files, { level: 6, mtime: new Date(2000, 0, 1) })
const unpacked = unzipSync(bytes)
assert.deepEqual(Object.keys(unpacked).sort(), Object.keys(files).sort())
for (const [key, data] of Object.entries(files)) assert(data.equals(unpacked[key]), key)
const name = `WildRemains-v${version}-Windows.zip`
const hash = createHash('sha256').update(bytes).digest('hex')
mkdirSync('artifacts', { recursive: true })
writeFileSync('artifacts/' + name, bytes)
writeFileSync('artifacts/' + name + '.sha256', hash + '  ' + name + '\n')
console.log(name, bytes.length, 'bytes,', Object.keys(files).length, 'verified entries, SHA-256', hash)
