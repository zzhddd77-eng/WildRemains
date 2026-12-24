/** Loopback by default. Only --live <GitHub Pages project URL> opts into a network check. */
const { chromium } = require('playwright')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const root = path.resolve(__dirname, '..')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(root, 'work'))
const html = fs.readFileSync(path.join(root, 'dist', 'index.html'))
const args = process.argv.slice(2).filter((s) => s !== '--')
const live = args.length > 0
if (live) {
  assert(args.length === 2 && args[0] === '--live', 'Usage: test:pages [--live <URL>]')
  assert(
    /^https:\/\/[a-z0-9-]+\.github\.io\/[a-z0-9_][a-z0-9_.-]*\/$/i.test(args[1]),
    'Expected a GitHub Pages project URL with a trailing slash'
  )
}
const prefix = live ? new URL(args[1]).pathname : '/wild-remains/'
const report = {
  start: new Date().toISOString(),
  target: live ? args[1] : 'loopback',
  sha256: createHash('sha256').update(html).digest('hex'),
  requests: [],
  errors: [],
}
const server = http.createServer((req, res) => {
  report.requests.push(req.url)
  if (req.method !== 'GET' || ![prefix, prefix + 'index.html'].includes(req.url)) {
    res.writeHead(404)
    return res.end('File not present')
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  })
  res.end(html)
})
async function run() {
  fs.mkdirSync(out, { recursive: true })
  if (!live)
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve))
  const url = live ? args[1] : 'http://127.0.0.1:' + server.address().port + prefix
  const browser = await chromium.launch({
    channel: process.env.WR_CHANNEL || 'msedge',
    headless: true,
    args: ['--disable-background-networking'],
  })
  report.browser = browser.version()
  try {
    const options = { viewport: { width: 1366, height: 768 }, acceptDownloads: true, serviceWorkers: 'block' }
    const ctx = await browser.newContext(options)
    await ctx.route('**/*', (route) => {
      const req = route.request()
      if (req.method() === 'GET' && [url, url + 'index.html'].includes(req.url())) {
        if (live) report.requests.push(new URL(req.url()).pathname)
        return route.continue()
      }
      report.errors.push('Unexpected asset or network request')
      return route.abort()
    })
    const page = async (name = '', context = ctx) => {
      const p = await context.newPage()
      p.setDefaultTimeout(live ? 40000 : 18000)
      p.on('pageerror', (e) => report.errors.push(e.message))
      p.on('console', (m) => {
        if (m.type() === 'error') report.errors.push(m.text().slice(0, 150))
      })
      const response = await p.goto(
        context === ctx ? url + name : pathToFileURL(path.join(root, 'dist', 'index.html')).href
      )
      assert.equal(response.status(), 200)
      assert(html.equals(await response.body()), 'Page bytes differ from the local build')
      await p.locator('.home').waitFor()
      assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
      assert.equal(await p.evaluate(() => document.querySelector('#view').getContext('webgl2').getError()), 0)
      return p
    }
    let p = await page()
    const action = (k) => p.locator('[data-act="' + k + '"]').click()
    const inGame = () => p.locator('#bar').waitFor({ state: 'visible' })
    const exportSave = async () => {
      const [dl] = await Promise.all([p.waitForEvent('download'), action('export')])
      return JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
    }
    const pause = async () => {
      await p.keyboard.press('Escape')
      await p.locator('[data-act=resume]').waitFor()
    }
    await action('new')
    await p.fill('#name', '海岸 · 静态子目录')
    await p.fill('#seed', '7124')
    await p.click('[type=submit]')
    await inGame()
    await p.waitForTimeout(900)
    report.pointer = await p.evaluate(() => {
      const canvas = document.querySelector('#view')
      if (document.pointerLockElement === canvas) return 'locked'
      return canvas.classList.contains('manual') ? 'drag' : 'unavailable'
    })
    assert.notEqual(report.pointer, 'unavailable')
    await p.keyboard.down('w')
    await p.waitForTimeout(980)
    await p.keyboard.up('w')
    await p.keyboard.press('Tab')
    await p.dragAndDrop('[data-slot=b6]', '[data-slot=b10]')
    await p.keyboard.press('Tab')
    await inGame()
    await p.screenshot({ path: path.join(out, 'pages-bay.jpg'), quality: 90, type: 'jpeg' })
    await pause()
    await action('save')
    const first = await exportSave()
    assert(first.p.z < 779 && first.bag[10]?.n === 3 && !first.bag[6])
    await p.waitForFunction((id) => !!localStorage.getItem('wr.island.' + id), first.id)
    await p.close()
    p = await page('index.html')
    await action('continue')
    await inGame()
    await p.waitForTimeout(650)
    await pause()
    const second = await exportSave()
    assert.equal(first.id, second.id)
    assert.deepEqual(first.bag, second.bag)
    assert(Math.abs(first.p.z - second.p.z) < 0.1)
    const disk = await p.evaluate(async (id) => {
      const db = await new Promise((ok, no) => {
        const r = indexedDB.open('WildRemains_Offline', 1)
        r.onsuccess = () => ok(r.result)
        r.onerror = () => no(r.error)
      })
      const result = await new Promise((ok, no) => {
        const r = db.transaction('worlds').objectStore('worlds').get(id)
        r.onsuccess = () => ok(r.result)
        r.onerror = () => no(r.error)
      })
      db.close()
      return { mirror: JSON.parse(localStorage.getItem('wr.island.' + id)).bag, db: result.bag }
    }, first.id)
    assert.deepEqual(disk.db, first.bag)
    assert.deepEqual(disk.mirror, first.bag)
    await action('leave')
    await p.locator('.home').waitFor()
    // Transfer only this synthetic world. The offline game has a separate, empty browser profile.
    const importWorld = async (source, count) => {
      await action('saves')
      await p.setInputFiles('#file', {
        name: 'roundtrip.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(source)),
      })
      await p.waitForFunction((n) => document.querySelectorAll('[data-act^="load:"]').length === n, count)
      await p.locator('[data-act^="load:"]').first().click()
      await inGame()
      await p.waitForTimeout(580)
      await pause()
      const imported = await exportSave()
      assert.notEqual(imported.id, source.id)
      assert.equal(imported.seed, source.seed)
      assert.deepEqual(imported.bag, source.bag)
      assert(Math.abs(imported.p.z - source.p.z) < 0.1)
      return imported
    }
    const web = p
    const offline = await browser.newContext({ ...options, offline: true })
    p = await page('', offline)
    const transferred = await importWorld(first, 1)
    await offline.close()
    p = web
    await p.bringToFront()
    const copy = await importWorld(transferred, 2)
    assert.notEqual(copy.id, first.id)
    assert.deepEqual(copy.bag, first.bag)
    report.restored = {
      z: second.p.z,
      inventory: true,
      localStorage: true,
      indexedDB: true,
      importedCopy: true,
      webToFileToWeb: true,
    }
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.requests, [prefix, prefix + 'index.html'])
    console.log(
      'PASS project prefix, single-file loading, play, two storage layers, fresh page, web to offline to web, pointer',
      report.pointer
    )
  } finally {
    await browser.close()
  }
}
run()
  .catch((e) => {
    report.failure = e.message
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => {
    if (server.listening) server.close()
    report.finish = new Date().toISOString()
    fs.writeFileSync(path.join(out, live ? 'pages-live.json' : 'pages.json'), JSON.stringify(report, null, 2))
  })
