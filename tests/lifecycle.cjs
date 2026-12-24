/** Alternate worlds in one tab. Repeatedly load the atlas, the inventory and a new
 * scene, then return to the real-time menu. No changes to the game via telemetry.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, b, out) => {
  const { click, key, wait } = require('./driver.cjs')(p)
  const cdp = await p.context().newCDPSession(p)
  const r = {
    start: new Date().toISOString(),
    browser: b.version(),
    seeds: [7124, 85296],
    cycles: Number(process.env.WR_SWITCHES || 16),
    records: [],
    errors: [],
    requests: [],
  }
  assert(Number.isInteger(r.cycles) && r.cycles >= 8 && r.cycles <= 160)
  const write = () => fs.writeFileSync(path.join(out, 'lifecycle.json'), JSON.stringify(r, null, 2))
  p.on('pageerror', (err) => r.errors.push(err.message))
  p.on('console', (m) => {
    if (m.type() === 'error') r.errors.push(m.text().slice(0, 255))
  })
  p.on('request', (x) => {
    if (/^https?:/.test(x.url())) r.requests.push(x.url())
  })
  const sample = async (cycle, menu) => {
    await p.waitForFunction(
      (m) => {
        const h = inspectIsland(),
          g = m ? h.background : h.game
        return g && g.island.pending.length === 0 && g.w.sec > 0.32 && (m ? h.page === 'menu' : !h.page)
      },
      menu,
      { timeout: 11000 }
    )
    await wait(280)
    await cdp.send('HeapProfiler.collectGarbage')
    const { usedSize, backingStorageSize } = await cdp.send('Runtime.getHeapUsage')
    const dom = await cdp.send('Memory.getDOMCounters')
    const q = await p.evaluate(() => {
      const { game, background, renderer: r, page } = inspectIsland()
      const g = game || background
      // Keep weak references only. Sample after collection in a separate event.
      const tracked = window.retired || (window.retired = {})
      const alive = {}
      for (const [name, o] of Object.entries({ game: g, scene: g.scene, island: g.island })) {
        const refs = (tracked[name] || []).filter((ref) => ref.deref())
        alive[name] = refs.length
        refs.push(new WeakRef(o))
        tracked[name] = refs
      }
      return {
        retired: alive,
        page,
        playing: !!game,
        menu: !!background,
        seed: g.w.seed,
        id: game?.w.id,
        chunks: g.island.chunks.size,
        pending: g.island.pending.length,
        ...r.info.memory,
        programs: r.info.programs.length,
        gl: r.getContext().getError(),
        canvases: document.querySelectorAll('canvas').length,
      }
    })
    assert.equal(q.playing, !menu)
    assert.equal(q.menu, menu)
    assert.equal(q.gl, 0)
    r.records.push({ cycle, jsBytes: usedSize, external: backingStorageSize, dom, ...q })
    write()
    return q
  }
  try {
    await p.setViewportSize({ width: 1440, height: 900 })
    p.setDefaultTimeout(13000)
    await go('work/qa.html')
    await p.bringToFront()
    await click('settings')
    await p.selectOption('[data-opt=frameLimit]', '60')
    await click('back')
    const ids = []
    for (let i = 0; i < r.cycles; i++) {
      const j = i % r.seeds.length
      if (!ids[j]) {
        await click('new')
        await p.fill('#name', '海边的家 ' + j)
        await p.fill('#seed', String(r.seeds[j]))
        await p.click('[type=submit]')
      } else {
        await click('saves')
        await click('load:' + ids[j])
      }
      await p.locator('#hud:not([hidden])').waitFor()
      const state = await sample(i + 1, false)
      if (!ids[j]) ids[j] = state.id
      assert.equal(state.seed, r.seeds[j])
      assert.equal(state.id, ids[j])
      await key('m')
      await p.locator('#atlas').waitFor()
      await p.click('#map-in')
      await key('m')
      await key('Tab')
      await p.locator('[data-slot=b0]').waitFor()
      await key('Tab')
      await key('Escape')
      await click('leave')
      const menu = await sample(i + 1, true)
      console.log(
        i + 1,
        state.seed,
        menu.geometries,
        'geometries',
        menu.textures,
        'textures',
        menu.programs,
        'programs',
        (r.records.at(-1).jsBytes / 1048576).toFixed(2),
        'MiB'
      )
    }
    await snap('return-menu')
    const rows = r.records.filter((q) => q.menu).slice(3),
      delta = (k) => rows.at(-1)[k] - rows[0][k]
    r.menuChangeAfterWarmup = Object.fromEntries(
      ['jsBytes', 'external', 'geometries', 'textures', 'programs', 'canvases'].map((k) => [k, delta(k)])
    )
    assert.equal(new Set(ids).size, 2)
    assert.deepEqual(r.errors, [])
    assert.deepEqual(r.requests, [])
    assert.equal(delta('canvases'), 0)
    assert(
      Object.values(rows.at(-1).retired).every((n) => n <= 1),
      'previous Game, Island or Scene still retained'
    )
    // Permit a few lazily generated assets, but catch a new retained resource on every visit.
    assert(
      delta('geometries') < 10 && delta('textures') < 10 && delta('programs') < 10,
      'check for retained scene resources'
    )
    r.finish = new Date().toISOString()
    console.log('PASS repeated entry and disposal', r.menuChangeAfterWarmup)
  } catch (e) {
    r.failure = e.message
    await snap('lifecycle-failure').catch(() => {})
    throw e
  } finally {
    write()
  }
}
