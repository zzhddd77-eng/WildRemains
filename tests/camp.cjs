/** A targeted AI encounter. Set up nearby animals only. All player actions,
 * materials, wear, damage, repairs, crafting and saves follow live game rules. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
module.exports = async (p, go, snap, browser, out) => {
  const { wait, click, key, prepare, snapshot, walk, look, pick, count } = require('./driver.cjs')(p)
  const file = path.join(__dirname, '..', 'examples', '白帆湾-第二天.json')
  const report = {
    start: new Date().toISOString(),
    browser: browser.version(),
    setup: '仅为接触场景调整了两只动物的位置和活动中心，未改动角色、物资、天气、建筑、时间或伤害。',
    steps: [],
    errors: [],
    requests: [],
  }
  const record = () => fs.writeFileSync(path.join(out, 'camp.json'), JSON.stringify(report, null, 2))
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 240))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  const step = async (label) => {
    const q = await p.evaluate(() => {
      const { game: g, renderer } = inspectIsland()
      const w = g.w
      return {
        t: w.t,
        x: w.p.x,
        z: w.p.z,
        health: w.p.health,
        sick: w.p.sick,
        hp: w.pieces.find((q) => q.kind === 'bed').hp,
        bark: w.pieces.find((q) => q.kind === 'chest').items[0].n,
        axe: w.bag.find((o) => o?.id === 'axe').d,
        gl: renderer.getContext().getError(),
      }
    })
    const s = await snapshot()
    assert.equal(q.gl, 0)
    assert.equal(q.bark, 6)
    const row = {
      label,
      ...q,
      bag: Object.fromEntries(s.bag.filter(Boolean).map((o) => [o.id, count(s, o.id)])),
    }
    report.steps.push(row)
    record()
    console.log(label, q.health, q.hp.toFixed(3))
    return row
  }
  const bring = async (kind, d) => {
    await p.waitForFunction((k) => inspectIsland().game.life.herd.some((a) => a.kind === k), kind, {
      timeout: 10500,
    })
    return p.evaluate(
      async ({ kind, d }) => {
        const g = inspectIsland().game,
          pos = g.w.p
        const a = g.life.herd.find((a) => a.kind === kind)
        const x = pos.x - d,
          z = pos.z,
          y = g.floor(x, 50, z)
        if (kind === 'wolf') window.encounter = { a, pos: a.mesh.position.clone(), home: a.home.clone() }
        a.mesh.position.set(x, y, z)
        a.home.copy(a.mesh.position)
        return (await window.look(x, y + (kind === 'wolf' ? 0.64 : 0.1), z))[0]
      },
      { kind, d }
    )
  }
  p.setDefaultTimeout(9500)
  await p.setViewportSize({ width: 1600, height: 900 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('saves')
  await p.setInputFiles('#file', file)
  await p.click('[data-act^="load:"]')
  await wait(1300)
  await prepare()
  try {
    const initial = await snapshot()
    const find = (k) => initial.pieces.find((a) => a.kind === k)
    const bed = find('bed'),
      chest = find('chest'),
      fire = find('fire'),
      bench = find('bench')
    const old = await step('第二天清晨从白帆湾示例醒来')
    assert(old.hp < 99)
    assert.equal((await look(bed.x, bed.y + 0.31, bed.z))[1], 'bed')
    await key('x')
    await click('repair')
    const fixed = await step('修理风化的床，扣除一份木材')
    assert(fixed.hp > 99.9)
    assert.equal(fixed.bag.wood, old.bag.wood - 1)
    assert.equal((await look(chest.x, chest.y + 0.34, chest.z))[1], 'chest')
    await key('x')
    const blocked = await snapshot()
    await click('dismantle')
    assert.match(await p.locator('body').innerText(), /请先清空箱子/)
    assert.deepEqual((await snapshot()).pieces, blocked.pieces)
    assert.deepEqual((await snapshot()).bag, blocked.bag)
    await key('Escape')
    await walk(1.3, 785.95)
    await key('4')
    await step('装有树皮的箱子拒绝拆除，物品与建筑不变')
    await bring('wolf', 4.9)
    await p.waitForFunction(() => inspectIsland().game.w.p.health <= 93.2, null, { timeout: 5200 })
    const retreat = await p.evaluate(() => {
      const { a, pos, home } = window.encounter
      const n = a.retreat
      a.mesh.position.copy(pos)
      a.home.copy(home)
      delete window.encounter
      return n
    })
    assert(retreat > 0)
    const hurt = await step('灰狼接近、攻击并后撤')
    assert(hurt.health >= 93 && hurt.health < 94)
    await key('8')
    await p.mouse.click(800, 450)
    await wait(580)
    await key('4')
    const healed = await step('使用一份绷带恢复生命')
    assert.equal(healed.health, 100)
    assert(!healed.bag.bandage)
    assert.match(await bring('rabbit', 1.84), /兔/)
    await p.mouse.click(800, 450)
    await wait(470)
    const loot = await step('狩猎获得生肉和皮革，石斧消耗一点耐久')
    assert.equal(loot.axe, old.axe - 1)
    assert.equal(loot.bag.raw, 1)
    assert.equal(loot.bag.leather, 1)
    assert.equal((await look(fire.x, fire.y + 0.17, fire.z))[1], 'fire')
    await key('e')
    await key('e')
    await click('craft:12')
    await key('Tab')
    const cooked = await step('重新点火，把生肉烤熟')
    assert(!cooked.bag.raw)
    assert.equal(cooked.bag.meat, 1)
    assert.equal(cooked.bag.wood, fixed.bag.wood - 1)
    await walk(-4, 786.35)
    await walk(-5.68, 775.49)
    await walk(-2.3, 773.23)
    await walk(3.5, 773.42)
    await pick('s10')
    await key('Tab')
    await click('craft:8')
    await click('craft:8')
    await key('Tab')
    const cloth = await step('采到六份纤维，做出两匹布料')
    assert.equal(cloth.bag.fiber, old.bag.fiber)
    assert.equal(cloth.bag.cloth, 2)
    await walk(-2.3, 773.23)
    await walk(-3, 775.91)
    assert.equal((await look(bench.x, bench.y + 0.75, bench.z))[1], 'bench')
    await key('e')
    await click('craft:18')
    await snap('camp-clothes')
    await key('Tab')
    const coat = await step('在工作台把皮革和布料做成保暖衣')
    assert.equal(coat.bag.coat, 1)
    assert(!coat.bag.cloth && !coat.bag.leather)
    await key('Escape')
    await click('save')
    await wait(320)
    await p.reload()
    await click('continue')
    await wait(1050)
    const loaded = await step('重开后衣物、熟肉、工具、家具和箱内物品一致')
    assert.deepEqual(loaded.bag, coat.bag)
    assert.equal(loaded.axe, coat.axe)
    assert(Math.abs(loaded.hp - coat.hp) < 0.1)
    assert.equal((await snapshot()).pieces.length, initial.pieces.length)
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.requests, [])
    report.finish = new Date().toISOString()
    record()
    console.log(
      'PASS camp / repair, protected container, threat, healing, hunting, cooking, clothing and reload'
    )
  } catch (err) {
    report.failure = {
      message: err.message,
      prompt: await p
        .locator('#prompt')
        .textContent()
        .catch(() => null),
    }
    record()
    await snap('camp-failure')
    throw err
  }
}
