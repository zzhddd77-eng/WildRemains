/** Play through the first night in a new profile, close Edge completely, then verify
 * the saved game against the uninstrumented release on the very same local URL.
 * No existing game files, saves or profiles are touched.
 */
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const { buildSync } = require('esbuild')
const fs = require('node:fs'),
  path = require('node:path')
const { pathToFileURL } = require('node:url')
const root = path.join(__dirname, '..')
const output = path.resolve(process.env.WR_TEST_DIR || path.join(root, 'work'))
fs.mkdirSync(output, { recursive: true })
const dir = fs.mkdtempSync(path.join(output, 'journey-'))
const app = path.join(dir, 'index.html')
const url = pathToFileURL(app).href
const errors = [],
  requests = []
let ctx, p
async function open() {
  ctx = await chromium.launchPersistentContext(path.join(dir, 'edge-profile'), {
    channel: 'msedge',
    headless: true,
    viewport: { width: 1920, height: 1080 },
    args: ['--disable-background-networking'],
  })
  await ctx.setOffline(true)
  p = ctx.pages()[0] || (await ctx.newPage())
  p.setDefaultTimeout(12000)
  p.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
  })
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('request', (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.url())
  })
  await p.bringToFront()
}
const wait = (n) => p.waitForTimeout(n)
const snap = (name) =>
  p.screenshot({ path: path.join(output, name + '.jpg'), type: 'jpeg', quality: 94, timeout: 60000 })
const save = async () => {
  await p.keyboard.press('Escape')
  await p.click('[data-act=save]')
  await wait(420)
  return p.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith('wr.island.'))
    return JSON.parse(localStorage.getItem(key))
  })
}
const summary = (w) => ({
  id: w.id,
  day: Math.floor(w.t / 24) + 1,
  name: w.name,
  seed: w.seed,
  home: w.home,
  house: w.pieces.filter((q) => !['note', 'cache', 'radio'].includes(q.kind)).map((q) => q.kind),
  stored: w.pieces.find((q) => q.kind === 'chest').items.filter(Boolean),
  supplies: w.bag.filter(Boolean),
  harvest: w.changes,
})
const structure = (q) => ({
  id: q.id,
  kind: q.kind,
  x: q.x,
  y: q.y,
  z: q.z,
  rot: q.rot,
  open: q.open,
  lit: q.lit,
  items: q.items,
})
async function test() {
  buildSync({
    absWorkingDir: root,
    entryPoints: ['src/main.ts'],
    bundle: true,
    define: { 'import.meta.env.DEV': 'true' },
    outfile: path.join(dir, 'qa.js'),
  })
  const source = fs.readFileSync(path.join(root, 'src', 'shell.html'), 'utf8')
  fs.writeFileSync(
    app,
    source.replace(
      '<script type="module" src="./src/main.ts"></script>',
      '<link rel="stylesheet" href="qa.css"><script src="qa.js"></script>'
    )
  )
  await open()
  await require('./controls.cjs')(p, () => p.goto(url), snap)
  const before = await save()
  assert(before.home && before.t >= 31)
  assert.equal(before.pieces.find((q) => q.kind === 'chest').items[0].id, 'bark')
  await ctx.close()
  console.log('Edge process closed after first night')
  fs.copyFileSync(path.join(root, 'dist/index.html'), app)
  await open()
  await p.goto(url)
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
  await p.click('[data-act=continue]')
  await p.waitForSelector('#day')
  await wait(1200)
  assert.match(await p.innerText('#day'), /第 2 天/)
  await snap('restart-house')
  const after = await save()
  assert(after.date > before.date)
  assert.equal(after.id, before.id)
  assert.equal(after.home, before.home)
  assert.equal(after.seed, 7124)
  assert.equal(after.slot, before.slot)
  assert.equal(after.weather, before.weather)
  assert.deepEqual(after.pieces.map(structure), before.pieces.map(structure))
  assert.deepEqual(after.changes, before.changes)
  assert.deepEqual(after.bag, before.bag)
  assert.deepEqual(after.drops, before.drops)
  assert.deepEqual(after.visited, before.visited)
  assert.equal(after.pieces.find((q) => q.kind === 'chest').items[0].n, 6)
  assert.equal(after.pieces.find((q) => q.kind === 'door').open, true)
  assert(Math.hypot(after.p.x - before.p.x, after.p.z - before.p.z) < 0.03)
  // Export through the production pause menu. The optional sample is this actual playthrough.
  const download = p.waitForEvent('download')
  await p.click('[data-act=export]')
  const sample = path.join(output, 'day-two.json')
  await (await download).saveAs(sample)
  assert.deepEqual(JSON.parse(fs.readFileSync(sample, 'utf8')), after)
  console.log('PASS exported second-day example equals the live saved world')
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  fs.writeFileSync(
    path.join(output, 'journey.json'),
    JSON.stringify({ before: summary(before), after: summary(after), requests, errors }, null, 2)
  )
  console.log(
    'PASS new process + production bundle, day two, house, bed, open door, campfire, six stored bark, inventory and resources'
  )
}
test()
  .catch(async (e) => {
    console.error(e, errors)
    if (p && !p.isClosed()) await snap('journey-failure').catch(() => {})
    process.exitCode = 1
  })
  .finally(async () => {
    if (ctx) await ctx.close()
  })
