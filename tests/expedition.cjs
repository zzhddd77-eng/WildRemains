const assert = require('node:assert/strict')
module.exports = async (p, go, snap) => {
  const errors = []
  const wait = (ms) => p.waitForTimeout(ms)
  const key = async (k) => {
    await p.keyboard.press(k)
    await wait(150)
  }
  const click = async (a) => {
    await p.locator('[data-act="' + a + '"]').click()
    await wait(125)
  }
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 260))
  })
  p.setDefaultTimeout(12000)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await p.context().setOffline(true)
  await go('work/qa.html')
  await click('new')
  await p.fill('#name', '海峡回声')
  await p.fill('#seed', '7124')
  await p.click('[type=submit]')
  await wait(1250)
  const world = () => p.evaluate(() => inspectIsland().game.w)
  const aim = async (id) => {
    await p.evaluate((id) => {
      const { game: g } = inspectIsland(),
        p = g.w.p,
        q = g.w.pieces.find((o) => o.id === id)
      Object.assign(p, { x: q.x, z: q.z + (id === 'radio' ? 1.55 : q.kind === 'note' ? 1.28 : 1.48), y: q.y })
      g.motion.v.set(0, 0, 0)
      g.camera.position.set(p.x, p.y + 1.61, p.z)
      g.camera.lookAt(q.x, q.y + (id === 'radio' ? 1 : q.kind === 'note' ? 0.54 : 0.38), q.z)
      p.yaw = g.camera.rotation.y
      p.pitch = g.camera.rotation.x
      g.aim()
    }, id)
    await wait(650)
    const target = await p.evaluate(() => inspectIsland().game.target?.id)
    assert.equal(target, id)
  }
  try {
    for (const site of ['cabin', 'wreck']) {
      await aim('note-' + site)
      await key('e')
      await p.waitForSelector('.note')
      await key('Escape')
      await aim('cache-' + site)
      await key('e')
      await click('takeall')
      assert(!(await world()).pieces.find((q) => q.id === 'cache-' + site).items.some(Boolean))
      await key('Tab')
    }
    const w = await world()
    assert.equal(w.notes.length, 2)
    assert.equal(w.bag.find((a) => a?.id === 'wire').n, 2)
    assert(w.bag.find((a) => a?.id === 'battery'))
    assert(w.bag.find((a) => a?.id === 'part'))
    await key('m')
    await p.waitForSelector('#atlas')
    await click('note:note-wreck')
    await p.waitForSelector('.note')
    await key('Escape')
    await p.waitForSelector('#atlas')
    await key('m')
    await aim('radio')
    await key('e')
    await click('install')
    await p.waitForSelector('#tuner')
    const installed = await world()
    assert(installed.repaired && !installed.signal)
    assert(!installed.bag.some((a) => ['part', 'battery', 'wire'].includes(a?.id)))
    assert(await p.isDisabled('[data-act=transmit]'))
    await p.focus('#tuner')
    for (let i = 0; i < 100 && (await p.isDisabled('[data-act=transmit]')); i++)
      await p.keyboard.press('ArrowRight')
    assert(!(await p.isDisabled('[data-act=transmit]')))
    await snap('tuned')
    await click('transmit')
    assert((await world()).signal)
    await click('resume')
    await wait(300)
    await p.keyboard.down('s')
    await wait(520)
    await p.keyboard.up('s')
    await wait(260)
    assert((await world()).p.z > installed.p.z + 0.5)
    await key('Escape')
    await click('save')
    await p.reload()
    await click('continue')
    await wait(700)
    const restored = await world()
    assert(restored.signal && restored.repaired && restored.signalTime > 0)
    assert.deepEqual(restored.notes, w.notes)
    assert(!restored.pieces.find((q) => q.id === 'cache-wreck').items.some(Boolean))
    await key('m')
    await p.waitForSelector('#atlas')
    assert.match(await p.innerText('.atlas aside'), /已发出求救信号/)
    assert.deepEqual(errors, [])
    console.log('PASS journals, caches, assembling radio, tuner input, sending SOS, free play, reload')
  } catch (err) {
    console.log(await p.evaluate(() => [inspectIsland().page, inspectIsland().game.prompt()]), errors)
    await snap('expedition-failure')
    throw err
  }
}
