/** Live keyboard/mouse tests. Fixtures move nearby animals to set up encounters.
 * The player's health and inventory are never overwritten. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
module.exports = async (p, go, snap, browser, out) => {
  const report = {
    start: new Date().toISOString(),
    browser: browser.version(),
    setup:
      '从白帆湾第二天步行到沙滩。测试安排动物位置、朝向、领地中心和行为计时。未修改玩家生命、物资或伤害数值。',
    steps: [],
    errors: [],
    requests: [],
  }
  const record = () => fs.writeFileSync(path.join(out, 'fight.json'), JSON.stringify(report, null, 2))
  const { key, click, wait, prepare, walk, look } = require('./driver.cjs')(p)
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 230))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  p.setDefaultTimeout(10500)
  await p.setViewportSize({ width: 1600, height: 900 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('saves')
  await p.setInputFiles('#file', path.join(__dirname, '..', 'examples', '白帆湾-第二天.json'))
  await p.locator('[data-act^="load:"]').click()
  await wait(1500)
  await prepare()
  const read = () =>
    p.evaluate(() => {
      const { game: g, renderer } = inspectIsland(),
        w = g.w,
        a = window.animal
      const text = (id) => document.getElementById(id).textContent
      return {
        sec: w.sec,
        health: w.p.health,
        displayed: Number(document.querySelector('#vitals b')?.textContent),
        axe: w.bag.find((s) => s?.id === 'axe')?.d,
        kind: a?.kind,
        hp: a?.hp,
        x: a?.mesh.position.x,
        red: a?.mesh.material.emissive.r,
        shared: a ? a.mesh.material === g.life.mat : undefined,
        otherFlashes: g.life.herd.filter((o) => o !== a && o.mesh.material.emissive.r > 0).length,
        windup: a?.windup,
        retreat: a?.retreat,
        warning: text('threat'),
        injury: text('injury'),
        drain: text('warnings'),
        msg: g.prompt(),
        gl: renderer.getContext().getError(),
      }
    })
  const step = async (label) => {
    const s = await read()
    assert.equal(s.gl, 0)
    report.steps.push({ label, ...s })
    console.log(label, 'hp', s.health.toFixed(2), 'axe', s.axe, s.warning, s.injury, s.drain)
    record()
    return s
  }
  const bring = async (kind, front = true) => {
    await p.waitForFunction((k) => {
      const l = inspectIsland().game.life
      return l.herd.some((a) => a.kind === k) && l.cooldown <= 0
    }, kind)
    const target = await p.evaluate(
      async ({ kind, front }) => {
        const g = inspectIsland().game,
          pos = g.w.p
        const a = (window.animal = g.life.herd.find((a) => a.kind === kind))
        const x = pos.x - 1.56,
          z = pos.z,
          y = g.floor(x, 50, z)
        window.site = { pos: a.mesh.position.clone(), home: a.home.clone() }
        a.mesh.position.set(x, y, z)
        a.home.copy(a.mesh.position)
        a.mesh.rotation.y = a.yaw = Math.PI / 2
        Object.assign(a, { avoid: 0, retreat: 0, flee: 0, last: 0, speed: 0, wait: 1 })
        return (await window.look(front ? x : pos.x + 3, y + (kind === 'rabbit' ? 0.1 : 0.64), z))[0]
      },
      { kind, front }
    )
    if (kind === 'wolf' || kind === 'boar')
      await p.waitForFunction(() => document.getElementById('threat').textContent.length > 0, null, {
        timeout: 1800,
      })
    return target
  }
  const back = () =>
    p.evaluate(() => {
      const a = window.animal
      if (!a) return
      a.mesh.position.copy(window.site.pos)
      a.home.copy(window.site.home)
      delete window.site
      delete window.animal
    })
  try {
    await walk(1.3, 785.95)
    await key('4')
    const begin = await step('沙滩，装备石斧')
    assert.equal(begin.health, 100)
    assert.equal(begin.axe, 55)
    const aim = await bring('wolf')
    assert.match(aim, /灰狼/)
    const charge = await step('正面遇狼，出现可打断预警')
    assert.match(charge.warning, /前方.*灰狼扑咬.*斧击打断/)
    assert.equal(charge.health, 100)
    await p.mouse.click(800, 450)
    await p.waitForFunction(() => window.animal.mesh.position.x < inspectIsland().game.w.p.x - 1.7)
    const broken = await step('挥斧打断')
    assert(broken.red > 0.1 && !broken.shared && broken.x < charge.x - 0.12)
    assert.equal(broken.otherFlashes, 0)
    await snap('wolf-impact')
    assert.equal(broken.hp, charge.hp - 1)
    assert.equal(broken.windup, 0)
    assert(broken.retreat > 0)
    assert.equal(broken.axe, 54)
    assert.equal(broken.health, 100)
    assert.equal(broken.warning, '')
    assert.match(await p.locator('#log').innerText(), /已打断灰狼扑咬/)
    await wait(720)
    const clear = await step('受击颜色恢复')
    assert.equal(clear.health, 100)
    assert(clear.shared && !clear.red && clear.x < charge.x - 0.75)
    await snap('wolf-stopped')
    await back()
    assert.match(await bring('boar'), /野猪/)
    const dodge = await step('野猪冲撞预警')
    assert.match(dodge.warning, /野猪冲撞/)
    await p.keyboard.down('s')
    await wait(425)
    await p.keyboard.up('s')
    await wait(345)
    const escaped = await step('后撤离开范围')
    assert.equal(escaped.health, 100)
    assert.equal(escaped.warning, '')
    assert(escaped.retreat > 0)
    await back()
    await walk(1.3, 785.95)
    await bring('wolf', false)
    const behind = await step('背后遇狼')
    assert.match(behind.warning, /后方.*灰狼/)
    await key('Escape')
    const paused = await read()
    await wait(780)
    const still = await read()
    assert.equal(still.sec, paused.sec)
    assert.equal(still.windup, paused.windup)
    assert.equal(still.health, 100)
    await click('resume')
    await p.waitForFunction(() => document.getElementById('injury').textContent.includes('灰狼咬伤'), null, {
      timeout: 1800,
    })
    const bitten = await step('暂停时不结算，继续后狼咬伤')
    assert(bitten.health >= 93 && bitten.health < 93.2)
    assert.equal(bitten.displayed, 93)
    assert.match(bitten.injury, /灰狼咬伤.*−7/)
    await back()
    await key('8')
    await p.mouse.click(800, 450)
    await wait(550)
    await key('4')
    assert.equal((await read()).health, 100)
    assert.match(await p.locator('#log').innerText(), /绷带\s+生命 \+7\b/)
    await p.waitForFunction(() => document.getElementById('injury').textContent === '')
    assert.match(await bring('boar'), /野猪/)
    await snap('boar-windup')
    await p.waitForFunction(() => document.getElementById('injury').textContent.includes('野猪撞伤'), null, {
      timeout: 1800,
    })
    const hit = await step('没有退开，受到一次撞击')
    assert(hit.health >= 93 && hit.health < 93.2)
    assert.equal(hit.displayed, 93)
    assert.match(hit.injury, /野猪撞伤.*−7/)
    await snap('boar-hit')
    await back()
    await p.waitForFunction(() => document.getElementById('injury').textContent === '')
    for (const [k, n] of [
      ['deer', /鹿/],
      ['rabbit', /兔/],
    ]) {
      const old = await read()
      assert.match(await bring(k), n)
      await p.mouse.click(800, 450)
      await wait(760)
      const state = await step(k === 'deer' ? '挥斧命中鹿' : '挥斧命中兔子')
      assert.equal(state.axe, old.axe - 1)
      assert(state.health >= old.health)
      assert.equal(state.warning, '')
      assert.equal(state.injury, '')
      await back()
    }
    const meat = await p.evaluate(() => inspectIsland().game.w.bag.findIndex((t) => t?.id === 'raw'))
    assert(meat >= 0)
    await key('Tab')
    await p.click('[data-slot=b' + meat + ']')
    await click('eat')
    await key('Tab')
    await wait(970)
    const sick = await step('吃下刚取得的生肉，明确提示持续掉血')
    assert.match(sick.drain, /持续掉血.*食物中毒/)
    assert.equal(sick.injury, '')
    await snap('sick')
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.requests, [])
    report.finish = new Date().toISOString()
    record()
    console.log(
      'PASS attack warning, interrupt, retreat, pause, rear direction, damage sources and no reflection'
    )
  } catch (e) {
    report.failure = { message: e.message, last: await read().catch(() => null) }
    record()
    await snap('fight-failed')
    throw e
  }
}
