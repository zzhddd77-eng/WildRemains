const assert = require('node:assert/strict')
module.exports = async (p, go, snap) => {
  const errors = []
  p.on('pageerror', (err) => errors.push(err.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  p.setDefaultTimeout(4500)
  await go('work/qa.html')
  const wait = (ms) => p.waitForTimeout(ms)
  const get = () =>
    p.evaluate(() => {
      let { page, game: g } = inspectIsland()
      return { page, lock: !!document.pointerLockElement, prompt: g.prompt(), w: g.w, pr: g.preview }
    })
  const key = async (k) => {
    await p.keyboard.press(k)
    await wait(88)
  }
  const click = async (a) => {
    await p.locator('[data-act="' + a + '"]').click()
    await wait(98)
  }
  const aim = async (x, y, z, px, pz, py) => {
    await p.evaluate(
      ([x, y, z, px, pz, py]) => {
        const g = inspectIsland().game,
          p = g.w.p
        if (px !== undefined) {
          p.x = px
          p.z = pz
          p.y = py ?? g.floor(px, 10, pz)
          g.motion.v.set(0, 0, 0)
        }
        g.camera.position.set(p.x, p.y + 1.61, p.z)
        g.camera.lookAt(x, y, z)
        p.yaw = g.camera.rotation.y
        p.pitch = g.camera.rotation.x
        g.aim()
      },
      [x, y, z, px, pz, py]
    )
    await wait(110)
  }
  const count = (q, id) => q.w.bag.filter((a) => a?.id === id).reduce((n, a) => n + a.n, 0)
  const pick = async (x, y, z, id, px, pz) => {
    await aim(x, y, z, px, pz)
    const a = await get()
    await key('e')
    const b = await get()
    console.log('pickup', id, a.prompt, count(b, id))
    assert(count(b, id) > count(a, id))
  }
  const plan = async (k, x, y, z, px, pz, py, rotate = false) => {
    await key('b')
    await click('plan:' + k)
    if (rotate) await key('r')
    await aim(x, y, z, px, pz, py)
    let a = await get()
    console.log(k, a.prompt, a.pr?.piece.x.toFixed(2), a.pr?.piece.z.toFixed(2))
    assert(a.pr?.ok && a.lock)
    await p.mouse.click(683, 384, { button: 'right' })
    await wait(100)
    let b = await get()
    assert(b.w.pieces.length === a.w.pieces.length + 1)
    await key('Escape')
    return b.w.pieces.at(-1)
  }
  try {
    await click('new')
    await p.fill('#seed', '7124')
    await p.fill('#name', '松湾岛')
    await p.click('[type=submit]')
    await wait(1200)
    const start = await get()
    assert(start.lock)
    await snap('play')
    await p.keyboard.down('w')
    await wait(430)
    await p.keyboard.up('w')
    await wait(290)
    assert((await get()).w.p.z < 779)
    await key('Escape')
    assert.equal((await get()).page, 'pause')
    await click('resume')
    assert((await get()).lock)
    console.log('PASS movement and pause resume')
    await pick(-0.64, 2.25, 778.3, 'branch', 0, 780)
    await pick(0.7, 2.14, 778, 'stone')
    await key('Tab')
    const cell = (k) => '[data-slot="' + k + '"]'
    await p.dragAndDrop(cell('b1'), cell('b11'))
    let a = await get()
    assert.equal(a.w.bag[11].id, 'stone')
    await p.click(cell('b11'), { button: 'right' })
    a = await get()
    assert.equal(count(a, 'stone'), 5)
    assert.equal(a.w.bag[11].n, 3)
    await p.dragAndDrop(cell('b1'), cell('b11'))
    assert.equal((await get()).w.bag[11].n, 5)
    await click('craft:0')
    await key('Tab')
    a = await get()
    assert.equal(count(a, 'axe'), 1)
    assert.equal(count(a, 'stone'), 3)
    console.log('PASS drag, split, merge, craft')
    for (let [x, y, z, px, pz] of [
      [-4.8, 4, 774.3, -3, 775],
      [-5.1, 4.5, 781, -3, 781],
      [-7, 5, 766, -5, 766],
    ]) {
      await aim(x, y, z, px, pz)
      console.log('chop', (await get()).prompt)
      await p.mouse.down()
      await wait(1080)
      await p.mouse.up()
      await wait(480)
    }
    assert.equal(count(await get(), 'wood'), 27)
    await snap('harvest')
    await plan('bench', -3, 2.4, 778, -3, 775)
    await pick(-1.8, 2.98, 776.8, 'fiber', -1.5, 779)
    await pick(2.9, 2.45, 776, 'berry', 2, 778)
    await pick(-4, 2.88, 776, 'mushroom', -4, 778)
    await key('Tab')
    await click('craft:4')
    await click('craft:4')
    await snap('inventory')
    await key('Tab')
    let f = await plan('foundation', 1.3, 1.68, 782, 1.3, 785)
    let { x, y, z } = f
    for (let [k, u, v] of [
      ['wall', -1.5, 0],
      ['wall', 0, -1.5],
      ['window', 1.5, 0],
      ['door', 0, 1.5],
    ])
      await plan(k, x + u, y, z + v, x, z, y)
    await plan('roof', x, y + 1.7, z - 1.5, x, z, y)
    assert(await p.evaluate(() => inspectIsland().game.shelter))
    let chest = await plan('chest', x + 0.78, y, z - 0.86, x, z + 0.5, y)
    await aim(chest.x, y + 0.35, chest.z, x, z + 0.55, y)
    await key('e')
    assert.equal((await get()).page, 'chest')
    const ii = (await get()).w.bag.findIndex((a) => a?.id === 'bark')
    await p.dragAndDrop(cell('b' + ii), cell('c0'))
    assert.equal((await get()).w.pieces.find((q) => q.id === chest.id).items[0].n, 6)
    await snap('chest')
    await key('Tab')
    const bed = await plan('bed', x - 0.79, y, z - 0.05, x + 0.43, z + 0.7, y, true)
    console.log('PASS house and chest')
    await aim(x, y + 1.1, z + 1.5, x + 0.09, z, y)
    await key('e')
    assert((await get()).w.pieces.find((q) => q.kind === 'door').open)
    let fire = await plan('fire', x + 1.7, 1.13, z + 3.35, x + 1.7, z + 5.4)
    await aim(x, 2.8, z, x + 4, z + 7)
    await snap('home')
    await aim(fire.x, fire.y + 0.1, fire.z, x + 1.7, z + 5)
    await key('e')
    assert.equal((await get()).page, 'bag')
    await click('craft:14')
    let cooked = await get()
    assert.equal(count(cooked, 'roast'), 1)
    const ri = cooked.w.bag.findIndex((q) => q?.id === 'roast')
    await p.click(cell('b' + ri))
    await click('eat')
    await p.click(cell('b8'))
    await click('eat')
    assert.equal(count(await get(), 'roast'), 0)
    assert.equal(count(await get(), 'water'), 1)
    await key('Tab')
    console.log('PASS cook, eat, drink')
    await aim(bed.x, y + 0.24, bed.z, x + 0.35, z + 0.5, y)
    await key('e')
    assert.equal((await get()).page, 'sleep')
    await click('sleepNow')
    assert.equal(Math.floor((await get()).w.t), 31)
    await aim(x, 2.8, z, x + 2, z + 7)
    await key('Escape')
    await click('save')
    const pre = (await get()).w
    await p.reload()
    await click('continue')
    await wait(1000)
    const post = (await get()).w
    assert.equal(post.home, bed.id)
    assert.equal(post.pieces.length, pre.pieces.length)
    assert.deepEqual(post.bag, pre.bag)
    assert.deepEqual(post.changes, pre.changes)
    assert.deepEqual(
      post.pieces.find((o) => o.id === chest.id).items,
      pre.pieces.find((o) => o.id === chest.id).items
    )
    assert.equal(post.pieces.find((o) => o.kind === 'door').open, true)
    console.log('PASS sleep, day 2 reload, inventory, world, door and storage')
    await snap('morning')
    await key('Escape')
    await click('leave')
    await click('saves')
    const download = p.waitForEvent('download')
    await click('backup:' + pre.id)
    const file = await download
    const filePath = await file.path()
    await p.setInputFiles('#file', filePath)
    await wait(300)
    assert.equal(await p.locator('[data-act^="load:"]').count(), 2)
    await click('del:' + pre.id)
    assert.equal(await p.locator('[data-act^="load:"]').count(), 1)
    await click('saves')
    assert.equal(await p.locator('[data-act^="load:"]').count(), 2)
    await click('del:' + pre.id)
    await click('erase:' + pre.id)
    assert.equal(await p.locator('[data-act^="load:"]').count(), 1)
    console.log('PASS export / import / undo delete / confirm delete')
    assert.equal(errors.length, 0)
    console.log('PASS ALL')
  } catch (e) {
    let q = await get().catch(() => null)
    console.log(
      'at',
      q?.page,
      q?.lock,
      q?.prompt,
      q?.w?.bag.filter(Boolean).map((s) => s.id + ':' + s.n),
      JSON.stringify(q?.pr)
    )
    await snap('failure')
    throw e
  }
}
