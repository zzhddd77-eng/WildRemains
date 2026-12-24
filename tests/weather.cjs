/** Visual coverage of real world sites. Camera and weather are explicitly controlled. */
const assert = require('node:assert/strict')
module.exports = async (p, go, snap) => {
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  const pause = (t) => p.waitForTimeout(t)
  await p.setViewportSize({ width: 1920, height: 1080 })
  await p.context().setOffline(true)
  await go('work/qa.html')
  await p.click('[data-act=new]')
  await p.fill('#seed', '7124')
  await p.click('[type=submit]')
  await pause(1300)
  await p.keyboard.press('h')
  const audioSamples = await p.evaluate(async () => {
    const { audio: s } = inspectIsland()
    if (!s.ctx) return null
    const a = s.ctx.createAnalyser()
    s.main.connect(a)
    const data = new Float32Array(a.fftSize)
    const rms = async (t) => {
      await new Promise((resolve) => setTimeout(resolve, t))
      a.getFloatTimeDomainData(data)
      return Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / data.length)
    }
    const wind = await rms(320)
    s.setVolume(0)
    const quiet = await rms(400)
    s.setVolume(0.44)
    await rms(200)
    s.play('build')
    const built = await rms(80)
    s.main.disconnect(a)
    return { state: s.ctx.state, wind, quiet, built }
  })
  console.log('Audio RMS', audioSamples)
  assert(
    audioSamples &&
      audioSamples.state === 'running' &&
      audioSamples.wind > 0.00001 &&
      audioSamples.quiet < audioSamples.wind * 0.01 &&
      audioSamples.built > 0.00001
  )
  const views = [
    ['shore', 0, 780, -0.45, -0.08, 8, 0],
    ['woodland', -26, 720, 0.81, -0.21, 9.4, 1],
    ['downpour', -26, 720, 0.81, -0.18, 10.2, 4],
    ['hut-rain', -13, 745.99, Math.PI, -0.065, 11, 4],
    ['shelter', -13, 753.81, 0, 0.03, 17.31, 1],
    ['rocks', -348, -163, 0, 0.17, 14, 0],
    ['cavern', -348, -170, 0, -0.12, 14, 0],
    ['lake', -113, 453, 0.05, -0.06, 16.39, 0],
    ['under', -114, 381, 0, -0.24, 13.82, 1, 9.4],
    ['tower', 213, 261, 0, 0.26, 17.04, 0],
    ['crest', 122, -445, 0.02, 0.55, 6.39, 0],
    ['signal', 126, -448, 0.37, 0.5, 22.39, 0],
    ['night', 0, 780, 0, -0.1, 22, 0],
    ['stars', 6, 785, -1.71, 0.44, 22, 0],
    ['weather-fog', -12.44, 755, 0, -0.01, 12, 6],
  ]
  for (const view of views) {
    const name = view[0]
    await p.evaluate(([name, x, z, yaw, pitch, t, type, y]) => {
      const { game: g } = inspectIsland(),
        w = g.w
      g.motion.v.set(0, 0, 0)
      g.motion.keys.clear()
      const base =
        name === 'hut-rain' || name === 'cavern'
          ? w.pieces.find((q) => q.id === (name === 'hut-rain' ? 'note-cabin' : 'note-cave')).y + 0.12
          : 500
      Object.assign(w.p, { x, z, y: y ?? g.floor(x, base, z), yaw, pitch, health: 94, energy: 90, wet: 0 })
      if (name === 'under') g.motion.keys.add('KeyC')
      const [cloud, rain, fog, wind] = [
        [0.06, 0, 0, 0.2],
        [0.43, 0, 0.02, 0.35],
        [0.95, 0, 0.13, 0.57],
        [0.82, 0.37, 0.23, 0.52],
        [1, 0.83, 0.46, 0.85],
        [1, 1, 0.5, 1],
        [0.3, 0, 1, 0.19],
      ][type]
      Object.assign(w, { t, weather: type, forecast: t + 4, rain, fog, cloud, wind, flash: 0 })
    }, view)
    await pause(name === 'under' ? 460 : 3650)
    const d = await p.evaluate(() => {
      const { game: g, renderer: r } = inspectIsland()
      const rain = g.island.sky.droplets
      const pos = rain.geometry.getAttribute('position')
      let interior = 0
      for (let j = 0; rain.visible && j < rain.geometry.drawRange.count; j += 2) {
        if (Math.abs(pos.getX(j) + 13) < 2.7 && Math.abs(pos.getZ(j) - 745) < 2.65 && pos.getY(j) < 6.85)
          interior++
      }
      return {
        err: r.getContext().getError(),
        inside: g.shelter,
        wet: g.w.p.wet,
        under: g.motion.under,
        rain: rain.visible,
        interior,
        tri: r.info.render.triangles,
      }
    })
    await snap('world-' + name)
    console.log(name, d.tri, 'sheltered', d.inside, 'underwater', d.under, 'rain', d.rain, d.interior)
    assert.equal(d.err, 0)
    if (name === 'under') assert(d.under)
    if (name === 'downpour') assert(d.rain && d.wet > 0)
    if (name === 'hut-rain') assert(d.rain && d.inside && d.interior === 0 && d.wet === 0)
  }
  assert.deepEqual(errors, [])
  console.log('PASS lighting, rain, dry shelter, underwater, sites and night')
}
