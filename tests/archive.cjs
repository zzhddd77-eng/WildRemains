/** Production-only archive controls. Open downloaded files without developer state. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, b, out) => {
  const { click, key, wait } = require('./driver.cjs')(p)
  const r = { start: new Date().toISOString(), browser: b.version(), checks: [], errors: [], requests: [] }
  const record = () => fs.writeFileSync(path.join(out, 'archive.json'), JSON.stringify(r, null, 2))
  const pass = (label) => {
    console.log('PASS', label)
    r.checks.push(label)
    record()
  }
  p.on('pageerror', (e) => r.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') r.errors.push(m.text().slice(0, 200))
  })
  p.on('request', (q) => {
    if (/^https?:/.test(q.url())) r.requests.push(q.url())
  })
  p.setDefaultTimeout(9000)
  await p.setViewportSize({ width: 1440, height: 900 })
  await go()
  await p.bringToFront()
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
  const save = async (id) => {
    const download = p.waitForEvent('download')
    await click('backup:' + id)
    const file = await (await download).path()
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  }
  const sample = (name) => path.join(__dirname, '..', 'examples', name + '.json')
  const read = (name) => JSON.parse(fs.readFileSync(sample(name), 'utf8'))
  const entries = () =>
    p.locator('.archive').evaluateAll((nodes) =>
      nodes.map((n) => ({
        title: n.querySelector('h3').innerText,
        id: n.querySelector('[data-act^="load:"]').dataset.act.slice(5),
        visible: n.scrollWidth <= n.clientWidth + 1,
      }))
    )
  const load = async (name) => {
    const prior = (await entries()).length
    await p.setInputFiles('#file', sample(name))
    await p.waitForFunction((n) => document.querySelectorAll('.archive').length > n, prior)
    return (await entries())[0]
  }
  try {
    await click('saves')
    const file = '白帆湾-第二天',
      org = read(file)
    const a = await load(file),
      copy = await load(file),
      third = await load(file)
    assert.deepEqual(
      [a.title, copy.title, third.title],
      ['白帆湾 · 导入', '白帆湾 · 导入 2', '白帆湾 · 导入 3']
    )
    assert.equal(new Set([a.id, copy.id, third.id, org.id]).size, 4)
    pass('重复导入三次，名字自动编号，世界标识各自独立')
    await click('rename:' + a.id)
    await p.fill('#world-title', '不保存')
    await key('Escape')
    assert.equal((await save(a.id)).name, a.title)
    const name = '春汛 <东湾> & "白帆"'
    await click('rename:' + copy.id)
    await p.fill('#world-title', '  ')
    await p.click('#rename [type="submit"]')
    assert.equal(await p.locator('#world-title').count(), 1)
    await p.fill('#world-title', '  ' + name + '  ')
    await key('Enter')
    await p.locator('.archive').first().waitFor()
    const after = await save(copy.id)
    assert.equal(after.name, name)
    assert.deepEqual(after.bag, org.bag)
    assert.deepEqual(after.pieces, org.pieces)
    assert.deepEqual(after.p, org.p)
    assert.equal(after.id, copy.id)
    assert.equal(await p.locator('[data-act="restore:' + copy.id + '"]').count(), 0)
    assert.equal((await entries()).find((q) => q.id === copy.id).title, name)
    pass('取消和空名不改动副本，特殊字符能显示，改名不替换进度或消耗历史快照')
    await click('load:' + copy.id)
    await p.locator('#hud:not([hidden])').waitFor()
    await wait(940)
    await key('9')
    await p.mouse.down()
    await p.mouse.up()
    await wait(460)
    await key('Escape')
    await click('leave')
    await click('saves')
    const active = await save(copy.id)
    assert.equal(active.bag[8].n, org.bag[8].n - 1)
    await click('rename:' + copy.id)
    assert.equal(await p.inputValue('#world-title'), name)
    const long = 'W'.repeat(32)
    await p.fill('#world-title', long)
    await key('Enter')
    await p.reload()
    await click('saves')
    assert.equal((await save(copy.id)).name, long)
    await click('restore:' + copy.id)
    const restored = (await entries())[0]
    assert.notEqual(restored.id, copy.id)
    assert.deepEqual((await save(restored.id)).bag, org.bag)
    assert.deepEqual((await save(copy.id)).bag, active.bag)
    assert.deepEqual((await save(a.id)).bag, org.bag)
    pass('实际饮用了一份水，改名后重开并恢复旧背包，当前存档与其他世界未改变')
    for (const [width, height] of [
      [960, 480],
      [1280, 720],
      [1920, 1080],
    ]) {
      await p.setViewportSize({ width, height })
      assert((await entries()).every((x) => x.visible))
      await click('load:' + copy.id)
      await p.locator('#hud:not([hidden])').waitFor()
      await wait(750)
      await key('Escape')
      assert(
        await p.locator('[data-act=leave]').evaluate((n) => n.getBoundingClientRect().bottom <= innerHeight)
      )
      await click('leave')
      await click('saves')
    }
    pass('长名称在三种窗口下可进入、暂停和保存退出')
    await click('del:' + third.id)
    await click('erase:' + third.id)
    await p.waitForFunction(() => document.querySelectorAll('.archive').length === 3)
    assert(!(await entries()).some((q) => q.id === third.id))
    const farmFile = '白石溪农庄-第四天'
    const farm = await load(farmFile)
    const original = read(farmFile)
    const fresh = await save(farm.id)
    assert.notEqual(farm.id, original.id)
    assert.deepEqual(fresh.bag, original.bag)
    assert.deepEqual(fresh.pieces, original.pieces)
    assert.deepEqual(fresh.changes, original.changes)
    await click('load:' + farm.id)
    await p.locator('#hud:not([hidden])').waitFor()
    await wait(1700)
    assert.match(await p.innerText('#day'), /第 4 天/)
    await snap('archive-farm')
    await key('Escape')
    await click('leave')
    await p.reload()
    await click('saves')
    const again = await save(farm.id)
    assert.deepEqual(again.bag, fresh.bag)
    assert.deepEqual(
      again.pieces.filter((q) => q.kind === 'farm').map((q) => [q.plant, q.growth]),
      [
        ['grain', 1],
        ['seed', 1],
      ]
    )
    assert.equal(again.pieces.find((q) => q.kind === 'chest').items.filter(Boolean).length, 6)
    assert.equal(again.pieces.find((q) => q.kind === 'fire').lit, true)
    assert.equal(again.home, original.home)
    pass('白石溪农庄导入、游玩和读档，门廊、双田、箱子和快捷栏保留')
    assert.deepEqual(r.errors, [])
    assert.deepEqual(r.requests, [])
    r.finish = new Date().toISOString()
    record()
    console.log('PASS production archive controls')
  } catch (e) {
    r.failure = e.message
    record()
    await snap('archive-failure').catch(() => {})
    throw e
  }
}
