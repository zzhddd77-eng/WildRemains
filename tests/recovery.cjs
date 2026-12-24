/** Leave the cabin, dive until unconscious, respawn and recover every stack using inputs only. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, browser, out) => {
  const r = { start: new Date().toISOString(), browser: browser.version(), steps: [], errors: [], requests: [] }
  const keep = () => fs.writeFileSync(path.join(out, 'recovery.json'), JSON.stringify(r, null, 2))
  const { wait, click, key, prepare, snapshot, look, walk } = require('./driver.cjs')(p)
  const sample = path.join(__dirname, '..', 'examples', '白帆湾-第二天.json')
  const original = JSON.parse(fs.readFileSync(sample, 'utf8'))
  const bed = original.pieces.find((q) => q.id === original.home)
  const door = original.pieces.find((q) => q.kind === 'door')
  const read = () =>
    p.evaluate(() => {
      const { game: g, page } = window.inspectIsland(),
        w = g.w
      return {
        page,
        p: w.p,
        t: w.t,
        grave: w.grave,
        way: w.way,
        drops: w.drops,
        bag: w.bag,
        chest: w.pieces.find((q) => q.kind === 'chest').items,
        under: g.motion.under,
      }
    })
  const inventory = (b) => b.filter(Boolean).sort((a, b) => a.id.localeCompare(b.id))
  const record = async (label) => {
    const { p: q, page, t, grave, bag, drops, under } = await read()
    r.steps.push({
      label,
      x: q.x,
      y: q.y,
      z: q.z,
      health: q.health,
      oxygen: q.oxygen,
      under,
      sick: q.sick,
      stacks: inventory(bag).length,
      drops: drops.length,
      grave,
      t,
      page,
    })
    console.log(label, q.health.toFixed(2), q.oxygen.toFixed(2), inventory(bag).length, drops.length)
    keep()
  }
  p.on('pageerror', (e) => r.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') r.errors.push(m.text())
  })
  p.on('request', (e) => {
    if (/^https?:/.test(e.url())) r.requests.push(e.url())
  })
  p.setDefaultTimeout(7500)
  await p.setViewportSize({ width: 1920, height: 1080 })
  const load = async () => {
    await wait(1500)
    await prepare()
    assert((await snapshot()).lock)
  }
  const shore = async () => {
    await walk(door.x, door.z - 0.94)
    await walk(door.x, door.z + 2.2)
    await walk(door.x, 804)
    await walk(door.x, 820)
  }
  try {
    await go('work/qa.html')
    await p.bringToFront()
    await click('saves')
    await p.setInputFiles('#file', sample)
    await p.click('[data-act^="load:"]')
    await load()
    await record('第二天出门')
    await shore()
    await walk(door.x, 839)
    await look(door.x, -2, 845)
    await p.keyboard.down('c')
    await wait(2400)
    assert((await read()).under)
    await record('下潜')
    await p.waitForFunction(() => window.inspectIsland().game.w.p.oxygen < 18, null, { timeout: 40000 })
    await snap('recovery-dive')
    await record('低氧')
    await p.waitForSelector('[data-act=respawn]', { timeout: 36000 })
    r.cause = await p.locator('.panel .note').innerText()
    assert.match(r.cause, /缺氧/)
    await p.keyboard.up('c')
    await snap('recovery-dead')
    await record('失去意识')
    const death = await read()
    assert.equal(death.p.health, 0)
    assert.equal(death.p.oxygen, 0)
    assert.deepEqual(death.bag, original.bag)
    await click('respawn')
    await wait(750)
    // Respawning replaces the player object. Re-bind the read-only pose helper.
    await prepare()
    const awake = await read()
    assert(Math.hypot(awake.p.x - bed.x, awake.p.z - bed.z) < 2)
    assert.equal(awake.p.health, 100)
    assert.equal(awake.bag.filter(Boolean).length, 0)
    assert.deepEqual(awake.grave, { x: death.p.x, z: death.p.z })
    assert.deepEqual(inventory(awake.drops.map((d) => d.stack)), inventory(original.bag))
    assert.deepEqual(awake.chest, death.chest)
    await record('从床旁重生')
    await key('m')
    await p.click('#map-lost')
    await wait(330)
    assert.deepEqual((await read()).way, awake.grave)
    await snap('recovery-map')
    await key('m')
    await key('Escape')
    await click('save')
    await p.reload()
    await click('continue')
    await load()
    assert.deepEqual((await read()).drops, awake.drops)
    assert.deepEqual((await read()).grave, awake.grave)
    await record('重开后海底掉落物和标记完整')
    await shore()
    const u = awake.grave
    await walk(u.x, u.z - 1.63)
    await p.keyboard.down('c')
    await wait(1600)
    await look(u.x, awake.drops[0].y + 0.09, u.z)
    await wait(320)
    await snap('recovery-items')
    for (let i = 0; i < awake.drops.length; i++) {
      const s = await read()
      const q = s.drops[0]
      const prompt = (await look(q.x, q.y + 0.085, q.z))[0]
      assert.match(prompt, /拾取/)
      await key('e')
      assert.equal((await read()).drops.length, s.drops.length - 1)
    }
    await p.keyboard.up('c')
    await wait(1750)
    const complete = await read()
    assert.deepEqual(inventory(complete.bag), inventory(original.bag))
    assert.deepEqual(complete.chest, death.chest)
    assert.equal(complete.grave, null)
    assert(!complete.under)
    await record('全部取回并浮出水面')
    await key('Escape')
    await click('save')
    await p.reload()
    await click('continue')
    await load()
    const again = await read()
    assert.deepEqual(inventory(again.bag), inventory(original.bag))
    assert.equal(again.grave, null)
    assert.equal(again.drops.length, 0)
    assert.deepEqual(again.chest, death.chest)
    await record('第二次重开后无重复物品')
    assert.deepEqual(r.errors, [])
    assert.deepEqual(r.requests, [])
    r.finish = new Date().toISOString()
    keep()
    console.log(
      'PASS oxygen loss, respawn at bed, map, reload, 15 stacks recovered with original durability and dates, no duplicate after reload'
    )
  } catch (e) {
    r.failure = String(e)
    keep()
    console.log('diagnostic', await read())
    await snap('recovery-error')
    throw e
  }
}
