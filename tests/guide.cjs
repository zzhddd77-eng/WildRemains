const { chromium } = require('playwright')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const root = path.resolve(process.argv[2] || path.join(__dirname, '..'))
const output = path.resolve(process.env.WR_TEST_DIR || path.join(__dirname, '..', 'work'))
fs.mkdirSync(output, { recursive: true })
async function verify() {
  const b = await chromium.launch({
    channel: 'msedge',
    headless: true,
    args: ['--disable-background-networking'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
    const errors = []
    await p.context().setOffline(true)
    p.on('pageerror', (e) => errors.push(String(e)))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('external URL')
    })
    await p.goto(pathToFileURL(path.join(root, '玩家手册.html')).href)
    const need = () =>
      p
        .locator('#need li')
        .evaluateAll((l) =>
          Object.fromEntries(l.map((e) => [e.dataset.material, Number(e.querySelector('b').innerText)]))
        )
    const rows = () => p.locator('#entries .row').count()
    const frame = (name) => p.screenshot({ path: path.join(output, name + '.jpg'), quality: 90 })
    const click = (selector) => p.locator(selector).first().click()
    assert.equal(await rows(), 19)
    assert.deepEqual(await need(), { wood: 20, stone: 3, branch: 3, fiber: 3 })
    await frame('guide')
    await click('.gold')
    await p.waitForURL((u) => u.hash === '#catalog', { timeout: 3000 })
    await frame('guide-calc')
    await click('[data-key=wall] [data-step="1"]')
    assert.equal((await need()).wood, 22)
    await click('[data-key=wall] [data-step="-1"]')
    await click('[data-remove=wall]')
    assert.equal((await need()).wood, 16)
    await click('#kit')
    assert.equal(await rows(), 28)
    assert.deepEqual(await need(), { branch: 5, stone: 5, bark: 1 })
    await click('#radio')
    assert.deepEqual(await need(), { ore: 14, coal: 10, clay: 1 })
    // Use both the embedded sample and the same file picker as a player.
    const compare = () =>
      p
        .locator('#need tr[data-gap]')
        .evaluateAll((rows) => Object.fromEntries(rows.map((x) => [x.dataset.material, +x.dataset.gap])))
    await click('#demo-pack')
    assert.match(await p.innerText('#pack-status'), /白石溪农庄.*第 4 天/)
    assert.deepEqual(await compare(), { ore: 14, coal: 10, clay: 1 })
    await p.check('#use-chests')
    assert.deepEqual(await compare(), { ore: 12, coal: 7, clay: 0 })
    await p.locator('#stock').evaluate((e) => e.scrollIntoView({ block: 'center' }))
    await frame('guide-stock')
    for (const width of [320, 390, 820, 1280, 1440]) {
      await p.setViewportSize({ width, height: 900 })
      assert(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.querySelector('aside').scrollWidth <= document.querySelector('aside').clientWidth + 1
        )
      )
    }
    await click('#reset')
    await click('[data-key=r14] [data-step="1"]')
    assert.deepEqual(await compare(), { mushroom: 1 }, 'spoiled mushrooms do not count')
    await click('[data-key=r5] [data-step="1"]')
    assert.match(await p.innerText('#need'), /现有 49 耐久/)
    await click('#kit')
    const sample = async (name) => {
      await p.setInputFiles('#pack-file', path.join(root, 'examples', name + '.json'))
      await p.waitForFunction(
        (n) => document.querySelector('#pack-status').textContent.startsWith(n),
        name.split('-')[0]
      )
      assert.equal(await p.isChecked('#use-chests'), false)
    }
    await sample('白帆湾-第二天')
    assert.deepEqual(await compare(), { branch: 0, stone: 5, bark: 1 })
    await p.check('#use-chests')
    assert.deepEqual(await compare(), { branch: 0, stone: 5, bark: 0 })
    await sample('松风小楼-第一天')
    assert.deepEqual(await compare(), { branch: 0, stone: 4, bark: 1 })
    await sample('白石溪农庄-第四天')
    assert.deepEqual(await compare(), { branch: 5, stone: 5, bark: 1 })
    await p.setInputFiles('#pack-file', {
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"bag":[]}'),
    })
    await p.locator('#pack-error').waitFor()
    assert.match(await p.innerText('#pack-error'), /仍按原存档/)
    assert.deepEqual(await compare(), { branch: 5, stone: 5, bark: 1 })
    await click('#clear-pack')
    assert.deepEqual(await need(), { branch: 5, stone: 5, bark: 1 })
    assert(await p.locator('#pack-error').isHidden())
    console.log(
      'PASS stock comparison / three saves, optional chests, expired food, durability, bad data and five widths'
    )
    await click('#loft')
    assert.deepEqual(await need(), { wood: 34, stone: 2, branch: 1, fiber: 3 })
    assert.equal(await p.locator('[data-key=window] output').innerText(), '3')
    await p.locator('#house').evaluate((e) => e.scrollIntoView())
    await frame('guide-house')
    await click('[data-house="1"]')
    assert(await p.locator('#floorPlan').isVisible())
    assert(!(await p.locator('#housePhoto').isVisible()))
    await frame('guide-plan')
    for (const i of [2, 3, 0]) {
      await click('[data-house="' + i + '"]')
      await p.waitForFunction(
        () =>
          document.querySelector('#houseShot').complete &&
          document.querySelector('#houseShot').naturalWidth === 1920
      )
      assert.equal(await p.locator('#houseShot').isVisible(), true)
      assert.equal(await p.locator('#floorPlan').isVisible(), false)
    }
    await click('#loftList')
    assert.deepEqual(await need(), { wood: 34, stone: 2, branch: 1, fiber: 3 })
    await click('#reset')
    assert.deepEqual(await need(), {})
    await click('[data-kind=recipe]')
    await p.fill('#query', '工作台 铜线')
    assert.equal(await rows(), 2)
    await p.fill('#query', '<img src=missing>')
    assert.equal(await rows(), 0)
    await click('[data-kind=item]')
    assert.equal(await rows(), 42)
    await p.fill('#query', '石斧')
    assert.equal(await rows(), 1)
    await click('#hut')
    await p.setViewportSize({ width: 390, height: 844 })
    await p.locator('#catalog').evaluate((e) => e.scrollIntoView())
    await frame('guide-narrow')
    for (const wh of [
      [390, 844],
      [820, 1060],
      [1280, 720],
      [1440, 900],
    ]) {
      await p.setViewportSize({ width: wh[0], height: wh[1] })
      assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true)
    }
    await p.locator('#explore').evaluate((e) => e.scrollIntoView())
    await p.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))
    for (const name of ['松风小楼-第一天.json', '白帆湾-第二天.json', '白石溪农庄-第四天.json']) {
      const link = p.locator('a[download="' + name + '"]')
      const details = p.locator('details').filter({ has: link })
      if ((await details.count()) && !(await link.isVisible())) await details.locator('summary').click()
      assert(await link.isVisible(), name)
      const [file] = await Promise.all([p.waitForEvent('download', { timeout: 9000 }), link.click()])
      assert.equal(file.suggestedFilename(), name)
      assert.deepEqual(fs.readFileSync(await file.path()), fs.readFileSync(path.join(root, 'examples', name)))
    }
    console.log('PASS handbook downloads all three example worlds byte-for-byte')
    await click('.launch')
    await p.waitForURL('**/dist/index.html')
    await p.getByText('创建新世界', { exact: true }).first().waitFor({ timeout: 10000 })
    assert.deepEqual(errors, [])
    console.log(
      'PASS handbook, offline launch, 19/28/42 entries, search, four presets, balances, four widths, floor plan, images, no errors'
    )
  } finally {
    await b.close()
  }
}
verify().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
