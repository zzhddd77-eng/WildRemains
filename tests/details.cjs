/** Close-ups use developer placement and item grants. Fishing and wading go through mouse and movement input. */
const assert = require('node:assert/strict')
module.exports = async (p, go, snap) => {
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.setViewportSize({ width: 1600, height: 900 })
  await go('work/qa.html')
  await p.click('[data-act=new]')
  await p.fill('#seed', '7124')
  await p.click('[type=submit]')
  await p.waitForTimeout(900)
  await p.keyboard.press('h')
  const keys = [
    'bottle',
    'wire',
    'rope',
    'seed',
    'grain',
    'feather',
    'herb',
    'fiber',
    'wheat',
    'carrot',
    'ironaxe',
    'water',
    'rod',
  ]
  await p.evaluate((names) => {
    const g = inspectIsland().game
    g.grant(Object.fromEntries(names.map((k) => [k, 1])))
    Object.assign(g.w.p, { yaw: -0.91, pitch: -0.13 })
    Object.assign(g.w, { t: 16.9, forecast: 20 })
  }, keys)
  await p.waitForTimeout(3600)
  for (const name of keys) {
    await p.evaluate((name) => {
      const g = inspectIsland().game,
        w = g.w,
        b = w.bag
      const i = b.findIndex((s) => s?.id === name)
      if (i < 0) throw Error('Missing ' + name)
      const item = b[i]
      b[i] = b[0]
      b[0] = item
    }, name)
    await p.waitForFunction((name) => inspectIsland().game.hands.item === name, name)
    await p.waitForTimeout(90)
    await snap('tool-' + name)
    const d = await p.evaluate(() => {
      const { renderer: r, game: g } = inspectIsland()
      const model = g.hands.tool.geometry
      return {
        points: model.attributes.position.count,
        err: r.getContext().getError(),
        draw: r.info.render.calls,
      }
    })
    assert(d.points > 12 && d.draw > 10)
    assert.equal(d.err, 0)
    console.log(name, d.points, 'vertices')
  }
  // Shallow shore near the river mouth, view facing across the creek.
  await p.evaluate(() => {
    const g = inspectIsland().game
    Object.assign(g.w.p, { x: -40.75, z: 772, y: g.floor(-40.75, 50, 772), yaw: 1.21, pitch: -0.29 })
    g.motion.v.set(0, 0, 0)
  })
  await p.waitForTimeout(1300)
  await p.mouse.click(800, 450)
  await p.waitForFunction(() => inspectIsland().game.angling.active, null, { timeout: 2500 })
  await p.waitForTimeout(950)
  await snap('fishing')
  await p.waitForFunction(() => inspectIsland().game.angling.biting, null, { timeout: 5500 })
  await p.waitForTimeout(130)
  await snap('fish-bite')
  await p.mouse.click(800, 450)
  await p.waitForFunction(() => inspectIsland().game.w.bag.some((s) => s?.id === 'fish'), null, {
    timeout: 3000,
  })
  console.log('PASS aimed cast, waited for bite and caught fish')
  await p.keyboard.press('3')
  await p.evaluate(() => {
    const g = inspectIsland().game
    Object.assign(g.w.p, { x: -114, z: 381, y: 17, yaw: 0.54, pitch: -0.86 })
    g.motion.v.set(0, 0, 0)
  })
  await p.waitForTimeout(900)
  await p.keyboard.down('w')
  await p.waitForTimeout(1850)
  await p.keyboard.up('w')
  await p.waitForTimeout(130)
  await snap('wakes')
  const waves = await p.evaluate(() => {
    const { game: g, renderer } = inspectIsland(),
      u = g.island.sky.u
    return {
      active: u.wakes.value.filter((a) => a.w > 0 && a.z > u.tm.value - 1.85).length,
      swimming: g.motion.swim,
      error: renderer.getContext().getError(),
    }
  })
  console.log('water surface', waves)
  assert(waves.swimming && waves.active >= 2 && waves.error === 0)
  assert.deepEqual(errors, [])
  console.log('PASS held materials, swimming wakes and WebGL')
}
