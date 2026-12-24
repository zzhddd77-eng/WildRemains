const assert = require('node:assert/strict')
module.exports = (p) => {
  const wait = (t) => p.waitForTimeout(t)
  const click = async (k) => {
    await p.click('[data-act="' + k + '"]')
    await wait(100)
  }
  const key = async (k) => {
    await p.keyboard.press(k)
    await wait(90)
  }
  // Test telemetry is read-only. Mouse and keyboard events go through the game's normal input handlers.
  const prepare = () =>
    p.evaluate(() => {
      const { game: g } = window.inspectIsland(),
        player = g.w.p
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
      function turn(yaw, pitch) {
        const delta = player.yaw - yaw,
          dx = Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.002
        document.getElementById('view').dispatchEvent(
          new MouseEvent('mousemove', {
            bubbles: true,
            movementX: Math.round(dx),
            movementY: Math.round((player.pitch - pitch) / 0.002),
          })
        )
      }
      window.look = async (x, y, z) => {
        turn(
          Math.atan2(player.x - x, player.z - z),
          Math.atan2(y - g.camera.position.y, Math.hypot(x - player.x, z - player.z))
        )
        const before = g.w.sec,
          started = performance.now()
        while (g.w.sec <= before && performance.now() - started < 1400) await frame()
        if (g.w.sec <= before) throw new Error('Camera did not update after pointer movement')
        return [g.prompt(), g.target?.kind, g.res?.kind, g.preview?.piece]
      }
      window.walk = async (x, z, jump = false) => {
        const press = (code, down) =>
          window.dispatchEvent(
            new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })
          )
        const start = performance.now()
        let jumped = false,
          best = 1e6
        while (performance.now() - start < 9600) {
          const distance = Math.hypot(player.x - x, player.z - z)
          if (distance < 0.302 || distance > best + 0.45) break
          best = Math.min(best, distance)
          turn(Math.atan2(player.x - x, player.z - z), -0.16)
          press('KeyW', true)
          if (jump && !jumped && distance < 2.67) {
            press('Space', true)
            press('Space', false)
            jumped = true
          }
          await frame()
        }
        press('KeyW', false)
        await new Promise((resolve) => setTimeout(resolve, jump ? 770 : 277))
        return { distance: Math.hypot(player.x - x, player.z - z), x: player.x, y: player.y, z: player.z }
      }
    })
  const snapshot = () =>
    p.evaluate(() => {
      const { game: g, page } = inspectIsland()
      return {
        lock: !!document.pointerLockElement,
        page,
        x: g.w.p.x,
        y: g.w.p.y,
        z: g.w.p.z,
        msg: g.prompt(),
        bag: g.w.bag,
        slot: g.w.slot,
        pr: g.preview,
        pieces: g.w.pieces,
        weather: g.w.weather,
      }
    })
  const look = (x, y, z) => p.evaluate((a) => window.look(...a), [x, y, z])
  const walk = async (x, z, jump = false) => {
    const q = await p.evaluate((a) => window.walk(...a), [x, z, jump])
    if (q.distance > 0.23) throw Error('Could not reach ' + JSON.stringify({ x, z, ...q }))
  }
  const node = (key) =>
    p.evaluate((k) => {
      const r = inspectIsland().game.island.near.find((n) => n.id === k)
      return r && [r.x, r.y, r.z, r.kind]
    }, key)
  const pick = async (k) => {
    const [x, y, z, kind] = await node(k),
      target = await look(x, y + (['fiber', 'berry'].includes(kind) ? 0.44 : 0.13), z)
    assert.equal(target[2], kind)
    await key('e')
    console.log('pickup', kind, target[0])
  }
  const chop = async (k) => {
    const [x, y, z] = await node(k),
      target = await look(x, y + 1.18, z)
    assert.equal(target[2], 'tree')
    await p.mouse.down()
    await wait(1050)
    await p.mouse.up()
    await wait(460)
  }
  const place = async (k, x, y, z, rotate = false) => {
    await key('b')
    await click('plan:' + k)
    if (rotate) await key('r')
    const a = await look(x, y, z)
    await wait(110)
    const before = await snapshot()
    console.log('place', k, before.pr?.ok, before.pr?.reason)
    assert(before.lock && before.pr?.ok)
    await p.mouse.down({ button: 'right' })
    await p.mouse.up({ button: 'right' })
    await wait(110)
    const after = await snapshot()
    assert.equal(after.pieces.length, before.pieces.length + 1)
    await key('Escape')
    return after.pieces.at(-1)
  }
  const count = (s, k) => s.bag.filter((o) => o && o.id === k).reduce((v, o) => v + o.n, 0)
  return { wait, click, key, prepare, snapshot, look, walk, pick, chop, node, place, count }
}
