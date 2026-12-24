/** Developer-only pose checks. Capture the game scene directly to inspect intermediate action poses. */
const assert = require('node:assert/strict')
const path = require('node:path'),
  fs = require('node:fs')
module.exports = async (p, go, snap, b, out) => {
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.setViewportSize({ width: 1280, height: 720 })
  await go('work/qa.html')
  await p.click('[data-act=new]')
  await p.fill('#seed', '7124')
  await p.click('[type=submit]')
  await p.waitForTimeout(1400)
  await p.keyboard.press('Escape')
  await p.waitForSelector('[data-act=resume]')
  const poses = [
    ['idle', 'axe', ''],
    ['axe', 'axe', 'use'],
    ['pick', 'pick', 'use'],
    ['build', 'axe', 'build'],
    ['take', 'branch', 'take'],
    ['food', 'berry', 'eat'],
    ['drink', 'bottle', 'drink'],
    ['cast', 'rod', 'use'],
    ['light', 'axe', 'use', true],
  ]
  let tested = 0
  for (const fov of [55, 72, 100])
    for (const [name, item, act, torch] of poses) {
      const shot = await p.evaluate(
        ({ item, act, torch, fov }) => {
          const { game: g, renderer: r } = inspectIsland(),
            h = g.hands,
            c = g.camera
          c.fov = fov
          c.updateProjectionMatrix()
          let tested = 0
          for (let i = 0; i <= 20; i++) {
            h.play(act, item)
            h.update(
              act ? i / 20 / (act === 'eat' || act === 'drink' ? 1.55 : 2.6) : 1,
              item,
              0,
              false,
              !!torch
            )
            c.updateMatrixWorld(true)
            if (h.tool.visible) {
              const attr = h.tool.geometry.attributes.position
              const v = c.position.clone()
              const toCamera = c.matrixWorldInverse.clone().multiply(h.tool.matrixWorld)
              for (let j = 0; j < attr.count; j++) {
                if (v.fromBufferAttribute(attr, j).applyMatrix4(toCamera).z >= -c.near)
                  throw Error('Held item crossed near plane at ' + [item, act, fov, i])
              }
            }
            for (const sleeve of torch ? [h.rightSleeve, h.leftSleeve] : [h.rightSleeve]) {
              const ring = sleeve.geometry.attributes.position
              const v = c.position.clone()
              for (let j = 0; j < ring.count; j++) {
                if (ring.getZ(j) < 0.38) continue
                v.fromBufferAttribute(ring, j).applyMatrix4(sleeve.matrixWorld).project(c)
                if (
                  !Number.isFinite(v.x + v.y + v.z) ||
                  Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)) < 1
                )
                  throw Error('Exposed sleeve end at ' + [item, act, fov, i])
              }
            }
            tested++
          }
          h.play(act, item)
          h.update(act ? 0.5 / (act === 'eat' || act === 'drink' ? 1.55 : 2.6) : 1, item, 0, false, !!torch)
          r.render(g.scene, c)
          return {
            data: r.domElement.toDataURL('image/jpeg', 0.88).split(',')[1],
            tested,
            err: r.getContext().getError(),
          }
        },
        { item, act, torch, fov }
      )
      assert.equal(shot.err, 0)
      tested += shot.tested
      fs.writeFileSync(path.join(out, 'pose-' + name + fov + '.jpg'), Buffer.from(shot.data, 'base64'))
    }
  assert.deepEqual(errors, [])
  console.log(
    'PASS',
    tested,
    'forearm poses at 55, 72 and 100 degrees, 27 WebGL renders, no visible sleeve ends or clipped tools'
  )
}
