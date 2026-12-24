/** Public checkout validation after build, guide and report. No private logs required. */
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '..')
const read = (s) => fs.readFileSync(path.resolve(root, s), 'utf8')
const json = (s) => JSON.parse(read(s))
const list = (dir) => fs.readdirSync(path.resolve(root, dir))
let links = 0
function link(from, raw) {
  const [url, anchor] = raw.split('#')
  if (raw.includes('$' + '{')) return
  if (from.endsWith('.md') && /^https:\/\//.test(url)) {
    new URL(url)
    return
  }
  assert(!/^(?:[a-z]+:|\/\/)/i.test(url) || /^data:/i.test(url), from + ' nonlocal link ' + url)
  if (/^data:/.test(url)) return
  const target = path.resolve(root, path.dirname(from), decodeURIComponent(url) || path.basename(from))
  assert(!path.relative(root, target).startsWith('..'), from + ' path ' + target)
  assert(fs.existsSync(target), from + ' missing ' + target)
  const pieces = path.relative(root, target).split(path.sep).filter(Boolean)
  let dir = root
  for (const name of pieces) {
    assert(fs.readdirSync(dir).includes(name), 'case-sensitive path ' + raw + ' in ' + from)
    dir = path.join(dir, name)
  }
  if (anchor && target.endsWith('.md')) {
    const headings = Array.from(read(target).matchAll(/^#{1,6} (.*)$/gm), (m) =>
      m[1]
        .toLowerCase()
        .trim()
        .replace(/[^\p{L}\p{N} -]/gu, '')
        .replace(/ /g, '-')
    )
    assert(headings.includes(decodeURIComponent(anchor)), from + ' missing heading ' + anchor)
  }
  if (anchor && anchor !== 'top' && target.endsWith('.html')) {
    const page = read(target)
    assert(
      page.includes('id="' + anchor + '"') || page.includes("id='" + anchor + "'"),
      'missing anchor ' + anchor + ' in ' + target
    )
  }
  links++
}
for (const dir of ['.', 'examples', 'screenshots', 'docs', 'docs/releases']) {
  for (const file of list(dir).filter((x) => x.endsWith('.md'))) {
    const rel = path.join(dir, file),
      doc = read(rel)
    assert(!doc.includes('\ufffd'), rel)
    for (const m of doc.matchAll(/\b(?:href|src)="([^"]+)"/gi)) link(rel, m[1])
    for (const m of doc.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) link(rel, m[1])
  }
}
for (const file of ['index.html', '玩家手册.html', '实机图集.html', '测试图表.html', 'dist/index.html']) {
  const raw = read(file)
  const html = raw.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  assert(!raw.includes('\ufffd'), file)
  for (const m of html.matchAll(/\b(?:href|src)="([^"]+)"/gi)) link(file, m[1])
  for (const m of html.matchAll(/url\(['"]?([^)'"\s]+)['"]?\)/gi)) link(file, m[1])
  assert(!/<script\b[^>]*\bsrc=/i.test(raw), file + ' external script')
}
const entry = read('index.html')
assert(entry.includes('href="./dist/index.html"') && entry.includes('location.replace('))
assert(read('src/shell.html').includes('src="./src/main.ts"'))
const dist = read('dist/index.html')
assert(!dist.includes("location.replace(document.getElementById('start')"), 'redirect included in build')
assert.deepEqual(list('dist'), ['index.html'])
assert(!dist.includes('inspectIsland') && !dist.includes('localhost:') && !dist.includes('127.0.0.1:'))
assert(dist.includes('WILD REMAINS') && dist.includes('class="capitals"'))
assert(dist.includes('单人模式　v' + json('package.json').version))
assert.equal((dist.match(/<script type="module">/g) || []).length, 1)
assert(!/<link[^>]+href="(?!data:)/i.test(dist))
assert(dist.includes('WebGL') && dist.includes('荒野余生'))
assert(dist.includes(read('THIRD_PARTY_NOTICES.txt').trim()))
const manifest = json('package.json')
assert.deepEqual(
  Object.keys(manifest.dependencies),
  ['three'],
  'Review runtime licenses after adding a library'
)
assert.equal(json('node_modules/three/package.json').version, manifest.dependencies.three)
const normalized = (s) => s.replaceAll('\r\n', '\n').trim()
assert(normalized(read('THIRD_PARTY_NOTICES.txt')).includes(normalized(read('node_modules/three/LICENSE'))))
const launch = read('启动游戏.cmd')
assert(/^[\x09\x0d\x0a\x20-\x7e]+$/.test(launch))
assert(!/([^\r])\n/.test(launch), 'launcher line endings')
assert(launch.includes('%~dp0dist\\index.html'))
assert.equal(launch.match(/start "" [^\r\n]*"%GAME%"/g)?.length, 3)
const album = read('实机图集.html')
const shots = list('screenshots').filter((s) => /\.(png|jpg)$/.test(s))
assert.equal(shots.length, 45)
for (const shot of shots) {
  const file = path.join(root, 'screenshots', shot)
  const bytes = fs.readFileSync(file)
  assert(bytes.length > 30000, shot)
  if (shot.endsWith('.png')) assert.equal(bytes.readUInt32BE(0), 0x89504e47)
  else assert.equal(bytes.readUInt16BE(0), 0xffd8)
  assert(album.includes(shot), shot + ' missing from gallery')
}
for (const [key, n] of [
  ['白帆湾-第二天', 6],
  ['松风小楼-第一天', 8],
]) {
  const w = json('examples/' + key + '.json')
  assert.equal(w.seed, 7124)
  assert.equal(w.pieces.find((q) => q.kind === 'chest').items.find((q) => q?.id === 'bark').n, n)
  assert.equal(w.bag.length, 45)
}
const farm = json('examples/白石溪农庄-第四天.json')
assert.equal(farm.seed, 7124)
assert.equal(farm.name, '白石溪农庄')
assert.equal(farm.bag.length, 45)
assert.deepEqual(
  farm.bag.slice(0, 9).map((o) => o.id),
  ['ironaxe', 'pick', 'rod', 'bottle', 'grain', 'seed', 'carrot', 'bread', 'water']
)
assert.deepEqual(
  farm.pieces.filter((q) => q.kind === 'farm').map((q) => [q.plant, q.growth]),
  [
    ['grain', 1],
    ['seed', 1],
  ]
)
assert(farm.pieces.some((q) => q.id === farm.home && q.kind === 'bed'))
assert(farm.pieces.some((q) => q.lit && q.kind === 'fire'))
assert.equal(farm.pieces.find((q) => q.kind === 'chest').items.filter(Boolean).length, 6)
const handbook = read('玩家手册.html')
const examples = list('examples').filter((f) => f.endsWith('.json'))
assert.equal(examples.length, 3)
assert.equal(new Set(examples.map((f) => json('examples/' + f).id)).size, 3)
for (const f of examples) {
  const data = fs.readFileSync(path.join(root, 'examples', f)).toString('base64')
  assert(
    handbook.includes('data:application/json;base64,' + data + '" download="' + f + '"'),
    'outdated download ' + f
  )
}

assert(handbook.includes('单人离线版 v' + json('package.json').version))
for (const file of [
  'CONTRIBUTING.md',
  'CHANGELOG.md',
  'README.md',
  'README_EN.md',
  'KNOWN_ISSUES.md',
  'ROADMAP.md',
  'docs/releases/v' + json('package.json').version + '.md',
  'docs/LICENSING.md',
  'docs/PAGES.md',
  'TESTS.md',
]) {
  assert(read(file).trim().length > 170, file)
}
for (const key of [
  'README.md',
  'README_EN.md',
  'docs/PLAYER.txt',
  'docs/releases/v' + json('package.json').version + '.md',
]) {
  for (const credit of ['赵子涵', 'OpenAI Codex', 'ChatGPT'])
    assert(read(key).includes(credit), key + ' missing ' + credit)
}
const photoHashes = new Set()
for (const file of [
  ...shots.map((n) => 'screenshots/' + n),
  'docs/media/wolf-hit.jpg',
  'docs/media/torch-warmth.jpg',
]) {
  const b = fs.readFileSync(path.join(root, file))
  assert(!['Exif\0\0', 'eXIf', 'xmpmeta', 'iTXt'].some((tag) => b.includes(tag)), file + ' review metadata')
  const digest = require('node:crypto').createHash('sha256').update(b).digest('hex')
  assert(!photoHashes.has(digest), 'duplicate image ' + file)
  photoHashes.add(digest)
}
const demo = fs.readFileSync(path.join(root, 'docs/media/white-sail-bay.mp4'))
assert(
  demo.toString('ascii', 4, 8) === 'ftyp' &&
    demo.indexOf('moov') > 0 &&
    demo.indexOf('moov') < demo.indexOf('mdat')
)
assert(demo.includes('avc1') && demo.includes('mp4a') && demo.includes('tx3g'))
const report = read('测试图表.html')
assert(!report.includes('/* REPORT_DATA */'))
const samples = {}
for (const id of ['endurance', 'lifecycle', 'render', 'hike']) {
  const r = (samples[id] = json('docs/benchmarks/' + id + '.json'))
  assert(r.finish && !r.failure && !r.errors.length && !r.requests?.length, id + ' incomplete benchmark')
}
const perf = samples.endurance
assert.equal(perf.memory.length, perf.laps)
assert(perf.memory.length > 1)
for (const [i, q] of perf.memory.entries()) {
  assert.equal(q.lap, i + 1)
  assert(q.saved && !q.screen && q.gl === 0)
  for (const k of ['mirrorSec', 'databaseSec']) {
    assert(q[k] > (perf.memory[i - 1]?.[k] ?? 0) && q.sec >= q[k] && q.sec - q[k] < 46, k + ' at lap ' + q.lap)
  }
}
assert(report.includes('[' + perf.memory.at(-1).jsBytes + ','), 'stale chart data')
assert.equal(samples.lifecycle.records.filter((q) => q.menu).length, samples.lifecycle.cycles)
assert.equal(Object.keys(samples.render.scenes).length, 6)
assert(samples.hike.saved.signal && samples.hike.saved.notes.length === 6 && samples.hike.sites.length === 6)
console.log(
  'PASS',
  links,
  'local links, launcher, offline bundle, licenses, three worlds,',
  photoHashes.size,
  'unique images, subtitled demo and benchmark charts'
)
