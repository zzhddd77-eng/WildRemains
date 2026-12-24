/** Visual test only. Use a real save, light its original fire using player input,
 * then change time, weather and viewpoint in the QA build. Never edit a photo.
 */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
module.exports = async (p, go, snap, b, out) => {
  const { wait, click, prepare, snapshot, walk, look, key } = require('./driver.cjs')(p)
  const record = { start: new Date().toISOString(), browser: b.version(), shots: [], requests: [], errors: [] }
  const save = () => fs.writeFileSync(path.join(out, 'daylight.json'), JSON.stringify(record, null, 2))
  p.on('pageerror', (e) => record.errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error') record.errors.push(e.text().slice(0, 255))
  })
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) record.requests.push(r.url())
  })
  await p.setViewportSize({ width: 1920, height: 1080 })
  await go('work/qa.html')
  await p.bringToFront()
  await click('settings')
  await p.selectOption('[data-opt=frameLimit]', '60')
  await click('back')
  await click('saves')
  await p.setInputFiles('#file', path.join(__dirname, '..', 'examples', '白帆湾-第二天.json'))
  await p.click('[data-act^="load:"]')
  await wait(1050)
  await prepare()
  const first = await snapshot()
  const f = first.pieces.find((q) => q.kind === 'foundation')
  const fire = first.pieces.find((q) => q.kind === 'fire')
  await walk(f.x, f.z + 4.23)
  await look(fire.x, fire.y + 0.19, fire.z)
  await key('e')
  assert((await snapshot()).pieces.find((o) => o.kind === 'fire').lit)
  const camp = [6.8, 788, 0.72, 0.035]
  const poses = [
    ['dawn', ...camp, 6.28, 0],
    ['noon', ...camp, 12.1, 0],
    ['rain', ...camp, 15.52, 4],
    ['cloud', ...camp, 16.9, 1],
    ['sunset', ...camp, 17.62, 0],
    ['dusk', ...camp, 18.38, 0],
    ['blue', ...camp, 19.79, 0],
    ['midnight', ...camp, 23.1, 0],
    ['door', 3.75, 787.6, 0.33, 0.065, 21.27, 0],
    ['close', 3.75, 787.6, 0.33, 0.065, 18.9, 0],
    ['sand', -0.7, 782.5, -0.93, 0.052, 6.64, 0],
    ['sand-gold', 5.6, 785.8, -0.97, 0.028, 6.28, 0],
    ['wreck', 64, 724, -0.97, 0.079, 6.93, 0],
    ['meadow', -15.5, 755.3, -0.21, 0.048, 17.38, 1],
    ['lake', -68, 431, 0.91, 0.06, 17.13, 0],
    ['lake-pink', -60, 427, 0.92, 0.04, 17.55, 1],
    ['lake-dawn', -165, 424, -0.91, 0.025, 6.89, 0],
    ['mountain', 111, -441, 2.94, -0.15, 16.63, 1],
    ['summit', 95, -448, 0.87, -0.03, 17.49, 0],
    ['tower', 213, 245.75, 2.74, -0.12, 7.27, 0],
  ]
  for (const view of poses) {
    const [name] = view
    await p.evaluate(([name, x, z, yaw, pitch, hour, type]) => {
      const { game: g } = inspectIsland()
      const w = g.w
      g.motion.v.set(0, 0, 0)
      g.motion.keys.clear()
      const [cloud, rain, fog, wind] = {
        0: [0.06, 0, 0, 0.2],
        1: [0.43, 0, 0.02, 0.35],
        4: [1, 0.83, 0.46, 0.85],
      }[type]
      const t = 24 + hour
      Object.assign(w, { t, weather: type, forecast: t + 4, rain, fog, wind, cloud, flash: 0 })
      const tower = w.pieces.find((q) => q.id === 'note-tower')
      const base = name === 'tower' ? tower.y + 0.15 : 500
      Object.assign(w.p, { x, z, yaw, pitch, y: g.floor(x, base, z) })
    }, view)
    await wait(1050)
    await p.waitForFunction(() => inspectIsland().game.island.pending.length === 0)
    const download = p.waitForEvent('download', { timeout: 9000 })
    await key('F2')
    const file = path.join(out, 'light-' + name + '.png')
    await (await download).saveAs(file)
    const png = fs.readFileSync(file)
    assert.equal(png.readUInt32BE(16), 1920)
    assert.equal(png.readUInt32BE(20), 1080)
    const metrics = await p.evaluate(async (data) => {
      const { game: g, renderer: r } = inspectIsland()
      const img = new Image()
      img.src = 'data:image/png;base64,' + data
      await img.decode()
      const temp = document.createElement('canvas')
      temp.width = img.width
      temp.height = img.height
      const c = temp.getContext('2d')
      c.drawImage(img, 0, 0)
      const rgb = c.getImageData(0, 0, temp.width, temp.height).data
      let n = 0,
        sum = 0,
        sq = 0,
        high = 0
      for (let j = 0; j < rgb.length; j += 4 * 89) {
        const v = rgb[j] * 0.2126 + rgb[j + 1] * 0.7152 + rgb[j + 2] * 0.0722
        sum += v
        sq += v * v
        high = Math.max(high, v)
        n++
      }
      return {
        mean: sum / n,
        sd: Math.sqrt(sq / n - (sum / n) ** 2),
        high,
        lit: g.w.pieces.find((x) => x.kind === 'fire').lit,
        hand: g.hands.foreground.some((q) => q.visible),
        error: r.getContext().getError(),
        x: g.w.p.x,
        y: g.w.p.y,
        z: g.w.p.z,
        hour: g.w.t % 24,
        weather: g.w.weather,
      }
    }, png.toString('base64'))
    record.shots.push({ name, bytes: png.length, ...metrics })
    save()
    console.log(name, metrics.mean.toFixed(1), metrics.sd.toFixed(1), 'gl', metrics.error)
    assert.equal(metrics.error, 0)
    assert(metrics.hand, 'hands should reappear after F2')
    assert(metrics.mean > 1 && metrics.mean < 252 && metrics.sd > 1.8, 'photo must contain visible contrast')
  }
  const byName = (n) => record.shots.find((q) => q.name === n)
  assert(byName('noon').mean > byName('midnight').mean + 15)
  assert.deepEqual(record.errors, [])
  assert.deepEqual(record.requests, [])
  record.finish = new Date().toISOString()
  save()
  console.log('PASS hourly and weather variation, nonblank F2 readbacks and foreground restoration')
}
