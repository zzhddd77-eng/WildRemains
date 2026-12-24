/** Start the developer server on loopback for this session only. */
const { chromium } = require('playwright'),
  path = require('node:path')
const assert = require('node:assert/strict')
async function run() {
  const root = path.resolve(__dirname, '..')
  const { createServer } = await import('vite')
  process.chdir(root)
  const dev = await createServer({
    root,
    server: { host: '127.0.0.1', port: 5182, open: false, hmr: false },
    logLevel: 'error',
  })
  let browser
  try {
    await dev.listen()
    const url = dev.resolvedUrls.local[0]
    assert.equal(new URL(url).hostname, '127.0.0.1')
    console.log('Vite on loopback / development build')
    browser = await chromium.launch({
      channel: 'msedge',
      headless: true,
      args: ['--disable-background-networking'],
    })
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
    p.setDefaultTimeout(20000)
    const errors = [],
      external = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 200))
    })
    await p.route('**/*', (route) => {
      const s = route.request().url()
      if (s.startsWith(url)) return route.continue()
      external.push(s)
      return route.abort()
    })
    await p.goto(url)
    await p.locator('.home').waitFor()
    assert.equal(p.url(), url)
    assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'function')
    await p.click('[data-act="new"]')
    await p.fill('#name', '松针角')
    await p.fill('#seed', '7124')
    await p.click('[type=submit]')
    await p.waitForFunction(() => inspectIsland().game?.w.name === '松针角')
    await p.waitForTimeout(600)
    await p.keyboard.down('w')
    await p.waitForTimeout(610)
    await p.keyboard.up('w')
    await p.keyboard.press('Escape')
    await p.click('[data-act="leave"]')
    await p.locator('.home').waitFor()
    await p.reload()
    await p.click('[data-act="continue"]')
    await p.waitForFunction(() => inspectIsland().game?.w.name === '松针角')
    const sample = await p.evaluate(() => {
      let { game: g, renderer: r } = inspectIsland()
      return { name: g.w.name, seed: g.w.seed, z: g.w.p.z, gl: r.getContext().getError() }
    })
    assert.equal(sample.seed, 7124)
    assert.equal(sample.gl, 0)
    assert(sample.z < 779)
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
    console.log('PASS Vite development entry / menu, new world, movement, reload and continue', sample)
  } finally {
    if (browser) await browser.close()
    await dev.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
