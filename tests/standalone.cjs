/**
 * Second first-night expedition, entirely on the unmodified shipping HTML.
 * The only source of coordinates, inventory and world state is a normal pause
 * menu download. No debug object, game modules, browser storage API or time overrides.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs'),
  path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright')
const { createHash } = require('node:crypto')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(__dirname, '..', 'work'))
const html = path.join(__dirname, '..', 'dist', 'index.html')
fs.mkdirSync(out, { recursive: true })
const userData = fs.mkdtempSync(path.join(out, 'field-'))
const report = {
  start: new Date().toISOString(),
  game: createHash('sha256').update(fs.readFileSync(html)).digest('hex').toUpperCase(),
  seed: 20261223,
  steps: [],
  downloads: 0,
  errors: [],
  requests: [],
}
const record = () => fs.writeFileSync(path.join(out, 'standalone.json'), JSON.stringify(report, null, 2))
let ctx, p, world
const wait = (ms) => p.waitForTimeout(ms)
const key = async (k) => {
  await p.keyboard.press(k)
  await wait(105)
}
const click = async (k) => {
  await p.click('[data-act="' + k + '"]')
  await wait(120)
}
const shot = (k) =>
  p.screenshot({ path: path.join(out, 'standalone-' + k + '.jpg'), type: 'jpeg', quality: 92 })
const prompt = () => p.locator('#prompt').textContent()
async function open() {
  ctx = await chromium.launchPersistentContext(userData, {
    channel: 'msedge',
    headless: true,
    acceptDownloads: true,
    viewport: { width: 1600, height: 900 },
    args: ['--disable-background-networking'],
  })
  report.browser = ctx.browser()?.version()
  await ctx.setOffline(true)
  p = ctx.pages()[0] || (await ctx.newPage())
  p.setDefaultTimeout(9500)
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 230))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  await p.goto(pathToFileURL(html).href)
  await p.bringToFront()
  await p.locator('.home').waitFor()
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
}
const resume = async () => {
  await click('resume')
  await p.waitForFunction(() => document.pointerLockElement === document.querySelector('#view'))
}
async function read({ save = false, stay = false } = {}) {
  await key('Escape')
  if (save) await click('save')
  const [download] = await Promise.all([p.waitForEvent('download'), click('export')])
  const copy = JSON.parse(fs.readFileSync(await download.path(), 'utf8'))
  assert.equal(copy.seed, report.seed)
  world = copy
  report.downloads++
  if (!stay) await resume()
  return copy
}
const piece = (kind) => world.pieces.find((q) => q.kind === kind)
const count = (id) => world.bag.reduce((n, s) => n + (s?.id === id ? s.n : 0), 0)
const index = (id) => world.bag.findIndex((s) => s?.id === id)
function step(label) {
  const { p: q, t, bag } = world
  const items = Object.fromEntries(bag.filter(Boolean).map((s) => [s.id, count(s.id)]))
  const house = world.pieces.filter((p) => !['cache', 'radio', 'note'].includes(p.kind)).map((q) => q.kind)
  report.steps.push({
    label,
    t,
    x: q.x,
    y: q.y,
    z: q.z,
    items,
    house,
    stored: piece('chest')?.items.filter(Boolean),
  })
  console.log(label, 't', t.toFixed(2), q.x.toFixed(2), q.z.toFixed(2), 'structures', house.length)
  record()
}
async function aim(x, y, z) {
  const q = world.p
  const yaw = Math.atan2(q.x - x, q.z - z),
    pitch = Math.atan2(y - (q.y + 1.61), Math.hypot(q.x - x, q.z - z))
  const delta = q.yaw - yaw
  const dx = Math.round(Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.002)
  const dy = Math.round((q.pitch - pitch) / 0.002)
  // A player turns with relative mouse motion. Split large turns to avoid the
  // browser's pointer-lock jump guard when looking up from the floor.
  let left = dx,
    up = dy
  while (left || up) {
    const movementX = Math.max(-650, Math.min(650, left)),
      movementY = Math.max(-520, Math.min(520, up))
    await p.locator('#view').dispatchEvent('mousemove', { bubbles: true, movementX, movementY })
    left -= movementX
    up -= movementY
  }
  q.yaw -= dx * 0.002
  q.pitch = Math.max(-1.53, Math.min(1.53, q.pitch - dy * 0.002))
  await wait(115)
  return prompt()
}
async function walk(x, z, jump = false) {
  for (let pass = 0; pass < 5; pass++) {
    const q = world.p,
      d = Math.hypot(q.x - x, q.z - z)
    if (d < 0.14) return
    await aim(x, q.y + 1.61 - d * 0.14, z)
    const slow = d < 0.53
    const time = (d / (slow ? 1.8 : 4.1)) * 1000
    if (slow) await p.keyboard.down('c')
    await p.keyboard.down('w')
    if (jump && pass === 0) {
      const delay = Math.max(0, time - 585)
      if (delay > 0) await wait(delay)
      await p.keyboard.press('Space')
      await wait(time - delay)
    } else await wait(time)
    await p.keyboard.up('w')
    if (slow) await p.keyboard.up('c')
    await wait(jump ? 790 : 380)
    await read()
  }
  assert(Math.hypot(world.p.x - x, world.p.z - z) < 0.2, 'could not reach ' + [x, z])
}
async function pickAt(name, ...point) {
  const target = await aim(...point)
  assert(target.includes(name), 'expected ' + name + ', saw ' + target)
  await key('e')
}
async function chop(...a) {
  assert.match(await aim(...a), /砍伐/)
  await p.mouse.down()
  await wait(1130)
  await p.mouse.up()
  await wait(420)
}
async function put(id, x, y, z, r = false) {
  await key('b')
  await click('plan:' + id)
  if (r) await key('r')
  const label = await aim(x, y, z)
  assert.match(label, /右键 放置/, 'cannot place ' + id + ' ' + label)
  await p.mouse.down({ button: 'right' })
  await p.mouse.up({ button: 'right' })
  await wait(160)
  await key('Escape')
}
async function expedition() {
  await open()
  await click('new')
  await p.fill('#name', '雨湾归人')
  await p.fill('#seed', String(report.seed))
  await p.click('[type=submit]')
  await wait(1400)
  await read()
  step('发布版新建世界')
  await shot('dawn')
  await pickAt('树枝', -0.64, 2.33, 778.3)
  await pickAt('石头', 0.7, 2.18, 778)
  await key('Tab')
  await click('craft:0')
  await key('Tab')
  await read()
  assert.equal(count('axe'), 1)
  step('拾取树枝石头，合成石斧')
  await walk(-3.22, 776.15)
  await pickAt('植物纤维', -1.8, 2.9, 776.8)
  await pickAt('蘑菇', -4, 2.93, 776)
  await chop(-4.8, 4.2, 774.3)
  await walk(-3.28, 780.45)
  await chop(-5.1, 3.71, 781)
  await walk(-5.1, 766.4)
  await chop(-7, 5.32, 766)
  await read()
  assert.equal(count('wood'), 27)
  assert.equal(world.bag[index('axe')].d, 55)
  step('沿海岸伐木三棵，取得木材与树皮')
  await walk(-3, 775.4)
  await put('bench', -3, 2.52, 778)
  await walk(1.55, 775.4)
  await pickAt('野果', 2.9, 2.38, 776)
  await key('Tab')
  await click('craft:4')
  await click('craft:4')
  await key('Tab')
  await walk(1.3, 785)
  assert.equal(count('plank'), 4)
  assert(piece('bench'))
  await put('foundation', 1.3, 1.68, 782)
  await read()
  const { x, y, z } = piece('foundation')
  await walk(x, z, true)
  assert(Math.abs(world.p.y - y) < 0.04)
  for (const [k, u, v] of [
    ['wall', -1.5, 0],
    ['wall', 0, -1.5],
    ['window', 1.5, 0],
    ['door', 0, 1.5],
  ])
    await put(k, x + u, y, z + v)
  await put('roof', x, y + 1.76, z - 1.5)
  await walk(x + 0.14, z + 0.53)
  await put('chest', x + 0.77, y, z - 0.85)
  await read()
  const chest = piece('chest')
  await pickAt('储物箱', chest.x, y + 0.35, chest.z)
  await p.dragAndDrop('[data-slot=b' + index('bark') + ']', '[data-slot=c0]')
  await wait(320)
  await shot('store')
  await key('Tab')
  await put('bed', x - 0.8, y, z - 0.065, true)
  await pickAt('开门', x, y + 1, z + 1.5)
  await wait(340)
  await walk(x, z + 3.14)
  assert.equal(piece('chest').items[0].n, 6)
  assert.equal(count('bark'), 0)
  step('建成房屋，放床和箱子，拖拽存入六份树皮')
  await walk(x + 2.1, z + 5.44)
  await put('fire', x + 2.1, 1.13, z + 3.3)
  await read()
  const fire = piece('fire')
  assert(fire.lit)
  await pickAt('烹饪', fire.x, fire.y + 0.18, fire.z)
  await click('craft:14')
  await key('Tab')
  await read()
  assert.equal(count('roast'), 1)
  await key('Tab')
  for (const item of ['roast', 'water']) {
    await p.click('[data-slot=b' + index(item) + ']')
    await click('eat')
  }
  await key('Tab')
  await walk(x + 4.1, z + 7.15)
  assert.equal(count('roast'), 0)
  assert.equal(count('water'), 1)
  assert.equal(count('mushroom'), 3)
  await aim(x + 0.47, y + 1.13, z + 0.33)
  await wait(1400)
  await shot('house')
  step('在室外生火、烤菌菇，进食并喝一份水')
  await walk(x, z + 4.22)
  await walk(x, z + 0.5, true)
  const bed = piece('bed')
  await pickAt('睡到清晨', bed.x, y + 0.31, bed.z)
  await click('sleepNow')
  await wait(500)
  const before = await read({ save: true, stay: true })
  assert.equal(Math.floor(before.t / 24), 1)
  assert.equal(before.home, bed.id)
  assert.equal(before.pieces.length, 23)
  step('睡到第二天，手动保存')
  await ctx.close()
  ctx = null
  await open()
  await click('continue')
  await wait(1250)
  await shot('reopened')
  const after = await read({ stay: true })
  for (const k of ['name', 'id', 'home', 'bag', 'slot', 'changes', 'notes', 'visited', 'drops', 'weather'])
    assert.deepEqual(after[k], before[k], k)
  // Hit points and fuel are time-dependent, including after restarting.
  const stable = (w) => w.pieces.map(({ hp, fuel, ...shape }) => shape)
  assert.deepEqual(stable(after), stable(before))
  assert(Math.hypot(after.p.x - before.p.x, after.p.y - before.p.y, after.p.z - before.p.z) < 0.03)
  assert(after.t >= before.t && after.t - before.t < 0.3)
  assert.equal(after.pieces.find((q) => q.kind === 'chest').items[0].n, 6)
  step('完整退出独立浏览器进程并重开，继续游戏，逐项复核')
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.requests, [])
  report.finish = new Date().toISOString()
  record()
  console.log('PASS offline standalone HTML from fresh seed through second morning and process restart')
}
expedition()
  .catch(async (e) => {
    console.error(e)
    report.failure = { reason: e.message, player: world?.p, prompt: await prompt().catch(() => null) }
    record()
    await shot('failure').catch(() => {})
    process.exitCode = 1
  })
  .finally(async () => {
    if (ctx) await ctx.close()
  })
