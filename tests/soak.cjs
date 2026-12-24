const fs = require('node:fs'),
  assert = require('node:assert/strict')
module.exports = async (p, go, snap, b, out = 'work') => {
  const file = require('node:path').join(out, 'endurance.json')
  const laps = Number(process.env.WR_LAPS || 12)
  assert(Number.isInteger(laps) && laps > 0 && laps <= 180, 'WR_LAPS must be 1 to 180')
  const result = {
    browser: p.context().browser().version(),
    start: new Date().toISOString(),
    view: '1920 × 1080',
    seed: 7124,
    laps,
    tests: {},
    memory: [],
    errors: [],
  }
  const save = () => fs.writeFileSync(file, JSON.stringify(result, null, 2))
  const fault = (message) => {
    if (result.finish) return
    result.errors.push(new Date().toISOString() + ' ' + message)
    save()
  }
  p.on('pageerror', (err) => fault(err.message))
  p.on('crash', () => fault('Page crashed during memory test'))
  p.on('close', () => fault('Page closed before test finished'))
  b.on('disconnected', () => fault('Browser disconnected before test finished'))
  p.on('console', (m) => {
    if (m.type() === 'error') fault(m.text().slice(0, 200))
  })
  const pause = (ms) => p.waitForTimeout(ms)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await p.context().setOffline(true)
  await p.bringToFront()
  await go('work/qa.html')
  await p.click('[data-act=new]')
  await p.fill('#seed', '7124')
  await p.click('[type=submit]')
  await pause(1400)
  const cdp = await p.context().newCDPSession(p)
  const benchmark = async (mode, lens, x, z, yaw, pitch, rain) => {
    await p.evaluate(
      ([mode, lens, x, z, yaw, pitch, rain]) => {
        const h = inspectIsland(),
          g = h.game,
          w = g.w
        Object.assign(h.settings, { quality: 2, distance: 280, shadow: 1, frameLimit: 0, lens })
        h.configure()
        g.motion.v.set(0, 0, 0)
        g.motion.keys.clear()
        Object.assign(w.p, { x, y: g.floor(x, 420, z), z, yaw, pitch, health: 100, energy: 100 })
        Object.assign(w, {
          t: 8,
          weather: rain ? 4 : 0,
          forecast: 35,
          cloud: rain ? 0.97 : 0.06,
          rain: rain ? 0.86 : 0,
          wind: rain ? 0.88 : 0.2,
          fog: rain ? 0.45 : 0,
        })
      },
      [mode, lens, x, z, yaw, pitch, rain]
    )
    await pause(1650)
    if (mode === 'forest' || mode === 'storm' || mode === 'noLens' || mode === 'coast')
      await snap('quality-' + mode)
    let stats = await p.evaluate(async (mode) => {
      const { game: g, renderer: r } = inspectIsland(),
        p = g.w.p,
        canvas = r.domElement
      let d = [],
        calls = 0,
        tris = 0,
        first = g.w.sec,
        init = performance.now(),
        last = init,
        turns = 0
      const begin = [p.x, p.y, p.z]
      await new Promise((resolve) => {
        function sample(t) {
          if (t > last) {
            d.push(t - last)
            calls += r.info.render.calls
            tris += r.info.render.triangles
          }
          last = t
          if (mode === 'pan') p.yaw += 0.012
          if (mode === 'walk') {
            if ((p.z < 763 && p.yaw === 0) || (p.z > 780.3 && p.yaw !== 0)) {
              p.yaw = p.z < 763 ? Math.PI : 0
              turns++
            }
            g.motion.keys.add('KeyW')
            g.motion.keys.add('ShiftLeft')
          }
          if (t - init > 10000) return resolve()
          requestAnimationFrame(sample)
        }
        requestAnimationFrame(sample)
      })
      g.motion.keys.clear()
      d.sort((a, b) => a - b)
      return {
        n: d.length,
        seconds: (last - init) * 0.001,
        game: g.w.sec - first,
        avg: (d.length * 1000) / (last - init),
        median: d[Math.floor(d.length * 0.5)],
        p95: d[Math.floor(d.length * 0.95)],
        p99: d[Math.floor(d.length * 0.99)],
        worst: d.at(-1),
        tri: Math.round(tris / d.length),
        calls: Math.round(calls / d.length),
        mem: r.info.memory,
        begin,
        end: [p.x, p.y, p.z],
        turns,
        screen: [canvas.width, canvas.height],
      }
    }, mode)
    result.tests[mode] = stats
    console.log(
      mode,
      stats.avg.toFixed(1),
      'p95',
      stats.p95.toFixed(1),
      'max',
      stats.worst.toFixed(1),
      'triangles',
      stats.tri
    )
    save()
  }
  for (let mode of ['noLens', 'coast', 'pan', 'walk'])
    await benchmark(mode, mode !== 'noLens', 0, 780, 0, -0.13, false)
  await benchmark('forest', true, -26, 720, 0.81, -0.18, false)
  await benchmark('storm', true, -26, 720, 0.81, -0.18, true)
  await p.evaluate(() => {
    const h = inspectIsland(),
      g = h.game
    h.settings.frameLimit = 30
    h.settings.minutes = 30
    h.settings.bob = false
    Object.assign(g.w, { t: 8, weather: 0, forecast: 9.5 })
    g.motion.v.set(0, 0, 0)
    window.stressStop = false
    window.laps = 0
    window.frames = 0
    window.metres = 0
    const p = g.w.p
    const frame = (t) => {
      if (window.stressStop) return
      const s = (t - window.started) / 1000
      if (!Number.isFinite(s)) {
        requestAnimationFrame(frame)
        return
      }
      const a = (s / 60) * Math.PI * 2
      const x = -59 + 59 * Math.cos(a),
        z = 724 + 56 * Math.cos(a) + 28 * Math.sin(a)
      p.health = 100
      p.food = 86
      p.drink = 94
      p.temp = 36.7
      p.oxygen = 100
      const y = g.floor(x, 500, z)
      if (Math.abs(p.x - x) + Math.abs(p.z - z) < 3) window.metres += Math.hypot(p.x - x, p.z - z)
      window.frames++
      Object.assign(p, { x, y: Math.max(y, 0.5), z, yaw: a * 2, pitch: -0.09 })
      g.motion.v.set(0, 0, 0)
      if (s >= 60) {
        window.stressStop = true
        return
      }
      requestAnimationFrame(frame)
    }
    window.beginLap = () => {
      window.started = performance.now()
      window.stressStop = false
      window.laps++
      requestAnimationFrame(frame)
    }
  })
  async function memory(lap) {
    await cdp.send('HeapProfiler.collectGarbage')
    const usage = await cdp.send('Runtime.getHeapUsage')
    const m = await p.evaluate(async () => {
      const { game: g, renderer: r, page } = inspectIsland()
      // The initial save exists even if every later autosave fails. Read both
      // backing stores and track the in-game second actually written to each.
      const key = g.w.id
      const mirror = JSON.parse(localStorage.getItem('wr.island.' + key) || 'null')
      const disk = await new Promise((resolve, reject) => {
        const open = indexedDB.open('WildRemains_Offline', 1)
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const tx = db.transaction('worlds', 'readonly')
          const req = tx.objectStore('worlds').get(key)
          tx.oncomplete = () => resolve(req.result)
          tx.onabort = () => reject(tx.error)
          db.close()
        }
      })
      return {
        metres: window.metres,
        screen: page,
        clock: g.w.t,
        sec: g.w.sec,
        weather: g.w.weather,
        chunks: g.island.chunks.size,
        pending: g.island.pending.length,
        tri: r.info.render.triangles,
        programs: r.info.programs.length,
        ...r.info.memory,
        animals: g.life.herd.length,
        saved: [mirror, disk].every((w) => w?.id === key && w.seed === g.w.seed && w.bag?.length === 45),
        mirrorSec: mirror?.sec,
        databaseSec: disk?.sec,
        gl: r.getContext().getError(),
      }
    })
    const row = {
      lap,
      at: new Date().toISOString(),
      jsBytes: usage.usedSize,
      external: usage.backingStorageSize,
      ...m,
    }
    result.memory.push(row)
    console.log(
      'lap',
      lap,
      Math.round(row.metres) + ' m',
      Math.round(usage.usedSize / 10485.76) / 100 + ' MiB',
      row.chunks,
      'chunks',
      row.geometries,
      'geos',
      row.textures,
      'textures',
      row.programs,
      'programs'
    )
    save()
    assert(!m.screen)
    assert(m.saved)
    for (const field of ['mirrorSec', 'databaseSec']) {
      const previous = result.memory.at(-2)?.[field] ?? 0
      assert(m[field] > previous, field + ' did not advance during lap ' + lap)
      assert(m[field] <= m.sec && m.sec - m[field] < 46, field + ' is stale at lap ' + lap)
    }
    assert.equal(m.gl, 0)
    assert.deepEqual(result.errors, [])
  }
  for (let lap = 1; lap <= laps; lap++) {
    await p.evaluate(() => window.beginLap())
    await p.waitForFunction(() => window.stressStop, null, { timeout: 95000 })
    await pause(800)
    await memory(lap)
    if (lap % 12 === 0 && lap < laps) {
      await snap('progress-' + lap)
      fs.writeFileSync(
        require('node:path').join(out, 'checkpoint-' + lap + '.json'),
        JSON.stringify({ ...result, completedLaps: lap }, null, 2)
      )
    }
  }
  await snap('finish-endurance')
  result.finish = new Date().toISOString()
  save()
  assert.equal(result.errors.length, 0)
  console.log('PASS ENDURANCE')
}
