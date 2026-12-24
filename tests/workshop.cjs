/** Continue an actual, exported save using input only, with read access to aim and assert state. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, browser, out) => {
  const generated = path.join(out, 'day-two.json')
  const sample = fs.existsSync(generated)
    ? generated
    : path.join(__dirname, '..', 'examples', '白帆湾-第二天.json')
  const before = JSON.parse(fs.readFileSync(sample, 'utf8'))
  const report = {
    start: new Date().toISOString(),
    seed: before.seed,
    original: before.id,
    steps: [],
    requests: [],
    errors: [],
  }
  const { wait, click, key, prepare, snapshot, look, walk, pick, node, place, count } =
    require('./driver.cjs')(p)
  const record = () => fs.writeFileSync(path.join(out, 'workshop.json'), JSON.stringify(report, null, 2))
  const checkpoint = async (label) => {
    const s = await snapshot()
    console.log(label, s.x.toFixed(2), s.z.toFixed(2), s.msg)
    report.steps.push({
      label,
      x: s.x,
      y: s.y,
      z: s.z,
      items: Object.fromEntries(s.bag.filter(Boolean).map((a) => [a.id, count(s, a.id)])),
      time: await p.innerText('#day'),
    })
    record()
  }
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 200))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  await p.setViewportSize({ width: 1920, height: 1080 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('saves')
  await p.setInputFiles('#file', sample)
  await p.click('[data-act^="load:"]')
  await wait(1250)
  await prepare()
  const equip = async (id) => {
    const state = await snapshot()
    const i = state.bag.findIndex((s) => s?.id === id)
    assert(i >= 0, 'Need ' + id)
    if (i < 9) await key(String(i + 1))
    else {
      await key('Tab')
      await p.click('[data-slot=b' + i + ']')
      await click('eat')
      await key('Tab')
    }
    const after = await snapshot()
    assert.equal(after.bag[after.slot].id, id)
  }
  const mine = async (id) => {
    const [x, y, z, kind] = await node(id)
    const target = await look(x, y + 0.58, z)
    assert.equal(target[2], kind)
    const b = count(await snapshot(), kind)
    await p.mouse.down()
    try {
      await p.waitForFunction((id) => inspectIsland().game.w.changes[id] === 0, id, { timeout: 3900 })
    } finally {
      await p.mouse.up()
    }
    await wait(300)
    const drop = await p.evaluate((k) => inspectIsland().game.w.drops.find((q) => q.stack.id === k), kind)
    assert(drop && drop.stack.n === 1)
    await look(drop.x, drop.y + 0.09, drop.z)
    await key('e')
    assert.equal(count(await snapshot(), kind) - b, kind === 'coal' ? 5 : 6)
  }
  try {
    const loaded = await snapshot()
    report.imported = await p.evaluate(() => inspectIsland().game.w.id)
    assert.notEqual(report.imported, before.id)
    assert.deepEqual(loaded.bag, before.bag)
    assert.equal(loaded.pieces.find((q) => q.kind === 'chest').items[0].n, 6)
    const f = loaded.pieces.find((q) => q.kind === 'foundation')
    const bed = loaded.pieces.find((q) => q.kind === 'bed')
    await checkpoint('第二天起床')
    await walk(f.x, f.z + 4.13)
    await walk(-4, 786.35)
    await walk(-5.68, 775.49)
    await walk(-2.3, 773.23)
    await pick('s18')
    await walk(1.28, 775.82)
    await pick('s9')
    await key('Tab')
    await click('craft:1')
    await key('Tab')
    await equip('pick')
    await checkpoint('自制石镐')
    await walk(-6.5, 773.24)
    await walk(-17.18, 768.84)
    await mine('s14')
    await walk(-21.68, 770.96)
    await mine('s15')
    await checkpoint('开采铁矿煤矿并捡回掉落物')
    await walk(-16.8, 774.5)
    await walk(-5.8, 778.46)
    const furnace = await place('furnace', -5.8, 2.45, 775.97)
    await look(furnace.x, furnace.y + 0.57, furnace.z)
    await key('e')
    assert.equal((await snapshot()).page, 'bag')
    await click('craft:20')
    await click('craft:20')
    await key('Tab')
    assert.equal(count(await snapshot(), 'ingot'), 2)
    const kiln = async () => (await snapshot()).pieces.find((o) => o.kind === 'furnace')
    assert((await kiln()).fuel > 2.9)
    assert(await p.evaluate(() => inspectIsland().game.heat > 0.18))
    await wait(490)
    await snap('workshop-smelt')
    await checkpoint('两次冶炼')
    const bench = loaded.pieces.find((q) => q.kind === 'bench')
    await look(bench.x, bench.y + 0.67, bench.z)
    await key('e')
    assert.equal((await snapshot()).page, 'bag')
    await click('craft:21')
    await key('Tab')
    await equip('ironaxe')
    assert.equal(count(await snapshot(), 'ingot'), 0)
    await checkpoint('工作台制作铁斧')
    const farm = await place('farm', -8.25, 1.88, 779.34)
    await equip('grain')
    await look(farm.x, farm.y + 0.08, farm.z)
    await key('e')
    await key('e')
    const plot = async () => (await snapshot()).pieces.find((q) => q.kind === 'farm')
    assert.equal((await plot()).plant, 'grain')
    assert((await plot()).moist > 0.97)
    assert.equal(count(await snapshot(), 'water'), 3)
    await checkpoint('播种浇水')
    await walk(-3, 787)
    await walk(f.x, f.z + 4.23)
    await walk(f.x, f.z + 0.5, true)
    await look(bed.x, bed.y + 0.31, bed.z)
    await key('e')
    await click('sleepNow')
    await wait(500)
    assert.equal((await plot()).growth, 1)
    assert.equal((await kiln()).fuel, 0)
    await walk(f.x, f.z + 4.23)
    await walk(-3.8, 786.2)
    await walk(-5.83, 780.96)
    await equip('ironaxe')
    await look(farm.x, farm.y + 0.18, farm.z)
    await wait(500)
    await snap('workshop-crop')
    await key('e')
    const harvested = await snapshot()
    assert.equal(count(harvested, 'wheat'), 6)
    assert.equal(count(harvested, 'grain'), 3)
    assert(!(await plot()).plant)
    await checkpoint('第三天收获小麦并留种')
    await look(furnace.x, furnace.y + 0.74, furnace.z)
    await wait(3800)
    await snap('workshop-forge')
    await key('Escape')
    await click('save')
    await p.reload()
    await click('continue')
    await wait(950)
    const final = await snapshot()
    assert.deepEqual(final.bag, harvested.bag)
    assert.equal(final.pieces.find((o) => o.kind === 'farm').plant, undefined)
    assert(final.pieces.some((q) => q.kind === 'furnace'))
    assert.match(await p.innerText('#day'), /第 3 天/)
    // Keep the unmodified in-game download available for the fourth-day test.
    await key('Escape')
    const download = p.waitForEvent('download')
    await click('export')
    await (await download).saveAs(path.join(out, 'day-three.json'))
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, 'day-three.json'), 'utf8')).bag, final.bag)
    assert.deepEqual(report.requests, [])
    assert.deepEqual(report.errors, [])
    report.finish = new Date().toISOString()
    record()
    console.log(
      'PASS imported first night, mining, furnace, iron axe, planting, irrigation, third day harvest and reload'
    )
  } catch (e) {
    report.failure = e.message
    const s = await snapshot()
    report.where = {
      x: s.x,
      y: s.y,
      z: s.z,
      page: s.page,
      msg: s.msg,
      preview: s.pr,
      bag: s.bag.filter(Boolean),
    }
    record()
    console.log('Failure at', report.where)
    await snap('workshop-failure').catch(() => {})
    throw e
  }
}
