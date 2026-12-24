/** A separate, intrusive measurement. Block on an actual pixel after the last render pass.
 * This is not an FPS test: readback forces the graphics queue to drain and the browser
 * to transfer a pixel to the CPU. GPU queries are optional and invalid samples are dropped.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, b, out) => {
  const result = { browser: b.version(), start: new Date().toISOString(), scenes: {}, errors: [] }
  const write = () => fs.writeFileSync(path.join(out, 'render.json'), JSON.stringify(result, null, 2))
  p.on('pageerror', (e) => result.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') result.errors.push(m.text().slice(0, 180))
  })
  await p.setViewportSize({ width: 1920, height: 1080 })
  await go('work/qa.html')
  await p.click('[data-act=new]')
  await p.fill('#seed', '7124')
  await p.click('[type=submit]')
  await p.waitForTimeout(1650)
  for (const [key, x, z, yaw, pitch, rain, quality] of [
    ['coast', 0, 780, 0, -0.13, 0, 2],
    ['forest', -26, 720, 0.81, -0.18, 0, 2],
    ['storm', -26, 720, 0.81, -0.18, 0.85, 2],
    ['balanced', -26, 720, 0.81, -0.18, 0.85, 1],
    ['lake', -114, 381, 1.1, -0.34, 0, 2],
    ['village', 1, 784, 0, -0.12, 0, 2],
  ]) {
    await p.evaluate(
      ([key, x, z, yaw, pitch, rain, quality]) => {
        const h = inspectIsland(),
          g = h.game,
          w = g.w
        Object.assign(h.settings, { quality, frameLimit: 0, distance: 280, shadow: 1, lens: true })
        h.configure()
        g.motion.keys.clear()
        g.motion.v.set(0, 0, 0)
        Object.assign(w.p, {
          x,
          z,
          y: key === 'lake' ? 16.77 : g.floor(x, 500, z),
          yaw,
          pitch,
          health: 100,
          energy: 100,
          wet: 0,
          temp: 36.7,
        })
        Object.assign(w, {
          t: 9,
          forecast: 14,
          cloud: rain ? 1 : 0.05,
          wind: rain ? 0.88 : 0.2,
          weather: rain ? 4 : 0,
          rain,
          fog: rain ? 0.46 : 0,
        })
        if (key === 'village') {
          // For load only. The 40 repeated modules bypass resource costs and spatial placement.
          for (let i = 0; i < 40; i++) {
            const a = ((i % 8) - 3.5) * 4.7,
              c = 778 - Math.floor(i / 8) * 5.2,
              y = g.floor(a, 400, c) + 0.34
            for (const [kind, dx, dz, dy = 0, rot = 0] of [
              ['foundation', 0, 0],
              ['window', 0, -1.5],
              ['door', 0, 1.5],
              ['wall', -1.5, 0, 0, 1],
              ['wall', 1.5, 0, 0, 1],
              ['roof', 0, 0, 2.7],
              ['bed', -0.79, 0],
              ['bench', 0.72, -0.56],
              ['lamp', 0.9, 1.08],
            ])
              g.builder.add({
                kind,
                id: '',
                x: a + dx,
                z: c + dz,
                y: y + dy,
                rot: (rot * Math.PI) / 2,
                hp: 100,
                lit: kind === 'lamp',
              })
          }
        }
      },
      [key, x, z, yaw, pitch, rain, quality]
    )
    await p.waitForTimeout(2450)
    const sample = await p.evaluate(async () => {
      const { game: g, renderer: r } = inspectIsland()
      const gl = r.getContext()
      const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      const request = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const pixel = new Uint8Array(4),
        originalRender = r.render,
        originalUpdate = g.update
      const cpu = [],
        frame = [],
        gpu = [],
        reads = [],
        calls = [],
        tri = []
      const pending = [],
        different = new Set()
      let time = 0,
        on = false,
        q
      const collect = () => {
        if (!ext) return
        if (gl.getParameter(ext.GPU_DISJOINT_EXT)) {
          for (const query of pending) gl.deleteQuery(query)
          pending.length = 0
          return
        }
        while (pending.length && gl.getQueryParameter(pending[0], gl.QUERY_RESULT_AVAILABLE)) {
          const query = pending.shift(),
            elapsed = gl.getQueryParameter(query, gl.QUERY_RESULT)
          if (Number.isFinite(elapsed) && elapsed > 0) gpu.push(elapsed / 1e6)
          gl.deleteQuery(query)
        }
      }
      // Query starts after the simulation step, and ends just after the final draw.
      g.update = function (...args) {
        if (!on) return originalUpdate.apply(this, args)
        time = performance.now()
        originalUpdate.apply(this, args)
        cpu.push(performance.now() - time)
        if (ext) {
          q = gl.createQuery()
          gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
        }
      }
      r.render = function (...args) {
        const value = originalRender.apply(this, args)
        if (on && !r.getRenderTarget()) {
          if (ext && q) {
            gl.endQuery(ext.TIME_ELAPSED_EXT)
            pending.push(q)
            q = null
          }
          const before = performance.now()
          gl.readPixels(
            91 + frame.length * 17,
            gl.drawingBufferHeight >> 1,
            1,
            1,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixel
          )
          const done = performance.now()
          different.add(pixel.join('/'))
          frame.push(done - time)
          reads.push(done - before)
          calls.push(r.info.render.calls)
          tri.push(r.info.render.triangles)
          on = false
        }
        return value
      }
      try {
        for (let i = 0; i < 72; i++) {
          await request()
          collect()
          on = true
          await request()
          if (on) throw Error('Missing final render pass')
          await request()
        }
        for (let i = 0; i < 16 && pending.length; i++) {
          await request()
          collect()
        }
      } finally {
        r.render = originalRender
        g.update = originalUpdate
        pending.forEach((query) => gl.deleteQuery(query))
      }
      function measure(values) {
        values.sort((a, b) => a - b)
        const at = (f) => values[Math.floor(f * values.length)]
        return values.length ? { n: values.length, median: at(0.5), p95: at(0.95), worst: values.at(-1) } : null
      }
      return {
        screen: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        hasTimer: !!ext,
        colors: different.size,
        pieces: g.w.pieces.filter((o) => !['note', 'cache', 'radio'].includes(o.kind)).length,
        updateMs: measure(cpu),
        gpuMs: measure(gpu),
        readbackMs: measure(reads),
        synchronizedMs: measure(frame),
        calls: measure(calls),
        triangles: measure(tri),
        err: gl.getError(),
      }
    })
    result.scenes[key] = sample
    write()
    console.log(key, 'GPU', sample.gpuMs, 'ms, synchronized', sample.synchronizedMs, 'ms')
    assert.equal(sample.err, 0)
    assert(sample.colors > 3 && sample.synchronizedMs.n === 72)
    if (key === 'village') assert.equal(sample.pieces, 360)
  }
  result.finish = new Date().toISOString()
  write()
  assert.deepEqual(result.errors, [])
  console.log('PASS final-frame readback, 432 samples')
}
