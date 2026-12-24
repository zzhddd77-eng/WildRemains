/** Extend the day-three export with food spoilage, cooking, lights and crop rotation.
 * Every interaction uses the player's input path. Telemetry only reads world state.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, browser, out) => {
  const sample = path.join(out, 'day-three.json')
  if (!fs.existsSync(sample)) await require('./workshop.cjs')(p, go, snap, browser, out)
  const w = JSON.parse(fs.readFileSync(sample, 'utf8'))
  const report = {
    start: new Date().toISOString(),
    seed: w.seed,
    original: w.id,
    steps: [],
    errors: [],
    requests: [],
  }
  const { wait, click, key, prepare, snapshot, look, walk, pick, place, count } = require('./driver.cjs')(p)
  const body = () =>
    p.evaluate(() => {
      const { p, t, light, id } = inspectIsland().game.w
      return { ...p, t, light, id }
    })
  const piece = async (kind) => (await snapshot()).pieces.find((o) => o.kind === kind)
  const amount = async (k) => count(await snapshot(), k)
  const write = () => fs.writeFileSync(path.join(out, 'homestead.json'), JSON.stringify(report, null, 2))
  const step = async (label) => {
    const g = await snapshot(),
      b = await body()
    report.steps.push({
      label,
      time: await p.innerText('#day'),
      body: b,
      items: Object.fromEntries(g.bag.filter(Boolean).map((o) => [o.id, count(g, o.id)])),
      field: await piece('farm'),
      lamp: (await piece('lamp'))?.lit,
      fire: (await piece('fire'))?.fuel,
    })
    console.log(label, 't', b.t.toFixed(3), 'x,z', b.x.toFixed(2), b.z.toFixed(2))
    write()
  }
  const use = async (id) => {
    const state = await snapshot(),
      i = state.bag.findIndex((o) => o?.id === id)
    assert(i >= 0, 'Missing ' + id)
    await key('Tab')
    await p.click('[data-slot=b' + i + ']')
    await click('eat')
    await key('Tab')
  }
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 200))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  p.setDefaultTimeout(9000)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('saves')
  await p.setInputFiles('#file', sample)
  await p.click('[data-act^="load:"] >> nth=0')
  await wait(1300)
  await prepare()
  try {
    const before = await snapshot()
    assert.deepEqual(before.bag, w.bag)
    assert.notEqual((await body()).id, w.id)
    assert.equal(await amount('wheat'), 6)
    const f = await piece('foundation'),
      fire = await piece('fire'),
      bed = await piece('bed'),
      chest = await piece('chest'),
      farm = await piece('farm')
    await step('第三天接续麦收存档')
    await use('seed')
    await look(farm.x, farm.y + 0.1, farm.z)
    await key('e')
    await key('e')
    assert.equal((await piece('farm')).plant, 'seed')
    assert((await piece('farm')).moist > 0.97)
    assert.equal(await amount('water'), 2)
    await walk(-3, 787)
    await walk(-1.5, 791.42)
    await pick('-1:16:156')
    assert.equal(await amount('clay'), 5)
    await step('原地换种胡萝卜，灌溉，沿滩捡黏土')
    await walk(f.x, f.z + 4.23)
    await look(fire.x, fire.y + 0.17, fire.z)
    assert.equal(fire.lit, false)
    await key('e')
    await key('g')
    assert((await piece('fire')).fuel > 7.9)
    assert.equal(await amount('wood'), 2)
    await key('e')
    assert.equal((await snapshot()).page, 'bag')
    const contents = (await snapshot()).bag
    await click('craft:14')
    assert.deepEqual((await snapshot()).bag, contents, 'stale mushrooms must not be usable for cooking')
    await key('Tab')
    await use('mushroom')
    assert((await body()).sick > 40)
    await step('重新生火添柴，腐坏的蘑菇不可烹调，食用后不适')
    await use('bandage')
    assert.equal((await body()).sick, 0)
    assert.equal(await amount('bandage'), 0)
    await walk(f.x, f.z + 0.5, true)
    await look(chest.x, chest.y + 0.3, chest.z)
    await key('e')
    assert.equal((await snapshot()).page, 'chest')
    await click('takeall')
    await key('Tab')
    assert.equal(await amount('bark'), 6)
    await key('Tab')
    await click('craft:6')
    await key('Tab')
    await key('f')
    assert.equal((await body()).light, true)
    await wait(420)
    await key('f')
    assert.equal((await body()).light, false)
    await step('用绷带治疗，取回树皮，制火把并开关')
    await walk(f.x, f.z + 4.23)
    await walk(-3.8, 786.2)
    await walk(-5.83, 780.96)
    const pot = await place('pot', -5.83, 2.38, 783.3)
    await look(pot.x, pot.y + 0.47, pot.z)
    await key('e')
    assert.equal((await snapshot()).page, 'bag')
    await click('craft:23')
    await key('Tab')
    assert.equal(await amount('bread'), 1)
    assert.equal(await amount('water'), 1)
    assert.equal(await amount('wheat'), 4)
    const earlier = await body()
    await use('bread')
    assert((await body()).food > earlier.food + 20)
    await use('water')
    assert((await body()).drink > earlier.drink + 20)
    await step('使用炊具烘焙面包，进食和喝水')
    const lamp = await place('lamp', -3.45, 2.27, 781.32)
    assert(lamp.lit)
    assert.equal(await amount('torch'), 0)
    await look(lamp.x, lamp.y + 1.16, lamp.z)
    await key('e')
    assert.equal((await piece('lamp')).lit, false)
    await key('e')
    assert.equal((await piece('lamp')).lit, true)
    await wait(450)
    await snap('homestead-lamp')
    await walk(-4.65, 783.4)
    await walk(-3, 787)
    await walk(f.x, f.z + 4.23)
    await walk(f.x, f.z + 0.5, true)
    await look(bed.x, bed.y + 0.31, bed.z)
    await key('e')
    await click('sleepNow')
    await wait(470)
    assert.equal((await piece('farm')).growth, 1)
    assert.equal((await piece('fire')).lit, false)
    await step('落地灯开关，过夜推进燃料和作物')
    await walk(f.x, f.z + 4.23)
    await walk(-3, 787)
    await walk(-4.65, 783.4)
    await walk(-5.83, 780.96)
    await look(farm.x, farm.y + 0.18, farm.z)
    await wait(600)
    await snap('homestead-carrots')
    await key('e')
    assert.equal(await amount('carrot'), 5)
    assert.equal(await amount('seed'), 3)
    assert(!(await piece('farm')).plant)
    const harvested = await snapshot()
    const id = (await body()).id
    await key('Escape')
    await click('save')
    await wait(470)
    await p.reload()
    await click('continue')
    await wait(1150)
    assert.equal((await body()).id, id)
    assert.deepEqual((await snapshot()).bag, harvested.bag)
    assert.equal((await piece('chest')).items.filter(Boolean).length, 0)
    assert.equal((await piece('lamp')).lit, true)
    assert.equal((await piece('pot')).id, pot.id)
    assert.equal((await piece('farm')).plant, undefined)
    assert.match(await p.innerText('#day'), /第 4 天/)
    await step('第四天收获，保存，读档验证')
    // Hand off the untouched download to the fishing and cooking route.
    await key('Escape')
    const download = p.waitForEvent('download')
    await click('export')
    const dest = path.join(out, 'day-four.json')
    await (await download).saveAs(dest)
    const exported = JSON.parse(fs.readFileSync(dest, 'utf8'))
    assert.equal(exported.id, id)
    assert.deepEqual(exported.bag, harvested.bag)
    assert.deepEqual(report.requests, [])
    assert.deepEqual(report.errors, [])
    report.finish = new Date().toISOString()
    write()
    console.log('PASS day four / food, cure, fire, clay, torch, carrot rotation, bread and saved lamp')
  } catch (e) {
    const s = await snapshot()
    report.failure = {
      message: e.message,
      player: await body(),
      prompt: s.msg,
      page: s.page,
      preview: s.pr,
      bag: s.bag.filter(Boolean),
    }
    write()
    await snap('homestead-failure').catch(() => {})
    console.log(report.failure)
    throw e
  }
}
