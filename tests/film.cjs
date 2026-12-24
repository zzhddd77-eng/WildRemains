/** Browser smoke check for the separate gameplay video. Explicit --live opts into GitHub Pages. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const root = path.join(__dirname, '..')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(root, 'work'))
const args = process.argv.slice(2).filter((s) => s !== '--')
const live = args.length > 0
if (live) {
  assert(args.length === 2 && args[0] === '--live', 'Usage: test:film [--live <project URL>]')
  assert(/^https:\/\/[a-z0-9-]+\.github\.io\/[a-z0-9_][a-z0-9_.-]*\/$/i.test(args[1]))
}
const report = { target: live ? args[1] : 'loopback', errors: [], chapters: [], sizes: [] }
async function run() {
  const { preview } = await import('vite')
  fs.mkdirSync(out, { recursive: true })
  const server = live
    ? null
    : await preview({
        root,
        configFile: false,
        base: '/WildRemains/',
        build: { outDir: 'artifacts/pages' },
        preview: { host: '127.0.0.1', port: 0, open: false },
      })
  let browser
  try {
    const base = live ? args[1] : 'http://127.0.0.1:' + server.httpServer.address().port + '/WildRemains/'
    const url = base + 'demo/'
    const expected = fs.readFileSync(path.join(root, 'artifacts/pages/demo/index.html'))
    const allowed = new Set(
      ['', 'white-sail-bay.mp4', 'white-sail-bay.zh.vtt', 'white-sail-bay.en.vtt', 'coast.jpg'].map(
        (s) => url + s
      )
    )
    browser = await chromium.launch({
      channel: 'msedge',
      headless: true,
      args: ['--disable-background-networking', '--mute-audio'],
    })
    report.browser = browser.version()
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1366, height: 768 } })
    const p = await ctx.newPage()
    p.setDefaultTimeout(live ? 45000 : 10000)
    p.on('pageerror', (e) => report.errors.push(e.message))
    p.on('request', (r) => {
      if (!allowed.has(r.url().split('#')[0])) report.errors.push('Unexpected asset request')
    })
    p.on('response', (r) => {
      if (r.status() >= 400) report.errors.push('HTTP ' + r.status())
    })
    const load = async (language) => {
      const res = await p.goto(url + (language === 'en' ? '#en' : ''))
      assert(res?.status() === 200 && expected.equals(await res.body()), 'Unexpected film page')
      await p.waitForFunction((lang) => {
        const track = document.querySelector('track[srclang="' + lang + '"]')
        return (
          track.track.mode === 'showing' &&
          track.track.cues?.length === 13 &&
          document.querySelector('video').readyState >= 1
        )
      }, language)
    }
    await load('zh')
    const v = p.locator('video')
    report.clip = await v.evaluate((q) => [q.videoWidth, q.videoHeight, q.duration])
    assert.deepEqual(report.clip.slice(0, 2), [1280, 720])
    assert(Math.abs(report.clip[2] - 53.67) < 0.12)
    assert.equal(await p.locator('.play').evaluate((a) => a.href), base)
    for (const [width, height] of [
      [1366, 768],
      [390, 844],
      [320, 640],
    ]) {
      await p.setViewportSize({ width, height })
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await p.screenshot({
        path: path.join(out, 'film-' + width + '.jpg'),
        type: 'jpeg',
        quality: 88,
        fullPage: true,
      })
      report.sizes.push(width)
    }
    await p.locator('[data-lang="en"]').click()
    await p.waitForFunction(() => document.querySelector('track[srclang="en"]').track.cues?.length === 13)
    for (const item of await p.locator('[data-at]').all()) {
      const at = Number(await item.getAttribute('data-at'))
      await item.click()
      await p.waitForFunction((t) => {
        const v = document.querySelector('video')
        return !v.paused && !v.seeking && v.currentTime > t + 0.09 && v.currentTime < t + 4 && v.readyState >= 2
      }, at)
      await v.evaluate((q) => q.pause())
      assert.equal(await item.getAttribute('aria-current'), 'true')
      report.chapters.push(at)
    }
    assert.equal(report.chapters.length, 4)
    await p.locator('[data-lang=""]').click()
    assert(await v.evaluate((q) => [...q.textTracks].every((t) => t.mode !== 'showing')))
    await p.goto('about:blank')
    await load('en')
    assert.deepEqual(report.errors, [])
    console.log(
      'PASS gameplay film, 4 chapters, both 13-cue tracks, captions off, 3 widths, game link',
      report.clip
    )
    report.finish = new Date().toISOString()
  } finally {
    await browser?.close()
    await server?.close()
  }
}
run()
  .catch((e) => {
    report.failure = e.message
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => {
    fs.writeFileSync(path.join(out, live ? 'film-live.json' : 'film.json'), JSON.stringify(report, null, 2))
  })
