/** Optional long test. Read-only telemetry and map-based planning, normal mouse/keyboard input.
 * The island is never repositioned, supplied with resources, healed, or fast-forwarded here. */
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs'),
  path = require('node:path')

function routes() {
  const code = buildSync({
    entryPoints: [path.join(__dirname, 'itinerary.ts')],
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
  }).outputFiles[0].contents
  const child = spawnSync(process.execPath, ['--input-type=commonjs'], { input: code, encoding: 'utf8' })
  if (child.status !== 0) throw Error(child.stderr)
  return JSON.parse(child.stdout)
}

module.exports = async (p, go, snap, b, out) => {
  const pathList = routes()
  const report = { seed: 7124, started: new Date().toISOString(), sites: [], errors: [], requests: [] }
  const record = () => fs.writeFileSync(path.join(out, 'hike.json'), JSON.stringify(report, null, 2))
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') report.errors.push(e.text().slice(0, 260))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  p.setDefaultTimeout(12000)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await p.context().setOffline(true)
  const wait = (t) => p.waitForTimeout(t)
  const click = async (k) => {
    await p.click('[data-act="' + k + '"]')
    await wait(160)
  }
  const key = async (k) => {
    await p.keyboard.press(k)
    await wait(160)
  }
  await go('work/qa.html')
  await p.bringToFront()
  await click('settings')
  await p.selectOption('[data-opt=frameLimit]', '60')
  await click('back')
  await click('new')
  await p.fill('#name', '穿岛长旅')
  await p.fill('#seed', '7124')
  await p.click('[type=submit]')
  await wait(1350)
  await p.waitForFunction(() => !!document.pointerLockElement)
  await p.evaluate(() => {
    const { game: g } = inspectIsland(),
      p = g.w.p
    const frame = () => new Promise((done) => requestAnimationFrame(done))
    const press = (code, down) =>
      window.dispatchEvent(
        new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true })
      )
    function turn(yaw, pitch) {
      const a = p.yaw - yaw
      document.getElementById('view').dispatchEvent(
        new MouseEvent('mousemove', {
          bubbles: true,
          movementX: Math.round(Math.atan2(Math.sin(a), Math.cos(a)) / 0.002),
          movementY: Math.round((p.pitch - pitch) / 0.002),
        })
      )
    }
    const route = { distance: 0, swim: 0, peak: 0, lowest: 100, jumps: 0 }
    window.position = () => ({
      ...route,
      x: p.x,
      y: p.y,
      z: p.z,
      t: g.w.t,
      health: p.health,
      food: p.food,
      drink: p.drink,
      temp: p.temp,
      wet: p.wet,
      weather: g.w.weather,
      notes: g.w.notes,
      visited: g.w.visited,
      page: inspectIsland().page,
    })
    window.aimLandmark = async (id) => {
      const item = g.w.pieces.find((v) => v.id === id)
      const h = item.kind === 'radio' ? 1 : item.kind === 'cache' ? 0.38 : 0.74
      const before = g.w.sec
      turn(
        Math.atan2(p.x - item.x, p.z - item.z),
        Math.atan2(item.y + h - g.camera.position.y, Math.hypot(item.x - p.x, item.z - p.z))
      )
      // requestAnimationFrame may tick several times between simulated frames on a high-refresh display.
      // Wait for the camera AND the interaction query to have been updated before sampling the target.
      const until = performance.now() + 1400
      do {
        await frame()
        if (g.w.sec > before && g.target?.id === id) break
      } while (performance.now() < until && !inspectIsland().page)
      return g.target?.id
    }
    window.steer = async ({ x, z }, jog) => {
      if (!document.pointerLockElement) throw Error('No pointer lock')
      if (inspectIsland().page) throw Error('Unplanned pause ' + inspectIsland().page)
      let prev = performance.now(),
        best = Infinity,
        run = false,
        tries = 0,
        begin = prev
      const speed = () => Math.hypot(g.motion.v.x, g.motion.v.z)
      const initial = Math.hypot(p.x - x, p.z - z)
      let previousX = p.x,
        previousZ = p.z
      const update = () => {
        const moved = Math.hypot(previousX - p.x, previousZ - p.z)
        route.distance += moved
        if (g.motion.swim) route.swim += moved
        route.peak = Math.max(route.peak, p.y)
        route.lowest = Math.min(route.lowest, p.health)
        previousX = p.x
        previousZ = p.z
      }
      try {
        press('KeyW', true)
        while (true) {
          const now = performance.now()
          const d = Math.hypot(p.x - x, p.z - z)
          if (d < (g.motion.swim ? 0.22 : 0.293) || d > best + 0.87) break
          if (d < best - 0.1) {
            best = d
            prev = now
          }
          if (now - begin > 12000 + initial * 460 || inspectIsland().page) break
          let direction = Math.atan2(p.x - x, p.z - z)
          if (jog && now - prev > 550 && tries < 4) {
            press('Space', true)
            press('Space', false)
            route.jumps++
            tries++
            prev = now
          }
          if (jog && tries > 0 && now - prev > 90 && speed() < 1.5) direction += tries % 2 === 1 ? 0.51 : -0.78
          turn(direction, -0.105)
          const s = jog && d > 3.6
          if (s !== run) {
            press('ShiftLeft', s)
            run = s
          }
          await frame()
          update()
        }
      } finally {
        press('KeyW', false)
        press('ShiftLeft', false)
      }
      await new Promise((done) => setTimeout(done, 235))
      update()
      return Math.hypot(p.x - x, p.z - z)
    }
  })
  const pos = () => p.evaluate(() => window.position())
  const walk = async (pt, jog = true) => {
    const d = await p.evaluate(([pt, jog]) => window.steer(pt, jog), [pt, jog])
    if (d > (jog ? 0.53 : 0.25)) throw Error('missed ' + JSON.stringify(pt) + ' by ' + d.toFixed(2) + ' m')
  }
  const target = async (id) => {
    const actual = await p.evaluate((id) => window.aimLandmark(id), id)
    if (actual !== id)
      report.diagnostics = await p.evaluate(() => {
        const { game: g } = inspectIsland()
        return {
          prompt: g.prompt(),
          ray: g.builder.sight(4.52).hit?.kind,
          lock: !!document.pointerLockElement,
          pitch: g.w.p.pitch,
          yaw: g.w.p.yaw,
        }
      })
    assert.equal(actual, id, 'target missed ' + id + ' (' + actual + ')')
    await key('e')
  }
  const read = async (site) => {
    await target('note-' + site)
    await p.waitForSelector('.note')
    await key('Escape')
  }
  const take = async (site) => {
    await target('cache-' + site)
    await click('takeall')
    assert(
      await p.evaluate(
        (site) =>
          inspectIsland()
            .game.w.pieces.find((x) => x.id === 'cache-' + site)
            .items.every((x) => !x),
        site
      )
    )
    await key('Tab')
  }
  const eat = async (name) => {
    const i = await p.evaluate((n) => inspectIsland().game.w.bag.findIndex((s) => s?.id === n), name)
    if (i < 0) return
    await key('Tab')
    await p.click('[data-slot=b' + i + ']')
    await click('eat')
    await key('Tab')
    report.consumed ??= {}
    report.consumed[name] = (report.consumed[name] || 0) + 1
  }
  try {
    for (const leg of pathList) {
      const name = leg.kind
      for (let i = 0; i < leg.points.length; i++) {
        const pt = leg.points[i]
        report.next = { site: name, index: i, pt }
        await walk(pt)
        if (i % 3 === 0) {
          report.last = await pos()
          record()
          if (report.last.health < 67) await eat('bandage')
          if (report.last.food < 50) await eat('berry')
          if (report.last.drink < 55) await eat('water')
        }
      }
      await p.evaluate(async ({ x, z }) => {
        const p = inspectIsland().game.w.p
        const a = p.yaw - Math.atan2(p.x - x, p.z - z)
        document.getElementById('view').dispatchEvent(
          new MouseEvent('mousemove', {
            bubbles: true,
            movementX: Math.round(Math.atan2(Math.sin(a), Math.cos(a)) / 0.002),
            movementY: Math.round((p.pitch - 0.1) / 0.002),
          })
        )
      }, leg.inside)
      await wait(220)
      await snap('hike-' + name)
      await walk(leg.inside, false)
      await read(name)
      if (name === 'cabin' || name === 'wreck' || name === 'camp') await take(name)
      const state = await pos()
      report.sites.push({ name, ...state })
      record()
      console.log(
        name,
        state.distance.toFixed(0) + 'm',
        Math.round(state.health) + ' health',
        state.notes.length + ' notes'
      )
      if (name === 'tower') await snap('hike-platform')
      if (name === 'camp' && state.health < 83) await eat('bandage')
      if (name !== 'radio') await walk(leg.entrance, false)
    }
    const all = await pos()
    assert.equal(all.notes.length, 6)
    assert.equal(all.visited.length, 6)
    assert(all.swim > 0 && all.distance > 2000)
    await target('radio')
    await click('install')
    await p.waitForSelector('#tuner')
    await p.focus('#tuner')
    for (let n = 0; n < 100 && (await p.isDisabled('[data-act=transmit]')); n++)
      await p.keyboard.press('ArrowRight')
    await snap('hike-tune')
    await click('transmit')
    await snap('hike-sent')
    await click('resume')
    await key('Escape')
    await click('save')
    await p.reload()
    await click('continue')
    await wait(650)
    const saved = await p.evaluate(() => {
      const w = inspectIsland().game.w
      return { signal: w.signal, notes: w.notes, visited: w.visited, t: w.t, signalTime: w.signalTime }
    })
    assert(saved.signal && saved.signalTime > 0 && saved.notes.length === 6 && saved.visited.length === 6)
    report.saved = saved
    await key('m')
    await snap('hike-map')
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.requests, [])
    delete report.next
    report.finish = new Date().toISOString()
    record()
    console.log('PASS continuous journey to all six sites, notes, supplies, SOS and reload')
  } catch (e) {
    report.last = await pos().catch(() => null)
    report.failure = e.message
    record()
    console.log('FAILED', report.last, report.next)
    await snap('hike-failure').catch(() => {})
    throw e
  }
}
