/** Inject failures only in this test's fresh Edge context. The production file must
 * not exit a world, publish an import or claim a deletion when storage rejected it.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, b, out) => {
  const { wait, key, click } = require('./driver.cjs')(p)
  const report = { start: new Date().toISOString(), browser: b.version(), checks: [], errors: [], requests: [] }
  const save = () => fs.writeFileSync(path.join(out, 'savefailure.json'), JSON.stringify(report, null, 2))
  const pass = (label) => {
    console.log('PASS', label)
    report.checks.push(label)
    save()
  }
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') report.errors.push(e.text().slice(0, 180))
  })
  p.on('request', (e) => {
    if (/^https?:/.test(e.url())) report.requests.push(e.url())
  })
  p.setDefaultTimeout(7000)
  await p.setViewportSize({ width: 1440, height: 900 })
  await p.addInitScript(() => {
    const mode = (window.testWriteFault = { mirror: false, db: false })
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, v) {
      if (mode.mirror && String(k).startsWith('wr.island.'))
        throw new DOMException('QA mirror full', 'QuotaExceededError')
      return set.call(this, k, v)
    }
    for (const op of ['put', 'delete']) {
      const original = IDBObjectStore.prototype[op]
      IDBObjectStore.prototype[op] = function (...args) {
        const req = original.apply(this, args)
        if (mode.db && this.name === 'worlds' && this.transaction.db.name === 'WildRemains_Offline') {
          // Abort only once the first request succeeds, before the transaction commits.
          req.addEventListener('success', () => this.transaction.abort(), { once: true })
        }
        return req
      }
    }
  })
  const mode = (mirror, db) => p.evaluate((x) => Object.assign(window.testWriteFault, x), { mirror, db })
  const count = () => p.locator('[data-act^="load:"]').count()
  const downloads = async (action) => {
    const downloading = p.waitForEvent('download')
    await click(action)
    return JSON.parse(fs.readFileSync(await (await downloading).path(), 'utf8'))
  }
  const failPage = async () => {
    await wait(280)
    const location = await p.evaluate(() =>
      document.querySelector('[data-act=discard]')
        ? 'failure'
        : document.querySelector('.home')
          ? 'menu'
          : document.querySelector('.panel h2')?.textContent
    )
    assert.equal(
      location,
      'failure',
      'The current world must remain available for export when the database aborts'
    )
  }
  const open = async () => {
    await click('continue')
    await p.locator('#hud:not([hidden])').waitFor()
    await wait(480)
  }
  const file = path.join(__dirname, '..', 'examples', '白帆湾-第二天.json')
  try {
    await go()
    await p.bringToFront()
    assert.equal(await p.evaluate(() => typeof inspectIsland), 'undefined')
    await click('new')
    await p.fill('#name', '断写保护')
    await p.fill('#seed', '7124')
    await p.click('[type=submit]')
    await wait(1150)
    await key('7')
    await p.mouse.click(720, 450)
    await wait(460)
    await key('Escape')
    await mode(true, true)
    await click('leave')
    await failPage()
    await snap('guarded-exit')
    const emergency = await downloads('export')
    assert.equal(emergency.bag[6].n, 2)
    assert.equal(emergency.name, '断写保护')
    pass('镜像满且数据库异步中止时仍可导出刚改变的背包')
    await click('back')
    await click('save')
    await failPage()
    await mode(true, false)
    await click('leave')
    await p.locator('.home').waitFor()
    await p.reload()
    await open()
    await key('Escape')
    const dbOnly = await downloads('export')
    assert.equal(dbOnly.id, emergency.id)
    assert.deepEqual(dbOnly.bag, emergency.bag)
    pass('重试时仅数据库可用，重新载入仍能读到进度')
    await mode(false, true)
    await click('resume')
    await key('9')
    await p.mouse.click(720, 450)
    await wait(500)
    await key('Escape')
    await click('leave')
    await p.locator('.home').waitFor()
    await p.reload()
    await open()
    await key('Escape')
    const localOnly = await downloads('export')
    assert.equal(localOnly.bag[8].n, 1)
    assert.equal(localOnly.bag[6].n, 2)
    assert.equal(localOnly.id, dbOnly.id)
    pass('仅同步镜像写入成功时可从镜像恢复最新进度')
    await click('leave')
    await click('saves')
    await mode(true, true)
    await click('rename:' + emergency.id)
    await p.fill('#world-title', '不应写入的名称')
    await p.click('#rename [type=submit]')
    await p.getByText('改名失败，原存档已保留').waitFor()
    await key('Escape')
    const unchanged = await downloads('backup:' + emergency.id)
    assert.equal(unchanged.name, emergency.name)
    assert.deepEqual(unchanged.bag, localOnly.bag)
    pass('改名写入失败后保持原世界名称和背包')
    await p.setInputFiles('#file', file)
    await wait(320)
    assert.equal(await count(), 1)
    await click('restore:' + emergency.id)
    await wait(270)
    assert.equal(await count(), 1)
    pass('写入失败的导入和恢复操作不会留下虚假世界')
    await mode(false, true)
    await click('del:' + emergency.id)
    await click('erase:' + emergency.id)
    await wait(280)
    assert.equal(await count(), 1)
    assert(await p.evaluate((id) => !!localStorage.getItem('wr.island.' + id), emergency.id))
    pass('数据库删除事务中止时保留记录和同步镜像')
    await mode(false, false)
    await p.setInputFiles('#file', file)
    await wait(350)
    assert.equal(await count(), 2)
    await click('del:' + emergency.id)
    await click('erase:' + emergency.id)
    await p.reload()
    await click('saves')
    assert.equal(await count(), 1)
    const sample = await p.locator('[data-act^="backup:"]').getAttribute('data-act')
    const returned = await downloads(sample)
    assert.equal(returned.pieces.find((q) => q.kind === 'chest').items[0].n, 6)
    pass('恢复写入后导入与删除成功，重启仅保留目标世界')
    assert.deepEqual(report.errors, [])
    assert.deepEqual(report.requests, [])
    report.finish = new Date().toISOString()
    save()
  } catch (e) {
    report.failure = e.message
    report.screen = await p
      .locator('body')
      .innerText()
      .catch(() => '')
    save()
    await snap('savefailure-error').catch(() => {})
    throw e
  }
}
