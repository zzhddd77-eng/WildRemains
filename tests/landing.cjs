/** Launch a release file with old-format copies of the unmodified inventory.
 * Specify coordinates, mining progress and a take-off deck. All movement, saving
 * and recovery use ordinary game input and exported snapshots. */
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { createHash, randomUUID } = require('node:crypto')
module.exports = async (p, go, snap, browser, out) => {
  const original = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'examples', '白帆湾-第二天.json'), 'utf8')
  )
  const html = path.join(__dirname, '..', 'dist', 'index.html')
  const report = {
    start: new Date().toISOString(),
    browser: browser.version(),
    game: createHash('sha256').update(fs.readFileSync(html)).digest('hex').toUpperCase(),
    steps: [],
    errors: [],
    requests: [],
  }
  const record = () => fs.writeFileSync(path.join(out, 'landing.json'), JSON.stringify(report, null, 2))
  const { key, click, wait } = require('./driver.cjs')(p)
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 240))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  p.setDefaultTimeout(11000)
  await p.setViewportSize({ width: 1440, height: 900 })
  await go()
  await p.bringToFront()
  await p.locator('.home').waitFor()
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
  const copy = async () => {
    await key('Escape')
    const [dl] = await Promise.all([p.waitForEvent('download'), click('export')])
    const q = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'))
    assert.deepEqual(q.bag, original.bag)
    assert.deepEqual(
      q.pieces.find((v) => v.kind === 'chest').items,
      original.pieces.find((v) => v.kind === 'chest').items
    )
    return q
  }
  try {
    const roof = original.pieces.find((p) => p.kind === 'roof')
    const samples = [
      ['落到岩石', 5, 769, 2.13203249, 's13', 0, 6.2],
      ['岩石内旧档', 5, 769, 2.13203249, 's13', 0, 0],
      ['落到铁矿', -19, 767, 5.24560022, 's14', 0, 6.2],
      ['落到煤矿', -24, 770, 5.74859129, 's15', 0, 6.2],
      ['半开采铁矿内旧档', -19, 767, 5.24560022, 's14', 2, 0],
      ['半开采煤矿内旧档', -24, 770, 5.74859129, 's15', 1, 0],
      ['树干与煤矿重叠旧档', -24.01692, 769.35358, 5.74859129, 's15', 0, 0],
      ['矿石已耗尽', 5, 769, 2.13203249, 's13', -1, 0],
      ['高台跳到岩石', 5, 769, 2.13203249, 's13', 0, 0],
      // A standing tree and the actual gabled roof in the White Sail Bay world.
      ['落到树顶', 6, 761, 2.73758635, 's6', 0, 15.4],
      ['高台跳到树顶', 6, 761, 2.73758635, 's6', 0, 0],
      ['落到屋顶', roof.x, roof.z, 1.644689, 'roof', 0, 10.1],
      ['高台跳到屋顶', roof.x, roof.z, 1.644689, 'roof', 0, 0],
    ]
    for (const [label, x, z, base, id, hp, dy] of samples) {
      const w = structuredClone(original)
      w.name = label
      Object.assign(w.p, { x, z, y: base + dy, yaw: 0, pitch: -1.16 })
      const jump = label.startsWith('高台跳到')
      const tree = id === 's6',
        house = id === 'roof'
      const support = tree ? base + 9.2 : house ? roof.y + 0.899 : null
      if (jump) {
        Object.assign(w.p, {
          z: z + (tree ? 3.77 : 4.05),
          y: support ? support + 2.27 : base + 3,
          pitch: -0.72,
        })
        w.pieces.push({ id: randomUUID(), x, y: w.p.y, z: w.p.z + 1.08, kind: 'floor', rot: 0, hp: 100 })
      }
      if (hp) w.changes[id] = Math.max(0, hp)
      await click('saves')
      await p.setInputFiles('#file', {
        name: label + '.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(w)),
      })
      await p.locator('[data-act^="load:"]').first().click()
      await p.waitForFunction(() => !!document.pointerLockElement)
      if (jump) {
        await wait(550)
        await snap('jump-ready-' + id)
        await p.keyboard.down('w')
        await p.keyboard.press('Space')
        await wait(tree ? 916 : 956)
        await p.keyboard.up('w')
        await wait(430)
        await snap('jump-landed-' + id)
      }
      await wait(dy ? 1360 : 450)
      const injury = await p.locator('#injury').innerText()
      if (dy) assert.match(injury, /高处摔伤.*生命 −/)
      else assert.equal(injury, '')
      if (label === '落到岩石' || label === '岩石内旧档') await snap('landing-' + (dy ? 'fall' : 'load'))
      const before = await copy()
      assert(before.name.includes(label))
      assert.deepEqual(before.changes, w.changes)
      const shift = Math.hypot(before.p.x - x, before.p.z - z)
      if (jump) assert(shift < (tree ? 0.53 : 0.98), label + ' missed by ' + shift)
      else if (label.includes('树干')) assert(shift >= 0.47 && shift < 0.56)
      else assert(shift < 0.05)
      await click('save')
      await wait(260)
      await p.reload()
      await click('continue')
      await p.waitForFunction(() => !!document.pointerLockElement)
      await wait(430)
      const restart = await copy()
      assert(Math.hypot(before.p.x - restart.p.x, before.p.z - restart.p.z) < 0.005)
      assert(Math.abs(restart.p.y - before.p.y) < 0.05)
      assert(restart.p.health >= before.p.health - 0.01)
      await click('resume')
      await p.keyboard.down('s')
      await wait(948)
      await p.keyboard.up('s')
      await wait(590)
      const after = await copy()
      const dist = Math.hypot(after.p.x - before.p.x, after.p.z - before.p.z)
      const row = {
        label,
        injury,
        shift,
        approach: Math.hypot(before.p.x - w.p.x, before.p.z - w.p.z),
        id,
        base,
        feet: before.p.y,
        aboveGround: before.p.y - base,
        travel: dist,
        health: [w.p.health, before.p.health, restart.p.health, after.p.health],
        gl: await p.evaluate(() => document.querySelector('#view').getContext('webgl2').getError()),
      }
      console.log(
        label,
        'height',
        row.aboveGround.toFixed(3),
        'travel',
        dist.toFixed(2),
        'hp',
        row.health.map((v) => v.toFixed(1)).join('/')
      )
      report.steps.push(row)
      record()
      assert.equal(row.gl, 0)
      assert.deepEqual(after.changes, w.changes)
      assert(dist > 2.2, 'trapped after ' + label)
      if (hp < 0) assert(Math.abs(row.aboveGround) < 0.05)
      else if (support) assert(Math.abs(before.p.y - support) < 0.04, label + ' did not land on top')
      else assert(row.aboveGround > 0.62 && row.aboveGround < 1.65)
      if (dy) assert(before.p.health > 78 && before.p.health < 99)
      else assert.equal(before.p.health, 100)
      // Walking off a 9.2 m tree is a second, legitimately damaging fall.
      if (support) {
        assert(after.p.y < base + 0.3 && after.p.health > 0)
        if (tree) assert(after.p.health < restart.p.health - 20)
      } else assert(after.p.health >= before.p.health - 0.01)
      await click('leave')
      await p.locator('.home').waitFor()
    }
    assert.deepEqual(report.requests, [])
    assert.deepEqual(report.errors, [])
    report.finish = new Date().toISOString()
    record()
    console.log('PASS released file / vertical landings, old trapped saves, restart and walk without mining')
  } catch (e) {
    report.failure = { message: e.message }
    record()
    await snap('landing-failure')
    throw e
  }
}
