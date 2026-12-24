/** Test an imported legacy coordinate embedded in a wall using only the shipping UI. */
const fs = require('node:fs'),
  path = require('node:path'),
  { randomUUID } = require('node:crypto')
const assert = require('node:assert/strict')
module.exports = async (p, go, snap, browser, out) => {
  const { key, click, wait } = require('./driver.cjs')(p)
  const w = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'examples', '白帆湾-第二天.json'), 'utf8'))
  const here = { x: 9.75, y: 4.3, z: 783 }
  Object.assign(w.p, here, { pitch: -0.2, yaw: 0 })
  w.name = '墙内旧坐标'
  w.pieces.push(...['floor', 'wall'].map((kind) => ({ ...here, kind, rot: 0, id: randomUUID(), hp: 100 })))
  const report = { browser: browser.version(), errors: [], requests: [] }
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  const copy = async () => {
    await key('Escape')
    const [dl] = await Promise.all([p.waitForEvent('download'), click('export')])
    const save = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
    assert.deepEqual(w.bag, save.bag)
    assert.deepEqual(w.changes, save.changes)
    assert.deepEqual(
      w.pieces.map((q) => q.id),
      save.pieces.map((q) => q.id)
    )
    assert.equal(w.p.health, save.p.health)
    return save.p
  }
  try {
    await go()
    await click('saves')
    await p.setInputFiles('#file', {
      name: 'wall.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(w)),
    })
    await p.locator('[data-act^="load:"]').first().click()
    await p.waitForFunction(() => !!document.pointerLockElement)
    await wait(420)
    await p.keyboard.down('s')
    await wait(400)
    await p.keyboard.up('s')
    const before = await copy()
    assert.equal(before.z, here.z)
    await p.locator('[data-act=unstick]').waitFor()
    await snap('unstick-present')
    await click('unstick')
    await p.waitForFunction(() => !!document.pointerLockElement)
    await wait(320)
    const after = await copy()
    const d = Math.hypot(before.x - after.x, before.z - after.z)
    assert(d > 0.265 && d < 0.6)
    assert.equal(await p.locator('[data-act=unstick]').count(), 0)
    await click('save')
    await wait(280)
    await p.reload()
    await click('continue')
    await p.waitForFunction(() => !!document.pointerLockElement)
    await wait(500)
    const restart = await copy()
    assert(Math.hypot(restart.x - after.x, restart.z - after.z) < 0.01)
    assert.equal(await p.locator('[data-act=unstick]').count(), 0)
    await click('resume')
    await p.keyboard.down('d')
    await wait(265)
    await p.keyboard.up('d')
    await wait(90)
    const moved = await copy()
    assert(moved.x > restart.x + 0.4)
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.requests, [])
    Object.assign(report, {
      offset: d,
      walked: moved.x - restart.x,
      health: moved.health,
      inventoryPreserved: true,
    })
    console.log(
      'PASS old wall overlap, conditional recovery button, local offset',
      d,
      'saved position and movement after reload'
    )
  } catch (e) {
    report.failure = e.message
    await snap('unstick-failure')
    throw e
  } finally {
    fs.writeFileSync(path.join(out, 'unstick.json'), JSON.stringify(report, null, 2))
  }
}
