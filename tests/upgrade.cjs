// Use a fresh offline Edge profile kept separate from all personal user data.
const { chromium } = require('playwright')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path'),
  { pathToFileURL } = require('node:url')
const src = path.resolve(__dirname, '..')
const previous = process.argv.slice(2).find((s) => s !== '--')
if (!previous) throw Error('Pass the dist/index.html file from your own internal 1.0 or 1.0.1 build.')
const old = path.resolve(previous)
const out = path.resolve(process.env.WR_TEST_DIR || path.join(src, 'work'))
fs.mkdirSync(out, { recursive: true })
const release = 'v' + require('../package.json').version
const latest = path.join(src, 'dist/index.html')
const source = JSON.parse(fs.readFileSync(path.join(src, 'examples/白帆湾-第二天.json'), 'utf8'))
const folder = fs.mkdtempSync(path.join(out, 'upgrade-'))
const profile = path.join(folder, 'profile'),
  html = path.join(folder, '游戏 测试', 'dist', 'index.html')
fs.mkdirSync(path.dirname(html), { recursive: true })
const hash = (file) => createHash('sha256').update(fs.readFileSync(file)).digest('hex').toUpperCase()
const rep = {
  start: new Date().toISOString(),
  test: '用隔离的离线 Edge 配置，旧版导入仅调整起点的白帆湾副本，角色落地后保存。退出浏览器后只替换该目录的游戏 HTML，在同一配置点继续。新版没有执行导入。位置及背包数据都来自暂停菜单导出的存档。',
  previous: hash(old),
  current: hash(latest),
  steps: [],
  errors: [],
  requests: [],
}
const beforePatch = rep.previous === '4ADA4515D9414FC16235363BF296C2DA2D8E365A10DA53D75B28B5CB1ADC20AA'
assert(
  beforePatch || rep.previous === 'F6446CD06D7FD687B2FE104743BD1040C6EBF9F24EF64E306DA8957D428CF047',
  'Expected the original internal build, not an arbitrary HTML file'
)
rep.from = beforePatch ? '1.0' : '1.0.1'
rep.to = release
console.log('TEST', path.basename(folder))
let ctx, p, first
const write = () =>
  fs.writeFileSync(path.join(out, 'upgrade-' + rep.from + '.json'), JSON.stringify(rep, null, 2))
const click = async (action) => {
  await p.locator('[data-act="' + action + '"]').click()
  await p.waitForTimeout(140)
}
async function launch(file, version, initial = false) {
  if (file) fs.copyFileSync(file, html)
  assert.equal(hash(html), initial ? rep.previous : rep.current)
  ctx = await chromium.launchPersistentContext(profile, {
    channel: 'msedge',
    headless: true,
    acceptDownloads: true,
    viewport: { width: 1440, height: 900 },
    args: ['--disable-background-networking'],
  })
  await ctx.setOffline(true)
  rep.browser = ctx.browser()?.version()
  p = ctx.pages()[0] || (await ctx.newPage())
  p.setDefaultTimeout(13000)
  p.on('pageerror', (e) => rep.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') rep.errors.push(m.text().slice(0, 125))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) rep.requests.push(r.url())
  })
  await p.goto(pathToFileURL(html).href)
  await p.bringToFront()
  await p.locator('.home').waitFor()
  const label = await p.locator('.home + footer span').first().innerText()
  assert(label.endsWith(initial && beforePatch ? '单人模式' : version), label)
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
  if (initial) {
    const fixture = structuredClone(source)
    Object.assign(fixture.p, { x: 5, z: 769, y: 2.13203249 + 6.2, yaw: 0, pitch: -1.16 })
    await click('saves')
    await p.setInputFiles('#file', {
      name: '落地复测.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(fixture)),
    })
    await p.locator('[data-act^="load:"]').first().click()
  } else {
    assert.equal(await p.locator('[data-act="continue"]').count(), 1)
    await click('continue')
  }
  await p.waitForFunction(() => !!document.pointerLockElement)
  await p.waitForTimeout(initial ? 1430 : 740)
}
async function snapshot(label, move = false) {
  if (move) {
    await click('resume')
    await p.waitForFunction(() => !!document.pointerLockElement)
    await p.keyboard.down('s')
    await p.waitForTimeout(952)
    await p.keyboard.up('s')
    await p.waitForTimeout(520)
  }
  await p.screenshot({ path: path.join(folder, 'step' + rep.steps.length + '.jpg'), quality: 88, type: 'jpeg' })
  await p.keyboard.press('Escape')
  const [dl] = await Promise.all([p.waitForEvent('download'), click('export')])
  const w = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  if (!first) first = w
  assert.equal(w.id, first.id)
  assert.equal(w.name, first.name)
  for (const key of [
    'version',
    'seed',
    'bag',
    'changes',
    'drops',
    'home',
    'visited',
    'notes',
    'signal',
    'repaired',
  ])
    assert.deepEqual(w[key], source[key], key)
  const map = (w) => w.pieces.map(({ id, kind, x, y, z, rot, items }) => ({ id, kind, x, y, z, rot, items }))
  assert.deepEqual(map(w), map(source))
  const { x, y, z, health } = w.p
  const rec = {
    label,
    x,
    y,
    z,
    health,
    inventorySlots: w.bag.length,
    storedBark: w.pieces.find((q) => q.kind === 'chest').items.find((q) => q?.id === 'bark').n,
    webgl: await p.evaluate(() => document.querySelector('#view').getContext('webgl2').getError()),
  }
  assert.equal(rec.webgl, 0)
  rep.steps.push(rec)
  console.log(label, x, y, z, health)
  write()
  return rec
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
async function exitGame() {
  await click('save')
  await p.waitForTimeout(330)
  await click('leave')
  await p.locator('.home').waitFor()
  await ctx.close()
  ctx = null
}
async function run() {
  try {
    await launch(old, rep.from, true)
    const a = await snapshot('旧版高处落地')
    const b = beforePatch ? await snapshot('旧版按住 S 后仍然卡住', true) : a
    assert(dist(a, b) < 0.02 && Math.abs(b.y - (beforePatch ? 2.132 : 3.402)) < 0.02)
    await exitGame()
    await launch(latest, release)
    const c = await snapshot('仅替换文件，点继续游戏回到石面')
    assert(dist(b, c) < 0.02 && Math.abs(c.y - 3.402) < 0.02 && c.health >= b.health - 0.01)
    const d = await snapshot('新版按住 S 离开，未采矿', true)
    assert(dist(c, d) > 3.2 && d.health >= c.health - 0.01)
    await exitGame()
    await launch(null, release)
    const e = await snapshot('再次退出进程并继续，位置和物品保留')
    assert(dist(d, e) < 0.02 && Math.abs(d.y - e.y) < 0.02 && e.health >= d.health - 0.01)
    await exitGame()
    assert.equal(rep.errors.length, 0)
    assert.equal(rep.requests.length, 0)
    if (beforePatch) rep.oldDistance = dist(a, b)
    rep.newDistance = dist(c, d)
    rep.sameWorld = true
    rep.bagChestStructuresAndChangesMatch = true
    rep.finish = new Date().toISOString()
    write()
    console.log(
      'PASS upgrade same file URL, persistent profile, continue twice, saved world and items unchanged',
      rep.from,
      rep.newDistance
    )
  } catch (e) {
    rep.failure = e.message
    write()
    if (p && !p.isClosed()) await p.screenshot({ path: path.join(folder, 'failure.jpg') }).catch(() => {})
    throw e
  } finally {
    if (ctx) await ctx.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
