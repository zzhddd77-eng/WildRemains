/** Build the playable farm example with the same input path as the day-one run.
 * Use the in-game five minute day setting for crop growth. No writes to the world from the driver.
 */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
module.exports = async (p, go, snap, browser, out) => {
  const file = path.join(out, 'creek.json')
  if (!fs.existsSync(file)) await require('./coast.cjs')(p, go, snap, browser, out)
  const initial = JSON.parse(fs.readFileSync(file, 'utf8'))
  const r = {
    start: new Date().toISOString(),
    original: initial.id,
    seed: initial.seed,
    steps: [],
    requests: [],
    errors: [],
  }
  const write = () => fs.writeFileSync(path.join(out, 'harvest.json'), JSON.stringify(r, null, 2))
  const { wait, click, key, prepare, snapshot, look, walk, chop, place, count } = require('./driver.cjs')(p)
  p.on('pageerror', (e) => r.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') r.errors.push(m.text().slice(0, 200))
  })
  p.on('request', (q) => {
    if (/^https?:/.test(q.url())) r.requests.push(q.url())
  })
  p.setDefaultTimeout(11000)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('saves')
  await p.setInputFiles('#file', file)
  await p.locator('[data-act^="rename:"]').first().click()
  await p.fill('#world-title', '白石溪农庄')
  await p.click('#rename [type=submit]')
  await p.locator('[data-act^="load:"]').first().click()
  await wait(1100)
  await prepare()
  const info = () =>
    p.evaluate(() => {
      const { game: g, renderer: r } = inspectIsland(),
        w = g.w
      return {
        id: w.id,
        t: w.t,
        weather: w.weather,
        sec: w.sec,
        x: w.p.x,
        z: w.p.z,
        food: w.p.food,
        drink: w.p.drink,
        count: w.pieces.length,
        farms: w.pieces.filter((q) => q.kind === 'farm').map((q) => [q.plant, q.growth, q.moist]),
        gl: r.getContext().getError(),
      }
    })
  const step = async (label) => {
    const q = await info()
    console.log(label, q.t.toFixed(2), q.x.toFixed(2), q.z.toFixed(2))
    assert.equal(q.gl, 0)
    r.steps.push({ label, ...q })
    write()
  }
  const slot = async (id) => {
    const i = (await snapshot()).bag.findIndex((a) => a?.id === id)
    assert.notEqual(i, -1, 'missing ' + id)
    return '[data-slot=b' + i + ']'
  }
  const equip = async (id) => {
    await key('Tab')
    await p.click(await slot(id))
    await click('eat')
    await key('Tab')
  }
  const amount = async (id) => count(await snapshot(), id)
  const piece = async (kind) => (await snapshot()).pieces.find((q) => q.kind === kind)
  const at = async (target) =>
    p.waitForFunction((t) => inspectIsland().game.w.t >= t, target, { timeout: 185000 })
  const minutes = async (value) => {
    await key('Escape')
    await click('settings')
    const range = p.locator('[data-opt=minutes]')
    await range.press('Home')
    for (let n = 5; n < value; n += 5) await range.press('ArrowRight')
    assert.equal(await range.inputValue(), String(value))
    await click('back')
    await click('resume')
    await wait(180)
  }
  try {
    const s = await snapshot()
    assert.deepEqual(s.bag, initial.bag)
    assert.notEqual((await info()).id, initial.id)
    const f = await piece('foundation'),
      fire = await piece('fire'),
      pot = await piece('pot'),
      box = await piece('chest')
    await step('接续白石溪钓鱼和木工的第四天')
    const second = await place('farm', -7.74, 2.75, 781.48)
    await equip('seed')
    await look(second.x, second.y + 0.12, second.z)
    await key('e')
    await key('e')
    assert.equal((await info()).farms[1][0], 'seed')
    assert.equal(await amount('water'), 3)
    await look(pot.x, pot.y + 0.5, pot.z)
    await key('e')
    await click('craft:23')
    await key('Tab')
    assert.equal(await amount('bread'), 1)
    await step('麦田旁加建胡萝卜田，播种浇水，烤好面包')
    await equip('ironaxe')
    await walk(-4.48, 778.66)
    await walk(-4.48, 775.49)
    await walk(1.28, 775.82)
    await walk(1.75, 763.24)
    await walk(4.12, 761.55)
    await chop('s6')
    assert.equal(await amount('wood'), 14)
    await walk(1.75, 763.24)
    await walk(1.28, 775.82)
    await walk(-4.48, 775.49)
    await walk(-4.48, 778.66)
    await walk(-5.83, 780.96)
    await walk(-4.65, 783.4)
    await walk(-3, 787)
    await walk(f.x, f.z + 4.23)
    await look(fire.x, fire.y + 0.16, fire.z)
    await key('x')
    await click('dismantle')
    assert.equal(await piece('fire'), undefined)
    assert.equal(await amount('stone'), 2)
    assert.equal(await amount('branch'), 10)
    await step('伐木备料，拆除老营火取回一石一枝')
    await walk(f.x, f.z + 6.82)
    const deck = await place('platform', f.x, f.y - 0.5, f.z + 3)
    assert(Math.abs(deck.y - f.y) < 0.01 && Math.abs(deck.z - f.z - 3) < 0.01)
    await walk(deck.x, deck.z, true)
    const { x, y, z } = deck
    for (const sign of [1, -1]) {
      await place('pillar', x + sign * 1.32, y, z + 1.35)
      await place('fence', x + sign * 1.43, y, z)
    }
    await place('roof', x + 1.37, y + 1.98, z + 1.37)
    await key('Tab')
    await click('craft:6')
    await key('Tab')
    await place('lamp', x - 0.97, y, z + 0.75)
    await step('连接门前平台，立柱、围双侧栏杆、盖坡顶并点灯')
    await walk(f.x, f.z + 0.5)
    await look(box.x, box.y + 0.35, box.z)
    await key('e')
    for (const name of ['ore', 'coal', 'clay', 'bark', 'plank', 'axe']) {
      await p.click(await slot(name), { modifiers: ['Shift'] })
      await wait(100)
    }
    const stored = (await piece('chest')).items.filter(Boolean)
    assert.equal(stored.length, 6)
    await key('Tab')
    await key('Tab')
    const bar = ['ironaxe', 'pick', 'rod', 'bottle', 'grain', 'seed', 'carrot', 'bread', 'water']
    for (let i = 0; i < bar.length; i++) {
      const source = await slot(bar[i]),
        target = '[data-slot=b' + i + ']'
      if (source !== target) {
        await p.dragAndDrop(source, target)
        await wait(100)
      }
    }
    assert.deepEqual(
      (await snapshot()).bag.slice(0, 9).map((o) => o.id),
      bar
    )
    await click('sort')
    await key('Tab')
    await key('1')
    await step('矿料与旧石斧入箱，逐格整理工具、种子和食物')
    await walk(f.x, f.z + 6.54)
    await minutes(5)
    await look(x, y + 1, z)
    await at(84.6)
    await step('加快昼夜，确认麦田和根茎持续生长')
    await walk(f.x, f.z + 3, true)
    await walk(f.x, f.z + 0.5)
    await at(88.05)
    assert((await info()).farms.every((a) => a[1] === 1))
    await step('在屋内等雨停，两块田都已成熟')
    await walk(f.x, f.z + 6.54)
    const newFire = await place('fire', f.x + 2.18, 1.08, f.z + 5.88)
    assert(newFire.lit)
    await walk(f.x + 4.32, f.z + 10.76)
    await look(x, y + 1.46, z - 0.74)
    await at(89.7)
    await minutes(30)
    await look(x, y + 1.46, z - 0.74)
    await wait(1200)
    await snap('harvest-porch')
    await step('傍晚在新门廊前另起营火，恢复默认昼夜长度')
    const current = await snapshot()
    await key('Escape')
    await click('save')
    const download = p.waitForEvent('download')
    await click('export')
    const dest = path.join(out, 'harvest-save.json')
    await (await download).saveAs(dest)
    const saved = JSON.parse(fs.readFileSync(dest, 'utf8'))
    assert.equal(saved.name, '白石溪农庄')
    assert.deepEqual(saved.bag, current.bag)
    assert.deepEqual(saved.pieces.find((q) => q.kind === 'chest').items.filter(Boolean), stored)
    await p.reload()
    await click('continue')
    await wait(1150)
    await prepare()
    assert.deepEqual((await snapshot()).bag, current.bag)
    assert.equal((await piece('fire')).id, newFire.id)
    assert.equal((await info()).id, saved.id)
    assert.equal((await info()).count, current.pieces.length)
    await walk(f.x, f.z + 7.35)
    await walk(f.x, f.z + 3, true)
    await walk(f.x, f.z + 0.5)
    assert(await p.evaluate(() => inspectIsland().game.shelter))
    assert.deepEqual((await piece('chest')).items.filter(Boolean), stored)
    await step('发布样例导出、读档，再次跳上门廊进屋核对储物')
    assert.deepEqual(r.errors, [])
    assert.deepEqual(r.requests, [])
    r.finish = new Date().toISOString()
    write()
    console.log('PASS two ripe fields, porch, lantern, fences, chest, sorted kit, new fire and saved sunset')
  } catch (e) {
    const s = await snapshot()
    r.failure = {
      message: e.message,
      page: s.page,
      where: await info(),
      prompt: s.msg,
      preview: s.pr,
      bag: s.bag.filter(Boolean),
    }
    write()
    console.log(r.failure)
    await snap('harvest-failure').catch(() => {})
    throw e
  }
}
