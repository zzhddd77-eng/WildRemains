/** Offline production-only exercise. Fault injection is limited to this disposable browser context. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, browser, out, base = path.join(__dirname, '..')) => {
  const { wait, click, key } = require('./driver.cjs')(p)
  const r = {
    start: new Date().toISOString(),
    browser: browser.version(),
    errors: [],
    requests: [],
    checks: [],
  }
  const record = () => fs.writeFileSync(path.join(out, 'worlds.json'), JSON.stringify(r, null, 2))
  const pass = (msg) => {
    r.checks.push(msg)
    console.log('PASS', msg)
    record()
  }
  p.on('pageerror', (e) => r.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') r.errors.push(m.text().slice(0, 300))
  })
  p.on('request', (a) => {
    if (/^https?:/.test(a.url())) r.requests.push(a.url())
  })
  const play = async () => {
    await p.waitForSelector('#hud:not([hidden])')
    await wait(780)
  }
  const data = () =>
    p.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith('wr.island.'))
        .map((k) => JSON.parse(localStorage.getItem(k)))
    )
  const read = async (id) => (await data()).find((s) => s.id === id)
  const canvas = () =>
    p.locator('#view').evaluate((c) => [c.width, c.height, c.getContext('webgl2').getError()])
  const title = () => p.locator('.panel h2').innerText()
  const option = (k) => p.locator('[data-opt="' + k + '"]')
  const load = async (id) => {
    await click('load:' + id)
    await play()
  }
  const sample = (f) => path.join(base, 'examples', f + '.json')
  p.setDefaultTimeout(12000)
  await p.setViewportSize({ width: 1600, height: 900 })
  await go()
  await p.bringToFront()
  try {
    assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
    await click('settings')
    await option('quality').selectOption('1')
    await option('bob').uncheck()
    await option('fps').check()
    await option('minutes').press('Home')
    await option('frameLimit').selectOption('60')
    await click('fullscreen')
    await p.waitForFunction(() => document.fullscreenElement === document.documentElement)
    assert.match(await p.innerText('[data-act=fullscreen]'), /退出全屏/)
    await click('fullscreen')
    await p.waitForFunction(() => !document.fullscreenElement)
    await key('Escape')
    await wait(450)
    assert.deepEqual(await canvas(), [1408, 792, 0])
    await p.reload()
    await click('settings')
    assert.equal(await option('bob').isChecked(), false)
    assert.equal(await option('fps').isChecked(), true)
    assert.equal(await option('quality').inputValue(), '1')
    assert.equal(await option('frameLimit').inputValue(), '60')
    assert.equal(await option('minutes').inputValue(), '5')
    await click('reset')
    assert.equal(await option('minutes').inputValue(), '30')
    await key('Escape')
    assert.deepEqual(await canvas(), [1600, 900, 0])
    pass('网页全屏进入和退出、均衡画布、限帧/晃动/时间设置重载及默认值')
    await click('saves')
    for (const [f, bark] of [
      ['白帆湾-第二天', 6],
      ['松风小楼-第一天', 8],
    ]) {
      const file = sample(f)
      const original = JSON.parse(fs.readFileSync(file, 'utf8'))
      await p.setInputFiles('#file', file)
      await p.waitForFunction(
        (n) => document.querySelectorAll('[data-act^="load:"]').length === n,
        bark === 6 ? 1 : 2
      )
      const imported = (await data()).find((s) => s.name === original.name + ' · 导入')
      assert(imported && imported.id !== original.id)
      assert.deepEqual(imported.bag, original.bag)
      assert.deepEqual(imported.pieces, original.pieces)
      assert.equal(imported.pieces.find((o) => o.kind === 'chest').items[0].n, bark)
      await load(imported.id)
      await key('Escape')
      assert.equal(await title(), imported.name)
      await click('leave')
      await click('saves')
    }
    const [coast, loft] = (await data()).sort((a, b) => b.t - a.t)
    await snap('worlds-pair')
    pass('同种子示例分别导入和游玩，原建筑、背包、箱中 6 和 8 树皮分别保留')
    await key('Escape')
    const ids = []
    for (const [name, seed, slot] of [
      ['北岬 & 林海', 1927, 6],
      ['石湾 02', 687013, 8],
    ]) {
      await click('new')
      await p.fill('#name', name)
      await p.fill('#seed', String(seed))
      await p.click('[type=submit]')
      await play()
      await key(String(slot + 1))
      await p.mouse.click(790, 443)
      await wait(740)
      await p.keyboard.down('w')
      await wait(730)
      await p.keyboard.up('w')
      await wait(225)
      await key('Escape')
      assert.equal(await title(), name)
      await click('save')
      const s = (await data()).find((x) => x.name === name)
      assert.equal(s.seed, seed)
      assert.equal(s.bag[slot].n, slot === 6 ? 2 : 1)
      ids.push(s.id)
      await click('leave')
    }
    assert.equal((await data()).length, 4)
    await p.reload()
    await click('saves')
    for (let i = 0; i < 2; i++) {
      const s = await read(ids[i])
      await load(s.id)
      await key('Escape')
      assert.equal(await title(), s.name)
      await click('save')
      const fresh = await read(s.id)
      assert.deepEqual(fresh.bag, s.bag)
      assert.equal(fresh.seed, s.seed)
      assert(Math.hypot(fresh.p.x - s.p.x, fresh.p.z - s.p.z) < 0.001)
      await click('leave')
      await click('saves')
    }
    await snap('worlds-four')
    pass('四个世界切换，不同种子各自保存位置、野果和饮水消耗')
    // Corrupt a local mirror only, then both primary snapshots of a different world.
    // Use ordinary game-created data in an isolated temporary context with no persistent user profile.
    const backup = await p.evaluate(
      async ([first, second]) => {
        localStorage.setItem('wr.island.' + first, '{bad')
        localStorage.removeItem('wr.island.' + second)
        return await new Promise((resolve, reject) => {
          const open = indexedDB.open('WildRemains_Offline', 1)
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const db = open.result,
              t = db.transaction(['worlds', 'previous'], 'readwrite')
            const req = t.objectStore('previous').get(second)
            t.objectStore('worlds').put({ id: second, version: -1 })
            t.oncomplete = () => {
              db.close()
              resolve(req.result)
            }
            t.onabort = () => reject(t.error)
          }
        })
      },
      [coast.id, ids[0]]
    )
    assert.equal(backup.id, ids[0])
    await p.reload()
    await click('saves')
    assert.equal(await p.locator('[data-act^="load:"]').count(), 4)
    await load(coast.id)
    await key('Escape')
    await click('leave')
    const recovered = await p.evaluate((id) => JSON.parse(localStorage.getItem('wr.island.' + id)), coast.id)
    assert.deepEqual(recovered.bag, coast.bag)
    assert.equal(recovered.pieces.find((q) => q.kind === 'chest').items[0].n, 6)
    await click('saves')
    await load(ids[0])
    await key('Escape')
    await click('leave')
    const old = await read(ids[0])
    assert.deepEqual(old.bag, backup.bag)
    assert.equal(old.seed, backup.seed)
    assert(Math.hypot(old.p.x - backup.p.x, old.p.z - backup.p.z) < 0.005)
    pass('损坏本地镜像后从 IndexedDB 恢复，另一份当前记录损坏时回退到上一次不同的快照')
    await click('saves')
    await click('del:' + ids[1])
    await click('erase:' + ids[1])
    await p.reload()
    await click('saves')
    assert.equal(await p.locator('[data-act^="load:"]').count(), 3)
    assert(!(await read(ids[1])))
    assert.deepEqual((await read(loft.id)).pieces, loft.pieces)
    pass('二次确认删除，重载后其余三个独立存档保持可读')
    await load(loft.id)
    const supported = await p.locator('#view').evaluate((c) => {
      const ext = c.getContext('webgl2').getExtension('WEBGL_lose_context')
      if (!ext) return false
      c.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 450), { once: true })
      ext.loseContext()
      return true
    })
    if (supported) {
      await p.waitForSelector('.home', { timeout: 25000 })
      await click('continue')
      await play()
      assert.deepEqual(await canvas(), [1600, 900, 0])
      await key('Escape')
      assert.equal(await title(), loft.name)
      await click('save')
      assert.equal((await read(loft.id)).pieces.find((q) => q.kind === 'chest').items[0].n, 8)
      pass('通过 WEBGL_lose_context 模拟画布丢失、恢复后重载、继续游玩和核对箱中物品')
    } else r.unsupported = 'WEBGL_lose_context'
    assert.deepEqual(r.errors, [])
    assert.deepEqual(r.requests, [])
    r.finish = new Date().toISOString()
    record()
  } catch (e) {
    r.failure = String(e)
    record()
    await snap('worlds-error')
    throw e
  }
}
