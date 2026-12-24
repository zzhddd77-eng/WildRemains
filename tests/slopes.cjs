/** Production file. Only the initial location and camera angles are pre-set.
 * Use ordinary keyboard input, then compare the two exported snapshots. */
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
module.exports = async (p, go, snap, browser, out) => {
  const { key, click, wait } = require('./driver.cjs')(p)
  const result = {
    browser: browser.version(),
    start: new Date().toISOString(),
    samples: [],
    errors: [],
    requests: [],
  }
  const record = () => fs.writeFileSync(path.join(out, 'slopes.json'), JSON.stringify(result, null, 2))
  p.on('pageerror', (e) => result.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') result.errors.push(m.text().slice(0, 240))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) result.requests.push(r.url())
  })
  const snapshot = async () => {
    await key('Escape')
    const [file] = await Promise.all([p.waitForEvent('download'), click('export')])
    return JSON.parse(fs.readFileSync(await file.path(), 'utf8'))
  }
  p.setDefaultTimeout(11000)
  await go()
  await p.locator('.home').waitFor()
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
  try {
    for (const dir of [-1, 1])
      for (const jump of [false, true]) {
        const w = structuredClone(require('../examples/白帆湾-第二天.json'))
        w.name = (dir > 0 ? '下坡' : '上坡') + (jump ? '冲刺连跳' : '冲刺对照')
        // 31 metres east-west on seed 7124. ~9.74 m of vertical relief, no buildings.
        Object.assign(w.p, {
          x: dir > 0 ? -27 : 4,
          z: 722,
          y: dir > 0 ? 15.48036168 : 5.73609173,
          yaw: (-dir * Math.PI) / 2,
          pitch: -0.22,
        })
        await click('saves')
        await p.setInputFiles('#file', {
          name: w.name + '.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(w)),
        })
        await p.locator('[data-act^="load:"]').first().click()
        await p.waitForFunction(() => !!document.pointerLockElement)
        await wait(520)
        const start = await snapshot()
        assert(start.name.includes(w.name))
        assert(Math.abs(start.p.y - w.p.y) < 0.02 && start.p.energy === 100)
        await click('resume')
        await p.waitForFunction(() => !!document.pointerLockElement)
        await p.keyboard.down('ShiftLeft')
        await p.keyboard.down('w')
        const t = Date.now()
        let presses = 0
        while (Date.now() - t < 3150) {
          await wait(112)
          if (jump) {
            await p.keyboard.press('Space')
            presses++
          }
        }
        await p.keyboard.up('w')
        await p.keyboard.up('ShiftLeft')
        const end = await snapshot()
        // Sprint can drain at most six units/second, a jump costs seven.
        // Counting the entire interval as sprint time gives a conservative lower bound.
        const elapsed = end.sec - start.sec
        const minJumps = Math.max(0, Math.floor((start.p.energy - end.p.energy - 6 * elapsed) / 7))
        await click('resume')
        await wait(1250)
        const rest = await snapshot()
        const dx = dir * (rest.p.x - start.p.x)
        const dy = rest.p.y - start.p.y
        result.samples.push({
          name: w.name,
          presses,
          minJumps,
          elapsed,
          dx,
          dy,
          energy: end.p.energy,
          health: rest.p.health,
        })
        record()
        assert(dx > 18 && dx < 31 && -dir * dy > 4.4, w.name + ' distance or grade')
        assert(Math.abs(rest.p.z - 722) < 0.05)
        assert.equal(rest.p.health, 100)
        assert.deepEqual(rest.bag, start.bag)
        assert.deepEqual(rest.changes, start.changes)
        assert(jump ? minJumps >= 2 : minJumps === 0, w.name + ' jump cost')
        assert.equal(await p.evaluate(() => document.querySelector('#view').getContext('webgl2').getError()), 0)
        console.log(
          'PASS',
          w.name,
          dx.toFixed(2),
          'm, height change',
          dy.toFixed(2),
          'm, at least',
          minJumps,
          'jumps'
        )
        await click('leave')
        await p.locator('.home').waitFor()
      }
    assert.deepEqual(result.errors, [])
    assert.deepEqual(result.requests, [])
    result.finish = new Date().toISOString()
  } catch (e) {
    result.failure = e.message
    await snap('slopes-failure').catch(() => {})
    throw e
  } finally {
    record()
  }
}
