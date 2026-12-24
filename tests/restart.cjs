const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('url'),
  path = require('path'),
  fs = require('fs')
const out = path.resolve(process.env.WR_TEST_DIR || path.join(__dirname, '..', 'work'))
fs.mkdirSync(out, { recursive: true })
const profile = path.join(out, 'restart-' + Date.now())
const html = pathToFileURL(path.join(__dirname, '..', 'dist', 'index.html')).href
const errors = [],
  external = []
async function openGame() {
  let ctx = await chromium.launchPersistentContext(profile, {
    channel: 'msedge',
    headless: true,
    viewport: { width: 1600, height: 900 },
    args: ['--disable-background-networking'],
  })
  const p = ctx.pages()[0] || (await ctx.newPage())
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160))
  })
  p.on('request', (r) => {
    if (r.url().startsWith('http')) external.push(r.url())
  })
  await p.addInitScript(() => {
    window.moves = []
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement) window.moves.push([e.movementX, e.movementY])
    })
  })
  await ctx.setOffline(true)
  p.setDefaultTimeout(7500)
  await p.bringToFront()
  await p.goto(html)
  await p.waitForSelector('.home')
  await p.waitForTimeout(650)
  return { p, ctx }
}
async function run() {
  let { p, ctx } = await openGame()
  const wait = (ms) => p.waitForTimeout(ms)
  const click = async (action) => {
    await p.click('[data-act="' + action + '"]')
    await wait(125)
  }
  const key = async (key) => {
    await p.keyboard.press(key)
    await wait(140)
  }
  const snap = async (name) =>
    p.screenshot({ path: path.join(out, 'release-' + name + '.jpg'), quality: 94, type: 'jpeg' })
  const list = () =>
    p.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith('wr.island.'))
        .map((k) => JSON.parse(localStorage.getItem(k)))
    )
  const paused = async () => {
    await key('Escape')
    await p.waitForSelector('[data-act=resume]')
    await click('save')
  }
  const checkControl = async () => {
    await p.waitForFunction(
      () => !!document.pointerLockElement || !document.getElementById('unlockHint')?.hidden
    )
    return await p.evaluate(() => !!document.pointerLockElement)
  }
  const play = async () => {
    await click('resume')
    await wait(180)
    await checkControl()
  }
  try {
    await snap('menu')
    await click('new')
    await p.fill('#name', '离线重启')
    await p.fill('#seed', '7124')
    await p.click('[type=submit]')
    await wait(1100)
    await snap('coast')
    const locked = await checkControl()
    console.log('locked', locked)
    await p.mouse.move(800, 450)
    if (!locked) await p.mouse.down()
    await wait(110)
    await p.mouse.move(locked ? 620 : 691, locked ? 755 : 635, { steps: 9 })
    if (!locked) await p.mouse.up()
    await wait(230)
    console.log('First mouse trace:', await p.evaluate(() => window.moves.slice(-12)))
    await paused()
    let world = (await list())[0]
    console.log('look', world.p.yaw, world.p.pitch)
    assert(Math.abs(world.p.yaw) > 0.025 && Math.abs(world.p.pitch + 0.13) > 0.025)
    await play()
    await key('Tab')
    await p.dragAndDrop('[data-slot=b6]', '[data-slot=b10]')
    await p.click('[data-slot=b10]', { button: 'right' })
    await click('filter:tools')
    await p.click('[data-act="craft:0"]', { button: 'right' })
    await key('Tab')
    await wait(300)
    await p.keyboard.down('w')
    await wait(610)
    await p.keyboard.up('w')
    await wait(190)
    await key('Space')
    await wait(1050)
    await paused()
    world = (await list())[0]
    assert(world.p.z < 779)
    assert.equal(world.bag[10]?.n, 2)
    assert.equal(world.bag[0]?.n, 1)
    assert.equal(world.pinned, 0)
    console.log('PASS play, camera input, walk, split, drag, pin')
    await click('settings')
    await p.selectOption('[data-opt=quality]', '1')
    await p.selectOption('[data-opt=shadow]', '0')
    await p.click('[data-opt=bob]')
    await p.click('[data-opt=fps]')
    await snap('settings')
    await p.locator('[data-opt=minutes]').focus()
    await p.keyboard.press('Home')
    await click('back')
    await play()
    await wait(1500)
    assert((await p.locator('#fps').innerText()).includes('帧'))
    await paused()
    await snap('pause')
    await click('leave')
    await click('saves')
    await snap('saves')
    // Leave only the IndexedDB copy, in this brand-new test profile.
    const stored = await p.evaluate(async (id) => {
      const db = await new Promise((resolve, reject) => {
        const req = indexedDB.open('WildRemains_Offline')
        req.onsuccess = () => resolve(req.result)
        req.onerror = reject
      })
      const all = await Promise.all(
        ['worlds', 'previous'].map(
          (k) =>
            new Promise((resolve) => {
              db.transaction(k).objectStore(k).get(id).onsuccess = (e) => resolve(e.target.result?.id)
            })
        )
      )
      db.close()
      if (all[0] === id) localStorage.removeItem('wr.island.' + id)
      return all
    }, world.id)
    assert.deepEqual(stored, [world.id, world.id])
    await ctx.close()
    ;({ p, ctx } = await openGame())
    await click('continue')
    await wait(820)
    await checkControl()
    await paused()
    const reloaded = (await list())[0]
    assert.equal(reloaded.id, world.id)
    assert.equal(reloaded.seed, 7124)
    assert.deepEqual(world.bag, reloaded.bag)
    assert(Math.abs(world.p.z - reloaded.p.z) < 0.01)
    assert.equal(reloaded.pinned, 0)
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('wr.settings')).minutes), 5)
    console.log(
      'PASS process restart from IndexedDB after clearing mirror; restored',
      reloaded.name,
      reloaded.p.z
    )
    await click('leave')
    await click('saves')
    await p.setInputFiles('#file', {
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ ...world, bag: [{}] })),
    })
    await wait(200)
    assert.equal((await list()).length, 1)
    await click('restore:' + world.id)
    assert.equal((await list()).length, 2)
    const restored = (await list()).find((o) => o.id !== world.id)
    assert.equal(restored.seed, world.seed)
    console.log('PASS malformed backup rejected; previous snapshot restored to new ID')
    assert.deepEqual(errors, [])
    assert.deepEqual(external, [])
    console.log('PASS offline. External requests', external.length, 'console errors', errors.length)
  } catch (e) {
    console.log(errors)
    await snap('fail').catch(() => {})
    throw e
  } finally {
    await ctx.close()
  }
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
