/** Exercise the release HTML by importing a wet, cold save and using F. */
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
module.exports = async (p, go, snap, browser, out) => {
  const { key, click, wait } = require('./driver.cjs')(p)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('external request')
  })
  const w = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'examples', '白帆湾-第二天.json'), 'utf8'))
  Object.assign(w, {
    name: '海边失温',
    t: 25,
    weather: 0,
    forecast: 31,
    light: false,
    rain: 0,
    fog: 0,
    cloud: 0.06,
    slot: 3,
  })
  Object.assign(w.p, { x: 0, y: 2, z: 780, pitch: -0.15, yaw: 0, temp: 32, wet: 100, health: 98 })
  w.bag[15] = { id: 'torch', n: 1, d: 160 }
  w.pieces = w.pieces.filter((q) => ['cache', 'radio', 'note'].includes(q.kind))
  w.home = ''
  await go()
  p.setDefaultTimeout(13500)
  await click('saves')
  await p.setInputFiles('#file', {
    name: 'cold.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(w)),
  })
  await p.locator('[data-act^="load:"]').first().click()
  await p.waitForFunction(() => !!document.pointerLockElement)
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
  const copy = async () => {
    await key('Escape')
    const [dl] = await Promise.all([p.waitForEvent('download'), click('export')])
    const save = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
    const { health, temp, wet } = save.p
    return { sec: save.sec, health, temp, wet, lit: save.light, fuel: save.bag[15].d, slot: save.slot }
  }
  await p.waitForFunction(() => document.querySelector('#warnings').innerText.includes('失温'))
  await wait(920)
  const cold = await copy()
  assert(!cold.lit && cold.fuel === 160 && cold.health < 98 && cold.temp < 32)
  await click('resume')
  await key('f')
  await p.waitForFunction(() => document.querySelector('#day').innerText.includes('火把取暖'))
  await snap('cold-light')
  await p.waitForFunction(() => !document.querySelector('#warnings').innerText.includes('失温'), null, {
    timeout: 24000,
  })
  const hot = await copy()
  assert(hot.lit && hot.temp >= 33 && hot.wet < cold.wet && hot.fuel < cold.fuel && hot.slot === 3)
  assert(Math.abs(cold.fuel - hot.fuel - (hot.sec - cold.sec)) < 0.75)
  await click('save')
  await wait(400)
  await p.reload()
  await click('continue')
  await p.waitForFunction(() => document.querySelector('#day')?.innerText.includes('火把取暖'))
  await wait(960)
  await snap('back-above-33')
  const again = await copy()
  assert(again.lit && again.fuel < hot.fuel && again.temp > hot.temp && again.health > hot.health)
  await click('resume')
  await key('f')
  await wait(910)
  const off = await copy()
  assert(!off.lit)
  await click('resume')
  await wait(480)
  const offAgain = await copy()
  assert.equal(offAgain.fuel, off.fuel)
  assert.deepEqual(errors, [])
  fs.writeFileSync(
    path.join(out, 'torch.json'),
    JSON.stringify({ browser: browser.version(), cold, hot, again, off, offAgain, errors }, null, 2)
  )
  console.log(
    'PASS production torch, rewarming and save/continue',
    cold.temp,
    hot.temp,
    again.temp,
    hot.sec - cold.sec
  )
}
