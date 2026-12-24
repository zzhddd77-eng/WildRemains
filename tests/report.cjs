/** Check chart values against offline JSON without a server. */
const { chromium } = require('playwright')
const path = require('node:path')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const root = path.resolve(__dirname, '..')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(root, 'work'))
const load = (id) => JSON.parse(fs.readFileSync(path.join(root, 'docs', 'benchmarks', id + '.json'), 'utf8'))
async function run() {
  fs.mkdirSync(out, { recursive: true })
  const b = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    const p = await b.newPage({ offline: true, viewport: { width: 1440, height: 960 } })
    const issues = []
    p.on('pageerror', (e) => issues.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') issues.push(e.text().slice(0, 200))
    })
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) issues.push(r.url())
    })
    p.setDefaultTimeout(7500)
    const snap = (name) =>
      p.screenshot({
        path: path.join(out, 'report-' + name + '.jpg'),
        quality: 92,
        type: 'jpeg',
        fullPage: true,
      })
    await p.goto(pathToFileURL(path.join(root, '测试图表.html')).href)
    await p.locator('#plot polyline').waitFor()
    const values = async () => p.locator('#plot polyline').evaluate((n) => n.points.length)
    const check = async (rows) => {
      assert.equal(await values(), rows.length)
      const verify = async (q) => {
        assert.equal(await p.innerText('#sample strong'), (q.jsBytes / 1048576).toFixed(2) + ' MiB')
        if (Number.isFinite(q.mirrorSec) && Number.isFinite(q.databaseSec)) {
          const ages = await p.locator('#sample dd').allTextContents()
          assert.deepEqual(
            ages.slice(-2),
            [q.mirrorSec, q.databaseSec].map((t) => (q.sec - t).toFixed(1) + ' 秒前')
          )
        }
      }
      await verify(rows.at(-1))
      await p.press('#scrub', 'Home')
      await verify(rows[0])
      await p.press('#scrub', 'ArrowRight')
      await verify(rows[1])
      await p.press('#scrub', 'End')
      await verify(rows.at(-1))
    }
    await check(load('endurance').memory)
    await snap('desktop')
    await p.click('[data-key=switches]')
    await check(load('lifecycle').records.filter((q) => q.menu))
    const scenes = Object.values(load('render').scenes)
    for (const key of ['gpuMs', 'synchronizedMs', 'updateMs']) {
      await p.click('[data-key=' + key + ']')
      assert.equal(await p.locator('.bar-row').count(), 6)
      const displayed = await p.locator('.bar-row strong').allInnerTexts()
      assert.deepEqual(
        displayed,
        scenes.map((s) => s[key].median.toFixed(2) + ' / ' + s[key].p95.toFixed(2))
      )
    }
    await p.click('summary')
    await p.locator('#route img').evaluateAll((a) =>
      Promise.all(
        a.map((e) => {
          e.loading = 'eager'
          return e.decode()
        })
      )
    )
    assert.equal(await p.locator('#route img').count(), 6)
    assert((await p.innerText('#hike')).includes(Math.round(load('hike').sites.at(-1).distance) + ' 米'))
    await p.click('[data-key=gpuMs]')
    for (const [width, height] of [
      [320, 660],
      [390, 844],
      [768, 900],
      [1024, 768],
      [1366, 768],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(110)
      const fit = await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.querySelector('#plot circle').getBoundingClientRect().right <= innerWidth
      )
      assert(fit, 'chart width ' + width)
      if (width === 390 || width === 1366) await snap('w' + width)
    }
    assert.deepEqual(issues, [])
    console.log(
      'PASS plotted every memory row, slider, six scenes x three measurements, hike, six widths and no browser errors'
    )
  } finally {
    await b.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
