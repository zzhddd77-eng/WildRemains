/** Day four, two linked food chains. No grants, simulation writes or camera teleports. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, browser, out) => {
  const sample = path.join(out, 'day-four.json')
  if (!fs.existsSync(sample)) await require('./homestead.cjs')(p, go, snap, browser, out)
  const w = JSON.parse(fs.readFileSync(sample, 'utf8'))
  const report = {
    start: new Date().toISOString(),
    original: w.id,
    seed: w.seed,
    steps: [],
    errors: [],
    requests: [],
  }
  const { wait, click, key, prepare, snapshot, look, walk, chop, count } = require('./driver.cjs')(p)
  const write = () => fs.writeFileSync(path.join(out, 'coast.json'), JSON.stringify(report, null, 2))
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 200))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  p.setDefaultTimeout(10000)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('saves')
  await p.setInputFiles('#file', sample)
  await p.locator('[data-act^="rename:"]').first().click()
  await p.fill('#world-title', '白石溪农庄')
  await p.click('#rename [type=submit]')
  await p.click('[data-act^="load:"] >> nth=0')
  await wait(1200)
  await prepare()
  const state = () =>
    p.evaluate(() => {
      const { game: g, renderer: r } = inspectIsland(),
        { w } = g
      return {
        id: w.id,
        x: w.p.x,
        z: w.p.z,
        t: w.t,
        food: w.p.food,
        drink: w.p.drink,
        sick: w.p.sick,
        casting: g.angling.active,
        bite: g.angling.biting,
        gl: r.getContext().getError(),
      }
    })
  const amount = async (id) => count(await snapshot(), id)
  const tool = async (id) => (await snapshot()).bag.find((a) => a?.id === id)?.d
  const piece = async (kind) => (await snapshot()).pieces.find((q) => q.kind === kind)
  const step = async (label) => {
    const b = await state(),
      s = await snapshot()
    assert.equal(b.gl, 0)
    report.steps.push({
      label,
      ...b,
      items: Object.fromEntries(s.bag.filter(Boolean).map((a) => [a.id, count(s, a.id)])),
      tools: Object.fromEntries(s.bag.filter((a) => a?.d).map((a) => [a.id, a.d])),
    })
    console.log(label, 'x,z', s.x.toFixed(2), s.z.toFixed(2), 't', b.t.toFixed(2))
    write()
  }
  const use = async (id) => {
    const i = (await snapshot()).bag.findIndex((q) => q?.id === id)
    assert.notEqual(i, -1, 'Need ' + id)
    await key('Tab')
    await p.click('[data-slot=b' + i + ']')
    await click('eat')
    await key('Tab')
  }
  const tap = async () => {
    // No coordinate warp under pointer lock. A move to screen centre after
    // the inventory would also rotate the camera between consecutive casts.
    await p.mouse.down()
    await p.mouse.up()
    await wait(505)
  }
  const cast = async () => {
    await look(-46, 0.37, 770)
    await tap()
    assert((await state()).casting, 'Cast over deep water')
  }
  const bite = () => p.waitForFunction(() => inspectIsland().game.angling.biting, null, { timeout: 10000 })
  try {
    assert.deepEqual((await snapshot()).bag, w.bag)
    const id = (await state()).id
    assert.notEqual(id, w.id)
    const f = await piece('foundation'),
      pot = await piece('pot'),
      farm = await piece('farm'),
      fire = await piece('fire')
    await step('第四天重新导入刚收获的胡萝卜')
    assert.equal(await amount('carrot'), 5)
    await key('Tab')
    await click('craft:3')
    await click('craft:9')
    await key('Tab')
    assert.equal(await tool('rod'), 42)
    assert.equal(await amount('bark'), 3)
    assert.equal(await amount('branch'), 3)
    assert.equal(await amount('rope'), 0)
    await walk(-4.65, 783.4)
    await walk(-3, 787)
    await walk(-18, 781)
    await walk(-40.75, 772)
    await use('bottle')
    await look(-46, 0.3, 770)
    const thirsty = (await state()).drink
    await key('e')
    assert(Math.abs((await state()).drink - Math.min(100, thirsty + 40)) < 0.2)
    await key('e')
    assert((await state()).drink > 99)
    await tap()
    await tap()
    assert.equal(await amount('water'), 6)
    assert.equal(await tool('bottle'), 57)
    await step('搓绳做钓竿，步行到白石溪，喝水和装水')
    await use('rod')
    await look(-46, 0.37, 770)
    await cast()
    await tap()
    assert(!(await state()).casting)
    assert.equal(await amount('fish'), 0)
    assert.equal(await tool('rod'), 41)
    await cast()
    await bite()
    await p.waitForFunction(() => !inspectIsland().game.angling.active, null, { timeout: 6000 })
    assert.equal(await amount('fish'), 0)
    await cast()
    await use('bottle')
    assert(!(await state()).casting)
    assert.equal(await amount('fish'), 0)
    await step('早收、错过咬钩和换工具都没有凭空得到鱼')
    await use('rod')
    await cast()
    await bite()
    await snap('coast-bite')
    await tap()
    assert.equal(await amount('fish'), 1)
    assert.equal(await tool('rod'), 40)
    await key('Tab')
    await click('craft:13')
    await key('Tab')
    assert.equal(await amount('fish'), 1, 'No fire beside the creek')
    assert.equal(await amount('meat'), 0)
    await step('看到浮漂下沉后收线，离开火源不能烤鱼')
    await walk(-18, 781)
    await walk(-3, 787)
    await walk(f.x, f.z + 4.23)
    await look(fire.x, fire.y + 0.17, fire.z)
    assert(!fire.lit)
    await key('e')
    assert((await piece('fire')).lit)
    assert.equal(await amount('wood'), 0)
    await key('e')
    await click('craft:13')
    await key('Tab')
    assert.equal(await amount('fish'), 0)
    assert.equal(await amount('meat'), 1)
    await step('回营地使用最后一块木材点火，把鲜鱼烤熟')
    await walk(-3, 787)
    await walk(-4.65, 783.4)
    await walk(-5.83, 780.96)
    await look(pot.x, pot.y + 0.47, pot.z)
    await key('e')
    await click('craft:24')
    await key('Tab')
    assert.equal(await amount('stew'), 1)
    assert.equal(await amount('meat'), 0)
    assert.equal(await amount('carrot'), 4)
    assert.equal(await amount('water'), 5)
    await use('berry')
    assert((await state()).sick > 40)
    await use('stew')
    assert.equal((await state()).sick, 0)
    assert((await state()).food > 99)
    assert.equal(await amount('stew'), 0)
    await step('用胡萝卜、熟肉和溪水做汤，消除变质野果引起的不适')
    await use('grain')
    await look(farm.x, farm.y + 0.13, farm.z)
    await key('e')
    await key('e')
    assert.equal((await piece('farm')).plant, 'grain')
    assert.equal(await amount('water'), 4)
    await use('ironaxe')
    // The smelter built on day two blocks the old northbound trail.
    await walk(-4.48, 778.66)
    await walk(-4.48, 775.49)
    await walk(-5.1, 766.4)
    await walk(-5.5, 762.38)
    await chop('-1:15:39')
    assert.equal(await amount('wood'), 9)
    assert.equal(await tool('ironaxe'), 198)
    await walk(-5.1, 766.4)
    await walk(-3, 775.4)
    await key('Tab')
    await click('craft:3')
    await click('craft:17')
    await click('craft:5')
    await key('Tab')
    assert.equal(await tool('saw'), 49)
    assert.equal(await amount('plank'), 6)
    assert.equal(await amount('wood'), 7)
    await step('补种小麦，铁斧两次伐木，工作台做锯，一木得五板')
    await walk(-4.48, 775.49)
    await walk(-4.48, 778.66)
    await walk(-5.83, 780.96)
    await look(f.x, f.y + 1.18, f.z)
    await wait(500)
    await snap('coast-camp')
    const before = await snapshot()
    await key('Escape')
    await click('save')
    const download = p.waitForEvent('download')
    await click('export')
    const file = path.join(out, 'creek.json')
    await (await download).saveAs(file)
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).bag, before.bag)
    await p.reload()
    await click('continue')
    await wait(1400)
    assert.equal((await state()).id, id)
    assert.deepEqual((await snapshot()).bag, before.bag)
    assert.equal((await piece('farm')).plant, 'grain')
    assert((await piece('fire')).lit)
    assert.equal(await p.evaluate(() => inspectIsland().game.w.changes['-1:15:39']), 0)
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.requests, [])
    await step('导出并读回，背包、作物、燃料和伐木状态仍在')
    report.finish = new Date().toISOString()
    write()
    console.log('PASS day four / fishing, water, cooking, stew, crops, iron axe, saw, export and reload')
  } catch (e) {
    const s = await snapshot()
    report.failure = {
      message: e.message,
      page: s.page,
      where: await state(),
      prompt: s.msg,
      bag: s.bag.filter(Boolean),
    }
    console.error(report.failure)
    write()
    await snap('coast-failure').catch(() => {})
    throw e
  }
}
