/** Release smoke tests at browser-emulated DPI settings. OS scaling is not changed. */
const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const path = require('node:path'),
  fs = require('node:fs')
const assert = require('node:assert/strict')
const root = path.resolve(__dirname, '..'),
  out = path.resolve(process.env.WR_TEST_DIR || path.join(root, 'work'))
fs.mkdirSync(out, { recursive: true })
const r = { start: new Date().toISOString(), samples: [], errors: [], requests: [] }
const save = () => fs.writeFileSync(path.join(out, 'density.json'), JSON.stringify(r, null, 2))
async function run() {
  const b = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--disable-background-networking'],
  })
  r.browser = b.version()
  try {
    for (const [width, height, dpr] of [
      [1536, 864, 1.25],
      [1280, 720, 1.5],
      [1463, 823, 1.75],
      [960, 540, 2],
      [1920, 1080, 2],
    ]) {
      const ctx = await b.newContext({
        viewport: { width, height },
        deviceScaleFactor: dpr,
        offline: true,
        acceptDownloads: true,
      })
      const p = await ctx.newPage(),
        { wait, key, click } = require('./driver.cjs')(p)
      const tag = width + 'x' + height + '-' + dpr
      p.setDefaultTimeout(12000)
      const exportData = async (act) => {
        const [item] = await Promise.all([p.waitForEvent('download'), act()])
        return fs.readFileSync(await item.path())
      }
      const capture = async (k) =>
        p.screenshot({
          path: path.join(out, 'density-' + tag + '-' + k + '.jpg'),
          quality: 87,
          type: 'jpeg',
          scale: 'css',
        })
      p.on('pageerror', (e) => r.errors.push(e.message))
      p.on('console', (m) => {
        if (m.type() === 'error') r.errors.push(m.text().slice(0, 240))
      })
      p.on('request', (q) => {
        if (/^https?:/.test(q.url())) r.requests.push(q.url())
      })
      try {
        await p.goto(pathToFileURL(path.join(root, 'dist', 'index.html')).href)
        await p.bringToFront()
        await click('saves')
        await p.setInputFiles('#file', path.join(root, 'examples', '白石溪农庄-第四天.json'))
        await p.locator('[data-act^="load:"]').click()
        await p.locator('#hud:not([hidden])').waitFor()
        await wait(950)
        const metrics = async () =>
          p.evaluate(() => {
            const c = document.querySelector('#view'),
              gl = c.getContext('webgl2')
            return {
              width: innerWidth,
              height: innerHeight,
              dpr: devicePixelRatio,
              canvas: [c.width, c.height],
              gl: gl.getError(),
              debug: typeof window.inspectIsland,
            }
          })
        const q = await metrics()
        assert.equal(q.debug, 'undefined')
        assert.equal(q.dpr, dpr)
        assert.equal(q.gl, 0)
        const expected = (f) => [width, height].map((x) => Math.floor(x * (Math.min(dpr, 1.45) * f)))
        assert.deepEqual(q.canvas, expected(1))
        const hud = await p.evaluate(() => {
          const box = (s) => document.querySelector(s).getBoundingClientRect()
          const overlap = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
          return {
            bars: document.querySelectorAll('#bar .cell').length,
            overflow: document.body.innerText.includes('\ufffd') || box('#bar').bottom > innerHeight,
            collisions: [
              ['#bar', '#vitals'],
              ['#bar', '#keys'],
              ['#day', '#bearing'],
              ['#bearing', '#mission'],
            ].filter(([a, b]) => overlap(box(a), box(b))),
          }
        })
        assert.deepEqual(hud, { bars: 9, overflow: false, collisions: [] })
        await capture('hud')
        const png = await exportData(() => key('F2'))
        const shot = [png.readUInt32BE(16), png.readUInt32BE(20)]
        assert.deepEqual(shot, q.canvas)
        assert(png.length > 90000)
        await key('Tab')
        const source = p.locator('[data-slot=b0]'),
          dest = p.locator('[data-slot=b1]')
        await source.dragTo(dest)
        await wait(120)
        await dest.hover()
        assert.match(await p.innerText('#tip'), /铁斧/)
        await capture('swap')
        await key('Tab')
        await key('Escape')
        const bag = JSON.parse(await exportData(() => click('export'))).bag
        assert.equal(bag[0].id, 'pick')
        assert.equal(bag[1].id, 'ironaxe')
        await click('settings')
        await p.selectOption('[data-opt=quality]', '1')
        await click('back')
        await click('resume')
        await wait(550)
        assert(await p.evaluate(() => !!document.pointerLockElement))
        const balanced = await metrics()
        assert.equal(balanced.gl, 0)
        assert.deepEqual(balanced.canvas, expected(0.88))
        await key('Escape')
        await click('leave')
        await p.locator('.home').waitFor()
        // Re-enter from the root file as well. Both shortcuts must share an origin and a path.
        const productionURL = p.url()
        await p.goto(pathToFileURL(path.join(root, 'index.html')).href, { waitUntil: 'commit' })
        await p.waitForURL(productionURL)
        await p.locator('.home').waitFor()
        assert.equal(p.url(), productionURL)
        await click('continue')
        await wait(750)
        await key('Escape')
        const reopened = JSON.parse(await exportData(() => click('export')))
        assert.deepEqual(reopened.bag, bag)
        assert.deepEqual((await metrics()).canvas, balanced.canvas)
        r.samples.push({ ...q, balanced: balanced.canvas, shot, bytes: png.length, hud })
        console.log(
          'PASS',
          tag,
          'render',
          q.canvas,
          'balanced',
          balanced.canvas,
          'photo',
          shot,
          'swap, tooltip, resume, root shortcut, reload'
        )
        save()
      } catch (e) {
        r.failure = { tag, message: e.message }
        save()
        await capture('failure').catch(() => {})
        throw e
      } finally {
        await ctx.close()
      }
    }
    assert.deepEqual(r.errors, [])
    assert.deepEqual(r.requests, [])
    r.finish = new Date().toISOString()
    save()
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
