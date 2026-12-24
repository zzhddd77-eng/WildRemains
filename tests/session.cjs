/** Slow, production-only complement to the controlled stress circuit.
 * Keep a real world running for one full day. No time overrides, teleportation,
 * debugging bundle, state writes or forced garbage collection during play. */
const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { createHash } = require('node:crypto')
const assert = require('node:assert/strict')
const repo = path.resolve(__dirname, '..')
const args = process.argv.slice(2)
const base = path.resolve(args.find((a) => !a.startsWith('--')) || repo)
const quick = args.includes('--quick')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(repo, 'work', 'session'))
fs.mkdirSync(out, { recursive: true })
const profile = fs.mkdtempSync(path.join(out, 'overnight-'))
const html = path.join(base, 'dist', 'index.html')
const example = path.join(base, 'examples', '白帆湾-第二天.json')
const starting = JSON.parse(fs.readFileSync(example, 'utf8'))
const result = {
  quick,
  game: createHash('sha256').update(fs.readFileSync(html)).digest('hex').toUpperCase(),
  start: new Date().toISOString(),
  samples: [],
  errors: [],
  requests: [],
}
const record = () =>
  fs.writeFileSync(
    path.join(out, quick ? 'session-quick.json' : 'session.json'),
    JSON.stringify(result, null, 2)
  )
