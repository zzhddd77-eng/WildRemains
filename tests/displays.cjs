/** Exercise desktop-sized CSS viewports against the production file.
 * The panel can scroll vertically. Every visible control should fit horizontally.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, b, out) => {
  const { wait, key, click } = require('./driver.cjs')(p)
  const report = {
    start: new Date().toISOString(),
    browser: b.version(),
    samples: [],
    issues: [],
    requests: [],
    errors: [],
  }
  const save = () => fs.writeFileSync(path.join(out, 'displays.json'), JSON.stringify(report, null, 2))
  p.on('pageerror', (e) => report.errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 240))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) report.requests.push(r.url())
  })
  const sizes = [
    [960, 480],
    [1024, 600],
    [1152, 648],
    [1280, 600],
    [1280, 720],
    [1366, 768],
    [1440, 900],
    [1536, 760],
    [1920, 1080],
    [2560, 1080],
  ]
  const check = async (name) => {
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await wait(96)
      const q = await p.evaluate((name) => {
        const rect = (o) => o.getBoundingClientRect()
        const box = document.querySelector('.panel,.home,#hud:not([hidden])')
        const issues = []
        const b = rect(box)
        if (b.x < -1 || b.y < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1)
          issues.push('outer bounds')
        const visible = (o) => o && rect(o).width > 0 && rect(o).height > 0
        const at = (s) => document.querySelector(s)
        for (const selector of [
          '.panel',
          '.split',
          '.scroll',
          '.split aside',
          '.grid',
          '.build',
          '.atlas',
          '.atlas aside',
        ]) {
          const node = at(selector)
          if (visible(node) && node.scrollWidth > node.clientWidth + 3)
            issues.push(selector + ' overflow ' + (node.scrollWidth - node.clientWidth))
        }
        if (name === 'hud') {
          const collide = (a, c) => {
            if (!visible(at(a)) || !visible(at(c))) return
            const r = rect(at(a)),
              s = rect(at(c))
            if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top)
              issues.push(a + ' versus ' + c)
          }
          for (const pair of [
            ['#bar', '#vitals'],
            ['#bar', '#keys'],
            ['#day', '#bearing'],
            ['#bearing', '#mission'],
          ])
            collide(...pair)
          if (document.querySelectorAll('#bar .cell').length !== 9) issues.push('missing quick slots')
        }
        for (const button of box.querySelectorAll('button, input, select, .cell')) {
          const r = rect(button)
          if (visible(button) && (r.left < b.left - 2 || r.right > b.right + 2)) {
            issues.push('clipped ' + button.className + ' ' + button.innerText.slice(0, 18))
            break
          }
        }
        const text = box.innerText
        if (text.includes('\ufffd') || !/[\u4e00-\u9fa5]/.test(text)) issues.push('text')
        return {
          bounds: [b.width, b.height].map(Math.round),
          verticalScroll: Math.max(0, box.scrollHeight - box.clientHeight),
          issues,
          gl: at('#view').getContext('webgl2').getError(),
        }
      }, name)
      const row = { name, width, height, ...q }
      report.samples.push(row)
      if (q.issues.length || q.gl !== 0) {
        report.issues.push(row)
        console.log('inspect', name, width, q.issues)
      }
      if (width === 960 || width === 1536 || (q.issues.length && width >= 1152 && width !== 1280))
        await snap('fit-' + name + '-' + width + '-' + height)
    }
    save()
  }
  await go()
  await p.bringToFront()
  await p.locator('[data-act=new]').waitFor()
  assert.equal(await p.evaluate(() => typeof window.inspectIsland), 'undefined')
  await check('menu')
  await click('settings')
  await p.selectOption('[data-opt=frameLimit]', '60')
  await check('settings')
  await key('Escape')
  await click('help')
  await check('help')
  await key('Escape')
  await click('new')
  await p.fill('#seed', '7124')
  await check('create')
  await p.click('[type=submit]')
  await wait(1250)
  await check('hud')
  await key('Tab')
  await p.click('[data-slot=b7]')
  await check('inventory')
  await key('Tab')
  await key('b')
  await check('build')
  await key('b')
  await key('m')
  await check('map')
  await key('m')
  await key('Escape')
  await check('pause')
  await click('leave')
  await click('saves')
  await check('saves')
  assert.deepEqual(report.errors, [])
  assert.deepEqual(report.requests, [])
  assert.equal(report.issues.length, 0, 'see displays.json')
  report.finish = new Date().toISOString()
  save()
  console.log('PASS production UI at', sizes.length, 'viewport sizes,', report.samples.length, 'checks')
}
