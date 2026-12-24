/** Production wordmark, menu labels and safe bounds at desktop sizes. */
const { chromium } = require('playwright')
const fs = require('node:fs'),
  path = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'))
const out = path.resolve(process.env.WR_TEST_DIR || path.join(__dirname, '..', 'work'))
async function run() {
  fs.mkdirSync(out, { recursive: true })
  const browser = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--disable-background-networking'],
  })
  const report = { browser: browser.version(), samples: [], errors: [], requests: [] }
  try {
    const p = await browser.newPage({ offline: true })
    p.on('pageerror', (e) => report.errors.push(e.message))
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) report.requests.push(r.url())
    })
    p.setDefaultTimeout(12000)
    await p.goto(pathToFileURL(path.join(root, 'dist', 'index.html')).href)
    const home = p.locator('.home')
    await home.waitFor()
    for (const [width, height] of [
      [960, 480],
      [1024, 768],
      [1280, 720],
      [1366, 768],
      [1440, 900],
      [2560, 1080],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(width === 1920 ? 1350 : 280)
      assert.equal(await p.getByRole('heading', { name: 'WILD REMAINS', exact: true }).count(), 1)
      assert.equal((await home.locator('h1').innerText()).trim(), 'WILD REMAINS')
      assert.equal(await home.locator('.roman').count(), 0)
      const labels = await home.locator('nav button').allTextContents()
      assert.deepEqual(labels, ['创建新世界', '继续游戏', '存档管理', '游戏设置', '操作说明', '返回启动页'])
      const metrics = await p.evaluate(() => {
        const rect = (s) => document.querySelector(s).getBoundingClientRect()
        const title = rect('.capitals'),
          menu = rect('.home nav'),
          bottom = rect('footer')
        return {
          width: innerWidth,
          height: innerHeight,
          capHeight: title.height,
          space: menu.top - title.bottom,
          clearance: bottom.top - menu.bottom,
          centres: Math.abs(title.left + title.width / 2 - menu.left - menu.width / 2),
          glyphs: document.querySelectorAll('.capitals g path').length,
        }
      })
      assert(
        metrics.glyphs === 11 &&
          metrics.centres < 1 &&
          metrics.capHeight > 30 &&
          metrics.space > 12 &&
          metrics.clearance > 10,
        JSON.stringify(metrics)
      )
      report.samples.push(metrics)
      if ([960, 1280, 1920, 2560].includes(width))
        await p.screenshot({ path: path.join(out, 'title-' + width + '.jpg'), quality: 96, type: 'jpeg' })
    }
    await p.click('[data-act=cover]')
    await p.locator('.cover').waitFor()
    assert.equal(await p.locator('.cover h1').innerText(), '荒野余生')
    await p.click('[data-act=menu]')
    await home.waitFor()
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.requests, [])
    console.log(
      'PASS single uppercase wordmark, local outlines, unchanged Chinese menu and cover,',
      report.samples.length,
      'sizes'
    )
  } finally {
    fs.writeFileSync(path.join(out, 'title.json'), JSON.stringify(report, null, 2))
    await browser.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
