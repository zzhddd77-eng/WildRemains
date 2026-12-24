/** Exercise the offline screenshot viewer without external resources. */
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const base = path.join(__dirname, '..')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(base, 'work'))
fs.mkdirSync(out, { recursive: true })
async function main() {
  const b = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, offline: true })
    const issues = []
    p.on('pageerror', (e) => issues.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text().slice(0, 160))
    })
    p.on('request', (q) => {
      if (/^https?:/.test(q.url())) issues.push(q.url())
    })
    const snap = (name) => p.screenshot({ path: path.join(out, 'gallery-' + name + '.jpg'), quality: 90 })
    const shots = p.locator('.shot')
    const selected = async () => Number(await p.locator('.shot[aria-current=true]').getAttribute('data-id'))
    const btn = (name) => p.getByRole('button', { name, exact: true }).first().click()
    const show = async (k) => {
      await p.locator('.shot[data-id="' + k + '"]').click()
      await p.locator('#main-image').evaluate((e) => e.decode())
    }
    await p.goto(pathToFileURL(path.join(base, '实机图集.html')).href)
    assert.equal(await shots.count(), 42)
    assert.equal(await selected(), 2)
    assert.equal(await p.locator('.shot[data-id="31"]').count(), 0)
    await snap('desktop')
    await p.click('#open')
    await p.keyboard.press('ArrowRight')
    assert.equal(await selected(), 17)
    await p.locator('#zoomed').evaluate((e) => e.decode())
    await snap('zoom')
    await p.keyboard.press('Escape')
    assert(!(await p.locator('#light').isVisible()))
    const pair = async () => {
      await p.click('#compare-toggle')
      assert(await p.locator('#compare').isVisible())
      await p.locator('#compare img').evaluateAll((nodes) => Promise.all(nodes.map((x) => x.decode())))
      const box = await p.locator('#pair').boundingBox()
      const { width, height } = p.viewportSize()
      assert(box.x >= 0 && box.x + box.width <= width + 0.1 && box.y >= 0 && box.y + box.height <= height + 0.1)
    }
    await pair()
    await p.keyboard.press('ArrowRight')
    assert.equal(await p.inputValue('#pair-slider'), '51')
    assert.equal(await selected(), 17)
    const track = await p.locator('#pair-slider').boundingBox()
    const point = (ratio) => p.mouse.move(track.x + track.width * ratio, track.y + track.height * 0.47)
    await point(0.51)
    await p.mouse.down()
    await point(0.79)
    await p.mouse.up()
    assert(Math.abs(Number(await p.inputValue('#pair-slider')) - 79) <= 1)
    await point(0.49)
    await p.mouse.down()
    await p.mouse.up()
    assert(Math.abs(Number(await p.inputValue('#pair-slider')) - 49) <= 1)
    await p.selectOption('#pick-left', '42')
    assert.equal(await p.inputValue('#pick-right'), '40')
    await p.selectOption('#pick-left', '39')
    await p.selectOption('#pick-right', '41')
    await p.locator('#compare img').evaluateAll((nodes) => Promise.all(nodes.map((x) => x.decode())))
    await snap('compare')
    await p.keyboard.press('Escape')
    await btn('远行')
    assert.equal(await shots.count(), 6)
    await btn('上一张')
    assert.equal(await selected(), 30)
    await p.check('#spoilers')
    assert.equal(await shots.count(), 9)
    await show(32)
    assert.match(await p.innerText('h1'), /六处足迹/)
    await p.uncheck('#spoilers')
    assert.equal(await selected(), 25)
    await btn('环境')
    await show(21)
    assert.match(await p.locator('#full-link').getAttribute('href'), /\.png$/i)
    await btn('全部')
    await p.check('#spoilers')
    assert.equal(await shots.count(), 45)
    for (const [id, title] of [
      [43, '农庄暮色'],
      [44, '林鹿归来'],
      [45, '收获之前'],
    ]) {
      await show(id)
      assert.equal(await p.innerText('h1'), title)
    }
    const images = await p.evaluate(async () => {
      const files = [...document.querySelectorAll('.shot img')]
      for (const el of files) el.loading = 'eager'
      return await Promise.all(
        files.map(async (e) => {
          await e.decode()
          return [e.naturalWidth, e.naturalHeight, e.src]
        })
      )
    })
    assert.equal(new Set(images.map((row) => row[2])).size, 45)
    assert(images.every(([w, h]) => w >= 1280 && h >= 720))
    for (const [width, height] of [
      [320, 750],
      [390, 844],
      [820, 1060],
      [1024, 768],
      [1280, 720],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      await show(17)
      const fit = await p.evaluate(() => {
        const left = document.querySelector('.kicker').getBoundingClientRect()
        const right = document.querySelector('.controls').getBoundingClientRect()
        return (
          document.documentElement.scrollWidth <= innerWidth &&
          (left.right <= right.left ||
            left.bottom <= right.top ||
            document.querySelector('#kind').getBoundingClientRect().right <= right.left)
        )
      })
      assert(fit, 'layout ' + width)
      if (width === 390 || width === 1280) await snap('w' + width)
      await pair()
      if (width === 390) await snap('compare-mobile')
      await p.click('#close-pair')
    }
    assert.deepEqual(issues, [])
    console.log(
      'PASS 45 original captures decode, 4 categories, spoiler guard, viewer, keyboard navigation, comparison slider, 6 widths and offline assets'
    )
  } finally {
    await b.close()
  }
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