let ctx, p
async function open() {
  ctx = await chromium.launchPersistentContext(profile, {
    channel: 'msedge',
    headless: true,
    offline: true,
    acceptDownloads: true,
    viewport: { width: 1280, height: 720 },
    args: ['--disable-background-networking'],
  })
  p = ctx.pages()[0] || (await ctx.newPage())
  p.setDefaultTimeout(14000)
  p.on('crash', () => result.errors.push('renderer crash'))
  p.on('pageerror', (e) => result.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') result.errors.push(m.text().slice(0, 160))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) result.requests.push(r.url())
  })
  await p.goto(pathToFileURL(html).href)
  await p.locator('.home').waitFor()
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
  result.browser = ctx.browser()?.version()
}
const { setTimeout: delay } = require('node:timers/promises')
async function key(k) {
  await p.keyboard.press(k)
  await delay(145)
}
async function click(action) {
  await p.click('[data-act="' + action + '"]')
  await delay(145)
}
async function playing() {
  await p.waitForSelector('#hud:not([hidden])')
  await p.waitForFunction(() => !!document.pointerLockElement)
}
async function exported() {
  await key('Escape')
  const [file] = await Promise.all([p.waitForEvent('download'), click('export')])
  return JSON.parse(fs.readFileSync(await file.path(), 'utf8'))
}
async function snapshot() {
  return p.evaluate(async () => {
    const canvas = document.querySelector('#view')
    const mirror = JSON.parse(
      localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('wr.island.')))
    )
    const disk = await new Promise((resolve, reject) => {
      const open = indexedDB.open('WildRemains_Offline', 1)
      open.onerror = () => reject(open.error)
      open.onsuccess = () => {
        const db = open.result
        const tx = db.transaction('worlds', 'readonly')
        const request = tx.objectStore('worlds').get(mirror.id)
        tx.oncomplete = () => resolve(request.result)
        tx.onabort = () => reject(tx.error)
        db.close()
      }
    })
    return {
      mirrorSec: mirror.sec,
      databaseSec: disk.sec,
      t: disk.t,
      weather: disk.weather,
      health: disk.p.health,
      temp: disk.p.temp,
      water: disk.bag[8]?.n,
      closed: !disk.pieces.find((q) => q.kind === 'door').open,
      playing: !document.querySelector('#hud').hidden,
      dom: document.getElementsByTagName('*').length,
      gl: canvas.getContext('webgl2').getError(),
      canvas: [canvas.width, canvas.height],
    }
  })
}
async function run() {
  await open()
  await click('settings')
  const opt = (k) => p.locator('[data-opt=' + k + ']')
  await opt('quality').selectOption('0')
  await opt('shadow').selectOption('0')
  await opt('distance').press('Home')
  await opt('frameLimit').selectOption('30')
  for (let i = 0; i < 6; i++) await opt('minutes').press('ArrowRight')
  assert.equal(await opt('minutes').inputValue(), '60')
  await click('back')
  await click('saves')
  await p.setInputFiles('#file', example)
  await p.locator('[data-act^="load:"]').first().click()
  await playing()
  await delay(700)
  // Face the open door from inside the furnished hut and close it using E.
  await p.keyboard.down('ArrowUp')
  await delay(320)
  await p.keyboard.up('ArrowUp')
  await p.keyboard.down('ArrowLeft')
  try {
    await p.waitForFunction(() => document.querySelector('#prompt').textContent.includes('关门'), null, {
      timeout: 6000,
    })
  } finally {
    await p.keyboard.up('ArrowLeft')
  }
  await key('e')
  await delay(400)
  const before = await exported()
  assert.equal(before.pieces.find((q) => q.kind === 'door').open, false)
  assert.deepEqual(before.bag, starting.bag)
  const cdp = await ctx.newCDPSession(p)
  await click('resume')
  await playing()
  const activeSince = Date.now()
  let last = activeSince
  for (let i = 1; i <= (quick ? 1 : 61); i++) {
    await p.keyboard.down(i % 2 ? 'ArrowRight' : 'ArrowLeft')
    await delay(680)
    await p.keyboard.up(i % 2 ? 'ArrowRight' : 'ArrowLeft')
    await p.keyboard.down('c')
    await delay(365)
    await p.keyboard.up('c')
    await key('Tab')
    assert.equal(await p.locator('[data-slot]').count(), 45)
    if (i === 30 || quick) {
      await p.click('[data-slot="b8"]')
      await click('eat')
    }
    await key('Tab')
    await playing()
    await key('m')
    await p.waitForSelector('#atlas')
    await key('m')
    await playing()
    await delay(Math.max(0, 61000 - (Date.now() - last)))
    last = Date.now()
    await playing()
    const state = await snapshot()
    const heap = await cdp.send('Runtime.getHeapUsage')
    const row = {
      minute: i,
      elapsed: (last - activeSince) / 1000,
      jsBytes: heap.usedSize,
      external: heap.backingStorageSize,
      ...state,
    }
    const older = result.samples.at(-1)
    result.samples.push(row)
    record()
    console.log(
      'minute',
      i,
      'day hours',
      row.t.toFixed(2),
      'heap MiB',
      (row.jsBytes / 1048576).toFixed(2),
      'saved',
      row.databaseSec.toFixed(1)
    )
    assert(row.playing && row.gl === 0 && row.health === 100 && row.closed)
    for (const k of ['mirrorSec', 'databaseSec']) assert(row[k] > (older?.[k] ?? before.sec), 'stale ' + k)
    assert(Math.abs(row.databaseSec - row.mirrorSec) < 46)
    assert.deepEqual(result.errors, [])
    assert.deepEqual(result.requests, [])
    if ([1, 30, 61].includes(i))
      await p.screenshot({ path: path.join(out, 'minute-' + i + '.jpg'), quality: 88 })
  }
  const after = await exported()
  result.activeSeconds = after.sec - before.sec
  result.islandHours = after.t - before.t
  assert(quick || result.activeSeconds >= 3600)
  assert(quick || result.islandHours >= 24)
  const expected = structuredClone(before.bag)
  expected[8].n--
  assert.deepEqual(after.bag, expected)
  assert.equal(after.p.health, 100)
  await click('leave')
  await p.locator('.home').waitFor()
  await ctx.close()
  await open()
  await click('continue')
  await playing()
  await delay(850)
  const reopened = await exported()
  assert.equal(after.id, reopened.id)
  assert.deepEqual(after.bag, reopened.bag)
  assert.equal(after.pieces.length, reopened.pieces.length)
  assert.deepEqual(
    after.pieces.find((v) => v.kind === 'chest').items,
    reopened.pieces.find((v) => v.kind === 'chest').items
  )
  assert(!reopened.pieces.find((v) => v.kind === 'door').open && reopened.sec >= after.sec)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.requests, [])
  result.resume = true
  result.finish = new Date().toISOString()
  console.log(
    'PASS',
    quick ? 'short preflight' : 'full day in production',
    result.activeSeconds,
    'active seconds, two advancing saves and process restart'
  )
}
run()
  .catch(async (e) => {
    result.failure = e.message
    console.error(e)
    process.exitCode = 1
    if (p && !p.isClosed())
      await p.screenshot({ path: path.join(out, 'session-failure.jpg'), timeout: 5000 }).catch(() => {})
  })
  .finally(async () => {
    record()
    await ctx?.close()
  })
