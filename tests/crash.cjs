/** Crash only an isolated test renderer after a confirmed save. No personal profile. */
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const root = path.resolve(__dirname, '..')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(root, 'work'))
const game = pathToFileURL(path.join(root, 'dist', 'index.html')).href
async function run() {
  fs.mkdirSync(out, { recursive: true })
  const profile = fs.mkdtempSync(path.join(out, 'test-crash-'))
  const results = { errors: [], start: new Date().toISOString() }
  let ctx, p
  const start = async () => {
    ctx = await chromium.launchPersistentContext(profile, {
      channel: 'msedge',
      headless: true,
      offline: true,
      args: ['--disable-background-networking'],
      acceptDownloads: true,
    })
    results.browser = ctx.browser()?.version()
    p = ctx.pages()[0] || (await ctx.newPage())
    p.on('pageerror', (e) => results.errors.push(e.message))
    p.on('request', (r) => {
      if (/^https?:/.test(r.url())) results.errors.push('external request')
    })
    p.setDefaultTimeout(15000)
    await p.goto(game)
    await p.locator('.home').waitFor()
  }
  const click = (k) => p.locator('[data-act="' + k + '"]').click()
  const exportSave = async () => {
    const [dl] = await Promise.all([p.waitForEvent('download'), click('export')])
    return JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
  }
  try {
    await start()
    await click('saves')
    await p.setInputFiles('#file', path.join(root, 'examples', '白帆湾-第二天.json'))
    await p.locator('[data-act^="load:"]').first().click()
    await p.locator('#bar').waitFor({ state: 'visible' })
    await p.waitForTimeout(760)
    await p.keyboard.press('Tab')
    await p.dragAndDrop('[data-slot=b0]', '[data-slot=b17]')
    await p.keyboard.press('Tab')
    await p.waitForTimeout(230)
    await p.keyboard.press('Escape')
    await click('save')
    const checkpoint = await exportSave()
    assert.equal(checkpoint.bag[17]?.id, 'branch')
    await p.waitForFunction(
      (id) => !!JSON.parse(localStorage.getItem('wr.island.' + id))?.bag[17],
      checkpoint.id
    )
    await click('resume')
    await p.waitForTimeout(1100)
    await p.keyboard.press('Tab')
    await p.dragAndDrop('[data-slot=b17]', '[data-slot=b18]')
    assert((await p.locator('[data-slot=b18] svg').count()) > 0, 'unsaved move')
    const cdp = await ctx.newCDPSession(p)
    const crashed = p.waitForEvent('crash', { timeout: 15000 })
    // CDP may reject because the target being commanded has just crashed.
    cdp.send('Page.crash').catch(() => {})
    await crashed
    results.rendererCrash = true
    await ctx.close()
    ctx = null
    await start()
    await click('continue')
    await p.locator('#bar').waitFor({ state: 'visible' })
    await p.waitForTimeout(830)
    await p.keyboard.press('Escape')
    const restored = await exportSave()
    assert.equal(restored.id, checkpoint.id)
    assert.deepEqual(restored.bag, checkpoint.bag)
    assert.deepEqual(restored.changes, checkpoint.changes)
    assert.equal(restored.pieces.length, checkpoint.pieces.length)
    assert(restored.sec >= checkpoint.sec && restored.sec - checkpoint.sec < 6)
    assert.deepEqual(results.errors, [])
    results.recovered = {
      committedSlot: 17,
      uncommittedSlot: 18,
      stacks: restored.bag.filter(Boolean).length,
      pieces: restored.pieces.length,
    }
    console.log(
      'PASS isolated renderer crash, browser restart, last committed save intact, unsaved edit lost as expected'
    )
  } catch (e) {
    results.failure = e.message
    throw e
  } finally {
    await ctx?.close()
    results.finish = new Date().toISOString()
    fs.writeFileSync(path.join(out, 'crash.json'), JSON.stringify(results, null, 2))
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
