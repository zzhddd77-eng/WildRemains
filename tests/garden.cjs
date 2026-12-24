/** Play the distributed evening save, photograph it, harvest both crops and bake. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
module.exports = async (p, go, snap, browser, out) => {
  const file = path.join(__dirname, '..', 'examples', '白石溪农庄-第四天.json')
  const org = JSON.parse(fs.readFileSync(file, 'utf8'))
  const { click, wait, key, prepare, look, walk, snapshot, count } = require('./driver.cjs')(p)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const photo = async (name) => {
    const download = p.waitForEvent('download')
    await key('F2')
    const dest = path.join(out, name + '.png')
    await (await download).saveAs(dest)
    const img = fs.readFileSync(dest)
    assert.equal(img.readUInt32BE(16), 1920)
    assert.equal(img.readUInt32BE(20), 1080)
  }
  p.setDefaultTimeout(9000)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('saves')
  await p.setInputFiles('#file', file)
  await p.click('[data-act^="load:"]')
  await wait(2300)
  await prepare()
  try {
    const before = await snapshot()
    assert.deepEqual(before.bag, org.bag)
    const farms = before.pieces.filter((p) => p.kind === 'farm'),
      pot = before.pieces.find((p) => p.kind === 'pot')
    assert.equal(farms.length, 2)
    assert(farms.every((f) => f.growth === 1))
    await photo('porch-sunset')
    await walk(1.3, 789.18)
    await look(1.3, 3.42, 784.9)
    await photo('garden-porch')
    await walk(-3, 787)
    await walk(-4.65, 783.4)
    await look(-7.3, 3.5, 780.5)
    await photo('garden-slope')
    await walk(-5.34, 780.39)
    await look(-7.29, 3.52, 780.13)
    await wait(600)
    await photo('both-fields')
    await snap('garden-twins')
    await walk(-5.83, 780.96)
    for (const field of farms) {
      const focus = await look(field.x, field.y + 0.16, field.z)
      assert.equal(focus[1], 'farm')
      assert.match(focus[0], /收获/)
      await key('e')
    }
    const after = await snapshot()
    for (const [id, n] of Object.entries({ wheat: 6, grain: 2, carrot: 5, seed: 2 }))
      assert.equal(count(after, id) - count(before, id), n)
    await look(pot.x, pot.y + 0.45, pot.z)
    await key('e')
    await click('craft:23')
    await key('Tab')
    const baked = await snapshot()
    assert.equal(count(baked, 'bread'), 2)
    assert.equal(count(baked, 'water'), 1)
    await key('Escape')
    await click('leave')
    await p.reload()
    await click('continue')
    await wait(1300)
    const saved = await snapshot()
    assert.deepEqual(saved.bag, baked.bag)
    assert(saved.pieces.filter((q) => q.kind === 'farm').every((q) => !q.plant))
    assert.deepEqual(errors, [])
    console.log('PASS farm example, sunsets, two harvests, seed return, bread, reload and emptied fields')
  } catch (e) {
    const s = await snapshot()
    console.error(s.x, s.y, s.z, s.msg, errors)
    await snap('garden-failure').catch(() => {})
    throw e
  }
}
