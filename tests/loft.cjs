/** Two storeys built with earned materials. No game state mutations through the test harness. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, browser, out) => {
  const r = { start: new Date().toISOString(), browser: browser.version(), steps: [], errors: [], requests: [] }
  const keep = () => fs.writeFileSync(path.join(out, 'loft.json'), JSON.stringify(r, null, 2))
  const { wait, click, key, prepare, snapshot, look, walk, pick, chop, place, count } =
    require('./driver.cjs')(p)
  const point = async (label) => {
    const s = await snapshot()
    const sheltered = await p.evaluate(() => {
      const { game: g } = inspectIsland(),
        { x, y, z } = g.w.p
      return g.builder.sheltered(x, y, z)
    })
    r.steps.push({
      label,
      x: s.x,
      y: s.y,
      z: s.z,
      wood: count(s, 'wood'),
      parts: s.pieces.filter((o) => !['note', 'cache', 'radio'].includes(o.kind)).length,
      sheltered,
    })
    console.log(label, r.steps.at(-1))
    keep()
    return r.steps.at(-1)
  }
  p.on('pageerror', (e) => r.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') r.errors.push(m.text())
  })
  p.on('request', (a) => {
    if (/^https?:/.test(a.url())) r.requests.push(a.url())
  })
  p.setDefaultTimeout(7000)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('new')
  await p.fill('#seed', '7124')
  await p.fill('#name', '松风小楼')
  await p.click('[type=submit]')
  await wait(1700)
  await prepare()
  try {
    await pick('s0')
    await pick('s1')
    await key('Tab')
    await click('craft:0')
    await key('Tab')
    await walk(-3.22, 776.15)
    await pick('s3')
    await pick('s12')
    await chop('s4')
    await walk(-3.28, 780.45)
    await chop('s5')
    await walk(-5.1, 766.4)
    await chop('s8')
    await walk(-5.5, 762.38)
    await chop('-1:15:39')
    assert.equal((await point('四棵树')).wood, 36)
    await key('Tab')
    await click('craft:4')
    await click('craft:4')
    await key('Tab')
    await walk(-5, 777)
    const { x, y, z } = await place('foundation', -5, 3.03, 774)
    await walk(x, z + 0.1, true)
    const stairsBase = await place('foundation', x, y, z + 3)
    assert(Math.abs(stairsBase.z - z - 3) < 0.002 && Math.abs(stairsBase.y - y) < 0.002)
    await place('wall', x - 1.2, y, z)
    await place('window', x, y, z - 1.2)
    const lowerDoor = await place('door', x + 1.2, y, z)
    const floor = await place('floor', x - 1.5, y + 2.21, z)
    assert(Math.abs(floor.y - y - 2.7) < 0.002)
    const stairs = await place('stairs', x, y, z + 3)
    assert(Math.abs(stairs.z - stairsBase.z) < 0.002)
    await walk(x + 0.02, z + 0.51)
    await place('bench', x, y, z - 0.8)
    assert((await point('底层工坊')).sheltered)
    await look(lowerDoor.x, y + 1, lowerDoor.z)
    await key('e')
    await wait(430)
    await walk(x, z)
    await walk(x + 2.9, z)
    await walk(x + 2.96, z + 5.72)
    await walk(x, z + 5.51)
    await look(x, y + 1.57, z + 1.48)
    await wait(480)
    await snap('loft-stairs')
    await walk(x, z + 3.17, true)
    await walk(x, z + 0.22)
    const top = floor.y
    assert(Math.abs((await point('登上二层')).y - top) < 0.01)
    for (const [k, dx, dz] of [
      ['wall', -1.5, 0],
      ['window', 0, -1.5],
      ['window', 1.5, 0],
      ['door', 0, 1.5],
    ]) {
      // Deliberately miss the north and east edges by 12 cm. The upper rim should still catch the preview.
      const aim = k === 'window' ? 1.08 : 0.8
      const q = await place(k, x + dx * aim, top, z + dz * aim)
      assert(Math.abs(q.y - top) < 0.01)
    }
    const roof = await place('roof', x + 1.5, top + 2.21, z)
    assert(Math.abs(roof.y - top - 2.7) < 0.01)
    await walk(x + 0.14, z + 0.53)
    const chest = await place('chest', x + 0.77, top, z - 0.85)
    await look(chest.x, top + 0.35, chest.z)
    await key('e')
    assert.equal((await snapshot()).page, 'chest')
    const bark = (await snapshot()).bag.findIndex((o) => o?.id === 'bark')
    await p.dragAndDrop('[data-slot=b' + bark + ']', '[data-slot=c0]')
    await key('Tab')
    const bed = await place('bed', x - 0.8, top, z - 0.065, true)
    assert((await point('二层卧室')).sheltered)
    await look(bed.x + 0.7, top + 1, bed.z - 0.87)
    await wait(3100)
    await snap('loft-room')
    assert.equal((await look(x + 0.26, top, z - 0.38))[1], 'floor')
    await key('x')
    // Compare two paused snapshots so normal weathering on approach cannot
    // account for any change. Every field including hit points is compared.
    const before = await snapshot()
    assert.equal(before.page, 'manage')
    await click('dismantle')
    const blocked = await snapshot()
    assert.equal(blocked.page, 'manage')
    assert.match(await p.locator('body').innerText(), /请先拆除上方构件|移除地板上的构件/)
    assert.deepEqual(blocked.pieces, before.pieces)
    assert.deepEqual(blocked.bag, before.bag)
    await key('Escape')
    await point('拒绝拆除使用中的楼板')
    assert.equal((await look(x, top + 1, z + 1.5))[1], 'door')
    await key('e')
    await wait(400)
    await walk(x, z + 3.22)
    await walk(x, z + 6)
    assert((await point('下楼')).y < y + 0.01)
    await walk(x + 5.2, z + 7.9)
    await look(x, y + 2.8, z + 1.05)
    await wait(3200)
    await snap('loft-house')
    await key('Escape')
    await click('save')
    const [download] = await Promise.all([p.waitForEvent('download'), click('export')])
    await download.saveAs(path.join(out, 'pine-house.json'))
    const saved = await snapshot()
    assert.equal(saved.pieces.find((o) => o.id === chest.id).items[0].n, 8)
    await p.reload()
    await click('continue')
    await wait(1200)
    await prepare()
    const loaded = await snapshot()
    assert.deepEqual(loaded.bag, saved.bag)
    assert.deepEqual(
      loaded.pieces.map((o) => [o.kind, o.id, o.open, o.items]),
      saved.pieces.map((o) => [o.kind, o.id, o.open, o.items])
    )
    await walk(x, z + 5.51)
    await walk(x, z + 3.17, true)
    await walk(x, z + 0.43)
    assert(Math.abs((await point('读档后再次进卧室')).y - top) < 0.01)
    assert.equal((await look(bed.x, top + 0.33, bed.z))[1], 'bed')
    await key('e')
    assert.equal((await snapshot()).page, 'sleep')
    assert.deepEqual(r.errors, [])
    assert.deepEqual(r.requests, [])
    r.finish = new Date().toISOString()
    keep()
    console.log('PASS two storeys, stair traversal, chest, bed, support guard and reload')
  } catch (err) {
    const s = await snapshot()
    r.failure = String(err)
    keep()
    console.log(
      'diagnostic',
      s.x,
      s.y,
      s.z,
      s.lock,
      s.page,
      s.msg,
      JSON.stringify(s.pr),
      s.bag.filter(Boolean),
      r.errors
    )
    await snap('loft-error')
    throw err
  }
}
